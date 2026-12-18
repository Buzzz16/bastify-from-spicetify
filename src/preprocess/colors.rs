use regex::{Captures, Regex};
use std::sync::OnceLock;

fn hex_color_var(hex: &str) -> Option<&'static str> {
    match hex {
        "#181818" | "#212121" => Some("var(--spice-player)"),
        "#282828" => Some("var(--spice-card)"),
        "#242424" | "#1f1f1f" => Some("var(--spice-main-elevated)"),
        "#121212" => Some("var(--spice-main)"),
        "#1a1a1a" => Some("var(--spice-highlight)"),
        "#2a2a2a" => Some("var(--spice-highlight-elevated)"),
        "#000" | "#000000" => Some("var(--spice-sidebar)"),
        "#b3b3b3" | "#a7a7a7" => Some("var(--spice-subtext)"),
        "#1db954" | "#1877f2" => Some("var(--spice-button)"),
        "#1ed760" | "#1fdf64" | "#169c46" => Some("var(--spice-button-active)"),
        "#535353" => Some("var(--spice-button-disabled)"),
        "#333" | "#333333" => Some("var(--spice-tab-active)"),
        "#7f7f7f" => Some("var(--spice-misc)"),
        "#4687d6" | "#2e77d0" => Some("var(--spice-notification)"),
        "#e22134" | "#cd1a2b" => Some("var(--spice-notification-error)"),
        _ => None,
    }
}

fn format_alpha(val: f64) -> String {
    let s = format!("{val:.4}");
    s.trim_end_matches('0').trim_end_matches('.').to_string()
}

/// Replaces hardcoded Spotify hex/rgba/hsla colors in CSS with `--spice-*` variables.
pub fn replace_css_colors(input: &str) -> String {
    static HEX_RE: OnceLock<Regex> = OnceLock::new();
    static HEX8_WHITE_RE: OnceLock<Regex> = OnceLock::new();
    static HEX4_WHITE_RE: OnceLock<Regex> = OnceLock::new();
    static WHITE_RE: OnceLock<Regex> = OnceLock::new();
    static RGBA_WHITE_RE: OnceLock<Regex> = OnceLock::new();
    static RGBA_MAIN_RE: OnceLock<Regex> = OnceLock::new();
    static RGBA_CARD_RE: OnceLock<Regex> = OnceLock::new();
    static RGBA_SHADOW_RE: OnceLock<Regex> = OnceLock::new();
    static HSLA_TEXT_RE: OnceLock<Regex> = OnceLock::new();
    static HSLA_SELECTED_RE: OnceLock<Regex> = OnceLock::new();

    let hex_re = HEX_RE.get_or_init(|| {
        Regex::new(r"#(181818|212121|282828|242424|1f1f1f|121212|1a1a1a|2a2a2a|000000|000|b3b3b3|a7a7a7|1db954|1877f2|1ed760|1fdf64|169c46|535353|333333|333|7f7f7f|4687d6|2e77d0|e22134|cd1a2b)\b").unwrap()
    });
    let hex8_re =
        HEX8_WHITE_RE.get_or_init(|| Regex::new(r"(?i)#ffffff([0-9a-f]{2})\b").unwrap());
    let hex4_re = HEX4_WHITE_RE.get_or_init(|| Regex::new(r"(?i)#fff([0-9a-f])\b").unwrap());
    let white_re = WHITE_RE.get_or_init(|| Regex::new(r"(white;|#fff|#ffffff|#f8f8f8)\b").unwrap());
    let rgba_white_re = RGBA_WHITE_RE
        .get_or_init(|| Regex::new(r"(?i)rgba\(\s*255\s*,\s*255\s*,\s*255\s*,").unwrap());
    let rgba_main_re =
        RGBA_MAIN_RE.get_or_init(|| Regex::new(r"rgba\(18,18,18,([\d\.]+)\)").unwrap());
    let rgba_card_re =
        RGBA_CARD_RE.get_or_init(|| Regex::new(r"rgba\(40,40,40,([\d\.]+)\)").unwrap());
    let rgba_shadow_re =
        RGBA_SHADOW_RE.get_or_init(|| Regex::new(r"rgba\(0,0,0,([\d\.]+)\)").unwrap());
    let hsla_text_re =
        HSLA_TEXT_RE.get_or_init(|| Regex::new(r"hsla\(0,0%,100%,\.9\)").unwrap());
    let hsla_selected_re =
        HSLA_SELECTED_RE.get_or_init(|| Regex::new(r"hsla\(0,0%,100%,([\d\.]+)\)").unwrap());

    let out = hex_re.replace_all(input, |c: &Captures| {
        hex_color_var(&c[0]).unwrap_or(&c[0]).to_string()
    });
    let out = hex8_re.replace_all(&out, |c: &Captures| {
        if let Ok(a) = u8::from_str_radix(&c[1], 16) {
            format!("rgba(var(--spice-rgb-text),{})", format_alpha(a as f64 / 255.0))
        } else {
            c[0].to_string()
        }
    });
    let out = hex4_re.replace_all(&out, |c: &Captures| {
        if let Ok(a) = u8::from_str_radix(&c[1], 16) {
            format!("rgba(var(--spice-rgb-text),{})", format_alpha(a as f64 / 15.0))
        } else {
            c[0].to_string()
        }
    });
    let out = white_re.replace_all(&out, "var(--spice-text)");
    let out = rgba_white_re.replace_all(&out, "rgba(var(--spice-rgb-text),");
    let out = rgba_main_re.replace_all(&out, "rgba(var(--spice-main),$1)");
    let out = rgba_card_re.replace_all(&out, "rgba(var(--spice-card),$1)");
    let out = rgba_shadow_re.replace_all(&out, "rgba(var(--spice-rgb-shadow),$1)");
    let out = hsla_text_re.replace_all(&out, "rgba(var(--spice-rgb-text),.9)");
    let out = hsla_selected_re.replace_all(&out, "rgba(var(--spice-rgb-selected-row),$1)");
    out.into_owned()
}

/// Replaces hardcoded color string literals inside JS bundles.
pub fn replace_js_colors(input: &str) -> String {
    input
        .replace(
            "\"#1db954\"",
            " getComputedStyle(document.body).getPropertyValue(\"--spice-button\").trim()",
        )
        .replace(
            "\"#b3b3b3\"",
            " getComputedStyle(document.body).getPropertyValue(\"--spice-subtext\").trim()",
        )
        .replace(
            "\"#ffffff\"",
            " getComputedStyle(document.body).getPropertyValue(\"--spice-text\").trim()",
        )
        .replace("color:\"white\"", "color:\"var(--spice-text)\"")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_css_color_replacement() {
        let css = "body{background:#121212;color:#b3b3b3;box-shadow:0 4px rgba(0,0,0,.5)}";
        let out = replace_css_colors(css);
        assert!(out.contains("background:var(--spice-main)"));
        assert!(out.contains("color:var(--spice-subtext)"));
        assert!(out.contains("rgba(var(--spice-rgb-shadow),.5)"));
    }
}
