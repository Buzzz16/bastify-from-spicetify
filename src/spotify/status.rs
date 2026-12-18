use std::fmt;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SpotifyStatus {
    /// Original Spotify `.spa` files only.
    Stock,
    /// Patched extracted directories only (`xpui/`, `login/`).
    Applied,
    /// Both `.spa` and extracted directories exist (typically right after Spotify updates).
    Mixed,
    /// `Apps/` directory is empty or missing.
    Invalid,
}

impl SpotifyStatus {
    pub fn detect(apps_dir: &Path) -> Self {
        let entries = match fs::read_dir(apps_dir) {
            Ok(e) => e,
            Err(_) => return Self::Invalid,
        };

        let mut spa_count = 0usize;
        let mut dir_count = 0usize;

        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                dir_count += 1;
            } else if path
                .extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| e.eq_ignore_ascii_case("spa"))
            {
                spa_count += 1;
            }
        }

        match (spa_count > 0, dir_count > 0) {
            (true, true) => Self::Mixed,
            (true, false) => Self::Stock,
            (false, true) => Self::Applied,
            (false, false) => Self::Invalid,
        }
    }

    pub fn is_backupable(self) -> bool {
        matches!(self, Self::Stock | Self::Mixed)
    }

    pub fn is_applied(self) -> bool {
        self == Self::Applied
    }
}

impl fmt::Display for SpotifyStatus {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Stock => write!(f, "STOCK"),
            Self::Applied => write!(f, "APPLIED"),
            Self::Mixed => write!(f, "MIXED (Spotify updated)"),
            Self::Invalid => write!(f, "INVALID"),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_status_detection() {
        let dir = std::env::temp_dir().join(format!("bastify_test_status_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        assert_eq!(SpotifyStatus::detect(&dir), SpotifyStatus::Invalid);

        fs::write(dir.join("xpui.spa"), b"zip").unwrap();
        assert_eq!(SpotifyStatus::detect(&dir), SpotifyStatus::Stock);

        fs::create_dir(dir.join("xpui")).unwrap();
        assert_eq!(SpotifyStatus::detect(&dir), SpotifyStatus::Mixed);

        fs::remove_file(dir.join("xpui.spa")).unwrap();
        assert_eq!(SpotifyStatus::detect(&dir), SpotifyStatus::Applied);
        let _ = fs::remove_dir_all(&dir);
    }
}
