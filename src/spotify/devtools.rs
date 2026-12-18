use anyhow::{anyhow, bail, Context, Result};
use memchr::memmem;
use std::fs::OpenOptions;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::PathBuf;

const MARKER: &[u8] = b"app-developer";

fn offline_bnk_path() -> Result<PathBuf> {
    let local_appdata = std::env::var("LOCALAPPDATA")
        .map_err(|_| anyhow!("LOCALAPPDATA environment variable not found"))?;
    let path = PathBuf::from(local_appdata).join("Spotify").join("offline.bnk");
    if !path.exists() {
        bail!(
            "Could not find offline.bnk at {}. Run Spotify once first.",
            path.display()
        );
    }
    Ok(path)
}

/// Enables (`true`) or disables (`false`) Chrome DevTools in Spotify by patching `offline.bnk`.
pub fn set_devtools(enable: bool) -> Result<()> {
    let path = offline_bnk_path()?;
    let mut file = OpenOptions::new()
        .read(true)
        .write(true)
        .open(&path)
        .with_context(|| format!("Failed to open {}", path.display()))?;

    let mut buf = Vec::new();
    file.read_to_end(&mut buf)?;

    let first = memmem::find(&buf, MARKER)
        .ok_or_else(|| anyhow!("Marker 'app-developer' not found in offline.bnk"))?;
    let last = memmem::rfind(&buf, MARKER)
        .ok_or_else(|| anyhow!("Second marker 'app-developer' not found in offline.bnk"))?;

    let off1 = (first + 14) as u64;
    let off2 = (last + 15) as u64;
    let byte_val: u8 = if enable { b'2' } else { b'0' };

    file.seek(SeekFrom::Start(off1))?;
    file.write_all(&[byte_val])?;
    file.seek(SeekFrom::Start(off2))?;
    file.write_all(&[byte_val])?;

    Ok(())
}
