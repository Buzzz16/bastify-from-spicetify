use clap::{Parser, Subcommand, ValueEnum};
use std::path::PathBuf;

#[derive(Parser, Debug)]
#[command(
    name = "bastify",
    version,
    about = "Fast, lightweight, full-feature Rust patcher for Spotify Desktop with Smart Launcher & Performance Mode"
)]
pub struct Cli {
    /// Custom path to bastify.toml (defaults to %APPDATA%\\bastify\\bastify.toml)
    #[arg(long, global = true)]
    pub config: Option<PathBuf>,

    #[command(subcommand)]
    pub command: Commands,
}

#[derive(Subcommand, Debug)]
pub enum Commands {
    /// Initialize bastify.toml and data folders, auto-detecting Spotify
    Init,
    /// Show Spotify status, version, active theme, extensions, and performance preset
    Status,
    /// Backup original Spotify .spa files and run parallel preprocessing
    Backup,
    /// Apply theme, extensions, and custom apps to Spotify
    Apply {
        /// Apply CSS theme only (safe fallback mode without JS extensions)
        #[arg(long)]
        css_only: bool,
    },
    /// Smart one-command sync: backup (if needed) + apply + restart Spotify
    Sync {
        /// Do not restart Spotify after syncing
        #[arg(long)]
        no_restart: bool,
    },
    /// Fast refresh: reload theme CSS/JS and extensions without re-copying all Spotify files
    Refresh,
    /// Restore Spotify back to clean stock state from backup
    Restore,
    /// Run Smart Launcher (fast-check -> auto-heal if updated -> launch Spotify with performance flags)
    Launch {
        /// Extra arguments passed directly to Spotify.exe
        #[arg(trailing_var_arg = true)]
        args: Vec<String>,
    },
    /// Install Desktop & Start Menu shortcuts for bastify-launch.exe with Spotify's icon
    InstallLauncher,
    /// Run patch diagnostics on preprocessed files to verify JS hooks health
    Doctor,
    /// Toggle Chrome DevTools inside Spotify (patches offline.bnk)
    Devtools {
        #[arg(value_enum)]
        mode: ToggleMode,
    },
    /// Block or allow Spotify auto-updates (patches Spotify.exe)
    Updates {
        #[arg(value_enum)]
        mode: UpdateMode,
    },
    /// Prune old Spotify Storage cache files now
    CleanCache {
        /// Target max cache size in MB (defaults to bastify.toml setting)
        #[arg(long)]
        max_mb: Option<u64>,
    },
    /// Import existing Themes, Extensions, CustomApps & config from %APPDATA%\\spicetify
    ImportSpicetify,
}

#[derive(ValueEnum, Clone, Copy, Debug)]
pub enum ToggleMode {
    On,
    Off,
}

#[derive(ValueEnum, Clone, Copy, Debug)]
pub enum UpdateMode {
    Block,
    Allow,
}
