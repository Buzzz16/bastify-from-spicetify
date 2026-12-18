use anyhow::{bail, Context, Result};
use memchr::memmem;
use std::fs;
use std::path::Path;

const START_MARKER: &str = "var __webpack_modules__={";
const END_MARKER: &str = "xpui-modules.js.map";

fn encode_utf16le(s: &str) -> Vec<u8> {
    let mut out = Vec::with_capacity(s.len() * 2);
    for unit in s.encode_utf16() {
        out.extend_from_slice(&unit.to_le_bytes());
    }
    out
}

fn decode_utf16le(bytes: &[u8]) -> Result<String> {
    if bytes.len() % 2 != 0 {
        bail!("Invalid UTF-16LE slice length ({})", bytes.len());
    }
    let units: Vec<u16> = bytes
        .chunks_exact(2)
        .map(|c| u16::from_le_bytes([c[0], c[1]]))
        .collect();
    Ok(String::from_utf16_lossy(&units))
}

/// Extracts `xpui-modules.js` from `v8_context_snapshot*.bin` (Spotify 1.2.64+).
/// Returns `Ok(true)` if extracted, `Ok(false)` if not found (older Spotify <= 1.2.63).
pub fn extract_v8_snapshot(spotify_base_dir: &Path, xpui_dir: &Path) -> Result<bool> {
    let entries = fs::read_dir(spotify_base_dir).with_context(|| {
        format!(
            "Could not read Spotify directory for V8 snapshot: {}",
            spotify_base_dir.display()
        )
    })?;

    let start_utf16 = encode_utf16le(START_MARKER);
    let end_utf16 = encode_utf16le(END_MARKER);

    for entry in entries.flatten() {
        let path = entry.path();
        if !path.is_file() {
            continue;
        }
        let name = entry.file_name();
        let name_str = name.to_string_lossy();
        if !name_str.starts_with("v8_context_snapshot") || !name_str.ends_with(".bin") {
            continue;
        }

        let data = fs::read(&path)
            .with_context(|| format!("Failed to read V8 snapshot {}", path.display()))?;

        let is_utf16le = (data.len() >= 2 && data[0] == 0xFF && data[1] == 0xFE)
            || (data.len() > 100 && data[1] == 0x00);

        if !is_utf16le {
            continue;
        }

        let search_slice = &data[2..];
        let Some(start_idx) = memmem::find(search_slice, &start_utf16) else {
            continue;
        };

        let after_start = &search_slice[start_idx + start_utf16.len()..];
        let Some(end_rel) = memmem::find(after_start, &end_utf16) else {
            continue;
        };

        let total_len = start_utf16.len() + end_rel + end_utf16.len();
        let raw_utf16 = &search_slice[start_idx..start_idx + total_len];
        let decoded = decode_utf16le(raw_utf16)?;

        fs::create_dir_all(xpui_dir)?;
        fs::write(xpui_dir.join("xpui-modules.js"), decoded)?;
        return Ok(true);
    }

    Ok(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_v8_snapshot_utf16le() {
        let dir = std::env::temp_dir().join(format!("bastify_test_v8_{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let xpui = dir.join("xpui");
        let mut blob = vec![0xFFu8, 0xFEu8];
        blob.extend_from_slice(&encode_utf16le("junk header "));
        blob.extend_from_slice(&encode_utf16le(
            "var __webpack_modules__={1:()=>{}};//# sourceMappingURL=xpui-modules.js.map",
        ));
        blob.extend_from_slice(&encode_utf16le(" trailing"));

        fs::write(dir.join("v8_context_snapshot.bin"), blob).unwrap();

        let extracted = extract_v8_snapshot(&dir, &xpui).unwrap();
        assert!(extracted);

        let content = fs::read_to_string(xpui.join("xpui-modules.js")).unwrap();
        assert!(content.starts_with("var __webpack_modules__={"));
        assert!(content.ends_with("xpui-modules.js.map"));
        let _ = fs::remove_dir_all(&dir);
    }
}
