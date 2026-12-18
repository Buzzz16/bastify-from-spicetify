#![cfg_attr(windows, windows_subsystem = "windows")]

use bastify::config::Config;
use bastify::launcher;

fn main() {
    let config_path = Config::default_config_path();
    let cfg = Config::load(&config_path).unwrap_or_default();
    let extra_args: Vec<String> = std::env::args().skip(1).collect();

    if let Err(err) = launcher::run_smart_launch(&cfg, &extra_args) {
        launcher::append_log(&cfg, &format!("bastify-launch fatal error: {err:#}"));
    }
}
