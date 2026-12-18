pub mod colors;
pub mod css_map;
pub mod js_hooks;
pub mod rtl;
pub mod v8_snapshot;

use anyhow::Result;
use rayon::prelude::*;
use regex::Regex;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;
use std::time::Instant;

use crate::backup::walk_files;
use crate::config::PreprocessConfig;
use crate::spotify::SpotifyVersion;
use css_map::CssMapper;
use js_hooks::{HookDiagnostics, HookSummary};

const COMPAT_XPUI_CSS: &str = r#"
:where(.spicetify-topbar-button){align-items:center;display:flex}
.spicetify-topbar-button>button{align-items:center;display:flex;height:32px;justify-content:center;padding:0;width:32px}
:where(.main-addButton-button){align-items:center;background:transparent;border:0;color:rgba(var(--spice-rgb-text),.7);display:flex;height:32px;justify-content:center;padding:0;width:32px}
:where(.main-addButton-button):focus,:where(.main-addButton-button):hover{color:var(--spice-text)}
.main-addButton-button.main-addButton-active{color:var(--spice-button)}
.main-addButton-button.main-addButton-active:focus,.main-addButton-button.main-addButton-active:hover{color:var(--spice-button-active)}
.main-addButton-button.main-addButton-disabled{opacity:.4}
:where(.main-gridContainer-gridContainer){display:grid;grid-gap:var(--grid-gap);grid-auto-rows:min-content;grid-template-columns:repeat(auto-fill,minmax(var(--min-column-width),1fr))}
.main-gridContainer-fixedWidth{grid-template-columns:repeat(auto-fill,var(--column-width));width:calc((var(--column-count) - 1) * var(--grid-gap) + var(--column-count) * var(--column-width))}
.main-gridContainer-gridContainer.main-gridContainer-fixedWidth{grid-template-columns:repeat(auto-fill,var(--column-width,minmax(var(--min-column-width),1fr)))}
"#;

#[derive(Debug, Clone)]
pub struct PreprocessReport {
    pub files_patched: usize,
    pub v8_snapshot_extracted: bool,
    pub css_map_entries: usize,
    pub new_css_map_etag: Option<String>,
    pub elapsed_ms: u128,
    pub hooks: HookSummary,
}

/// Runs the full parallel preprocessing pipeline on `raw_dir/xpui`.
pub fn run_preprocess(
    spotify_base_dir: &Path,
    raw_dir: &Path,
    cache_dir: &Path,
    cfg: &PreprocessConfig,
    spotify_ver: SpotifyVersion,
    previous_etag: Option<&str>,
) -> Result<PreprocessReport> {
    let start = Instant::now();
    let xpui_dir = raw_dir.join("xpui");

    let (css_mapper, new_etag) = CssMapper::load(cache_dir, cfg.remote_css_map, previous_etag)?;

    // Extract __webpack_modules__ from v8_context_snapshot*.bin (Spotify 1.2.64+)
    let v8_extracted = v8_snapshot::extract_v8_snapshot(spotify_base_dir, &xpui_dir).unwrap_or(false);

    let files: Vec<PathBuf> = walk_files(&xpui_dir)
        .into_iter()
        .filter(|p| {
            p.extension()
                .and_then(|e| e.to_str())
                .is_some_and(|ext| matches!(ext, "js" | "css" | "html"))
        })
        .collect();

    let diag = HookDiagnostics::default();

    files.par_iter().try_for_each(|path| -> Result<()> {
        let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
        let file_name = path.file_name().and_then(|n| n.to_str()).unwrap_or("");
        let content = fs::read_to_string(path)?;

        let patched = match ext {
            "js" => patch_js_file(&content, file_name, cfg, spotify_ver, &css_mapper, &diag),
            "css" => patch_css_file(&content, file_name, cfg, &css_mapper),
            "html" => patch_html_file(&content, cfg),
            _ => content,
        };

        fs::write(path, patched)?;
        Ok(())
    })?;

    Ok(PreprocessReport {
        files_patched: files.len(),
        v8_snapshot_extracted: v8_extracted,
        css_map_entries: css_mapper.len(),
        new_css_map_etag: new_etag,
        elapsed_ms: start.elapsed().as_millis(),
        hooks: diag.summary(),
    })
}

/// Replaces hardcoded colors with `--spice-*` variables across all `.css` files in `themed_dir/xpui`.
pub fn run_css_color_preprocess(themed_dir: &Path) -> Result<usize> {
    let xpui_dir = themed_dir.join("xpui");
    let css_files: Vec<PathBuf> = walk_files(&xpui_dir)
        .into_iter()
        .filter(|p| {
            let name = p.file_name().and_then(|n| n.to_str()).unwrap_or("");
            name.ends_with(".css") && !name.starts_with("pip-mini-player")
        })
        .collect();

    css_files.par_iter().try_for_each(|path| -> Result<()> {
        let content = fs::read_to_string(path)?;
        let patched = colors::replace_css_colors(&content);
        fs::write(path, patched)?;
        Ok(())
    })?;

    Ok(css_files.len())
}

fn patch_js_file(
    input: &str,
    file_name: &str,
    cfg: &PreprocessConfig,
    spotify_ver: SpotifyVersion,
    css_mapper: &CssMapper,
    diag: &HookDiagnostics,
) -> String {
    let mut content = input.to_string();

    if cfg.disable_sentry && (file_name == "xpui.js" || file_name == "xpui-snapshot.js") {
        content = js_hooks::disable_sentry(&content);
    }

    if cfg.disable_ui_logging {
        content = js_hooks::disable_logging(&content);
    }

    if cfg.expose_apis {
        match file_name {
            "xpui-modules.js" | "xpui-snapshot.js" => {
                content = js_hooks::expose_apis_main(&content, diag);
                content = js_hooks::expose_apis_vendor(&content, diag);
            }
            "xpui.js" => {
                content = js_hooks::expose_apis_main(&content, diag);
                if spotify_ver.at_least(1, 2, 57) || spotify_ver.major == 0 {
                    content = js_hooks::expose_apis_vendor(&content, diag);
                }
            }
            "vendor~xpui.js" => {
                content = js_hooks::expose_apis_vendor(&content, diag);
            }
            _ => {}
        }

        content = js_hooks::additional_patches(&content, diag);
    }

    if matches!(
        file_name,
        "dwp-top-bar.js" | "dwp-now-playing-bar.js" | "dwp-home-chips-row.js"
    ) {
        content = content.replacen("e.state.cinemaState", "e.state?.cinemaState", 1);
    }

    content = css_mapper.replace_js(&content);
    content = colors::replace_js_colors(&content);
    content
}

fn patch_css_file(
    input: &str,
    file_name: &str,
    cfg: &PreprocessConfig,
    css_mapper: &CssMapper,
) -> String {
    let mut content = css_mapper.replace_css(input);
    if cfg.remove_rtl_rule {
        content = rtl::remove_rtl(&content);
    }
    if file_name == "xpui.css" || file_name == "xpui-snapshot.css" {
        content.push_str(COMPAT_XPUI_CSS);
    }
    content
}

fn patch_html_file(input: &str, cfg: &PreprocessConfig) -> String {
    static BODY_RE: OnceLock<Regex> = OnceLock::new();
    let re = BODY_RE.get_or_init(|| Regex::new(r#"<body(\sclass="[^"]*")?>"#).unwrap());

    let mut tags = String::from(
        "<link rel='stylesheet' class='userCSS' href='colors.css'>\n\
         <link rel='stylesheet' class='userCSS' href='user.css'>\n",
    );
    if cfg.expose_apis {
        tags.push_str("<script src='helper/spicetifyWrapper.js'></script>\n");
        tags.push_str("<!-- spicetify helpers -->\n");
    }

    re.replace_all(input, |caps: &regex::Captures| {
        format!("{}\n{}", &caps[0], tags)
    })
    .into_owned()
}
