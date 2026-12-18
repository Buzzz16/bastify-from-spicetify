# Bastify — Architecture & Implementation Plan

> **Bastify** adalah *rewrite* modern dari [Spicetify CLI](https://github.com/spicetify/cli) menggunakan **Rust** — dirancang untuk menjadi jauh lebih ringan, cepat, bersih dari kode *legacy*, tetap *full-feature* (kompatibel penuh dengan tema, ekstensi, dan custom apps Spicetify), serta **otomatis aktif kembali saat Spotify update** melalui **Smart Launcher**.

---

## 1. Hasil Bedah Kode `spicetify/cli` (Referensi: `_ref/spicetify-cli`)

Spotify Desktop dibangun di atas **CEF (Chromium Embedded Framework)**. Seluruh antarmuka webnya dikemas dalam arsip ZIP berekstensi `.spa` di folder `%APPDATA%\Spotify\Apps\`.

### 1.1 Titik-Titik yang Disentuh / Ditimpa

| Lokasi / File | Peran di Spotify | Apa yang Dilakukan Patcher |
| :--- | :--- | :--- |
| `%APPDATA%\Spotify\Apps\xpui.spa` & `login.spa` | Paket ZIP berisi UI web (`index.html`, `xpui*.js`, `xpui*.css`) | Diekstrak ke backup, lalu `.spa` dihapus dan diganti folder unpacked `Apps\xpui\` & `Apps\login\`. CEF otomatis memuat folder unpacked jika `.spa` tidak ada. |
| `%APPDATA%\Spotify\v8_context_snapshot*.bin` | Snapshot biner V8 (Spotify **1.2.64+**) yang menyembunyikan `__webpack_modules__` | Membaca string UTF-16 antara marker `var __webpack_modules__={` hingga `xpui-modules.js.map`, lalu menyimpannya sebagai `Apps\xpui\xpui-modules.js` dan menyuntikkannya ke `index.html`. |
| `%APPDATA%\Spotify\prefs` | File konfigurasi & versi aktif Spotify | Dibaca untuk mendeteksi versi Spotify saat ini (`app.last-launched-version`). |
| `%LOCALAPPDATA%\Spotify\offline.bnk` | Cache biner lokal Spotify | Mem-patch 2 byte setelah marker `app-developer` menjadi byte `50` (`'2'`) untuk mengaktifkan Chrome DevTools. |
| `%APPDATA%\Spotify\Spotify.exe` | Binary utama Spotify | Opsional: patch string `desktop-update/v2/update` → `desktop-update/no/thanks` untuk blokir update. |

### 1.2 Alur Pipeline Spicetify

```mermaid
flowchart LR
    A["Spotify Apps/*.spa\n(STOCK / MIXED)"] --> B["1. Backup\nCopy .spa & Extract"]
    B --> C["2. Preprocess\nV8 Snapshot + CSS Map\n+ JS API Hooks + Color Vars"]
    C --> D["Cache Lokal\nRaw/ & Themed/"]
    D --> E["3. Apply\nCopy ke Apps/xpui/\n+ Inject Theme, Ext, CustomApps"]
    E --> F["Spotify Patched\n(APPLIED)"]
```

### 1.3 Cara Kerja Sistem Tema
1. **De-obfuscation (`css-map.json`)**: Spotify mengacak nama class CSS (misal `main-card-card` → hash acak). Saat `preprocess`, seluruh file `.js` dan `.css` diterjemahkan kembali memakai `css-map.json` (bisa dari cache lokal atau fetch dari upstream).
2. **Penggantian Warna Bawaan (`replace_colors`)**: Warna *hardcoded* di CSS Spotify (`#121212`, `#181818`, `#1db954`, `rgba(255,255,255,...)`, dll.) dan beberapa literal di JS diganti menjadi CSS variables `var(--spice-*)` dan `rgba(var(--spice-rgb-*), ...)`.
3. **Injeksi Tema (`apply`)**:
   - `color.ini` → dikonversi menjadi `Apps\xpui\colors.css` berisi `:root { --spice-*: #...; --spice-rgb-*: r,g,b; }`.
   - `user.css` → disalin ke `Apps\xpui\user.css`.
   - `theme.js` (opsional) → disalin ke `Apps\xpui\extensions\theme.js`.
   - `assets/` (opsional) → disalin ke `Apps\xpui\`.
   - `index.html` → disisipi `<link>` untuk `colors.css` & `user.css` tepat setelah tag `<body>`.

### 1.4 Cara Kerja Extensions & Custom Apps
- **`spicetifyWrapper.js`**: Disuntikkan ke `Apps\xpui\helper\spicetifyWrapper.js` untuk membungkus API internal Spotify yang sudah diekspos oleh regex `preprocess` ke objek global `window.Spicetify` (`Player`, `Platform`, `URI`, `CosmosAsync`, `GraphQL`, `ContextMenuV2`, `Snackbar`, `React`, `Tippy`, dll.).
- **Extensions (`.js` / `.mjs`)**: Disalin ke `Apps\xpui\extensions\` dan dimuat lewat `<script defer>` sebelum `</body>`.
- **Custom Apps**: Dibungkus menjadi chunk webpack/rspack (`spicetify-routes-<nama>.js` & `.css`), didaftarkan ke chunk map + React Router lazy routes + tombol navigasi (`_renderNavLinks`) di `xpui-modules.js` / `xpui-snapshot.js`.

---

## 2. Scope Bastify: Dipertahankan vs Dipangkas

Agar tetap **full-feature** tapi jauh lebih ringan, cepat, dan mudah dirawat:

| Kategori | Dipertahankan (Full-Feature) | Dipangkas / Disederhanakan |
| :--- | :--- | :--- |
| **Platform Target** | Windows-first (native Win32, zero overhead) | Kode percabangan Linux (Snap/Flatpak/AUR), macOS (`chflags`, `.app` bundle), dan Microsoft Store (AppX) yang rumit |
| **Versi Spotify** | Modern Spotify (**1.2.57+ / 1.2.64+ V8 Snapshot**) | Fallback regex untuk Spotify lawas (`<= 1.2.37`, `<= 1.2.45`, legacy `vendor~xpui.js`) |
| **Theme Engine** | Penuh: `color.ini`, `user.css`, `theme.js`, `assets/`, `css-map.json`, `replace_colors` | — |
| **Extensions & Custom Apps** | Kompatibel 100% dengan `window.Spicetify`, `.js`/`.mjs`, `manifest.json`, `spicetifyWrapper.js` | Fitur eksperimental/rapuh yang jarang dipakai bisa dibuat *opt-in* (`sidebar_config`, `home_config`, `exp_features`) |
| **Konfigurasi** | Satu file `bastify.toml` yang bersih & terstruktur | `config-xpui.ini` + perintah `spicetify config key val` yang verbose dan rawan typo |
| **Privacy & Dev** | `disable_sentry`, `disable_logging`, `remove_rtl`, `devtools` (`offline.bnk`), `block_updates` | — |
| **Performance Mode** | Preset `performance = "default" \| "balanced" \| "lite"` (CEF memory/process flags, UI debloat CSS, auto cache prune) | — |
| **Auto-Active** | **Smart Launcher** (`bastify-launch.exe`) terintegrasi | Manual `spicetify backup apply` tiap kali Spotify update |

---

## 3. Arsitektur Proyek Rust (`bastify`)

### 3.1 Struktur Direktori

```text
bastify/
├── Cargo.toml                 # Workspace / package definition
├── PLAN.md                    # Dokumen rencana ini
├── UPGRADE.md                 # Ide fitur upgrade di luar Spicetify standar
├── _ref/
│   └── spicetify-cli/         # Referensi lokal upstream (gitignored)
├── assets/
│   ├── css-map.json           # Bundled fallback CSS map
│   └── jsHelper/              # spicetifyWrapper.js & helper JS (di-embed via include_bytes!)
└── src/
    ├── main.rs                # Entrypoint CLI (bastify.exe)
    ├── bin/
    │   └── bastify-launch.rs  # GUI-subsystem Smart Launcher (tanpa window cmd hitam!)
    ├── cli.rs                 # Definisi subcommand (clap)
    ├── config.rs              # Parser bastify.toml & path resolver
    ├── spotify/
    │   ├── mod.rs             # Deteksi path instalasi, versi (prefs), validasi Release build
    │   ├── status.rs          # Deteksi state Apps/ (STOCK, APPLIED, MIXED, INVALID)
    │   ├── devtools.rs        # Patch biner offline.bnk
    │   └── updates.rs         # Opsional: toggle patch biner Spotify.exe
    ├── backup.rs              # Backup .spa, parallel unzip, restore
    ├── preprocess/
    │   ├── mod.rs             # Pipeline paralel (rayon) untuk .js, .css, .html
    │   ├── v8_snapshot.rs     # Ekstraksi UTF-16 __webpack_modules__ dari v8_context_snapshot*.bin
    │   ├── css_map.rs         # Multi-pattern replacement super cepat via Aho-Corasick
    │   ├── colors.rs          # Regex penggantian hex/rgba/hsla -> --spice-*
    │   ├── js_hooks.rs        # Regex expose window.Spicetify, GraphQL, ContextMenuV2, Sentry/Logging
    │   └── rtl.rs             # Penghapus rule CSS RTL
    ├── theme.rs               # Parser color.ini -> colors.css, user.css, theme.js, assets
    ├── apply.rs               # Copy cache ke Apps/, injeksi HTML, extensions, custom apps
    └── launcher.rs            # Logika Smart Launcher (fast fingerprint check -> auto-patch -> spawn)
```

### 3.2 Pilihan Crate Rust (Ringan & Cepat)

- **`clap`** (derive): Parsing CLI yang rapi dan cepat.
- **`serde` + `toml` + `serde_json`**: Konfigurasi `bastify.toml`, `manifest.json`, dan `css-map.json`.
- **`rayon`**: Paralelisme *data-parallel* untuk ekstraksi ZIP dan patching seluruh file `.js`/`.css`/`.html` di semua core CPU.
- **`zip`**: Ekstraksi `.spa` secara langsung tanpa tool eksternal.
- **`aho-corasick`**: Penggantian ribuan entri `css-map.json` dalam **satu pass linear** (jauh lebih cepat dari regex berulang).
- **`regex` + `memchr`**: Pencarian & patching JS/CSS dengan performa tinggi.
- **`blake3`**: Hashing super cepat untuk mendeteksi perubahan `xpui.spa` di Smart Launcher dalam hitungan milidetik.
- **`ureq`**: HTTP client sinkron yang sangat kecil (tanpa perlu runtime async berat seperti `tokio`) untuk auto-sync `css-map.json`.
- **`windows-sys`**: Integrasi native Windows (membuat shortcut `.lnk`, spawn proses detached, cek proses `Spotify.exe` berjalan).

> **Zero-Dependency Deployment**: File `spicetifyWrapper.js` dan fallback `css-map.json` di-embed langsung ke dalam binary Rust menggunakan `include_bytes!()` — hasil akhirnya cuma **1–2 file `.exe` mandiri** yang bisa ditaruh di mana saja.

---

## 4. Desain Smart Launcher (`bastify-launch.exe`)

Target utama: **0% RAM di background**, nyaris **0 ms delay** saat tidak ada update, dan **auto-heal < 1 detik** saat Spotify baru saja update.

### 4.1 Alur Eksekusi Smart Launcher

```mermaid
flowchart TD
    Start["User klik Shortcut Spotify\n(menjalankan bastify-launch.exe)"] --> CheckState["Cek state %APPDATA%\\Spotify\\Apps\\"]
    CheckState -->|"APPLIED & versi prefs cocok"| Launch["Langsung spawn Spotify.exe\n(~3-5 ms overhead)"]
    CheckState -->|"STOCK atau MIXED\n(Spotify baru update!)"| Kill["Pastikan proses Spotify tidak mengunci file"]
    Kill --> AutoHeal["Auto: Backup -> Preprocess -> Apply\n(Paralel Rust, ~300-800 ms)"]
    AutoHeal -->|"Sukses"| Launch
    AutoHeal -->|"Gagal (mis. major update ekstrem)"| Fallback["Restore/biarkan stock + catat log error\n+ tetap jalankan Spotify.exe\n(tidak bikin Spotify gagal buka!)"]
    Fallback --> Launch
```

### 4.2 Detail Teknis Penting
1. **Tanpa Flash Jendela Terminal**: `bastify-launch.rs` dikompilasi dengan `#![windows_subsystem = "windows"]` sehingga saat diklik dari Desktop/Start Menu/Taskbar, tidak ada kedipan jendela CMD/PowerShell.
2. **Fast-Path Check (~3 ms)**:
   - Cukup cek isi direktori `Apps/` (apakah ada file `.spa` baru → `STOCK`/`MIXED`) dan bandingkan string versi di `prefs` dengan `state.json` milik Bastify.
   - Jika `APPLIED` dan versi sama → langsung `Command::new(spotify_exe).spawn()` dan exit.
3. **Fail-Safe Design**:
   - Jika suatu saat Spotify melakukan perubahan besar yang membuat salah satu *JS hook* gagal, Smart Launcher **tidak boleh memblokir Spotify terbuka**. Ia akan mencatat error ke `bastify.log`, tetap menerapkan tema CSS (yang aman dari perubahan JS), dan tetap membuka Spotify.
4. **Installer Shortcut Otomatis (`bastify install-launcher`)**:
   - Otomatis mengganti target shortcut Spotify di Desktop & Start Menu agar mengarah ke `bastify-launch.exe` sambil tetap memakai **ikon asli `Spotify.exe`**, sehingga pengalaman pengguna terasa 100% native.

### 4.3 Built-in Spotify Performance Mode (`performance` di `bastify.toml`)
Karena Bastify mengontrol *frontend patching* sekaligus argumen peluncuran `Spotify.exe`, tersedia 3 preset performa bawaan:

| Preset | CEF / Chromium Flags (`bastify-launch.exe`) | Frontend & Disk Optimizations |
| :--- | :--- | :--- |
| **`default`** | Tanpa flag tambahan | Hanya patch standar (`disable_sentry`, `disable_logging` sesuai config) |
| **`balanced`** *(Recommended)* | `--js-flags="--max-old-space-size=384"`, `--disable-background-networking`, `--disable-component-update`, `--disable-speech-api` | `disable_sentry`, `disable_logging`, `remove_rtl`, auto-prune cache jika > `1024 MB` |
| **`lite`** | `--js-flags="--max-old-space-size=256"`, `--renderer-process-limit=2`, `--disable-gpu` *(opsional)*, `--disable-background-networking`, `--disable-speech-api` | Semua dari `balanced` + CSS *Lite UI* (matikan `backdrop-filter: blur()`, animasi berat, banner promo, video preview/Canvas) + auto-prune cache jika > `512 MB` |

```toml
[performance]
preset = "balanced"        # "default" | "balanced" | "lite"
max_cache_mb = 1024        # 0 untuk nonaktif
disable_gpu = false        # true jika ingin hemat VRAM/baterai laptop
extra_cef_flags = []       # flag tambahan custom
```

---

## 5. Rancangan Perintah CLI (`bastify.exe`)

```bash
bastify init                  # Generate bastify.toml & deteksi otomatis folder Spotify
bastify status                # Cek status Spotify (STOCK/APPLIED/MIXED), versi, tema & ekstensi aktif
bastify backup                # Backup .spa + extract + preprocess (paralel)
bastify apply                 # Terapkan tema, ekstensi, custom apps ke Spotify
bastify sync                  # Pintasan pintar: backup (jika perlu) + apply + restart Spotify
bastify refresh               # Cepat: hanya reload warna, user.css, theme.js, & ekstensi (tanpa copy ulang semua file)
bastify restore               # Kembalikan Spotify ke kondisi stock murni
bastify launch                # Jalankan logika Smart Launcher (cek -> auto-heal -> buka Spotify)
bastify install-launcher      # Pasang shortcut Desktop/Start Menu dengan ikon Spotify
bastify devtools [on|off]     # Toggle Chrome DevTools di offline.bnk
bastify updates [block|allow] # Opsional: toggle blokir auto-update di Spotify.exe
```

---

## 6. Roadmap Implementasi Bertahap

### Phase 1 — Pondasi & Backup Engine
- [ ] Inisialisasi proyek Cargo di `bastify/` dengan profil release optimal (`lto = true`, `opt-level = 3`, `strip = true`).
- [ ] Implementasi `config.rs` (`bastify.toml`), `spotify/mod.rs` (deteksi path & versi dari `prefs`), dan `spotify/status.rs`.
- [ ] Implementasi `backup.rs` (copy `.spa`, parallel unzip, dan `restore`).

### Phase 2 — Preprocess Engine (Inti Patching)
- [ ] Porting ekstraktor `v8_context_snapshot*.bin` (UTF-16 marker scanner menggunakan `memchr`).
- [ ] Implementasi `css_map.rs` menggunakan `aho-corasick` + auto-fetch/cache `css-map.json` dari upstream Spicetify.
- [ ] Porting `colors.rs`, `rtl.rs`, dan `js_hooks.rs` (hanya fokus pada Spotify modern `1.2.57+`, tanpa bloat legacy).
- [ ] Jalankan seluruh pipeline secara paralel dengan `rayon` + benchmark kecepatan vs Spicetify Go.

### Phase 3 — Theme, Extensions, & Custom Apps (`apply` & `refresh`)
- [ ] Embed `spicetifyWrapper.js` dan helper JS ke dalam binary.
- [ ] Implementasi `theme.rs` (`color.ini` parser → `colors.css`, `user.css`, `theme.js`, `assets/`, `spicetify-config.json`).
- [ ] Implementasi `apply.rs`: injeksi `index.html`, copy extensions (`.js`/`.mjs` dengan dukungan `// spicetify_map`), dan bundler chunk Custom Apps.
- [ ] Implementasi `bastify refresh` untuk iterasi tema/ekstensi super cepat.

### Phase 4 — Smart Launcher, Performance Mode & Utilitas Windows
- [ ] Implementasi `launcher.rs` & binary GUI `bastify-launch.exe` beserta injeksi CEF flags dari `[performance]`.
- [ ] Implementasi *Auto-Prune Cache* (`Storage/`) & preset CSS *Lite UI* (`lite` / `balanced` / `default`).
- [ ] Implementasi `bastify install-launcher` (shortcut `.lnk` otomatis berikon Spotify).
- [ ] Porting `devtools.rs` (`offline.bnk`) dan `updates.rs` (`Spotify.exe`).

### Phase 5 — Verifikasi & Upgrade
- [ ] Uji coba langsung di Spotify lokal: tes tema Spicetify populer, ekstensi populer, custom apps, serta simulasi update Spotify (`restore` → klik `bastify-launch.exe`).
- [ ] Pilih dan kerjakan fitur-fitur unggulan dari [`UPGRADE.md`](./UPGRADE.md).
