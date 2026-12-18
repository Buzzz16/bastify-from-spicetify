use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

pub const BASTIFY_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "lowercase")]
pub enum PerformancePreset {
    Default,
    #[default]
    Balanced,
    Lite,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PathsConfig {
    pub spotify_path: String,
    pub prefs_path: String,
    pub data_dir: String,
}

impl Default for PathsConfig {
    fn default() -> Self {
        Self {
            spotify_path: String::new(),
            prefs_path: String::new(),
            data_dir: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct ThemeConfig {
    pub current_theme: String,
    pub color_scheme: String,
    pub inject_css: bool,
    pub inject_theme_js: bool,
    pub replace_colors: bool,
    pub overwrite_assets: bool,
}

impl Default for ThemeConfig {
    fn default() -> Self {
        Self {
            current_theme: String::new(),
            color_scheme: String::new(),
            inject_css: true,
            inject_theme_js: true,
            replace_colors: true,
            overwrite_assets: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PreprocessConfig {
    pub disable_sentry: bool,
    pub disable_ui_logging: bool,
    pub remove_rtl_rule: bool,
    pub expose_apis: bool,
    pub remote_css_map: bool,
}

impl Default for PreprocessConfig {
    fn default() -> Self {
        Self {
            disable_sentry: true,
            disable_ui_logging: true,
            remove_rtl_rule: true,
            expose_apis: true,
            remote_css_map: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct FeaturesConfig {
    pub extensions: Vec<String>,
    pub custom_apps: Vec<String>,
    pub sidebar_config: bool,
    pub home_config: bool,
    pub experimental_features: bool,
}

impl Default for FeaturesConfig {
    fn default() -> Self {
        Self {
            extensions: Vec::new(),
            custom_apps: Vec::new(),
            sidebar_config: false,
            home_config: false,
            experimental_features: false,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct PerformanceConfig {
    pub preset: PerformancePreset,
    pub max_cache_mb: u64,
    pub disable_gpu: bool,
    pub extra_cef_flags: Vec<String>,
}

impl Default for PerformanceConfig {
    fn default() -> Self {
        Self {
            preset: PerformancePreset::Balanced,
            max_cache_mb: 1024,
            disable_gpu: false,
            extra_cef_flags: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct LauncherConfig {
    pub toast_on_heal: bool,
    pub css_only_fallback: bool,
}

impl Default for LauncherConfig {
    fn default() -> Self {
        Self {
            toast_on_heal: true,
            css_only_fallback: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct UiConfig {
    pub clean_topbar: bool,
    pub profile_menu_bastify: bool,
}

impl Default for UiConfig {
    fn default() -> Self {
        Self {
            clean_topbar: true,
            profile_menu_bastify: true,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(default)]
pub struct Config {
    pub paths: PathsConfig,
    pub theme: ThemeConfig,
    pub preprocess: PreprocessConfig,
    pub features: FeaturesConfig,
    pub performance: PerformanceConfig,
    pub launcher: LauncherConfig,
    pub ui: UiConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct State {
    pub spotify_version: String,
    pub bastify_version: String,
    pub xpui_spa_hash: String,
    pub css_map_etag: String,
    pub last_patched_at: String,
    pub patch_mode: String,
}

impl Config {
    pub fn default_config_path() -> PathBuf {
        if let Ok(env_path) = std::env::var("BASTIFY_CONFIG") {
            if !env_path.trim().is_empty() {
                return PathBuf::from(env_path);
            }
        }
        Self::default_data_dir().join("bastify.toml")
    }

    pub fn default_data_dir() -> PathBuf {
        if let Ok(appdata) = std::env::var("APPDATA") {
            return PathBuf::from(appdata).join("bastify");
        }
        if let Ok(home) = std::env::var("USERPROFILE") {
            return PathBuf::from(home).join(".bastify");
        }
        PathBuf::from(".bastify")
    }

    pub fn load(path: &Path) -> Result<Self> {
        if !path.exists() {
            return Ok(Self::default());
        }
        let raw = fs::read_to_string(path)
            .with_context(|| format!("Failed to read config file: {}", path.display()))?;
        let cfg: Config = toml::from_str(&raw)
            .with_context(|| format!("Failed to parse TOML config: {}", path.display()))?;
        Ok(cfg)
    }

    pub fn save(&self, path: &Path) -> Result<()> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        let content = toml::to_string_pretty(self)?;
        fs::write(path, content)
            .with_context(|| format!("Failed to write config file: {}", path.display()))?;
        Ok(())
    }

    pub fn data_dir(&self) -> PathBuf {
        if !self.paths.data_dir.trim().is_empty() {
            PathBuf::from(&self.paths.data_dir)
        } else {
            Self::default_data_dir()
        }
    }

    pub fn backup_dir(&self) -> PathBuf {
        self.data_dir().join("Backup")
    }

    pub fn raw_dir(&self) -> PathBuf {
        self.data_dir().join("Extracted").join("Raw")
    }

    pub fn themed_dir(&self) -> PathBuf {
        self.data_dir().join("Extracted").join("Themed")
    }

    pub fn themes_dir(&self) -> PathBuf {
        self.data_dir().join("Themes")
    }

    pub fn extensions_dir(&self) -> PathBuf {
        self.data_dir().join("Extensions")
    }

    pub fn custom_apps_dir(&self) -> PathBuf {
        self.data_dir().join("CustomApps")
    }

    pub fn cache_dir(&self) -> PathBuf {
        self.data_dir().join("Cache")
    }

    pub fn state_path(&self) -> PathBuf {
        self.data_dir().join("state.json")
    }

    pub fn log_path(&self) -> PathBuf {
        self.data_dir().join("bastify.log")
    }

    pub fn ensure_dirs(&self) -> Result<()> {
        for dir in [
            self.data_dir(),
            self.backup_dir(),
            self.raw_dir(),
            self.themed_dir(),
            self.themes_dir(),
            self.extensions_dir(),
            self.custom_apps_dir(),
            self.cache_dir(),
        ] {
            fs::create_dir_all(&dir)
                .with_context(|| format!("Failed to create directory: {}", dir.display()))?;
        }
        Ok(())
    }

    /// Build CEF launch arguments based on `[performance]` preset and user overrides.
    pub fn cef_launch_args(&self) -> Vec<String> {
        let mut args = Vec::new();
        match self.performance.preset {
            PerformancePreset::Default => {}
            PerformancePreset::Balanced => {
                args.push("--js-flags=--max-old-space-size=384".into());
                args.push("--disable-background-networking".into());
                args.push("--disable-component-update".into());
                args.push("--disable-speech-api".into());
            }
            PerformancePreset::Lite => {
                args.push("--js-flags=--max-old-space-size=256".into());
                args.push("--renderer-process-limit=2".into());
                args.push("--disable-background-networking".into());
                args.push("--disable-component-update".into());
                args.push("--disable-speech-api".into());
            }
        }
        if self.performance.disable_gpu {
            args.push("--disable-gpu".into());
        }
        for flag in &self.performance.extra_cef_flags {
            if !flag.trim().is_empty() {
                args.push(flag.clone());
            }
        }
        args
    }
}

impl State {
    pub fn load(path: &Path) -> Self {
        fs::read_to_string(path)
            .ok()
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default()
    }

    pub fn save(&self, path: &Path) -> Result<()> {
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent)?;
        }
        let json = serde_json::to_string_pretty(self)?;
        fs::write(path, json)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_default_config_roundtrip() {
        let cfg = Config::default();
        let serialized = toml::to_string_pretty(&cfg).unwrap();
        let parsed: Config = toml::from_str(&serialized).unwrap();
        assert_eq!(parsed.performance.preset, PerformancePreset::Balanced);
        assert!(parsed.preprocess.expose_apis);
        assert!(parsed.launcher.css_only_fallback);
    }

    #[test]
    fn test_cef_launch_args_presets() {
        let mut cfg = Config::default();
        cfg.performance.preset = PerformancePreset::Default;
        assert!(cfg.cef_launch_args().is_empty());

        cfg.performance.preset = PerformancePreset::Balanced;
        assert!(cfg
            .cef_launch_args()
            .iter()
            .any(|a| a.contains("max-old-space-size=384")));

        cfg.performance.preset = PerformancePreset::Lite;
        cfg.performance.disable_gpu = true;
        let lite_args = cfg.cef_launch_args();
        assert!(lite_args.iter().any(|a| a.contains("max-old-space-size=256")));
        assert!(lite_args.iter().any(|a| a == "--renderer-process-limit=2"));
        assert!(lite_args.iter().any(|a| a == "--disable-gpu"));
    }
}
