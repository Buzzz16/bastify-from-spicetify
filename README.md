# Bastify

**Bastify** adalah *patcher* Spotify Desktop yang ditulis ulang dengan **Rust** sebagai alternatif **Spicetify** yang jauh lebih ringan, cepat (paralel dengan `rayon` & `aho-corasick`), bersih dari kode *legacy*, tetap **kompatibel penuh** dengan tema, ekstensi, dan custom apps Spicetify — plus dilengkapi **Smart Launcher** (otomatis aktif kembali tiap Spotify update) dan **Spotify Performance Mode**.

---

## Fitur Utama

- **Super Cepat & Mandiri**: Binary tunggal (`bastify.exe` & `bastify-launch.exe`) tanpa runtime tambahan. `spicetifyWrapper.js` dan fallback `css-map.json` sudah di-embed langsung ke dalam binary.
- **Full-Feature & Kompatibel Spicetify**:
  - **Tema**: `color.ini`, `user.css`, `theme.js`, `assets/`, dan penggantian warna otomatis (`--spice-*`).
  - **Extensions**: `.js` dan `.mjs` (termasuk dukungan `// spicetify_map`).
  - **Custom Apps**: Pembungkusan chunk rspack/webpack otomatis (`index.js`, `manifest.json`, `style.css`, `assets`).
  - **V8 Snapshot (Spotify 1.2.64+)**: Otomatis mengekstrak `xpui-modules.js` dari `v8_context_snapshot*.bin`.
- **Smart Launcher (`bastify-launch.exe`)**:
  - Berjalan **tanpa jendela CMD hitam** dan **0% RAM di background**.
  - Saat Spotify tidak berubah: langsung membuka Spotify (~3–5 ms overhead).
  - Saat Spotify baru saja update: otomatis melakukan `backup -> preprocess -> apply` dalam < 1 detik, lalu membuka Spotify.
  - **Anti-Blank-Screen Fallback**: Jika major update Spotify membuat hook JS gagal, otomatis turun ke mode CSS-only sehingga Spotify tetap bisa dibuka.
- **Spotify Performance Mode (`[performance]`)**:
  - Preset `default`, `balanced` (default), dan `lite` (membatasi heap V8, proses renderer CEF, mematikan blur/video Canvas/telemetry, serta *auto-prune* cache `Storage/`).
- **Utilitas Lengkap**: `bastify doctor`, `bastify devtools on/off`, `bastify updates block/allow`, `bastify clean-cache`, dan `bastify import-spicetify`.

---

## Cara Build

Pastikan **Rust (`cargo`)** sudah terpasang, lalu jalankan di dalam folder `bastify/`:

```powershell
cargo build --release
```

Hasil build akan tersedia di:
- `target\release\bastify.exe` — CLI utama
- `target\release\bastify-launch.exe` — Smart Launcher (GUI subsystem, tanpa jendela terminal)

*(Opsional)* Tambahkan folder `target\release\` (atau salin kedua `.exe` ke folder seperti `C:\Tools\bastify\`) ke **Windows PATH** agar perintah `bastify` bisa dijalankan dari terminal mana saja.

---

## Cara Pakai Cepat (Quick Start)

### 1. Inisialisasi Konfigurasi
```powershell
bastify init
```
Perintah ini otomatis mendeteksi instalasi Spotify di `%APPDATA%\Spotify` dan membuat file konfigurasi di:
`%APPDATA%\bastify\bastify.toml`

*(Jika sebelumnya kamu sudah memakai Spicetify, cukup jalankan `bastify import-spicetify` untuk menyalin semua Tema, Ekstensi, CustomApps, dan setting lama secara otomatis!)*

### 2. Patch & Jalankan Spotify
```powershell
bastify sync
```
Perintah ini akan otomatis menutup Spotify (jika sedang jalan), melakukan backup + preprocess paralel, menerapkan tema/ekstensi, lalu membuka Spotify kembali.

### 3. Pasang Smart Launcher (Agar Auto-Aktif Tiap Spotify Update!)
```powershell
bastify install-launcher
```
Ini akan membuat shortcut **"Spotify (Bastify)"** di **Desktop** dan **Start Menu** dengan ikon asli Spotify.
- **Pin shortcut ini ke Taskbar** dan gunakan untuk membuka Spotify sehari-hari.
- Setiap kali Spotify update, cukup klik shortcut tersebut — Bastify akan otomatis melakukan *auto-heal* di balik layar (plus notifikasi Toast Windows) dan langsung membuka Spotify dalam kondisi sudah ter-patch!

---

## Cara Pasang Tema, Ekstensi, & Custom Apps

Semua aset ditaruh di folder data Bastify (`%APPDATA%\bastify\`):

| Jenis | Lokasi Folder | Cara Mengaktifkan di `bastify.toml` |
| :--- | :--- | :--- |
| **Tema** | `%APPDATA%\bastify\Themes\<NamaTema>\` (`color.ini`, `user.css`, opsional `theme.js`, `assets/`) | `current_theme = "NamaTema"` dan `color_scheme = "NamaSkema"` |
| **Extension** | `%APPDATA%\bastify\Extensions\nama.js` (atau `.mjs`) | `extensions = ["nama.js"]` |
| **Custom App** | `%APPDATA%\bastify\CustomApps\<NamaApp>\` (`index.js`, `manifest.json`, `style.css`) | `custom_apps = ["NamaApp"]` |

Setelah mengedit `bastify.toml` atau mengedit CSS tema:
- Untuk perubahan tema/ekstensi cepat: jalankan `bastify refresh` lalu reload Spotify (`Ctrl+Shift+R`).
- Untuk perubahan custom apps / flags: jalankan `bastify sync`.

---

## Contoh `bastify.toml`

```toml
[paths]
spotify_path = "" # Kosongkan untuk auto-detect %APPDATA%\Spotify
prefs_path = ""
data_dir = ""

[theme]
current_theme = "MyTheme"
color_scheme = "Dark"
inject_css = true
inject_theme_js = true
replace_colors = true
overwrite_assets = false

[preprocess]
disable_sentry = true
disable_ui_logging = true
remove_rtl_rule = true
expose_apis = true
remote_css_map = true

[features]
extensions = ["adblock.js", "shuffle+.js"]
custom_apps = []
sidebar_config = false
home_config = false
experimental_features = false

[performance]
preset = "balanced" # "default" | "balanced" | "lite"
max_cache_mb = 1024 # Auto-prune cache Storage jika > 1 GB (0 = mati)
disable_gpu = false # true jika ingin hemat VRAM / baterai laptop
extra_cef_flags = []

[launcher]
toast_on_heal = true
css_only_fallback = true
```

---

## Daftar Lengkap Perintah CLI

| Perintah | Fungsi |
| :--- | :--- |
| `bastify init` | Membuat `bastify.toml` & folder data, auto-detect Spotify |
| `bastify status` | Melihat status Spotify (`STOCK`/`APPLIED`/`MIXED`), versi, tema, preset performa |
| `bastify sync` | Backup (jika perlu) + apply + restart Spotify sekaligus |
| `bastify backup` | Hanya backup `.spa` + preprocess paralel |
| `bastify apply [--css-only]` | Menerapkan hasil preprocess + tema/ekstensi/custom apps |
| `bastify refresh` | Reload cepat CSS tema, `theme.js`, dan ekstensi |
| `bastify restore` | Mengembalikan Spotify ke kondisi asli (stock) |
| `bastify launch` | Menjalankan logika Smart Launcher dari CLI |
| `bastify install-launcher` | Membuat shortcut Desktop & Start Menu berikon Spotify |
| `bastify doctor` | Mengecek kesehatan hook JS & status injeksi pada Spotify |
| `bastify devtools on\|off` | Mengaktifkan/mematikan Chrome DevTools di Spotify |
| `bastify updates block\|allow` | Opsional: memblokir/mengizinkan auto-update di `Spotify.exe` |
| `bastify clean-cache [--max-mb N]` | Membersihkan cache lama di `%LOCALAPPDATA%\Spotify\Storage` |
| `bastify import-spicetify` | Migrasi otomatis tema, ekstensi, custom apps & config dari Spicetify |

---

## Troubleshooting

- **Spotify gagal di-patch saat update besar?** Cek log di `%APPDATA%\bastify\bastify.log` dan jalankan `bastify doctor`. Smart Launcher tetap akan membuka Spotify dalam mode aman (*CSS-only* atau *stock*) agar Spotify tidak pernah macet.
- **Ingin kembali ke Spotify standar 100%?** Jalankan `bastify restore`.
- **Ingin Spotify lebih ringan di laptop RAM kecil?** Ubah `preset = "lite"` dan `disable_gpu = true` di bagian `[performance]` pada `bastify.toml`, lalu buka Spotify lewat shortcut **Spotify (Bastify)**.
