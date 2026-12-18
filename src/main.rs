use anyhow::Result;
use clap::Parser;
use std::time::Instant;

use bastify::apply;
use bastify::backup;
use bastify::cli::{Cli, Commands, ToggleMode, UpdateMode};
use bastify::config::{Config, State, BASTIFY_VERSION};
use bastify::launcher;
use bastify::spotify::status::SpotifyStatus;
use bastify::spotify::{self, devtools, updates, SpotifyInstallation};

fn main() {
    if let Err(err) = run() {
        eprintln!("[error] {err:#}");
        std::process::exit(1);
    }
}

fn run() -> Result<()> {
    let cli = Cli::parse();
    let config_path = cli.config.unwrap_or_else(Config::default_config_path);
    let mut cfg = Config::load(&config_path)?;

    match cli.command {
        Commands::Init => {
            cfg.ensure_dirs()?;
            if let Ok(sp) = SpotifyInstallation::detect(&cfg) {
                cfg.paths.spotify_path = sp.base_dir.to_string_lossy().to_string();
                cfg.paths.prefs_path = sp.prefs_path.to_string_lossy().to_string();
                println!("[ok] Detected Spotify at: {}", sp.base_dir.display());
                println!("     Version : {}", sp.version_string());
                println!("     Status  : {}", SpotifyStatus::detect(&sp.apps_dir));
            } else {
                println!("[warn] Spotify not auto-detected yet; edit paths in bastify.toml.");
            }
            cfg.save(&config_path)?;
            println!("[ok] Config saved to: {}", config_path.display());
            println!("[ok] Data directory : {}", cfg.data_dir().display());
        }

        Commands::Status => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            let status = SpotifyStatus::detect(&sp.apps_dir);
            let state = State::load(&cfg.state_path());

            println!("Bastify v{BASTIFY_VERSION}");
            println!("  Config      : {}", config_path.display());
            println!("  Spotify Dir : {}", sp.base_dir.display());
            println!("  Spotify Ver : {}", sp.version_string());
            println!("  Apps Status : {status}");
            println!(
                "  Backup Ver  : {}",
                if state.spotify_version.is_empty() {
                    "(none)"
                } else {
                    &state.spotify_version
                }
            );
            println!(
                "  Patch Mode  : {}",
                if state.patch_mode.is_empty() {
                    "(none)"
                } else {
                    &state.patch_mode
                }
            );
            println!(
                "  Theme       : {} / {}",
                if cfg.theme.current_theme.is_empty() {
                    "(default)"
                } else {
                    &cfg.theme.current_theme
                },
                if cfg.theme.color_scheme.is_empty() {
                    "(default)"
                } else {
                    &cfg.theme.color_scheme
                }
            );
            println!("  Extensions  : {}", cfg.features.extensions.len());
            println!("  Custom Apps : {}", cfg.features.custom_apps.len());
            println!(
                "  Performance : {:?} (max_cache_mb={}, disable_gpu={})",
                cfg.performance.preset, cfg.performance.max_cache_mb, cfg.performance.disable_gpu
            );
        }

        Commands::Backup => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            let start = Instant::now();
            println!("[..] Backing up & preprocessing Spotify {}...", sp.version_string());
            let report = launcher::run_backup_and_preprocess(&cfg, &sp)?;
            println!(
                "[ok] Preprocessed {} files in {}ms (total {}ms)",
                report.files_patched,
                report.elapsed_ms,
                start.elapsed().as_millis()
            );
            println!(
                "     V8 snapshot extracted: {} | CSS map entries: {}",
                report.v8_snapshot_extracted, report.css_map_entries
            );
            print_hook_summary(&report.hooks);
        }

        Commands::Apply { css_only } => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            let start = Instant::now();
            apply::run_apply(&cfg, &sp.apps_dir, css_only)?;
            let mut state = State::load(&cfg.state_path());
            state.patch_mode = if css_only {
                "css_only".into()
            } else {
                "full".into()
            };
            state.save(&cfg.state_path())?;
            println!(
                "[ok] Applied Bastify ({}) in {}ms!",
                state.patch_mode,
                start.elapsed().as_millis()
            );
        }

        Commands::Sync { no_restart } => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            let status = SpotifyStatus::detect(&sp.apps_dir);
            let state = State::load(&cfg.state_path());
            let start = Instant::now();

            if !no_restart {
                spotify::kill_spotify();
                std::thread::sleep(std::time::Duration::from_millis(200));
            }

            let mut css_only = false;
            let needs_backup = status.is_backupable()
                || state.spotify_version != sp.version_string()
                || state.bastify_version != BASTIFY_VERSION
                || !cfg.raw_dir().join("xpui").exists();

            if needs_backup && status.is_backupable() {
                println!("[..] Running backup & parallel preprocess...");
                let report = launcher::run_backup_and_preprocess(&cfg, &sp)?;
                println!(
                    "[ok] Preprocessed {} files in {}ms (v8_snapshot={})",
                    report.files_patched, report.elapsed_ms, report.v8_snapshot_extracted
                );
                if cfg.preprocess.expose_apis
                    && cfg.launcher.css_only_fallback
                    && !report.hooks.is_healthy()
                {
                    println!("[warn] Core JS hooks did not match — falling back to CSS-only safe mode.");
                    css_only = true;
                }
            }

            apply::run_apply(&cfg, &sp.apps_dir, css_only)?;
            let mut state = State::load(&cfg.state_path());
            state.patch_mode = if css_only {
                "css_only".into()
            } else {
                "full".into()
            };
            state.save(&cfg.state_path())?;

            println!(
                "[ok] Sync completed ({}) in {}ms!",
                state.patch_mode,
                start.elapsed().as_millis()
            );

            if !no_restart {
                let args = cfg.cef_launch_args();
                spotify::spawn_spotify(&sp.exe_path, &args)?;
                println!("[ok] Relaunched Spotify with {:?} performance preset.", cfg.performance.preset);
            }
        }

        Commands::Refresh => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            let start = Instant::now();
            apply::run_refresh(&cfg, &sp.apps_dir)?;
            println!("[ok] Refreshed theme & extensions in {}ms!", start.elapsed().as_millis());
        }

        Commands::Restore => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            spotify::kill_spotify();
            std::thread::sleep(std::time::Duration::from_millis(200));
            backup::restore_spas(&cfg.backup_dir(), &sp.apps_dir)?;
            println!("[ok] Restored Spotify to original stock state.");
        }

        Commands::Launch { args } => {
            launcher::run_smart_launch(&cfg, &args)?;
        }

        Commands::InstallLauncher => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            let shortcuts = launcher::install_windows_shortcuts(&sp.exe_path)?;
            for s in shortcuts {
                println!("[ok] Created shortcut: {s}");
            }
        }

        Commands::Doctor => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            let status = SpotifyStatus::detect(&sp.apps_dir);
            let state = State::load(&cfg.state_path());
            println!("=== Bastify Doctor ===");
            println!("Spotify Path : {}", sp.base_dir.display());
            println!("Spotify Ver  : {}", sp.version_string());
            println!("Apps Status  : {status}");
            println!("State Ver    : {}", state.spotify_version);
            println!("Patch Mode   : {}", state.patch_mode);

            let xpui_dir = sp.apps_dir.join("xpui");
            if xpui_dir.exists() {
                let check = |file: &str, needle: &str| -> bool {
                    std::fs::read_to_string(xpui_dir.join(file))
                        .map(|c| c.contains(needle))
                        .unwrap_or(false)
                };
                println!(
                    "  [{}] index.html has colors.css + user.css",
                    if check("index.html", "colors.css") { "OK" } else { "FAIL" }
                );
                println!(
                    "  [{}] helper/spicetifyWrapper.js present",
                    if xpui_dir.join("helper").join("spicetifyWrapper.js").exists() {
                        "OK"
                    } else {
                        "WARN"
                    }
                );
                let has_platform = check("xpui-modules.js", "Spicetify._platform")
                    || check("xpui-snapshot.js", "Spicetify._platform")
                    || check("xpui.js", "Spicetify._platform");
                let has_uri = check("xpui-modules.js", "Spicetify.URI")
                    || check("xpui-snapshot.js", "Spicetify.URI")
                    || check("xpui.js", "Spicetify.URI");
                println!(
                    "  [{}] PlatformAPI hook injected",
                    if has_platform { "OK" } else { "WARN" }
                );
                println!(
                    "  [{}] Spicetify.URI hook injected",
                    if has_uri { "OK" } else { "WARN" }
                );
            } else {
                println!("  [INFO] Spotify is currently unpatched ({status}). Run `bastify sync`.");
            }
        }

        Commands::Devtools { mode } => {
            let enable = matches!(mode, ToggleMode::On);
            devtools::set_devtools(enable)?;
            println!(
                "[ok] Chrome DevTools {}!",
                if enable { "enabled" } else { "disabled" }
            );
        }

        Commands::Updates { mode } => {
            let sp = SpotifyInstallation::detect(&cfg)?;
            let block = matches!(mode, UpdateMode::Block);
            spotify::kill_spotify();
            std::thread::sleep(std::time::Duration::from_millis(200));
            updates::set_block_updates(&sp.exe_path, block)?;
            println!(
                "[ok] Spotify auto-updates {}!",
                if block { "blocked" } else { "re-enabled" }
            );
        }

        Commands::CleanCache { max_mb } => {
            let limit = max_mb.unwrap_or(cfg.performance.max_cache_mb);
            let freed = spotify::prune_spotify_cache(limit)?;
            println!(
                "[ok] Freed {:.2} MB from Spotify Storage cache (limit={} MB).",
                freed as f64 / (1024.0 * 1024.0),
                limit
            );
        }

        Commands::ImportSpicetify => {
            let (themes, exts, apps) = launcher::import_from_spicetify(&mut cfg, &config_path)?;
            println!(
                "[ok] Imported from Spicetify: {themes} theme(s), {exts} extension(s), {apps} custom app(s)."
            );
            println!("[ok] Updated config: {}", config_path.display());
        }
    }

    Ok(())
}

fn print_hook_summary(h: &bastify::preprocess::js_hooks::HookSummary) {
    println!(
        "     Hooks: PlatformAPI={} | URI={} | Redux={} | ContextMenuV2={} | GraphQL={} | Notif={} | Tippy={} | Snackbar={}",
        h.platform_api,
        h.uri,
        h.redux_store,
        h.context_menu_v2,
        h.graphql,
        h.show_notification,
        h.tippy,
        h.snackbar
    );
}
