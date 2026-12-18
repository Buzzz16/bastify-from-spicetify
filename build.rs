use std::env;
use std::fs;
use std::path::PathBuf;

fn push_u16(buf: &mut Vec<u8>, v: u16) {
    buf.extend_from_slice(&v.to_le_bytes());
}

fn push_u32(buf: &mut Vec<u8>, v: u32) {
    buf.extend_from_slice(&v.to_le_bytes());
}

fn write_u32_at(buf: &mut [u8], off: usize, v: u32) {
    buf[off..off + 4].copy_from_slice(&v.to_le_bytes());
}

/// Builds a minimal x86_64 Windows COFF object (.o) containing a `.rsrc` section
/// with RT_ICON (3) and RT_GROUP_ICON (14) parsed from a standard `.ico` file.
/// Works natively with both MinGW `ld` and MSVC `link.exe` with zero external tools.
fn build_coff_icon_obj(ico: &[u8]) -> Option<Vec<u8>> {
    if ico.len() < 6 {
        return None;
    }
    let count = u16::from_le_bytes([ico[4], ico[5]]) as usize;
    if count == 0 || ico.len() < 6 + count * 16 {
        return None;
    }

    let mut icon_blobs: Vec<&[u8]> = Vec::with_capacity(count);
    let mut grp_blob = Vec::with_capacity(6 + count * 14);
    grp_blob.extend_from_slice(&ico[0..6]);

    for i in 0..count {
        let entry_off = 6 + i * 16;
        let bytes_in_res = u32::from_le_bytes([
            ico[entry_off + 8],
            ico[entry_off + 9],
            ico[entry_off + 10],
            ico[entry_off + 11],
        ]) as usize;
        let img_off = u32::from_le_bytes([
            ico[entry_off + 12],
            ico[entry_off + 13],
            ico[entry_off + 14],
            ico[entry_off + 15],
        ]) as usize;
        if img_off + bytes_in_res > ico.len() {
            return None;
        }
        icon_blobs.push(&ico[img_off..img_off + bytes_in_res]);
        let icon_id = (i + 1) as u16;
        grp_blob.extend_from_slice(&ico[entry_off..entry_off + 12]);
        grp_blob.extend_from_slice(&icon_id.to_le_bytes());
    }

    // Build `.rsrc` section payload
    let mut rsrc = Vec::with_capacity(ico.len() + 1024);

    let push_dir_header = |buf: &mut Vec<u8>, id_entries: u16| {
        push_u32(buf, 0); // Characteristics
        push_u32(buf, 0); // TimeDateStamp
        push_u16(buf, 0); // MajorVersion
        push_u16(buf, 0); // MinorVersion
        push_u16(buf, 0); // NumberOfNamedEntries
        push_u16(buf, id_entries);
    };

    // Level 1: Root directory (2 entries: type 3 = RT_ICON, type 14 = RT_GROUP_ICON)
    push_dir_header(&mut rsrc, 2);
    push_u32(&mut rsrc, 3);
    let root_icon_off_pos = rsrc.len();
    push_u32(&mut rsrc, 0);
    push_u32(&mut rsrc, 14);
    let root_grp_off_pos = rsrc.len();
    push_u32(&mut rsrc, 0);

    // Level 2a: RT_ICON directory (count entries: id 1..=count)
    let l2_icon_off = rsrc.len() as u32;
    write_u32_at(&mut rsrc, root_icon_off_pos, 0x8000_0000 | l2_icon_off);
    push_dir_header(&mut rsrc, count as u16);
    let mut l2_icon_off_positions = Vec::with_capacity(count);
    for i in 0..count {
        push_u32(&mut rsrc, (i + 1) as u32);
        l2_icon_off_positions.push(rsrc.len());
        push_u32(&mut rsrc, 0);
    }

    // Level 2b: RT_GROUP_ICON directory (1 entry: id 1)
    let l2_grp_off = rsrc.len() as u32;
    write_u32_at(&mut rsrc, root_grp_off_pos, 0x8000_0000 | l2_grp_off);
    push_dir_header(&mut rsrc, 1);
    push_u32(&mut rsrc, 1);
    let l2_grp_off_pos = rsrc.len();
    push_u32(&mut rsrc, 0);

    // Level 3: Language directories (0x0409 en-US) for each icon + 1 group icon
    let mut l3_data_off_positions = Vec::with_capacity(count + 1);
    for pos in l2_icon_off_positions {
        let l3_off = rsrc.len() as u32;
        write_u32_at(&mut rsrc, pos, 0x8000_0000 | l3_off);
        push_dir_header(&mut rsrc, 1);
        push_u32(&mut rsrc, 0x0409);
        l3_data_off_positions.push(rsrc.len());
        push_u32(&mut rsrc, 0);
    }
    {
        let l3_off = rsrc.len() as u32;
        write_u32_at(&mut rsrc, l2_grp_off_pos, 0x8000_0000 | l3_off);
        push_dir_header(&mut rsrc, 1);
        push_u32(&mut rsrc, 0x0409);
        l3_data_off_positions.push(rsrc.len());
        push_u32(&mut rsrc, 0);
    }

    // Leaf IMAGE_RESOURCE_DATA_ENTRY entries (16 bytes each)
    let mut leaf_rva_positions = Vec::with_capacity(count + 1);
    for (idx, pos) in l3_data_off_positions.into_iter().enumerate() {
        let entry_off = rsrc.len() as u32;
        write_u32_at(&mut rsrc, pos, entry_off);
        let payload_len = if idx < count {
            icon_blobs[idx].len() as u32
        } else {
            grp_blob.len() as u32
        };
        leaf_rva_positions.push(rsrc.len());
        push_u32(&mut rsrc, 0); // OffsetToData (patched + relocated)
        push_u32(&mut rsrc, payload_len);
        push_u32(&mut rsrc, 0); // CodePage
        push_u32(&mut rsrc, 0); // Reserved
    }

    // Append raw payloads (4-byte aligned) and patch OffsetToData
    for (idx, rva_pos) in leaf_rva_positions.iter().enumerate() {
        while rsrc.len() % 4 != 0 {
            rsrc.push(0);
        }
        let payload_off = rsrc.len() as u32;
        write_u32_at(&mut rsrc, *rva_pos, payload_off);
        if idx < count {
            rsrc.extend_from_slice(icon_blobs[idx]);
        } else {
            rsrc.extend_from_slice(&grp_blob);
        }
    }
    while rsrc.len() % 4 != 0 {
        rsrc.push(0);
    }

    // Assemble x86_64 COFF object file
    let num_relocs = leaf_rva_positions.len();
    let raw_data_ptr = 20u32 + 40u32;
    let reloc_ptr = raw_data_ptr + rsrc.len() as u32;
    let sym_ptr = reloc_ptr + (num_relocs * 10) as u32;

    let mut coff = Vec::with_capacity(sym_ptr as usize + 22);

    // COFF File Header (20 bytes)
    push_u16(&mut coff, 0x8664); // IMAGE_FILE_MACHINE_AMD64
    push_u16(&mut coff, 1); // NumberOfSections
    push_u32(&mut coff, 0); // TimeDateStamp
    push_u32(&mut coff, sym_ptr); // PointerToSymbolTable
    push_u32(&mut coff, 1); // NumberOfSymbols
    push_u16(&mut coff, 0); // SizeOfOptionalHeader
    push_u16(&mut coff, 0); // Characteristics

    // Section Header `.rsrc` (40 bytes)
    coff.extend_from_slice(b".rsrc\0\0\0");
    push_u32(&mut coff, 0); // VirtualSize
    push_u32(&mut coff, 0); // VirtualAddress
    push_u32(&mut coff, rsrc.len() as u32); // SizeOfRawData
    push_u32(&mut coff, raw_data_ptr); // PointerToRawData
    push_u32(&mut coff, reloc_ptr); // PointerToRelocations
    push_u32(&mut coff, 0); // PointerToLinenumbers
    push_u16(&mut coff, num_relocs as u16); // NumberOfRelocations
    push_u16(&mut coff, 0); // NumberOfLinenumbers
    push_u32(&mut coff, 0x4000_0040); // INITIALIZED_DATA | MEM_READ

    // Section data
    coff.extend_from_slice(&rsrc);

    // Relocations (IMAGE_REL_AMD64_ADDR32NB = 3 against `.rsrc` section symbol 0)
    for rva_pos in leaf_rva_positions {
        push_u32(&mut coff, rva_pos as u32);
        push_u32(&mut coff, 0); // SymbolTableIndex = 0 (.rsrc)
        push_u16(&mut coff, 3); // IMAGE_REL_AMD64_ADDR32NB
    }

    // Symbol 0: `.rsrc` section symbol (18 bytes)
    coff.extend_from_slice(b".rsrc\0\0\0");
    push_u32(&mut coff, 0); // Value
    push_u16(&mut coff, 1); // SectionNumber (1-based)
    push_u16(&mut coff, 0); // Type
    coff.push(3); // StorageClass = IMAGE_SYM_CLASS_STATIC
    coff.push(0); // NumberOfAuxSymbols

    // Empty String Table (4 bytes)
    push_u32(&mut coff, 4);

    Some(coff)
}

fn main() {
    println!("cargo:rerun-if-changed=assets/spotify.ico");

    let target_os = env::var("CARGO_CFG_TARGET_OS").unwrap_or_default();
    let target_arch = env::var("CARGO_CFG_TARGET_ARCH").unwrap_or_default();
    if target_os != "windows" || target_arch != "x86_64" {
        return;
    }

    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let ico_path = manifest_dir.join("assets").join("spotify.ico");
    let Ok(ico_bytes) = fs::read(&ico_path) else {
        return;
    };

    if let Some(obj_bytes) = build_coff_icon_obj(&ico_bytes) {
        let out_dir = PathBuf::from(env::var("OUT_DIR").unwrap());
        let obj_path = out_dir.join("bastify-icon.o");
        if fs::write(&obj_path, obj_bytes).is_ok() {
            println!("cargo:rustc-link-arg-bin=bastify-launch={}", obj_path.display());
        }
    }
}
