use anyhow::{bail, Context, Result};
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::Path;
use std::process::Command;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use crate::apply;
use crate::backup::{self, copy_dir_recursive};
use crate::config::{Config, State, BASTIFY_VERSION};
use crate::preprocess::{self, PreprocessReport};
use crate::spotify::status::SpotifyStatus;
use crate::spotify::{self, SpotifyInstallation};

fn unix_timestamp() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

pub fn append_log(cfg: &Config, msg: &str) {
    let ts = unix_timestamp();
    if let Some(parent) = cfg.log_path().parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(mut f) = OpenOptions::new()
        .create(true)
        .append(true)
        .open(cfg.log_path())
    {
        let _ = writeln!(f, "[{ts}] {msg}");
    }
}

/// Runs Backup -> Extract -> Preprocess -> CSS Color Preprocess and saves `state.json`.
pub fn run_backup_and_preprocess(
    cfg: &Config,
    spotify: &SpotifyInstallation,
) -> Result<PreprocessReport> {
    cfg.ensure_dirs()?;

    let status = SpotifyStatus::detect(&spotify.apps_dir);
    if !status.is_backupable() {
        bail!(
            "Spotify is in {} state and cannot be backed up. Run `bastify restore` first or reinstall Spotify.",
            status
        );
    }

    let _ = spotify.validate_release_build()?;

    let mut state = State::load(&cfg.state_path());
    let xpui_hash = backup::backup_spas(&spotify.apps_dir, &cfg.backup_dir())?;
    backup::extract_spas(&cfg.backup_dir(), &cfg.raw_dir())?;

    let prev_etag = if state.css_map_etag.is_empty() {
        None
    } else {
        Some(state.css_map_etag.as_str())
    };

    let report = preprocess::run_preprocess(
        &spotify.base_dir,
        &cfg.raw_dir(),
        &cfg.cache_dir(),
        &cfg.preprocess,
        spotify.version(),
        prev_etag,
    )?;

    // Build themed copy with color variable replacements
    let themed_dir = cfg.themed_dir();
    if themed_dir.exists() {
        fs::remove_dir_all(&themed_dir)?;
    }
    copy_dir_recursive(&cfg.raw_dir(), &themed_dir, Some(&["html", "js", "css"]))?;
    preprocess::run_css_color_preprocess(&themed_dir)?;

    state.spotify_version = spotify.version_string();
    state.bastify_version = BASTIFY_VERSION.to_string();
    state.xpui_spa_hash = xpui_hash;
    if let Some(etag) = &report.new_css_map_etag {
        state.css_map_etag = etag.clone();
    }
    state.last_patched_at = unix_timestamp().to_string();
    state.save(&cfg.state_path())?;

    Ok(report)
}

/// Smart Launcher entrypoint:
/// - Fast-path (~3-5ms) if Spotify is already `APPLIED` and version matches `state.json`.
/// - Auto-heals (`backup -> preprocess -> apply`) if Spotify updated (`STOCK`/`MIXED` or version changed).
/// - Fail-safe: never blocks Spotify from launching even if an upstream breaking change occurs.
pub fn run_smart_launch(cfg: &Config, extra_args: &[String]) -> Result<()> {
    let spotify = SpotifyInstallation::detect(cfg)?;
    let status = SpotifyStatus::detect(&spotify.apps_dir);
    let mut state = State::load(&cfg.state_path());
    let current_ver = spotify.version_string();

    let needs_heal = !status.is_applied()
        || state.spotify_version != current_ver
        || state.bastify_version != BASTIFY_VERSION;

    if needs_heal {
        let start = Instant::now();
        append_log(
            cfg,
            &format!(
                "Smart Launcher detected state={status}, ver={current_ver} (cached={}). Starting auto-heal...",
                state.spotify_version
            ),
        );

        spotify::kill_spotify();
        std::thread::sleep(std::time::Duration::from_millis(250));

        let heal_result: Result<String> = (|| {
            let report = if status.is_backupable() {
                Some(run_backup_and_preprocess(cfg, &spotify)?)
            } else {
                None
            };

            let css_only = match &report {
                Some(r) if cfg.preprocess.expose_apis && cfg.launcher.css_only_fallback => {
                    !r.hooks.is_healthy()
                }
                _ => false,
            };

            apply::run_apply(cfg, &spotify.apps_dir, css_only)?;

            state = State::load(&cfg.state_path());
            state.patch_mode = if css_only {
                "css_only".into()
            } else {
                "full".into()
            };
            state.save(&cfg.state_path())?;

            Ok(state.patch_mode.clone())
        })();

        match heal_result {
            Ok(mode) => {
                let elapsed = start.elapsed().as_millis();
                let msg = format!(
                    "Spotify {current_ver} auto-patched ({mode}) in {elapsed}ms!"
                );
                append_log(cfg, &msg);
                if cfg.launcher.toast_on_heal {
                    send_windows_toast("Bastify Auto-Heal", &msg);
                }
            }
            Err(err) => {
                append_log(cfg, &format!("Auto-heal failed (launching stock Spotify safely): {err:#}"));
            }
        }
    }

    // Optional cache pruning (Performance Mode)
    if cfg.performance.max_cache_mb > 0 {
        if let Ok(freed) = spotify::prune_spotify_cache(cfg.performance.max_cache_mb) {
            if freed > 0 {
                append_log(
                    cfg,
                    &format!("Pruned {:.1} MB from Spotify Storage cache", freed as f64 / (1024.0 * 1024.0)),
                );
            }
        }
    }

    let mut args = cfg.cef_launch_args();
    args.extend_from_slice(extra_args);
    spotify::spawn_spotify(&spotify.exe_path, &args)?;
    Ok(())
}

/// Installs Desktop & Start Menu shortcuts pointing to `bastify-launch.exe` with Spotify's native icon.
pub fn install_windows_shortcuts(spotify_exe: &Path) -> Result<Vec<String>> {
    let current_exe = std::env::current_exe()?;
    let exe_dir = current_exe
        .parent()
        .context("Could not determine executable directory")?;
    let launcher_exe = exe_dir.join("bastify-launch.exe");
    let target_exe = if launcher_exe.exists() {
        launcher_exe
    } else {
        current_exe
    };

    let mut created = Vec::new();
    let mut shortcut_paths = Vec::new();

    if let Ok(profile) = std::env::var("USERPROFILE") {
        shortcut_paths.push(
            Path::new(&profile)
                .join("Desktop")
                .join("Spotify (Bastify).lnk"),
        );
    }
    if let Ok(appdata) = std::env::var("APPDATA") {
        shortcut_paths.push(
            Path::new(&appdata)
                .join("Microsoft")
                .join("Windows")
                .join("Start Menu")
                .join("Programs")
                .join("Spotify (Bastify).lnk"),
        );
    }

    for lnk in shortcut_paths {
        let script = format!(
            "$ws = New-Object -ComObject WScript.Shell; \
             $s = $ws.CreateShortcut('{}'); \
             $s.TargetPath = '{}'; \
             $s.IconLocation = '{},0'; \
             $s.Description = 'Spotify with Bastify Smart Launcher'; \
             $s.Save()",
            escape_ps(&lnk.to_string_lossy()),
            escape_ps(&target_exe.to_string_lossy()),
            escape_ps(&spotify_exe.to_string_lossy()),
        );

        let status = run_hidden_powershell(&script)?;
        if status {
            created.push(lnk.to_string_lossy().to_string());
        }
    }

    Ok(created)
}

/// Imports existing Spicetify Themes, Extensions, and CustomApps from `%APPDATA%\spicetify`.
pub fn import_from_spicetify(cfg: &mut Config, config_path: &Path) -> Result<(usize, usize, usize)> {
    let appdata = std::env::var("APPDATA").context("APPDATA not set")?;
    let spicetify_dir = Path::new(&appdata).join("spicetify");
    if !spicetify_dir.exists() {
        bail!("Existing Spicetify folder not found at {}", spicetify_dir.display());
    }

    cfg.ensure_dirs()?;

    let copy_count = |sub: &str, dest: &Path| -> Result<usize> {
        let src = spicetify_dir.join(sub);
        if !src.exists() {
            return Ok(0);
        }
        let mut count = 0usize;
        for entry in fs::read_dir(&src)?.flatten() {
            let p = entry.path();
            let target = dest.join(entry.file_name());
            if p.is_dir() {
                copy_dir_recursive(&p, &target, None)?;
            } else {
                fs::copy(&p, &target)?;
            }
            count += 1;
        }
        Ok(count)
    };

    let themes = copy_count("Themes", &cfg.themes_dir())?;
    let exts = copy_count("Extensions", &cfg.extensions_dir())?;
    let apps = copy_count("CustomApps", &cfg.custom_apps_dir())?;

    // Parse basic keys from config-xpui.ini if present
    let ini_path = spicetify_dir.join("config-xpui.ini");
    if let Ok(ini) = fs::read_to_string(&ini_path) {
        for line in ini.lines() {
            let line = line.trim();
            if let Some((k, v)) = line.split_once('=') {
                let k = k.trim();
                let v = v.trim();
                match k {
                    "current_theme" if !v.is_empty() => cfg.theme.current_theme = v.to_string(),
                    "color_scheme" if !v.is_empty() => cfg.theme.color_scheme = v.to_string(),
                    "extensions" if !v.is_empty() => {
                        cfg.features.extensions = v
                            .split('|')
                            .map(|s| s.trim().to_string())
                            .filter(|s| !s.is_empty())
                            .collect();
                    }
                    "custom_apps" if !v.is_empty() => {
                        cfg.features.custom_apps = v
                            .split('|')
                            .map(|s| s.trim().to_string())
                            .filter(|s| !s.is_empty())
                            .collect();
                    }
                    _ => {}
                }
            }
        }
    }

    cfg.save(config_path)?;
    Ok((themes, exts, apps))
}

fn send_windows_toast(title: &str, body: &str) {
    let script = format!(
        "[Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime] > $null; \
         $tpl = [Windows.UI.Notifications.ToastNotificationManager]::GetTemplateContent([Windows.UI.Notifications.ToastTemplateType]::ToastText02); \
         $txt = $tpl.GetElementsByTagName('text'); \
         $txt.Item(0).AppendChild($tpl.CreateTextNode('{}')) > $null; \
         $txt.Item(1).AppendChild($tpl.CreateTextNode('{}')) > $null; \
         $toast = [Windows.UI.Notifications.ToastNotification]::new($tpl); \
         [Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('Bastify').Show($toast);",
        escape_ps(title),
        escape_ps(body)
    );
    let _ = run_hidden_powershell(&script);
}

fn escape_ps(s: &str) -> String {
    s.replace('\'', "''")
}

fn run_hidden_powershell(script: &str) -> Result<bool> {
    let mut cmd = Command::new("powershell");
    cmd.args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script]);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let output = cmd.output()?;
    Ok(output.status.success())
}
