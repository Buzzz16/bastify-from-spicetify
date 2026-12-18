use aho_corasick::{AhoCorasick, AhoCorasickBuilder, MatchKind};
use anyhow::{bail, Result};
use regex::Regex;
use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::process::Command;
use std::sync::OnceLock;

const BUNDLED_CSS_MAP: &str = include_str!("../../assets/css-map.json");
const REMOTE_CSS_MAP_URL: &str =
    "https://raw.githubusercontent.com/spicetify/cli/main/css-map.json";

pub struct CssMapper {
    map: HashMap<String, String>,
    js_ac: AhoCorasick,
    js_replacements: Vec<String>,
    css_ac: AhoCorasick,
    css_replacements: Vec<String>,
}

impl CssMapper {
    /// Loads `css-map.json`, optionally refreshing from upstream using ETag caching.
    pub fn load(
        cache_dir: &Path,
        enable_remote: bool,
        previous_etag: Option<&str>,
    ) -> Result<(Self, Option<String>)> {
        let cached_file = cache_dir.join("css-map.json");
        let mut new_etag = previous_etag.map(|s| s.to_string());

        let json_str = if enable_remote {
            match fetch_remote_with_etag(previous_etag) {
                Ok(RemoteFetch::Updated { body, etag }) => {
                    let _ = fs::create_dir_all(cache_dir);
                    let _ = fs::write(&cached_file, &body);
                    if etag.is_some() {
                        new_etag = etag;
                    }
                    body
                }
                Ok(RemoteFetch::NotModified) => {
                    fs::read_to_string(&cached_file).unwrap_or_else(|_| BUNDLED_CSS_MAP.to_string())
                }
                Err(_) => {
                    fs::read_to_string(&cached_file).unwrap_or_else(|_| BUNDLED_CSS_MAP.to_string())
                }
            }
        } else {
            fs::read_to_string(&cached_file).unwrap_or_else(|_| BUNDLED_CSS_MAP.to_string())
        };

        let map: HashMap<String, String> = serde_json::from_str(&json_str)
            .or_else(|_| serde_json::from_str(BUNDLED_CSS_MAP))?;

        Ok((Self::from_map(map)?, new_etag))
    }

    pub fn from_map(map: HashMap<String, String>) -> Result<Self> {
        let mut js_patterns = Vec::with_capacity(map.len() * 2);
        let mut js_replacements = Vec::with_capacity(map.len() * 2);
        let mut css_patterns = Vec::with_capacity(map.len());
        let mut css_replacements = Vec::with_capacity(map.len());

        for (k, v) in &map {
            // `k:` -> `"v":` (must be matched longest-first so bare object keys become valid quoted keys)
            js_patterns.push(format!("{k}:"));
            js_replacements.push(format!("\"{v}\":"));

            js_patterns.push(k.clone());
            js_replacements.push(v.clone());

            css_patterns.push(k.clone());
            css_replacements.push(v.clone());
        }

        let js_ac = AhoCorasickBuilder::new()
            .match_kind(MatchKind::LeftmostLongest)
            .build(&js_patterns)?;

        let css_ac = AhoCorasickBuilder::new()
            .match_kind(MatchKind::LeftmostLongest)
            .build(&css_patterns)?;

        Ok(Self {
            map,
            js_ac,
            js_replacements,
            css_ac,
            css_replacements,
        })
    }

    pub fn replace_js(&self, input: &str) -> String {
        static BARE_KEY_SPACE_RE: OnceLock<Regex> = OnceLock::new();
        let re = BARE_KEY_SPACE_RE
            .get_or_init(|| Regex::new(r"\b[a-zA-Z0-9_]{16,21}[ \t]+:").unwrap());

        let stage1 = re.replace_all(input, |caps: &regex::Captures| {
            let m = &caps[0];
            let key = m[..m.len() - 1].trim_end_matches([' ', '\t']);
            if let Some(v) = self.map.get(key) {
                format!("\"{v}\":")
            } else {
                m.to_string()
            }
        });

        self.js_ac.replace_all(&stage1, &self.js_replacements)
    }

    pub fn replace_css(&self, input: &str) -> String {
        self.css_ac.replace_all(input, &self.css_replacements)
    }

    pub fn len(&self) -> usize {
        self.map.len()
    }
}

enum RemoteFetch {
    Updated { body: String, etag: Option<String> },
    NotModified,
}

fn fetch_remote_with_etag(previous_etag: Option<&str>) -> Result<RemoteFetch> {
    let mut cmd = Command::new("curl.exe");
    cmd.args(["-sS", "-i", "--max-time", "5", REMOTE_CSS_MAP_URL]);
    if let Some(etag) = previous_etag {
        if !etag.is_empty() {
            cmd.args(["-H", &format!("If-None-Match: {etag}")]);
        }
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = cmd.output()?;
    if !output.status.success() {
        bail!("curl failed with status {}", output.status);
    }
    let text = String::from_utf8_lossy(&output.stdout);
    let (headers, body) = text
        .split_once("\r\n\r\n")
        .or_else(|| text.split_once("\n\n"))
        .ok_or_else(|| anyhow::anyhow!("Malformed HTTP response from curl"))?;

    let status_line = headers.lines().next().unwrap_or("");
    if status_line.contains(" 304 ") {
        return Ok(RemoteFetch::NotModified);
    }
    if !status_line.contains(" 200 ") {
        bail!("Unexpected HTTP status: {status_line}");
    }

    let etag = headers.lines().find_map(|line| {
        let (k, v) = line.split_once(':')?;
        if k.trim().eq_ignore_ascii_case("etag") {
            Some(v.trim().to_string())
        } else {
            None
        }
    });

    Ok(RemoteFetch::Updated {
        body: body.to_string(),
        etag,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_css_mapper_js_and_css() {
        let mut map = HashMap::new();
        map.insert("AbCdEfGhIjKlMnOpQr".to_string(), "main-card-card".to_string());
        let mapper = CssMapper::from_map(map).unwrap();

        let js = r#"const x = {AbCdEfGhIjKlMnOpQr:1, AbCdEfGhIjKlMnOpQr :2, cls:"AbCdEfGhIjKlMnOpQr"};"#;
        let out_js = mapper.replace_js(js);
        assert!(out_js.contains(r#""main-card-card":1"#));
        assert!(out_js.contains(r#""main-card-card":2"#));
        assert!(out_js.contains(r#"cls:"main-card-card""#));

        let css = ".AbCdEfGhIjKlMnOpQr{color:red}";
        assert_eq!(mapper.replace_css(css), ".main-card-card{color:red}");
    }
}
