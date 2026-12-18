use anyhow::{bail, Context, Result};
use regex::{Captures, Regex};
use serde::Deserialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use crate::backup::copy_dir_recursive;
use crate::config::{Config, BASTIFY_VERSION};
use crate::preprocess::js_hooks::seek_to_close_delim;
use crate::spotify::status::SpotifyStatus;
use crate::theme;

const SPICETIFY_WRAPPER_JS: &[u8] = include_bytes!("../assets/jsHelper/spicetifyWrapper.js");
const SIDEBAR_CONFIG_JS: &[u8] = include_bytes!("../assets/jsHelper/sidebarConfig.js");
const HOME_CONFIG_JS: &[u8] = include_bytes!("../assets/jsHelper/homeConfig.js");
const EXP_FEATURES_JS: &[u8] = include_bytes!("../assets/jsHelper/expFeatures.js");
const BASTIFY_UI_JS: &[u8] = include_bytes!("../assets/jsHelper/bastifyUI.js");

#[derive(Debug, Default, Deserialize)]
struct AppManifest {
    #[serde(default, alias = "subfiles")]
    files: Vec<String>,
    #[serde(default, alias = "subfiles_extension")]
    extension_files: Vec<String>,
    #[serde(default)]
    assets: Vec<String>,
}

/// Full apply: copies preprocessed assets into `apps_dir`, applies theme, injects wrapper,
/// extensions, custom apps, and optional helpers.
/// When `css_only` is true (Anti-Blank-Screen fallback), skips JS extensions & custom apps.
pub fn run_apply(cfg: &Config, apps_dir: &Path, css_only: bool) -> Result<()> {
    let raw_dir = cfg.raw_dir();
    let themed_dir = cfg.themed_dir();

    if !raw_dir.join("xpui").exists() {
        bail!("Preprocessed backup not found. Run `bastify backup` first.");
    }

    let status = SpotifyStatus::detect(apps_dir);
    let mut copied_raw = false;

    if !status.is_applied() {
        if apps_dir.exists() {
            fs::remove_dir_all(apps_dir).with_context(|| {
                format!(
                    "Failed to clear {}. Close Spotify before applying.",
                    apps_dir.display()
                )
            })?;
        }
        copy_dir_recursive(&raw_dir, apps_dir, None)?;
        copied_raw = true;
    }

    if cfg.theme.replace_colors && themed_dir.join("xpui").exists() {
        copy_dir_recursive(&themed_dir, apps_dir, None)?;
    } else if !copied_raw {
        copy_dir_recursive(&raw_dir, apps_dir, None)?;
    }

    let xpui_dir = apps_dir.join("xpui");
    let helper_dir = xpui_dir.join("helper");
    fs::create_dir_all(&helper_dir)?;

    let injected_theme_js = theme::apply_theme(cfg, apps_dir)?;

    if css_only {
        // In CSS-only fallback mode, patch index.html cleanly without extensions/custom apps
        patch_index_html(cfg, &xpui_dir, false, false, &[], &[])?;
        return Ok(());
    }

    if cfg.preprocess.expose_apis {
        fs::write(helper_dir.join("spicetifyWrapper.js"), SPICETIFY_WRAPPER_JS)?;
    }

    if cfg.ui.clean_topbar || cfg.ui.profile_menu_bastify {
        fs::write(helper_dir.join("bastifyUI.js"), BASTIFY_UI_JS)?;
    }

    if cfg.features.sidebar_config {
        fs::write(helper_dir.join("sidebarConfig.js"), SIDEBAR_CONFIG_JS)?;
    }
    if cfg.features.home_config {
        fs::write(helper_dir.join("homeConfig.js"), HOME_CONFIG_JS)?;
    }
    if cfg.features.experimental_features {
        fs::write(helper_dir.join("expFeatures.js"), EXP_FEATURES_JS)?;
    }

    // Copy extensions
    let active_extensions = push_extensions(cfg, &xpui_dir, "", &cfg.features.extensions)?;

    // Build & copy custom apps
    let (active_apps, app_ext_scripts) = push_custom_apps(cfg, &xpui_dir, &cfg.features.custom_apps)?;

    // Patch index.html
    patch_index_html(
        cfg,
        &xpui_dir,
        injected_theme_js,
        true,
        &active_extensions,
        &app_ext_scripts,
    )?;

    // Patch JS files for Custom Apps, SidebarConfig, HomeConfig, ExpFeatures, Version Info
    if !active_apps.is_empty() {
        inject_custom_apps_js(&xpui_dir, &active_apps)?;
    }
    if cfg.features.sidebar_config {
        patch_sidebar_config(&xpui_dir)?;
    }
    if cfg.features.home_config {
        patch_home_config(&xpui_dir)?;
    }
    if cfg.features.experimental_features {
        patch_exp_features(&xpui_dir)?;
    }
    patch_version_info(&xpui_dir)?;

    Ok(())
}

/// Fast refresh: only updates theme (`colors.css`, `user.css`, `theme.js`, `assets/`)
/// and extensions without re-copying the entire `xpui/` directory.
pub fn run_refresh(cfg: &Config, apps_dir: &Path) -> Result<()> {
    let xpui_dir = apps_dir.join("xpui");
    if !xpui_dir.exists() {
        bail!("Spotify is not patched yet. Run `bastify sync` first.");
    }
    theme::apply_theme(cfg, apps_dir)?;
    if cfg.ui.clean_topbar || cfg.ui.profile_menu_bastify {
        let helper_dir = xpui_dir.join("helper");
        fs::create_dir_all(&helper_dir)?;
        fs::write(helper_dir.join("bastifyUI.js"), BASTIFY_UI_JS)?;
    }
    push_extensions(cfg, &xpui_dir, "", &cfg.features.extensions)?;
    Ok(())
}

fn patch_index_html(
    cfg: &Config,
    xpui_dir: &Path,
    injected_theme_js: bool,
    enable_js_features: bool,
    extensions: &[String],
    app_ext_scripts: &[String],
) -> Result<()> {
    let html_path = xpui_dir.join("index.html");
    if !html_path.exists() {
        return Ok(());
    }
    let mut content = fs::read_to_string(&html_path)?;

    // Inject xpui-modules.js before xpui-snapshot.js if V8 snapshot was extracted
    if xpui_dir.join("xpui-modules.js").exists() && !content.contains("xpui-modules.js") {
        content = content.replace(
            r#"<script defer="defer" src="/xpui-snapshot.js"></script>"#,
            r#"<script defer="defer" src="/xpui-modules.js"></script><script defer="defer" src="/xpui-snapshot.js"></script>"#,
        );
    }

    if enable_js_features {
        let mut helper_html = String::from("\n");
        if cfg.ui.clean_topbar || cfg.ui.profile_menu_bastify {
            helper_html.push_str("<script defer src='helper/bastifyUI.js'></script>\n");
        }
        if cfg.features.sidebar_config {
            helper_html.push_str("<script defer src='helper/sidebarConfig.js'></script>\n");
        }
        if cfg.features.home_config {
            helper_html.push_str("<script defer src='helper/homeConfig.js'></script>\n");
        }
        if cfg.features.experimental_features {
            helper_html.push_str("<script defer src='helper/expFeatures.js'></script>\n");
        }

        let ext_list = extensions
            .iter()
            .map(|e| format!("\"{e}\""))
            .collect::<Vec<_>>()
            .join(",");
        let app_list = cfg
            .features
            .custom_apps
            .iter()
            .map(|a| format!("\"{a}\""))
            .collect::<Vec<_>>()
            .join(",");

        helper_html.push_str(&format!(
            "<script>\n\
             window.__bastifyUI = {{ clean_topbar: {}, profile_menu_bastify: {} }};\n\
             window.Spicetify = window.Spicetify || {{}};\n\
             Spicetify.Config = {{\n\
               version: \"bastify-{BASTIFY_VERSION}\",\n\
               current_theme: \"{}\",\n\
               color_scheme: \"{}\",\n\
               extensions: [{ext_list}],\n\
               custom_apps: [{app_list}],\n\
               check_spicetify_update: false\n\
             }};\n\
             </script>\n",
            cfg.ui.clean_topbar, cfg.ui.profile_menu_bastify, cfg.theme.current_theme, cfg.theme.color_scheme
        ));

        let mut ext_html = String::from("\n");
        if injected_theme_js {
            ext_html.push_str("<script defer src='extensions/theme.js'></script>\n");
        }
        for ext in extensions {
            if ext.ends_with(".mjs") {
                ext_html.push_str(&format!(
                    "<script defer type='module' src='extensions/{ext}'></script>\n"
                ));
            } else {
                ext_html.push_str(&format!(
                    "<script defer src='extensions/{ext}'></script>\n"
                ));
            }
        }
        for app_ext in app_ext_scripts {
            if app_ext.ends_with(".mjs") {
                ext_html.push_str(&format!(
                    "<script defer type='module' src='extensions/{app_ext}'></script>\n"
                ));
            } else {
                ext_html.push_str(&format!(
                    "<script defer src='extensions/{app_ext}'></script>\n"
                ));
            }
        }

        content = content.replace(
            "<!-- spicetify helpers -->",
            &format!("<!-- spicetify helpers -->{helper_html}"),
        );
        content = content.replace("</body>", &format!("{ext_html}</body>"));
    }

    fs::write(&html_path, content)?;
    Ok(())
}

fn push_extensions(
    cfg: &Config,
    xpui_dir: &Path,
    subdir: &str,
    list: &[String],
) -> Result<Vec<String>> {
    let dest_dir = if subdir.is_empty() {
        xpui_dir.join("extensions")
    } else {
        xpui_dir.join("extensions").join(subdir)
    };
    fs::create_dir_all(&dest_dir)?;

    let mut installed = Vec::new();
    for item in list {
        let trimmed = item.trim();
        if trimmed.is_empty() {
            continue;
        }
        let path_candidate = PathBuf::from(trimmed);
        let (ext_name, src_path) = if path_candidate.is_absolute() && path_candidate.exists() {
            let name = path_candidate
                .file_name()
                .unwrap()
                .to_string_lossy()
                .to_string();
            (name, path_candidate)
        } else {
            let name = if trimmed.ends_with(".js") || trimmed.ends_with(".mjs") {
                trimmed.to_string()
            } else {
                format!("{trimmed}.js")
            };
            let candidate = cfg.extensions_dir().join(&name);
            if !candidate.exists() {
                eprintln!("[warn] Extension not found: {}", candidate.display());
                continue;
            }
            (name, candidate)
        };

        let dest_file = dest_dir.join(&ext_name);
        if ext_name.ends_with(".mjs") {
            let raw = fs::read_to_string(&src_path)?;
            let mapped = apply_mjs_spicetify_map(&raw);
            fs::write(&dest_file, mapped)?;
        } else {
            fs::copy(&src_path, &dest_file)?;
        }
        installed.push(ext_name);
    }

    Ok(installed)
}

fn apply_mjs_spicetify_map(content: &str) -> String {
    static MAP_RE: OnceLock<Regex> = OnceLock::new();
    let re = MAP_RE.get_or_init(|| Regex::new(r"//\s*spicetify_map\{(.+?)\}\{(.+?)\}").unwrap());
    let mut lines: Vec<String> = content.lines().map(|l| l.to_string()).collect();
    for i in 0..lines.len().saturating_sub(1) {
        if let Some(caps) = re.captures(&lines[i]) {
            let from = &caps[1];
            let to = &caps[2];
            lines[i + 1] = lines[i + 1].replacen(from, to, 1);
        }
    }
    lines.join("\n")
}

fn push_custom_apps(
    cfg: &Config,
    xpui_dir: &Path,
    apps: &[String],
) -> Result<(Vec<String>, Vec<String>)> {
    let mut installed_apps = Vec::new();
    let mut ext_scripts = Vec::new();

    for app in apps {
        let app = app.trim();
        if app.is_empty() {
            continue;
        }
        let app_dir = cfg.custom_apps_dir().join(app);
        let index_js = app_dir.join("index.js");
        if !index_js.exists() {
            eprintln!("[warn] Custom app not found or missing index.js: {}", app_dir.display());
            continue;
        }

        let app_route_name = format!("spicetify-routes-{app}");
        let mut js_content = fs::read_to_string(&index_js)?;

        let manifest_path = app_dir.join("manifest.json");
        let manifest_raw = fs::read_to_string(&manifest_path).unwrap_or_else(|_| "{}".into());
        fs::write(xpui_dir.join(format!("{app_route_name}.json")), &manifest_raw)?;

        if let Ok(manifest) = serde_json::from_str::<AppManifest>(&manifest_raw) {
            for subfile in &manifest.files {
                let p = app_dir.join(subfile);
                if let Ok(sub_content) = fs::read_to_string(&p) {
                    js_content.push('\n');
                    js_content.push_str(&sub_content);
                }
            }
            for ext_file in &manifest.extension_files {
                let p = app_dir.join(ext_file);
                if p.exists() {
                    let abs = p.to_string_lossy().to_string();
                    let pushed = push_extensions(cfg, xpui_dir, app, &[abs])?;
                    for name in pushed {
                        ext_scripts.push(format!("{app}/{name}"));
                    }
                }
            }
            for asset_glob in &manifest.assets {
                let pattern = app_dir.join(asset_glob).to_string_lossy().to_string();
                if let Ok(paths) = glob::glob(&pattern) {
                    for asset_path in paths.flatten() {
                        if let Ok(rel) = asset_path.strip_prefix(&app_dir) {
                            let dest = xpui_dir.join("assets").join(app).join(rel);
                            if asset_path.is_dir() {
                                copy_dir_recursive(&asset_path, &dest, None)?;
                            } else {
                                if let Some(parent) = dest.parent() {
                                    fs::create_dir_all(parent)?;
                                }
                                fs::copy(&asset_path, &dest)?;
                            }
                        }
                    }
                }
            }
        }

        let wrapped_js = format!(
            "((e)=>{{const t=e.rspackChunk||e.rspackChunkclient_web||e.webpackChunkclient_web||[];return e.rspackChunk=e.rspackChunk||t,e.rspackChunkclient_web=e.rspackChunkclient_web||t,e.webpackChunkclient_web=e.webpackChunkclient_web||t,t}})(\"undefined\"!=typeof self?self:globalThis).push([[\"{app_route_name}\"],{{\"{app_route_name}\":(e,t,n)=>{{\n\"use strict\";n.r(t),n.d(t,{{default:()=>render}});\n{js_content}\n}}}}]);"
        );
        fs::write(xpui_dir.join(format!("{app_route_name}.js")), wrapped_js)?;

        let style_css = fs::read_to_string(app_dir.join("style.css")).unwrap_or_default();
        fs::write(xpui_dir.join(format!("{app_route_name}.css")), style_css)?;

        installed_apps.push(app.to_string());
    }

    Ok((installed_apps, ext_scripts))
}

fn inject_custom_apps_js(xpui_dir: &Path, apps: &[String]) -> Result<()> {
    let candidates = [
        xpui_dir.join("xpui-modules.js"),
        xpui_dir.join("xpui-snapshot.js"),
        xpui_dir.join("xpui.js"),
    ];

    let react_patterns = [
        Regex::new(r#"([\w_\$][\w_\$\d]*(?:\(\))?)\.lazy\(\((?:\(\)=>|function\(\)\{return )(\w+)\.(\w+)\(["']?[\w-]+["']?\)\.then\(\w+\.bind\(\w+,["']?[\w-]+["']?\)\)\}?\)\)"#)?,
        Regex::new(r#"([\w_\$][\w_\$\d]*)\.lazy\(async\(\)=>\{(?:[^{}]|\{[^{}]*\})*await\s+(\w+)\.(\w+)\(["']?[\w-]+["']?\)\.then\(\w+\.bind\(\w+,["']?[\w-]+["']?\)\)"#)?,
        Regex::new(r#"([\w_\$][\w_\$\d]*(?:\(\))?)\.lazy\(async\(\)=>await\s+Promise\.all\(\[(\w+)\.(\w+)\(["']?[\w-]+["']?\)"#)?,
    ];
    let elem_patterns = [
        Regex::new(r#"(\([\w$\.,]+\))\(([\w\.]+),\{path:"/settings(?:/[\w\*]+)?",?(element|children)?"#)?,
        Regex::new(r#"([\w_\$][\w_\$\d]*(?:\(\))?\.createElement|\([\w$\.,]+\))\(([\w\.]+),\{path:"/collection"(?:,(element|children)?[:.\w,{}()$/*"]+)?\}"#)?,
    ];

    let mut target_file: Option<PathBuf> = None;
    for cand in &candidates {
        if let Ok(raw) = fs::read_to_string(cand) {
            let has_react = react_patterns.iter().any(|re| re.is_match(&raw));
            let has_elem = elem_patterns.iter().any(|re| re.is_match(&raw));
            if has_react && has_elem {
                target_file = Some(cand.clone());
                break;
            }
        }
    }

    let Some(target) = target_file else {
        eprintln!("[warn] Could not locate Custom App router target in xpui JS.");
        return Ok(());
    };

    let mut content = fs::read_to_string(&target)?;
    let react_caps = react_patterns
        .iter()
        .find_map(|re| re.captures(&content).map(|c| (re, c)));
    let elem_caps = elem_patterns
        .iter()
        .find_map(|re| re.captures(&content).map(|c| (re, c)));

    let (Some((react_re, rc)), Some((_, ec))) = (react_caps, elem_caps) else {
        return Ok(());
    };

    let r0 = rc[1].to_string();
    let r1 = rc[2].to_string();
    let r2 = rc[3].to_string();
    let e0 = ec[1].to_string();
    let e1 = ec[2].to_string();
    let e2_raw = ec.get(3).map(|m| m.as_str()).unwrap_or("");
    let (e2, wildcard) = if e2_raw == "element" {
        ("element", "*")
    } else if e2_raw.is_empty() {
        ("children", "")
    } else {
        (e2_raw, "")
    };
    let elem_full_match = ec[0].to_string();

    let mut app_map = String::new();
    let mut app_name_array = String::new();
    let mut app_react_map = String::new();
    let mut app_ele_map = String::new();
    let mut css_enable_map = String::new();

    for (idx, app) in apps.iter().enumerate() {
        let app_name = format!("spicetify-routes-{app}");
        app_map.push_str(&format!("\"{app_name}\":\"{app_name}\","));
        app_name_array.push_str(&format!("\"{app}\","));
        app_react_map.push_str(&format!(
            ",spicetifyApp{idx}={r0}.lazy((()=>new Promise(r=>Spicetify.Events.webpackLoaded.on(r)).then(()=>({r1}.{r2}(\"{app_name}\"))).then({r1}.bind({r1},\"{app_name}\"))))"
        ));
        app_ele_map.push_str(&format!(
            "{e0}({e1},{{path:\"/{app}/{wildcard}\",pathV6:\"/{app}/*\",{e2}:{e0}(spicetifyApp{idx},{{}})}}),"
        ));
        css_enable_map.push_str(&format!(",\"{app_name}\":1"));
    }

    let chunk_re = Regex::new(r#"\{(\d+:"xpui)"#)?;
    content = chunk_re
        .replace_all(&content, |c: &Captures| format!("{{{app_map}{}", &c[1]))
        .into_owned();

    if let Some(full_react) = seek_to_close_delim(&content, react_re, b'(', b')') {
        let replacement = format!("{full_react}{app_react_map}");
        content = content.replacen(&full_react, &replacement, 1);
    }

    content = content.replacen(&elem_full_match, &format!("{app_ele_map}{elem_full_match}"), 1);

    // Inject navbar links
    content = insert_nav_links(&content, &app_name_array);

    let css_map_re = Regex::new(r"\d+:1,\d+:1,\d+:1")?;
    content = css_map_re
        .replace(&content, |c: &Captures| format!("{}{css_enable_map}", &c[0]))
        .into_owned();

    fs::write(&target, content)?;

    // Also patch chunk map in xpui-snapshot.js if target was xpui-modules.js
    let snapshot = xpui_dir.join("xpui-snapshot.js");
    if target != snapshot && snapshot.exists() {
        let mut snap_content = fs::read_to_string(&snapshot)?;
        snap_content = chunk_re
            .replace_all(&snap_content, |c: &Captures| format!("{{{app_map}{}", &c[1]))
            .into_owned();
        let u_re = Regex::new(r#"(\.u=\w+=>""\+\(\(\{)"#)?;
        snap_content = u_re
            .replace(&snap_content, |c: &Captures| format!("{}{app_map}", &c[1]))
            .into_owned();
        let mini_css_re = Regex::new(r"(\.f\.miniCss=function\(\w+,\w+(?:,\w+)?\).*?\(\{)([0-9:,]+)(\}\)\[\w+\])")?;
        snap_content = mini_css_re
            .replace(&snap_content, |c: &Captures| {
                format!("{}{}{css_enable_map}{}", &c[1], &c[2], &c[3])
            })
            .into_owned();
        fs::write(&snapshot, snap_content)?;
    }

    Ok(())
}

fn insert_nav_links(input: &str, app_name_array: &str) -> String {
    let mut out = input.to_string();

    if let Ok(libx_re) = Regex::new(r#"\("li",\{[^\{]*\{[^\{]*\{to:"/search"#) {
        if let Some(m) = seek_to_close_delim(&out, &libx_re, b'(', b')') {
            let repl = format!("{m},Spicetify._renderNavLinks([{app_name_array}], false)");
            out = out.replacen(&m, &repl, 1);
        }
    }

    let nav_patterns = [
        Regex::new(r#"(?s)("global-nav-bar".*?&&\s*\(0,\s*[a-zA-Z_\$][\w\$]*\.jsxs?\)\(\s*[a-zA-Z_\$][\w\$]*\s*,\s*\{\s*children:\s*)(\[\s*[\w\$]+\s*\?\s*\(0,\s*[a-zA-Z_\$][\w\$]*\.jsx\).*?\])(\s*\}\))"#).unwrap(),
        Regex::new(r#"("global-nav-bar".*[\[\w\$&|]*\(0,[a-zA-Z_\$][\w\$]*\.jsx\)\(\s*\w+,\s*\{\s*className:\w*\s*\}\s*\))\]"#).unwrap(),
        Regex::new(r#"("global-nav-bar".*?)(\(0,\s*[a-zA-Z_\$][\w\$]*\.jsx\))(\(\s*\w+,\s*\{\s*className:\w*\s*\}\s*\))"#).unwrap(),
    ];

    if nav_patterns[0].is_match(&out) {
        out = nav_patterns[0]
            .replace(&out, |c: &Captures| {
                format!(
                    "{}[{},Spicetify._renderNavLinks([{app_name_array}], true)].flat(){}",
                    &c[1], &c[2], &c[3]
                )
            })
            .into_owned();
    } else if nav_patterns[1].is_match(&out) {
        out = nav_patterns[1]
            .replace(&out, |c: &Captures| {
                format!("{},Spicetify._renderNavLinks([{app_name_array}], true)]", &c[1])
            })
            .into_owned();
    } else if nav_patterns[2].is_match(&out) {
        out = nav_patterns[2]
            .replace(&out, |c: &Captures| {
                format!(
                    "{}[{}{},Spicetify._renderNavLinks([{app_name_array}], true)].flat()",
                    &c[1], &c[2], &c[3]
                )
            })
            .into_owned();
    }

    out
}

fn patch_sidebar_config(xpui_dir: &Path) -> Result<()> {
    let re = Regex::new(
        r"return null!=\w+&&\w+\.totalLength(\?\w+\(\)\.createElement\(\w+,\{contextUri:)(\w+)\.uri",
    )?;
    for name in ["xpui.js", "xpui-modules.js"] {
        let p = xpui_dir.join(name);
        if p.exists() {
            let content = fs::read_to_string(&p)?;
            let patched = re
                .replace(&content, r#"return true${1}${2}?.uri||"""#)
                .into_owned();
            fs::write(&p, patched)?;
        }
    }
    Ok(())
}

fn patch_home_config(xpui_dir: &Path) -> Result<()> {
    let re = Regex::new(
        r#"(?s)(HomeFeedBaselineUnifiedShelf.*?HomeShortsSectionData.*?)(,[$\w]+=)([$\w]+)\?([$\w]+)\.slice\(0,([$\w]+)\):([$\w]+)"#,
    )?;
    for entry in fs::read_dir(xpui_dir)?.flatten() {
        let p = entry.path();
        if p.extension().and_then(|e| e.to_str()) != Some("js") {
            continue;
        }
        let Ok(content) = fs::read_to_string(&p) else {
            continue;
        };
        if content.contains("HomeFeedBaselineUnifiedShelf")
            && content.contains("HomeShortsSectionData")
        {
            let patched = re
                .replace(&content, |c: &Captures| {
                    if c[5] != c[3] || c[6] != c[4] {
                        return c[0].to_string();
                    }
                    format!(
                        "{}{}({}?SpicetifyHomeConfig.arrange({}).slice(0,{}):SpicetifyHomeConfig.arrange({}))",
                        &c[1], &c[2], &c[3], &c[4], &c[3], &c[4]
                    )
                })
                .into_owned();
            fs::write(&p, patched)?;
            break;
        }
    }
    Ok(())
}

fn patch_exp_features(xpui_dir: &Path) -> Result<()> {
    let re1 = Regex::new(r#"(function \w+\((\w+)\)\{)(\w+ \w+=\w\.name;if\("internal")"#)?;
    let re2 = Regex::new(
        r"(([\w$.]+\.fromJSON)\(\w+\)+;)(return ?[\w{}().,]+[\w$]+\.Provider,)(\{value:\{localConfiguration)",
    )?;
    for name in ["xpui.js", "xpui-modules.js"] {
        let p = xpui_dir.join(name);
        if p.exists() {
            let content = fs::read_to_string(&p)?;
            let patched = re1
                .replace(&content, "${1}${2}=Spicetify.expFeatureOverride(${2});${3}")
                .into_owned();
            let patched = re2
                .replace(
                    &patched,
                    "${1}Spicetify.createInternalMap=${2};${3}Spicetify.RemoteConfigResolver=${4}",
                )
                .into_owned();
            fs::write(&p, patched)?;
        }
    }
    Ok(())
}

fn patch_version_info(xpui_dir: &Path) -> Result<()> {
    let modal = xpui_dir.join("xpui-desktop-modals.js");
    if !modal.exists() {
        return Ok(());
    }
    let re = Regex::new(
        r#"(\w+(?:\(\))?\.createElement|\([\w$\.,]+\))\([\w\."]+,[\w{}():,]+\.containerVersion\}?\),"#,
    )?;
    let content = fs::read_to_string(&modal)?;
    let patched = re
        .replace(&content, |c: &Captures| {
            let el = &c[1];
            format!(
                r#"{}{el}("details",{{children:[{el}("summary",{{children:"Bastify v{BASTIFY_VERSION}"}}),{el}("li",{{children:"Theme: "+Spicetify.Config.current_theme+(Spicetify.Config.color_scheme&&" / ")+Spicetify.Config.color_scheme}}),{el}("li",{{children:"Extensions: "+Spicetify.Config.extensions.join(", ")}}),{el}("li",{{children:"Custom apps: "+Spicetify.Config.custom_apps.join(", ")}})]}}),"#,
                &c[0]
            )
        })
        .into_owned();
    fs::write(&modal, patched)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_insert_nav_links_regex_compiles() {
        let sample = r#""global-nav-bar",children:[(0,a.jsx)(b,{className:c})]"#;
        let out = insert_nav_links(sample, r#""marketplace","#);
        assert!(out.contains("Spicetify._renderNavLinks"));
    }
}
