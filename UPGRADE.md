# Bastify — Upgrade & Feature Ideas

Dokumen ini berisi daftar fitur **upgrade** yang tidak ada (atau masih kurang optimal) di Spicetify standar, yang bisa ditambahkan ke **Bastify** secara bertahap. Setiap fitur diberi label prioritas agar mudah dipilih mana yang mau dikerjakan lebih dulu.

---

## Tier 1 — High Impact, Effort Rendah–Sedang (Sangat Direkomendasikan)

### 1. Patch Diagnostics & Anti-Blank-Screen (`bastify doctor`)
Salah satu masalah terbesar Spicetify saat Spotify melakukan *major update* adalah regex JS gagal cocok secara diam-diam atau bikin Spotify *blank screen*.
- **Diagnostic Report**: Setiap patch memiliki status eksplisit (`OK`, `SKIPPED`, `FAILED`) sehingga `bastify doctor` langsung menunjukkan hook mana yang patah.
- **CSS-Only Safe Fallback**: Jika hook JS kritis gagal saat *auto-heal* di Smart Launcher, Bastify otomatis turun ke mode **CSS-Only** (tema & warna tetap aktif, ekstensi dinonaktifkan sementara) agar Spotify tetap bisa dibuka tanpa *crash*.
- **External Patch Override (`patches.toml`)**: Regex patch bisa di-override dari file lokal tanpa harus kompilasi ulang `bastify.exe` setiap kali Spotify mengganti 1 nama variabel.

### 2. Windows Toast Notification Saat Auto-Heal
Saat `bastify-launch.exe` mendeteksi Spotify baru saja update dan selesai melakukan *auto-patch* di balik layar, tampilkan notifikasi native Windows ringan:
> *"Spotify updated to 1.2.xx — Bastify auto-patched in 420ms."*

Kamu langsung tahu bahwa update terjadi dan Bastify berhasil menanganinya tanpa membuka jendela terminal.

### 3. Live CSS Hot-Reload Tanpa Memutus Lagu (`bastify watch --live`)
Di Spicetify biasa, `spicetify watch` tetap mengharuskan reload halaman Spotify (`Ctrl+Shift+R`) yang memutus pemutaran lagu atau terasa lambat.
- Saat mode `--live` aktif, Bastify menjalankan server lokal super kecil + menyuntikkan snippet WS/SSE sementara ke `index.html`.
- Begitu kamu save `user.css` atau `color.ini`, Bastify langsung menyegarkan `<link href="colors.css?t=...">` dan `user.css` **di dalam DOM secara instan (< 20ms)** tanpa reload Spotify dan tanpa memutus lagu!

### 4. Migrasi Otomatis dari Spicetify (`bastify import-spicetify`)
Satu perintah untuk membaca instalasi Spicetify lama (`%APPDATA%\spicetify\`):
- Otomatis menyalin folder `Themes/`, `Extensions/`, `CustomApps/`.
- Mengonversi `config-xpui.ini` menjadi `bastify.toml` yang rapi.

---

## Tier 2 — Quality of Life & Performa Spotify

### 5. Profile Switcher & Auto Windows Theme Sync
- **Multi-Profile di `bastify.toml`**: Buat beberapa profil sekaligus—misalnya `minimal`, `oled-night`, `daylight`, `clean`—lalu pindah cepat dengan `bastify profile oled-night`.
- **Auto Light/Dark Sync**: Saat `bastify-launch.exe` dijalankan, ia bisa membaca registry Windows (`AppsUseLightTheme`) dan otomatis memilih `color_scheme` terang atau gelap sesuai tema Windows saat itu.

### 6. Spotify Performance Mode & CEF Tuning *(Sudah masuk `PLAN.md` Phase 4)*
Preset `[performance]` (`default` | `balanced` | `lite`) di `bastify.toml` sudah dipromosikan menjadi fitur inti MVP:
- Mengatur batas heap V8 (`--js-flags="--max-old-space-size=..."`), batas proses renderer, dan flag GPU/Chromium lewat `bastify-launch.exe`.
- CSS *Lite UI* untuk mematikan `backdrop-filter: blur()`, animasi berat, video preview/Canvas, dan elemen promo.
- **Upgrade lanjutan**: tambahkan `bastify bench` untuk membandingkan penggunaan RAM & waktu startup Spotify antara mode `default`, `balanced`, dan `lite`, serta dukungan konfigurasi proxy custom per-profil.

### 7. Smart Cache Hygiene (`bastify clean-cache`)
Auto-prune cache `%LOCALAPPDATA%\Spotify\Storage\` sudah masuk `PLAN.md` Phase 4.
- **Upgrade lanjutan**: tambahkan mode *LRU-aware pruning* (hanya hapus file cache tertua agar lagu yang sering diputar tidak perlu re-buffer) dan statistik penghematan disk di `bastify status`.

### 8. ETag-Cached `css-map.json` Sync
Di Spicetify, fetch `css-map.json` dari GitHub dilakukan ulang setiap preprocess.
- Bastify menyimpan `ETag` lokal di cache; saat fetch hanya mengirim header `If-None-Match`. Jika tidak berubah (`304 Not Modified`), langsung pakai cache lokal dalam hitungan milidetik dan tetap aman saat offline.

---

## Tier 3 — Ekosistem & Power-User

### 9. Declarative Package Manager (Tanpa Perlu Marketplace Berat)
Alih-alih memasang custom app Marketplace yang lumayan berat di dalam Spotify, cukup deklarasikan tema/ekstensi langsung di `bastify.toml`:
```toml
[packages.extensions]
adblock = "github:rxri/spicetify-extensions/adblock/adblock.js"
shuffle_plus = "local:./extensions/shuffle+.js"
```
Jalankan `bastify pkg sync` → Bastify otomatis download, verifikasi hash `blake3`, dan simpan ke direktori lokal.

### 10. Optional Ultra-Light Tray Watcher (`bastify daemon`)
Smart Launcher menangani 95% skenario update (saat kamu membuka Spotify). Tapi bagaimana jika Spotify update lalu **auto-restart sendiri** di tengah sesi?
- Opsi opsional `bastify daemon` (~2–4 MB RAM, tray icon kecil) memakai Win32 `ReadDirectoryChangesW` untuk mendeteksi `xpui.spa` baru saat Spotify masih berjalan, lalu menawarkan atau otomatis re-patch.

### 11. Built-in Telemetry & Bloat Stripper Presets
Preset satu baris di `bastify.toml` (`debloat = "aggressive" | "standard" | "none"`):
- Menghapus Sentry, UI event logging, *Star Wars easter eggs*, *exclusive shows list*, dan aturan CSS RTL secara terpadu.
- Opsional menyembunyikan elemen UI tertentu (seperti tombol *Upgrade*, *What's New*, *Friend Activity*, atau banner promo) lewat CSS snippet bawaan yang ringan.

### 12. Differential / Incremental Apply
Saat menjalankan `bastify apply` ulang (misal cuma ganti 1 ekstensi), Bastify cukup membandingkan hash `blake3` file di `Apps\xpui\` dan hanya menulis ulang file yang benar-benar berubah — tidak menyalin ulang ratusan file yang sama setiap kali apply.

---

## Ringkasan Prioritas Rekomendasi

| Fitur | Dampak | Kompleksitas | Rekomendasi |
| :--- | :---: | :---: | :--- |
| Patch Diagnostics + CSS-Only Fallback (`doctor`) | Sangat Tinggi | Rendah | Masuk MVP / Phase 2–4 |
| Performance Mode (`default`/`balanced`/`lite`) | Sangat Tinggi | Rendah | **Masuk MVP / Phase 4** |
| Toast Notification saat Auto-Heal | Tinggi | Sangat Rendah | Masuk Phase 4 |
| ETag-Cached `css-map.json` | Sedang | Sangat Rendah | Masuk Phase 2 |
| Live CSS Hot-Reload (`watch --live`) | Sangat Tinggi | Sedang | Upgrade pertama setelah MVP |
| Profile Switcher + Auto Light/Dark | Tinggi | Rendah | Upgrade pertama setelah MVP |
| Declarative Package Manager (`pkg sync`) | Tinggi | Sedang | Upgrade tahap 2 |
| `import-spicetify` Migrator | Tinggi | Rendah | Upgrade tahap 1 (jika sudah pakai Spicetify) |
