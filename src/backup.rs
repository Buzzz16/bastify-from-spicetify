use anyhow::{bail, Context, Result};
use rayon::prelude::*;
use std::fs::{self, File};
use std::io;
use std::path::{Path, PathBuf};
use zip::ZipArchive;

/// Recursively collects all file paths under `root` using pure `std::fs`.
pub fn walk_files(root: &Path) -> Vec<PathBuf> {
    let mut out = Vec::new();
    let mut stack = vec![root.to_path_buf()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                stack.push(path);
            } else if path.is_file() {
                out.push(path);
            }
        }
    }
    out
}

/// Copies all `.spa` files from Spotify's `Apps/` folder to `backup_dir`.
/// Returns the BLAKE3 hash of `xpui.spa` (if present).
pub fn backup_spas(apps_dir: &Path, backup_dir: &Path) -> Result<String> {
    if backup_dir.exists() {
        fs::remove_dir_all(backup_dir)?;
    }
    fs::create_dir_all(backup_dir)?;

    let mut copied = 0usize;
    let mut xpui_hash = String::new();

    for entry in fs::read_dir(apps_dir)
        .with_context(|| format!("Failed to read Spotify Apps dir: {}", apps_dir.display()))?
    {
        let entry = entry?;
        let path = entry.path();
        if path.is_file()
            && path
                .extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| e.eq_ignore_ascii_case("spa"))
        {
            let name = entry.file_name();
            let dest = backup_dir.join(&name);
            fs::copy(&path, &dest)
                .with_context(|| format!("Failed to copy {} to {}", path.display(), dest.display()))?;
            copied += 1;

            if name.to_string_lossy().eq_ignore_ascii_case("xpui.spa") {
                xpui_hash = hash_file(&dest)?;
            }
        }
    }

    if copied == 0 {
        bail!(
            "No .spa files found in {}. Spotify may already be patched or corrupted.",
            apps_dir.display()
        );
    }

    Ok(xpui_hash)
}

/// Extracts `xpui.spa` and `login.spa` from `backup_dir` into `extract_dir` in parallel.
pub fn extract_spas(backup_dir: &Path, extract_dir: &Path) -> Result<()> {
    if extract_dir.exists() {
        fs::remove_dir_all(extract_dir)?;
    }
    fs::create_dir_all(extract_dir)?;

    let targets: Vec<(&str, PathBuf)> = ["xpui", "login"]
        .into_iter()
        .map(|app| (app, backup_dir.join(format!("{app}.spa"))))
        .filter(|(_, p)| p.exists())
        .collect();

    if targets.is_empty() {
        bail!("No xpui.spa or login.spa found in backup dir {}", backup_dir.display());
    }

    targets.par_iter().try_for_each(|(app, spa_path)| {
        let out_dir = extract_dir.join(app);
        unzip_archive(spa_path, &out_dir)
    })?;

    Ok(())
}

/// Restores original `.spa` files from `backup_dir` back into Spotify's `Apps/` folder.
pub fn restore_spas(backup_dir: &Path, apps_dir: &Path) -> Result<()> {
    if !backup_dir.exists() {
        bail!("Backup directory does not exist: {}", backup_dir.display());
    }

    let spa_files: Vec<PathBuf> = fs::read_dir(backup_dir)?
        .flatten()
        .map(|e| e.path())
        .filter(|p| {
            p.is_file()
                && p.extension()
                    .and_then(|e| e.to_str())
                    .is_some_and(|e| e.eq_ignore_ascii_case("spa"))
        })
        .collect();

    if spa_files.is_empty() {
        bail!("Backup directory contains no .spa files. Cannot restore.");
    }

    if apps_dir.exists() {
        fs::remove_dir_all(apps_dir)
            .with_context(|| format!("Failed to clear {}. Close Spotify first.", apps_dir.display()))?;
    }
    fs::create_dir_all(apps_dir)?;

    for spa in spa_files {
        let name = spa.file_name().unwrap();
        fs::copy(&spa, apps_dir.join(name))?;
    }

    Ok(())
}

pub fn unzip_archive(zip_path: &Path, dest_dir: &Path) -> Result<()> {
    let file = File::open(zip_path)
        .with_context(|| format!("Failed to open archive {}", zip_path.display()))?;
    let mut archive = ZipArchive::new(file)
        .with_context(|| format!("Invalid zip archive {}", zip_path.display()))?;

    fs::create_dir_all(dest_dir)?;

    for i in 0..archive.len() {
        let mut entry = archive.by_index(i)?;
        let Some(enclosed) = entry.enclosed_name() else {
            continue;
        };
        let out_path = dest_dir.join(enclosed);

        if entry.is_dir() {
            fs::create_dir_all(&out_path)?;
        } else {
            if let Some(parent) = out_path.parent() {
                fs::create_dir_all(parent)?;
            }
            let mut out_file = File::create(&out_path)?;
            io::copy(&mut entry, &mut out_file)?;
        }
    }

    Ok(())
}

pub fn hash_file(path: &Path) -> Result<String> {
    let bytes = fs::read(path)?;
    Ok(blake3::hash(&bytes).to_hex().to_string())
}

/// Recursively copies `src` to `dst`. If `allowed_exts` is `Some`, only copies matching extensions.
pub fn copy_dir_recursive(
    src: &Path,
    dst: &Path,
    allowed_exts: Option<&[&str]>,
) -> Result<()> {
    if !src.exists() {
        return Ok(());
    }
    fs::create_dir_all(dst)?;

    for file_path in walk_files(src) {
        let rel = file_path.strip_prefix(src)?;
        if let Some(exts) = allowed_exts {
            let ext_match = file_path
                .extension()
                .and_then(|e| e.to_str())
                .is_some_and(|e| exts.iter().any(|a| a.eq_ignore_ascii_case(e)));
            if !ext_match {
                continue;
            }
        }
        let target = dst.join(rel);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)?;
        }
        fs::copy(&file_path, &target)?;
    }

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use zip::write::SimpleFileOptions;

    #[test]
    fn test_backup_extract_and_restore() {
        let tmp = std::env::temp_dir().join(format!("bastify_test_backup_{}", std::process::id()));
        let _ = fs::remove_dir_all(&tmp);
        let apps = tmp.join("Apps");
        let backup = tmp.join("Backup");
        let extract = tmp.join("Extracted");
        fs::create_dir_all(&apps).unwrap();

        // Create a dummy xpui.spa zip
        let spa_path = apps.join("xpui.spa");
        {
            let file = File::create(&spa_path).unwrap();
            let mut zip = zip::ZipWriter::new(file);
            zip.start_file("index.html", SimpleFileOptions::default())
                .unwrap();
            zip.write_all(b"<html><body>Hello</body></html>").unwrap();
            zip.finish().unwrap();
        }

        let hash = backup_spas(&apps, &backup).unwrap();
        assert!(!hash.is_empty());
        assert!(backup.join("xpui.spa").exists());

        extract_spas(&backup, &extract).unwrap();
        assert!(extract.join("xpui").join("index.html").exists());

        // Simulate patched state then restore
        fs::remove_file(&spa_path).unwrap();
        fs::create_dir_all(apps.join("xpui")).unwrap();

        restore_spas(&backup, &apps).unwrap();
        assert!(apps.join("xpui.spa").exists());
        assert!(!apps.join("xpui").exists());

        let _ = fs::remove_dir_all(&tmp);
    }
}
