# Bastify

**Bastify** adalah *patcher* Spotify Desktop yang ditulis ulang dengan **Rust** sebagai alternatif **Spicetify** yang jauh lebih ringan, cepat (paralel dengan `rayon` & `aho-corasick`), bersih dari kode *legacy*, tetap **kompatibel penuh** dengan tema, ekstensi, dan custom apps Spicetify — plus dilengkapi **Glass UI Redesign (0% Lag)**, **Bastify Studio**, **Modular Bottom Dock & 2D Diorama**, **Smart Launcher**, dan **Spotify Performance Mode**.

<p align="center">
  <img src="docs/media/hero-ambient-themes.gif" alt="Bastify Glass UI — Tampilan Asli Spotify Desktop (Home, Artist & Liquid Glass Playlist)" width="100%" />
  <br />
  <sub><b>Tampilan Asli Bastify di Spotify Desktop (0% Lag)</b> — Floating Topbar & Player Capsule, Ambient Color otomatis mengikuti cover lagu, Full-Bleed Artist Banner, dan Rounded Liquid Glass Playlist Panel.</sub>
</p>

---

## Instalasi Instan (1 Perintah di Terminal)

### Opsi 1 — PowerShell One-Liner (Direkomendasikan, Tanpa Node.js / Rust)
Buka **PowerShell** lalu jalankan:
```powershell
irm https://raw.githubusercontent.com/Buzzz16/bastify-from-spicetify/main/install.ps1 | iex
```
Script ini akan otomatis:
1. Mengunduh `bastify.exe` & `bastify-launch.exe` dari **GitHub Releases** (atau fallback build via Cargo jika release belum tersedia).
2. Memasang tema bawaan **BastifyViolet** ke `%APPDATA%\bastify\Themes\`.
3. Menambahkan `bastify` ke **User PATH** Windows.
4. Menjalankan `bastify init`, `bastify sync`, dan `bastify install-launcher` sehingga Spotify langsung ter-patch + shortcut **Spotify (Bastify)** terpasang di Desktop & Start Menu.

> **Tips opsional:**
> - Hanya pasang binary tanpa langsung patch Spotify: `$env:BASTIFY_NO_SYNC="1"; irm https://raw.githubusercontent.com/Buzzz16/bastify-from-spicetify/main/install.ps1 | iex`
> - Pilih versi tertentu: `$env:BASTIFY_VERSION="v0.1.0"; irm ... | iex`

---

### Opsi 2 — Lewat `npx` / `npm` (Untuk Pengguna Node.js ≥ 18)

**Langsung jalankan tanpa clone (`npx`):**
```powershell
npx github:Buzzz16/bastify-from-spicetify
```
*(Menjalankan tanpa argumen otomatis menjalankan setup penuh: unduh binary, pasang tema, `init`, `sync`, dan `install-launcher`.)*

Atau jalankan perintah spesifik langsung lewat `npx`:
```powershell
npx github:Buzzz16/bastify-from-spicetify status
npx github:Buzzz16/bastify-from-spicetify refresh
npx github:Buzzz16/bastify-from-spicetify doctor
npx github:Buzzz16/bastify-from-spicetify restore
```

**Install global via `npm` agar perintah `bastify` selalu tersedia:**
```powershell
npm install -g github:Buzzz16/bastify-from-spicetify
bastify setup
```
*(Jika paket sudah dipublish ke npm registry sebagai `bastify-spotify`, kamu cukup jalankan `npx bastify-spotify` atau `npm i -g bastify-spotify`.)*

- Untuk memperbarui binary lokal ke release terbaru lewat wrapper npm: `bastify --upgrade-bin`

---

### Opsi 3 — Build Manual dari Source (Rust / Cargo)
Pastikan **Rust (`cargo`)** sudah terpasang, lalu jalankan di dalam folder repo:
```powershell
git clone https://github.com/Buzzz16/bastify-from-spicetify.git
cd bastify-from-spicetify
cargo build --release
```
Hasil build tersedia di:
- `target\release\bastify.exe` — CLI utama
- `target\release\bastify-launch.exe` — Smart Launcher (GUI subsystem tanpa jendela CMD + ikon Spotify tertanam otomatis via `build.rs`)

---

## Preview UI & Fitur (Foto & Animasi)

### 1. Floating Liquid Glass, Hybrid Non-Home Panel & Floating Player
Panel playlist, album, dan artist tampil **rounded (`24px`) & Liquid Glass** dengan jarak simetris saat sidebar kiri dalam mode *Hide*, tanpa scrollbar yang mengganggu, dan kapsul player bawah benar-benar melayang.

<p align="center">
  <img src="docs/media/playlist-liquid-glass.jpg" alt="Bastify Liquid Glass Playlist Panel & Floating Bottom Player" width="100%" />
</p>

---

### 2. Full-Bleed Artist & Daily Mix Banner
Banner artis dan *Daily Mix* menyatu mulus (*seamless fade*) ke latar ambient tanpa kotak kaku maupun bar warna bertabrakan di bagian atas.

<p align="center">
  <img src="docs/media/artist-fullbleed-banner.jpg" alt="Bastify Full-Bleed Artist Banner & Frameless Topbar" width="100%" />
</p>

---

### 3. Floating Sidebars — Tombol Pin / Hide & Zen Now Playing View
- **Sidebar Kiri**: tombol **Pin (`📌`)** langsung di header *Your Library* untuk berganti cepat antara mode **Pin** dan **Hide** (lengkap dengan sensor tepi kiri `12px` anti-stuck pada halaman non-Home).
- **Sidebar Kanan (Zen Mode)**: menyembunyikan kartu *Merch*, *On tour*, *Credits*, dan *Related music videos* sehingga fokus pada cover lagu, lirik, dan profil artis.

<p align="center">
  <img src="docs/media/sidebars-zen-pin.jpg" alt="Floating Left Sidebar Pin/Hide & Zen Now Playing View" width="92%" />
</p>

---

### 4. Bastify Studio (Ikon Palet 🎨 di Pojok Kanan Atas)
Atur seluruh tampilan langsung di dalam Spotify secara *real-time* tanpa reload: **6 Preset Warna**, **5 Custom Color Picker**, **Ambient Color ikut cover lagu**, **Liquid Glass (0% Lag)**, **Zen Mode**, **Sidebar Pin/Hide**, hingga konfigurasi **Dock & Diorama** per sisi.

<p align="center">
  <img src="docs/media/bastify-studio.png" alt="Bastify Studio — Warna & Tema + Dock & Diorama" width="100%" />
</p>

---

### 5. Modular Living 2D Diorama (Pixel Art & Flat Vector — Animasi)
Mengisi ruang kosong di bawah sidebar kiri & kanan dengan dunia mini 2D **pure GPU CSS (0% Lag)** yang bereaksi ke status **Play / Pause** (joget & keluar not `♪ ♫` saat Play, tidur `zZz` saat Pause), siklus waktu (**Auto / Siang / Sore / Malam**), dan cuaca (**Cerah / Gerimis / Kunang² / Salju**). Klik rumah untuk menyalakan/mematikan lampu jendela, atau klik warga untuk memunculkan reaksi!

<p align="center">
  <img src="docs/media/diorama-living-2d.gif" alt="Bastify Living 2D Dioramas — Pixel Cozy Village & Vector Cozy Loft" width="100%" />
</p>

---

### 6. Functional Bottom Dock Widgets (Clock, Pomodoro, Mini Vinyl & Custom 2D — Animasi)
Slot kiri dan kanan bisa diisi bebas atau dicampur antara Diorama, **Jam Digital Minimalis**, **Pomodoro Focus Timer** (`25:00` / `05:00`), **Mini Vinyl Turntable** yang berputar mengikuti lagu, **Upload Custom 2D (GIF/PNG/WebP)**, atau dinonaktifkan secara independen.

<p align="center">
  <img src="docs/media/dock-widgets.gif" alt="Bastify Functional Dock Widgets — Clock, Pomodoro, Vinyl, Custom 2D" width="100%" />
</p>

---

### 7. Bastify Marketplace Redesign, Clean Profile Menu & Reset Default 1-Klik
- **Bastify Marketplace**: tampilan ulang penuh dengan *hero banner*, tombol cepat **Adjust** & **Reset Default**, tab pil, dan grid kartu glassy 60fps.
- **Profile Menu Bersih (A–Z)**: menyembunyikan *Upgrade to Premium*, *Support*, & *Your Updates*; memindahkan menu aplikasi (`File / Edit / View / Playback / Help`) ke **Menu**; serta menyediakan tombol **Reset Default** 1-klik tepat di bawah **Log out**.
- **Clean Frameless Titlebar**: tombol `— □ ✕` tersembunyi rapi (tekan **`F8`** kapan saja untuk menampilkan/menyembunyikan).

<p align="center">
  <img src="docs/media/marketplace-and-menu.png" alt="Bastify Marketplace Redesign, Clean Profile Menu & App Menu" width="100%" />
</p>

---

## Fitur Utama

### Engine Patcher & Performa
- **Super Cepat & Mandiri**: Binary tunggal tanpa runtime tambahan. `spicetifyWrapper.js`, `bastifyUI.js`, dan fallback `css-map.json` sudah di-embed langsung ke dalam binary.
- **Full-Feature & Kompatibel Spicetify**: Mendukung tema (`color.ini`, `user.css`, `theme.js`, `assets/`), extensions (`.js`/`.mjs`), custom apps (termasuk Spicetify Marketplace), dan ekstraksi V8 Snapshot (`v8_context_snapshot*.bin`).
- **Smart Launcher (`bastify-launch.exe`)**:
  - Tanpa jendela CMD hitam & **0% RAM di background**, berikon resmi Spotify.
  - Fast-path ~3–5 ms jika Spotify belum update; otomatis *auto-heal* (`backup -> preprocess -> apply`) dalam < 1 detik setiap Spotify update.
  - **Anti-Blank-Screen Fallback**: otomatis turun ke mode CSS-only jika major update Spotify memutus hook JS.
- **Spotify Performance Mode (`[performance]`)**: Preset `default`, `balanced`, dan `lite` (batas heap V8, limit renderer, auto-prune cache `Storage/`).

### Glass UI Redesign & Bastify Studio (0% Lag)
- **Floating Capsule Layout**: Topbar kapsul ganda, player bawah melayang, sidebar kiri & kanan melayang dengan sudut `24px`, scrollbar tersembunyi rapi, dan panel konten non-Home rounded & glassy.
- **Liquid Glass (0% Lag)**: Efek kilau kaca & tepi Fresnel murni CSS tanpa `backdrop-filter: blur` berat agar tetap mulus 60fps di Windows.
- **Bastify Studio (klik ikon Palet 🎨 di pojok kanan atas)**:
  - **6 Preset Warna** (`Violet`, `Midnight Blue`, `Deep Red`, `Graphite`, `Emerald`, `Amber`) + **5 Custom Color Picker**.
  - **Ambient Color Ikut Cover Lagu**: warna tema otomatis menyesuaikan warna dominan cover lagu setiap `songchange`.
  - **Zen Now Playing View**: menyembunyikan kartu Merch, On Tour/Live Events, Credits, dan Related Videos di sidebar kanan.
  - **Sidebar Kiri Pin / Hide**: tombol **Pin** langsung di header *Your Library* (Mode `Pin` normal vs Mode `Hide` floating + layout Hybrid simetris & sensor tepi kiri `12px` pada halaman non-Home; Home tetap utuh).
  - **Modular Floating Bottom Dock**: slot kiri & kanan independen (masing-masing bisa dimatikan/diatur bebas) berisi:
    - **Diorama 2D Hidup (Pixel Art Cozy Village & Flat Vector Cozy Loft)** yang bereaksi ke status Play/Pause (tidur `zZz` saat Pause, joget & keluar not `♪ ♫` saat Play), siklus **Siang/Sore/Malam**, dan **Cuaca** (`Cerah`, `Gerimis`, `Kunang²`, `Salju`).
    - **Widget Fungsional**: Jam Digital Minimalis, **Pomodoro Focus Timer** (`25:00` / `05:00`), **Mini Vinyl Turntable** dengan cover lagu asli yang berputar saat Play, serta **Upload Custom 2D (GIF / PNG / WebP)**.
- **Reset Default 1-Klik**: tombol **Reset Default** langsung di bawah **Log out** pada menu profil untuk kembali ke UI asli Spotify kapan saja (dan tombol **Aktifkan Redesign** untuk balik lagi).
- **Clean Frameless Titlebar**: tombol `— □ ✕` & `•••` disembunyikan rapi (menu `File/Edit/View/Playback/Help` dipindah ke menu profil). Tekan **`F8`** kapan saja untuk menampilkan/menyembunyikan tombol jendela native.

---

## Shortcut & Navigasi Cepat

| Shortcut / Tombol | Fungsi |
| :--- | :--- |
| **`Ctrl + Shift + R`** | Reload tampilan Spotify setelah `bastify refresh` |
| **`F8`** | Tampilkan / sembunyikan tombol jendela Windows (`— □ ✕`) |
| **Ikon Palet (🎨)** di pojok kanan atas | Buka **Bastify Studio** (Warna, Liquid Glass, Ambient, Zen Mode, Dock & Diorama) |
| **Ikon Pin (📌)** di header *Your Library* | Toggle langsung Sidebar Kiri **Pin ↔ Hide** |
| **Profil → Reset Default** | Kembali ke tampilan asli (stock) Spotify tanpa uninstall |

---

## Cara Pasang Tema, Ekstensi, & Custom Apps

Semua aset ditaruh di folder data Bastify (`%APPDATA%\bastify\`):

| Jenis | Lokasi Folder | Cara Mengaktifkan di `bastify.toml` |
| :--- | :--- | :--- |
| **Tema** | `%APPDATA%\bastify\Themes\<NamaTema>\` (`color.ini`, `user.css`, opsional `theme.js`, `assets/`) | `current_theme = "NamaTema"` dan `color_scheme = "NamaSkema"` |
| **Extension** | `%APPDATA%\bastify\Extensions\nama.js` (atau `.mjs`) | `extensions = ["nama.js"]` |
| **Custom App** | `%APPDATA%\bastify\CustomApps\<NamaApp>\` (`index.js`, `manifest.json`, `style.css`) | `custom_apps = ["NamaApp"]` |

Setelah mengedit `bastify.toml` atau mengedit CSS tema:
- Perubahan tema/ekstensi cepat: `bastify refresh` lalu tekan `Ctrl + Shift + R` di Spotify.
- Perubahan custom apps / flags: `bastify sync`.

---

## Contoh `bastify.toml`

```toml
[paths]
spotify_path = "" # Kosongkan untuk auto-detect %APPDATA%\Spotify
prefs_path = ""
data_dir = ""

[theme]
current_theme = "BastifyViolet" # Gunakan "marketplace" jika memakai Spicetify Marketplace
color_scheme = "Violet"
inject_css = true
inject_theme_js = true
replace_colors = true
overwrite_assets = true

[preprocess]
disable_sentry = true
disable_ui_logging = true
remove_rtl_rule = true
expose_apis = true
remote_css_map = true

[features]
extensions = []
custom_apps = ["marketplace"]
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

[ui]
clean_topbar = true
profile_menu_bastify = true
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
| `bastify updates block\|allow` | Memblokir/mengizinkan auto-update di `Spotify.exe` |
| `bastify clean-cache [--max-mb N]` | Membersihkan cache lama di `%LOCALAPPDATA%\Spotify\Storage` |
| `bastify import-spicetify` | Migrasi otomatis tema, ekstensi, custom apps & config dari Spicetify |

---

## Merilis Versi Baru (Untuk Maintainer)

Workflow otomatis [`.github/workflows/release.yml`](.github/workflows/release.yml) akan mem-build `bastify.exe`, `bastify-launch.exe`, dan paket tema `bastify-windows-x64.zip` ke **GitHub Releases** setiap kali tag `v*` di-push:

```powershell
git tag v0.1.0
git push origin v0.1.0
```
*(Bisa juga dipicu manual lewat tab **Actions → Release Windows Binary → Run workflow** di GitHub.)*

Jika ingin menerbitkan ke registry **npm** agar bisa dipanggil singkat lewat `npx bastify-spotify`:
```powershell
npm login
npm publish --access public
```

---

## Troubleshooting

- **Spotify gagal di-patch saat update besar?** Cek log di `%APPDATA%\bastify\bastify.log` dan jalankan `bastify doctor`. Smart Launcher tetap akan membuka Spotify dalam mode aman (*CSS-only* atau *stock*).
- **Ingin kembali ke Spotify standar sementara atau permanen?** Klik **Profil → Reset Default** untuk sementara, atau jalankan `bastify restore` untuk mengembalikan file `.spa` asli sepenuhnya.
- **Ingin Spotify lebih ringan di laptop RAM kecil?** Ubah `preset = "lite"` dan `disable_gpu = true` di bagian `[performance]` pada `bastify.toml`, lalu buka Spotify lewat shortcut **Spotify (Bastify)**.
