use regex::Regex;
use std::sync::OnceLock;

/// Strips Right-To-Left (`[dir=rtl]`, `[lang=ar]`) CSS rules to shrink Spotify's CSS bundles.
pub fn remove_rtl(input: &str) -> String {
    static PATTERNS: OnceLock<Vec<(Regex, &'static str)>> = OnceLock::new();
    let patterns = PATTERNS.get_or_init(|| {
        vec![
            (Regex::new(r"\}\[dir=ltr\]\s?").unwrap(), "} "),
            (Regex::new(r"html\[dir=ltr\]").unwrap(), "html"),
            (Regex::new(r",\s?\[dir=rtl\].+?(\{.+?\})").unwrap(), "$1"),
            (Regex::new(r"[\w\-\.]+\[dir=rtl\].+?\{.+?\}").unwrap(), ""),
            (Regex::new(r"\}\[lang=ar\].+?\{.+?\}").unwrap(), "}"),
            (Regex::new(r"\}\[dir=rtl\].+?\{.+?\}").unwrap(), "}"),
            (Regex::new(r"\}html\[dir=rtl\].+?\{.+?\}").unwrap(), "}"),
            (Regex::new(r"\}html\[lang=ar\].+?\{.+?\}").unwrap(), "}"),
            (Regex::new(r"\[lang=ar\].+?\{.+?\}").unwrap(), ""),
            (Regex::new(r"html\[dir=rtl\].+?\{.+?\}").unwrap(), ""),
            (Regex::new(r"html\[lang=ar\].+?\{.+?\}").unwrap(), ""),
            (Regex::new(r"\[dir=rtl\][^)]+?\{.+?\}").unwrap(), ""),
        ]
    });

    let mut out = input.to_string();
    for (re, repl) in patterns {
        out = re.replace_all(&out, *repl).into_owned();
    }
    out
}
