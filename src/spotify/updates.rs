use anyhow::{anyhow, bail, Context, Result};
use memchr::memmem;
use std::fs::OpenOptions;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::Path;

const MARKER: &[u8] = b"desktop-update/";

/// Blocks (`true`) or re-enables (`false`) Spotify auto-updates by patching `Spotify.exe`.
pub fn set_block_updates(spotify_exe: &Path, block: bool) -> Result<()> {
    if !spotify_exe.exists() {
        bail!("Spotify.exe not found at {}", spotify_exe.display());
    }

    let mut file = OpenOptions::new()
        .read(true)
        .write(true)
        .open(spotify_exe)
        .with_context(|| {
            format!(
                "Failed to open {} for writing. Close Spotify first.",
                spotify_exe.display()
            )
        })?;

    let mut buf = Vec::new();
    file.read_to_end(&mut buf)?;

    let idx = memmem::find(&buf, MARKER)
        .ok_or_else(|| anyhow!("Could not find 'desktop-update/' endpoint in Spotify.exe"))?;

    let replacement: &[u8] = if block { b"no/thanks" } else { b"v2/update" };
    file.seek(SeekFrom::Start((idx + MARKER.len()) as u64))?;
    file.write_all(replacement)?;

    Ok(())
}
