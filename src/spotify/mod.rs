pub mod devtools;
pub mod status;
pub mod updates;

use anyhow::{anyhow, bail, Context, Result};
use regex::bytes::Regex as BytesRegex;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

use crate::config::Config;

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Default)]
pub struct SpotifyVersion {
    pub major: u32,
    pub minor: u32,
    pub patch: u32,
}

impl SpotifyVersion {
    pub fn parse(raw: &str) -> Self {
        let parts: Vec<u32> = raw
            .trim()
            .split('.')
            .take(3)
            .filter_map(|p| p.parse::<u32>().ok())
            .collect();
        Self {
            major: parts.first().copied().unwrap_or(0),
            minor: parts.get(1).copied().unwrap_or(0),
            patch: parts.get(2).copied().unwrap_or(0),
        }
    }

    pub fn at_least(&self, major: u32, minor: u32, patch: u32) -> bool {
        (self.major, self.minor, self.patch) >= (major, minor, patch)
    }
}

#[derive(Debug, Clone)]
pub struct SpotifyInstallation {
    pub base_dir: PathBuf,
    pub apps_dir: PathBuf,
    pub exe_path: PathBuf,
    pub prefs_path: PathBuf,
}

impl SpotifyInstallation {
    pub fn detect(cfg: &Config) -> Result<Self> {
        let base_dir = if !cfg.paths.spotify_path.trim().is_empty() {
            PathBuf::from(&cfg.paths.spotify_path)
        } else {
            detect_windows_spotify_dir()?
        };

        let prefs_path = if !cfg.paths.prefs_path.trim().is_empty() {
            PathBuf::from(&cfg.paths.prefs_path)
        } else {
            let candidate = base_dir.join("prefs");
            if candidate.exists() {
                candidate
            } else {
                detect_windows_prefs_path().unwrap_or(candidate)
            }
        };

        let apps_dir = base_dir.join("Apps");
        let exe_path = base_dir.join("Spotify.exe");

        if !apps_dir.exists() {
            bail!(
                "Spotify Apps directory not found at {}. Please install desktop Spotify from spotify.com.",
                apps_dir.display()
            );
        }

        Ok(Self {
            base_dir,
            apps_dir,
            exe_path,
            prefs_path,
        })
    }

    pub fn version_string(&self) -> String {
        read_spotify_version(&self.prefs_path).unwrap_or_else(|| "unknown".into())
    }

    pub fn version(&self) -> SpotifyVersion {
        SpotifyVersion::parse(&self.version_string())
    }

    /// Validates that Spotify is a Release build (matching spicetify-cli safety check).
    pub fn validate_release_build(&self) -> Result<Option<String>> {
        let dll = self.base_dir.join("spotify.dll");
        let target = if dll.exists() {
            dll
        } else if self.exe_path.exists() {
            self.exe_path.clone()
        } else {
            return Ok(None);
        };

        let bytes = fs::read(&target)
            .with_context(|| format!("Could not read {}", target.display()))?;
        let re = BytesRegex::new(
            r"(Master|Release|PR|Local) Build.+(?:cef_)?(\d+\.\d+\.\d+\+g[0-9a-f]+\+chromium-\d+\.\d+\.\d+\.\d+)",
        )?;

        if let Some(caps) = re.captures(&bytes) {
            let build_type = String::from_utf8_lossy(&caps[1]).to_string();
            if build_type != "Release" {
                bail!(
                    "Detected {} Spotify build! Bastify works only on Release builds.",
                    build_type
                );
            }
            return Ok(Some(build_type));
        }
        Ok(None)
    }
}

fn detect_windows_spotify_dir() -> Result<PathBuf> {
    if let Ok(appdata) = std::env::var("APPDATA") {
        let path = PathBuf::from(appdata).join("Spotify");
        if path.join("Spotify.exe").exists() || path.join("Apps").exists() {
            return Ok(path);
        }
    }
    Err(anyhow!(
        "Could not auto-detect Spotify installation in %APPDATA%\\Spotify. Set `paths.spotify_path` in bastify.toml."
    ))
}

fn detect_windows_prefs_path() -> Option<PathBuf> {
    let appdata = std::env::var("APPDATA").ok()?;
    let path = PathBuf::from(appdata).join("Spotify").join("prefs");
    if path.exists() {
        Some(path)
    } else {
        None
    }
}

pub fn read_spotify_version(prefs_path: &Path) -> Option<String> {
    let content = fs::read_to_string(prefs_path).ok()?;
    for line in content.lines() {
        let trimmed = line.trim();
        if let Some(rest) = trimmed.strip_prefix("app.last-launched-version=") {
            return Some(rest.trim_matches('"').to_string());
        }
    }
    None
}

pub fn local_storage_cache_dir() -> Option<PathBuf> {
    let local_appdata = std::env::var("LOCALAPPDATA").ok()?;
    Some(PathBuf::from(local_appdata).join("Spotify").join("Storage"))
}

pub fn kill_spotify() {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = Command::new("taskkill")
            .args(["/F", "/IM", "Spotify.exe"])
            .creation_flags(CREATE_NO_WINDOW)
            .output();
    }
}

pub fn spawn_spotify(exe_path: &Path, args: &[String]) -> Result<()> {
    Command::new(exe_path)
        .args(args)
        .spawn()
        .with_context(|| format!("Failed to launch Spotify at {}", exe_path.display()))?;
    Ok(())
}

/// Prunes old files in `%LOCALAPPDATA%\Spotify\Storage` if total size exceeds `max_cache_mb`.
/// Returns number of bytes freed.
pub fn prune_spotify_cache(max_cache_mb: u64) -> Result<u64> {
    if max_cache_mb == 0 {
        return Ok(0);
    }
    let Some(storage_dir) = local_storage_cache_dir() else {
        return Ok(0);
    };
    if !storage_dir.exists() {
        return Ok(0);
    }

    let max_bytes = max_cache_mb * 1024 * 1024;
    let mut files: Vec<(PathBuf, u64, std::time::SystemTime)> = Vec::new();
    let mut total_bytes = 0u64;

    for file_path in crate::backup::walk_files(&storage_dir) {
        if let Ok(meta) = fs::metadata(&file_path) {
            let len = meta.len();
            let modified = meta
                .modified()
                .unwrap_or(std::time::SystemTime::UNIX_EPOCH);
            total_bytes += len;
            files.push((file_path, len, modified));
        }
    }

    if total_bytes <= max_bytes {
        return Ok(0);
    }

    // Oldest files first (LRU-like pruning)
    files.sort_by_key(|(_, _, mtime)| *mtime);

    let target_bytes = (max_bytes as f64 * 0.8) as u64;
    let mut freed = 0u64;
    for (path, len, _) in files {
        if total_bytes.saturating_sub(freed) <= target_bytes {
            break;
        }
        if fs::remove_file(&path).is_ok() {
            freed += len;
        }
    }
    Ok(freed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_version_parse() {
        let v = SpotifyVersion::parse("1.2.87.456.g12345678");
        assert_eq!(v, SpotifyVersion { major: 1, minor: 2, patch: 87 });
        assert!(v.at_least(1, 2, 64));
        assert!(!v.at_least(1, 2, 88));
    }
}
