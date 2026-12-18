use anyhow::Result;
use serde::Serialize;
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

use crate::backup::copy_dir_recursive;
use crate::config::{Config, PerformancePreset};

pub const BASE_COLORS: &[(&str, &str)] = &[
    ("text", "ffffff"),
    ("subtext", "b3b3b3"),
    ("main", "121212"),
    ("main-elevated", "242424"),
    ("highlight", "1a1a1a"),
    ("highlight-elevated", "2a2a2a"),
    ("sidebar", "000000"),
    ("player", "181818"),
    ("card", "282828"),
    ("shadow", "000000"),
    ("selected-row", "ffffff"),
    ("button", "1db954"),
    ("button-active", "1ed760"),
    ("button-disabled", "535353"),
    ("tab-active", "333333"),
    ("notification", "4687d6"),
    ("notification-error", "e22134"),
    ("misc", "7f7f7f"),
];

/// Lightweight CSS injected automatically when `performance.preset == "lite"`.
pub const LITE_MODE_CSS: &str = r#"
/* === Bastify Lite Performance Mode === */
*, *::before, *::after {
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    transition-duration: 0.05s !important;
}
/* Hide heavy promotional banners & upgrade upsells */
button[aria-label*="Upgrade"],
a[href*="/premium"],
.main-topBar-UpgradeButton,
[data-testid="upgrade-button"] {
    display: none !important;
}
/* Disable looping video canvas in Now Playing view */
video.canvasVideo,
[data-testid="canvas-video"] {
    display: none !important;
}
"#;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct RgbColor {
    pub r: u8,
    pub g: u8,
    pub b: u8,
}

impl RgbColor {
    pub fn parse(raw_in: &str) -> Self {
        let mut raw = raw_in.trim().to_string();

        // Support ${ENV_VAR} expansion
        if raw.starts_with("${") && raw.ends_with('}') && raw.len() > 3 {
            let key = &raw[2..raw.len() - 1];
            if let Ok(val) = std::env::var(key) {
                raw = val;
            }
        }

        if raw.contains(',') {
            let parts: Vec<u8> = raw
                .split(',')
                .take(3)
                .map(|p| p.trim().parse::<i32>().unwrap_or(255).clamp(0, 255) as u8)
                .collect();
            return Self {
                r: parts.first().copied().unwrap_or(255),
                g: parts.get(1).copied().unwrap_or(255),
                b: parts.get(2).copied().unwrap_or(255),
            };
        }

        let hex_chars: String = raw
            .chars()
            .filter(|c| c.is_ascii_hexdigit())
            .collect();

        let expanded = if hex_chars.len() == 3 {
            let b = hex_chars.as_bytes();
            format!(
                "{}{}{}{}{}{}",
                b[0] as char, b[0] as char, b[1] as char, b[1] as char, b[2] as char, b[2] as char
            )
        } else {
            format!("{hex_chars}ffffff")
        };

        let r = u8::from_str_radix(&expanded[0..2], 16).unwrap_or(255);
        let g = u8::from_str_radix(&expanded[2..4], 16).unwrap_or(255);
        let b = u8::from_str_radix(&expanded[4..6], 16).unwrap_or(255);
        Self { r, g, b }
    }

    pub fn hex(self) -> String {
        format!("{:02x}{:02x}{:02x}", self.r, self.g, self.b)
    }

    pub fn rgb(self) -> String {
        format!("{},{},{}", self.r, self.g, self.b)
    }
}

/// Parses a Spicetify `color.ini` file into `scheme_name -> (key -> value)`.
pub fn parse_color_ini(content: &str) -> BTreeMap<String, BTreeMap<String, String>> {
    let mut schemes: BTreeMap<String, BTreeMap<String, String>> = BTreeMap::new();
    let mut current_section = String::new();

    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with(';') || line.starts_with('#') {
            continue;
        }
        if line.starts_with('[') && line.ends_with(']') && line.len() > 2 {
            current_section = line[1..line.len() - 1].trim().to_string();
            schemes.entry(current_section.clone()).or_default();
            continue;
        }
        if let Some((k, v)) = line.split_once('=') {
            let key = k.trim().to_string();
            // Strip inline comments starting with ';'
            let val = v
                .split(';')
                .next()
                .unwrap_or("")
                .trim()
                .trim_matches('"')
                .to_string();
            if !key.is_empty() && !current_section.is_empty() {
                schemes
                    .entry(current_section.clone())
                    .or_default()
                    .insert(key, val);
            }
        }
    }

    schemes
}

pub fn build_colors_css(scheme: Option<&BTreeMap<String, String>>) -> String {
    let mut merged: BTreeMap<String, String> = BASE_COLORS
        .iter()
        .map(|(k, v)| ((*k).to_string(), (*v).to_string()))
        .collect();

    if let Some(map) = scheme {
        for (k, v) in map {
            if !v.trim().is_empty() {
                merged.insert(k.clone(), v.clone());
            }
        }
    }

    let mut hex_vars = String::new();
    let mut rgb_vars = String::new();
    for (k, v) in &merged {
        let c = RgbColor::parse(v);
        hex_vars.push_str(&format!("    --spice-{k}: #{};\n", c.hex()));
        rgb_vars.push_str(&format!("    --spice-rgb-{k}: {};\n", c.rgb()));
    }

    format!(":root {{\n{hex_vars}\n{rgb_vars}}}\n")
}

#[derive(Serialize)]
struct SpicetifyConfigJson {
    theme_name: String,
    scheme_name: String,
    schemes: BTreeMap<String, BTreeMap<String, String>>,
}

pub fn resolve_theme_dir(cfg: &Config) -> Option<PathBuf> {
    let name = cfg.theme.current_theme.trim();
    if name.is_empty() {
        return None;
    }
    let dir = cfg.themes_dir().join(name);
    if dir.exists() {
        Some(dir)
    } else {
        None
    }
}

/// Applies theme styles (`colors.css`, `user.css`, `spicetify-config.json`), `theme.js`, and `assets/`.
/// Returns `true` if `theme.js` was injected.
pub fn apply_theme(cfg: &Config, apps_dir: &Path) -> Result<bool> {
    let xpui_dir = apps_dir.join("xpui");
    fs::create_dir_all(&xpui_dir)?;

    let theme_dir = resolve_theme_dir(cfg);
    let schemes = theme_dir
        .as_ref()
        .and_then(|d| fs::read_to_string(d.join("color.ini")).ok())
        .map(|s| parse_color_ini(&s))
        .unwrap_or_default();

    let active_scheme_name = if !cfg.theme.color_scheme.trim().is_empty() {
        cfg.theme.color_scheme.trim().to_string()
    } else {
        schemes.keys().next().cloned().unwrap_or_default()
    };

    let active_scheme = schemes.get(&active_scheme_name);
    let colors_css = build_colors_css(active_scheme);
    fs::write(xpui_dir.join("colors.css"), colors_css)?;

    let mut user_css = String::new();
    if cfg.theme.inject_css {
        if let Some(dir) = &theme_dir {
            let css_path = dir.join("user.css");
            if css_path.exists() {
                user_css.push_str(&fs::read_to_string(&css_path)?);
            }
        }
    }
    if cfg.performance.preset == PerformancePreset::Lite {
        user_css.push('\n');
        user_css.push_str(LITE_MODE_CSS);
    }
    fs::write(xpui_dir.join("user.css"), user_css)?;

    // Write spicetify-config.json for theme/extension runtime compatibility
    let cfg_json = SpicetifyConfigJson {
        theme_name: cfg.theme.current_theme.clone(),
        scheme_name: active_scheme_name,
        schemes,
    };
    fs::write(
        xpui_dir.join("spicetify-config.json"),
        serde_json::to_string_pretty(&cfg_json)?,
    )?;

    // Theme JS
    let mut injected_theme_js = false;
    let ext_dir = xpui_dir.join("extensions");
    fs::create_dir_all(&ext_dir)?;
    let dest_theme_js = ext_dir.join("theme.js");

    if cfg.theme.inject_theme_js {
        if let Some(dir) = &theme_dir {
            let src_js = dir.join("theme.js");
            if src_js.exists() {
                fs::copy(&src_js, &dest_theme_js)?;
                injected_theme_js = true;
            }
        }
    }
    if !injected_theme_js && dest_theme_js.exists() {
        let _ = fs::remove_file(&dest_theme_js);
    }

    // Theme assets
    if cfg.theme.overwrite_assets {
        if let Some(dir) = &theme_dir {
            let assets_src = dir.join("assets");
            if assets_src.exists() {
                copy_dir_recursive(&assets_src, &xpui_dir, None)?;
            }
        }
    }

    Ok(injected_theme_js)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_rgb_color_parsing() {
        let c1 = RgbColor::parse("#1db954");
        assert_eq!(c1.hex(), "1db954");
        assert_eq!(c1.rgb(), "29,185,84");

        let c2 = RgbColor::parse("#0f0");
        assert_eq!(c2.hex(), "00ff00");

        let c3 = RgbColor::parse("18, 18, 18");
        assert_eq!(c3.hex(), "121212");
    }

    #[test]
    fn test_parse_color_ini_and_css() {
        let ini = r#"
[Dark]
text = FFFFFF ; main text
main = 0a0a0a
button = 1db954
"#;
        let schemes = parse_color_ini(ini);
        let dark = schemes.get("Dark").unwrap();
        assert_eq!(dark.get("text").unwrap(), "FFFFFF");
        assert_eq!(dark.get("main").unwrap(), "0a0a0a");

        let css = build_colors_css(Some(dark));
        assert!(css.contains("--spice-main: #0a0a0a;"));
        assert!(css.contains("--spice-rgb-main: 10,10,10;"));
    }
}
