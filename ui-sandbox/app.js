/* ==========================================================================
   Bastify UI Sandbox — Component Registry, Inspector & Live Theme Engine
   ========================================================================== */

const COMPONENT_CATALOG = [
  // --- LAYOUT ROOT ---
  {
    id: "root-top-container",
    name: "Root Container (Grid Utama)",
    zone: "0. Layout Root",
    selectors: [".Root__top-container"],
    vars: ["--spice-sidebar", "--panel-gap"],
    desc: "Grid utama yang membagi layar Spotify menjadi 5 area: Global Nav (atas), Left Sidebar (kiri), Main View (tengah), Right Sidebar (kanan), dan Now Playing Bar (bawah).",
    snippet: `.Root__top-container {\n  gap: 8px;\n  padding: 8px;\n  background-color: var(--spice-sidebar);\n}`
  },

  // --- 1. GLOBAL NAV ---
  {
    id: "global-nav",
    name: "Global Navigation Bar (Top Bar)",
    zone: "1. Top / Global Nav",
    selectors: [".Root__globalNav", ".main-topBar-container"],
    vars: ["--spice-sidebar", "--spice-text"],
    desc: "Bar navigasi paling atas berisi logo Spotify, tombol Back/Forward, tombol Home, Search bar tengah, Upgrade, Notifikasi, dan Profil.",
    snippet: `.Root__globalNav {\n  background-color: var(--spice-sidebar);\n  height: 56px;\n}`
  },
  {
    id: "spotify-logo",
    name: "Logo Spotify",
    zone: "1. Top / Global Nav",
    selectors: [".Root__globalNav .spotify-logo-btn"],
    vars: ["--spice-text", "--spice-button"],
    desc: "Ikon logo Spotify di pojok kiri atas (bisa diwarnai ulang atau diganti di custom theme).",
    snippet: `.Root__globalNav svg {\n  color: var(--spice-button);\n}`
  },
  {
    id: "history-buttons",
    name: "Tombol History (Back / Forward)",
    zone: "1. Top / Global Nav",
    selectors: [".main-globalNav-historyButtons", ".main-topBar-button"],
    vars: ["--spice-subtext", "--spice-highlight-elevated"],
    desc: "Tombol navigasi mundur & maju antar halaman yang baru dikunjungi.",
    snippet: `.main-globalNav-historyButtons .main-topBar-button {\n  background-color: var(--spice-main-elevated);\n  border-radius: 50%;\n}`
  },
  {
    id: "home-button",
    name: "Tombol Home",
    zone: "1. Top / Global Nav",
    selectors: [".main-globalNav-homeButton"],
    vars: ["--spice-main-elevated", "--spice-text"],
    desc: "Tombol bulat di sebelah kiri Search bar untuk kembali ke halaman Beranda (Home).",
    snippet: `.main-globalNav-homeButton {\n  background-color: var(--spice-main-elevated);\n  border-radius: 50%;\n}`
  },
  {
    id: "search-bar",
    name: "Search Bar Global",
    zone: "1. Top / Global Nav",
    selectors: [".main-globalNav-searchInputContainer"],
    vars: ["--spice-main-elevated", "--spice-highlight-elevated", "--spice-text"],
    desc: "Kolom pencarian lagu, artis, album, dan playlist di tengah Global Nav.",
    snippet: `.main-globalNav-searchInputContainer {\n  background-color: var(--spice-main-elevated);\n  border-radius: 999px;\n}`
  },
  {
    id: "browse-button",
    name: "Tombol Browse (di dalam Search)",
    zone: "1. Top / Global Nav",
    selectors: [".main-globalNav-browseButtonWrapper"],
    vars: ["--spice-subtext", "--spice-text"],
    desc: "Ikon kotak di sisi kanan Search bar untuk membuka katalog genre / Browse All.",
    snippet: `.main-globalNav-browseButtonWrapper {\n  color: var(--spice-subtext);\n}`
  },
  {
    id: "global-nav-right",
    name: "Area Kanan Global Nav",
    zone: "1. Top / Global Nav",
    selectors: [".main-globalNav-contentRight"],
    vars: ["--spice-text", "--spice-subtext"],
    desc: "Container sisi kanan Global Nav yang berisi tombol Explore Premium, Notifikasi, Friend Activity, dan Avatar Profil.",
    snippet: `.main-globalNav-contentRight {\n  gap: 10px;\n}`
  },
  {
    id: "upgrade-button",
    name: "Tombol Explore Premium (Upsell)",
    zone: "1. Top / Global Nav",
    selectors: [".main-topBar-UpgradeButton", '[data-testid="upgrade-button"]'],
    vars: ["--spice-text", "--spice-sidebar"],
    desc: "Tombol promosi Premium. Di Bastify Lite Mode tombol ini otomatis disembunyikan (display: none).",
    snippet: `.main-topBar-UpgradeButton {\n  display: none !important; /* Sembunyikan tombol Premium */\n}`
  },
  {
    id: "notifications-button",
    name: "Tombol Notifikasi (What's New)",
    zone: "1. Top / Global Nav",
    selectors: [".main-topBar-button"],
    vars: ["--spice-subtext", "--spice-notification"],
    desc: "Ikon lonceng untuk melihat rilis terbaru dari artis yang diikuti.",
    snippet: `.main-globalNav-contentRight .main-topBar-button {\n  color: var(--spice-subtext);\n}`
  },
  {
    id: "friend-activity-btn",
    name: "Tombol Friend Activity",
    zone: "1. Top / Global Nav",
    selectors: [".main-globalNav-buddyFeed", ".main-topBar-buddyFeed"],
    vars: ["--spice-subtext", "--spice-text"],
    desc: "Tombol untuk membuka/menutup panel aktivitas teman di Right Sidebar.",
    snippet: `.main-topBar-buddyFeed {\n  color: var(--spice-subtext);\n}`
  },
  {
    id: "user-profile",
    name: "Avatar Profil User",
    zone: "1. Top / Global Nav",
    selectors: [".main-userWidget-box", ".main-userWidget-avatar"],
    vars: ["--spice-main-elevated", "--spice-button"],
    desc: "Foto profil akun Spotify di pojok kanan atas untuk membuka menu akun & settings.",
    snippet: `.main-userWidget-box {\n  background-color: var(--spice-main-elevated);\n  border-radius: 50%;\n}`
  },

  // --- 2. LEFT SIDEBAR (YOUR LIBRARY) ---
  {
    id: "left-sidebar",
    name: "Left Sidebar (Panel Your Library)",
    zone: "2. Left Sidebar",
    selectors: [".Root__nav-bar", ".main-yourLibraryX-entryPoints"],
    vars: ["--spice-main", "--spice-sidebar"],
    desc: "Panel kiri utama yang menampung seluruh koleksi playlist, artis, dan album milik user. Bisa di-collapse jadi mode ikon saja.",
    snippet: `.Root__nav-bar {\n  background-color: var(--spice-main);\n  border-radius: 12px;\n}`
  },
  {
    id: "library-header",
    name: "Header Your Library & Tombol Collapse",
    zone: "2. Left Sidebar",
    selectors: [".main-yourLibraryX-header", ".main-yourLibraryX-collapseButton"],
    vars: ["--spice-subtext", "--spice-text"],
    desc: "Judul 'Your Library' yang sekaligus berfungsi sebagai tombol collapse/expand sidebar kiri.",
    snippet: `.main-yourLibraryX-collapseButton {\n  color: var(--spice-subtext);\n  font-weight: 700;\n}`
  },
  {
    id: "library-create-btn",
    name: "Tombol Create (+) Playlist",
    zone: "2. Left Sidebar",
    selectors: [".main-yourLibraryX-createButton"],
    vars: ["--spice-subtext", "--spice-highlight-elevated"],
    desc: "Tombol plus untuk membuat playlist baru atau folder playlist.",
    snippet: `.main-yourLibraryX-createButton:hover {\n  background-color: var(--spice-highlight-elevated);\n}`
  },
  {
    id: "library-filters",
    name: "Filter Chips Library (Playlists / Artists / Albums)",
    zone: "2. Left Sidebar",
    selectors: [".main-yourLibraryX-filterArea", ".main-yourLibraryX-filters"],
    vars: ["--spice-main-elevated", "--spice-text"],
    desc: "Deretan chip pill untuk memfilter isi Your Library berdasarkan kategori.",
    snippet: `.main-yourLibraryX-filterArea .chip-pill {\n  background-color: var(--spice-main-elevated);\n  border-radius: 999px;\n}`
  },
  {
    id: "library-search-sort",
    name: "Search & Sort Bar Library",
    zone: "2. Left Sidebar",
    selectors: [".main-yourLibraryX-searchSortBar"],
    vars: ["--spice-subtext"],
    desc: "Baris pencarian lokal di dalam Library dan pengurutan (Recents, Recently Added, Alphabetical).",
    snippet: `.main-yourLibraryX-searchSortBar {\n  color: var(--spice-subtext);\n}`
  },
  {
    id: "library-list",
    name: "Daftar Koleksi Library",
    zone: "2. Left Sidebar",
    selectors: [".main-yourLibraryX-listContainer"],
    vars: ["--spice-main"],
    desc: "Area scrollable yang menampung semua baris item playlist/artis di sidebar kiri.",
    snippet: `.main-yourLibraryX-listContainer {\n  padding: 0 8px;\n}`
  },
  {
    id: "library-item",
    name: "Item Playlist / Artis di Library",
    zone: "2. Left Sidebar",
    selectors: [".main-yourLibraryX-listItem"],
    vars: ["--spice-highlight", "--spice-tab-active", "--spice-button"],
    desc: "Satu baris item di Your Library (thumbnail, judul, subtitle). Saat aktif memakai warna --spice-tab-active & judul yang sedang diputar memakai --spice-button.",
    snippet: `.main-yourLibraryX-listItem {\n  border-radius: 8px;\n}\n.main-yourLibraryX-listItem:hover {\n  background-color: var(--spice-highlight);\n}`
  },

  // --- 3. MAIN VIEW ---
  {
    id: "main-view",
    name: "Main View (Konten Tengah)",
    zone: "3. Main View",
    selectors: [".Root__main-view", ".main-home-content"],
    vars: ["--spice-main", "--spice-text"],
    desc: "Kanvas konten utama di tengah layar tempat halaman Home, Playlist, Album, Artist, dan Search ditampilkan.",
    snippet: `.Root__main-view {\n  background-color: var(--spice-main);\n  border-radius: 12px;\n}`
  },
  {
    id: "home-header-gradient",
    name: "Gradien Latar Atas Home",
    zone: "3. Main View (Home)",
    selectors: [".main-home-homeHeader"],
    vars: ["--spice-button", "--spice-main"],
    desc: "Efek gradien warna halus di bagian atas halaman Home yang berubah mengikuti warna dominan cover saat di-hover.",
    snippet: `.main-home-homeHeader {\n  background: linear-gradient(180deg, rgba(var(--spice-rgb-button), 0.3), transparent);\n}`
  },
  {
    id: "home-filter-chips",
    name: "Filter Chips Home (All / Music / Podcasts)",
    zone: "3. Main View (Home)",
    selectors: [".main-home-filterChipsContainer", ".main-home-filterChipsSection"],
    vars: ["--spice-main-elevated", "--spice-text"],
    desc: "Baris filter sticky di bagian atas Home untuk menyaring feed musik atau podcast.",
    snippet: `.main-home-filterChipsContainer {\n  backdrop-filter: blur(8px);\n}`
  },
  {
    id: "home-shortcuts-grid",
    name: "Grid Quick Picks / Shortcuts (6 Kartu Atas)",
    zone: "3. Main View (Home)",
    selectors: [".view-homeShortcutsGrid-grid"],
    vars: ["--spice-text"],
    desc: "Grid 2x3 (atau 3x2) di bagian atas Home berisi playlist/album yang paling sering diputar.",
    snippet: `.view-homeShortcutsGrid-grid {\n  gap: 12px;\n}`
  },
  {
    id: "home-shortcut-card",
    name: "Kartu Quick Pick / Shortcut",
    zone: "3. Main View (Home)",
    selectors: [".view-homeShortcutsGrid-shortcut"],
    vars: ["--spice-highlight-elevated", "--spice-button"],
    desc: "Kartu horizontal pendek di bagian atas Home dengan thumbnail kiri dan tombol Play muncul saat hover.",
    snippet: `.view-homeShortcutsGrid-shortcut {\n  border-radius: 8px;\n  background-color: rgba(var(--spice-rgb-text), 0.08);\n}`
  },
  {
    id: "home-shelf",
    name: "Rak / Shelf Konten (Made For You, dll.)",
    zone: "3. Main View (Home)",
    selectors: [".main-shelf-shelf", ".main-gridContainer-gridContainer"],
    vars: ["--spice-text", "--spice-subtext"],
    desc: "Satu bagian section horizontal berisi judul rak, link 'Show all', dan deretan kartu.",
    snippet: `.main-shelf-shelf {\n  margin-bottom: 32px;\n}`
  },
  {
    id: "spotify-card",
    name: "Kartu Playlist / Album / Artis",
    zone: "3. Main View (Home)",
    selectors: [".main-card-card", ".main-card-cardTitle", ".main-card-cardMetadata"],
    vars: ["--spice-highlight", "--spice-card", "--spice-text", "--spice-subtext"],
    desc: "Komponen kartu paling umum di Spotify! Berisi cover art, tombol play mengambang, judul, dan deskripsi.",
    snippet: `.main-card-card {\n  background-color: var(--spice-highlight);\n  border-radius: 12px;\n  transition: transform 0.2s, background-color 0.2s;\n}\n.main-card-card:hover {\n  background-color: var(--spice-card);\n  transform: translateY(-4px);\n}`
  },
  {
    id: "card-play-button",
    name: "Tombol Play Hijau di Kartu",
    zone: "3. Main View (Home)",
    selectors: [".main-playButton-PlayButton"],
    vars: ["--spice-button", "--spice-button-active", "--spice-shadow"],
    desc: "Tombol lingkaran hijau yang muncul dari bawah cover art ketika kartu di-hover.",
    snippet: `.main-playButton-PlayButton {\n  background-color: var(--spice-button);\n  box-shadow: 0 8px 16px rgba(var(--spice-rgb-shadow), 0.5);\n}`
  },
  {
    id: "entity-header",
    name: "Hero Header Playlist / Album",
    zone: "3. Main View (Playlist)",
    view: "playlist",
    selectors: [".main-entityHeader-container", ".main-entityHeader-backgroundColor"],
    vars: ["--spice-main", "--spice-text", "--spice-subtext"],
    desc: "Banner besar di bagian atas halaman Playlist/Album/Artist yang menampilkan cover besar, tipe, judul, dan statistik.",
    snippet: `.main-entityHeader-container {\n  padding: 36px 24px 24px;\n}`
  },
  {
    id: "action-bar",
    name: "Action Bar Playlist (Play, Shuffle, Download, ...)",
    zone: "3. Main View (Playlist)",
    view: "playlist",
    selectors: [".main-actionBar-ActionBar", ".main-actionBar-ActionBarRow"],
    vars: ["--spice-button", "--spice-subtext"],
    desc: "Baris tombol aksi tepat di bawah Hero Header Playlist.",
    snippet: `.main-actionBar-ActionBar {\n  padding: 18px 24px;\n}`
  },
  {
    id: "action-play-btn",
    name: "Tombol Play Besar Playlist",
    zone: "3. Main View (Playlist)",
    view: "playlist",
    selectors: [".main-actionBar-ActionBarPlayButtonContainer", ".action-play-big"],
    vars: ["--spice-button", "--spice-button-active"],
    desc: "Tombol lingkaran hijau berukuran besar di Action Bar untuk langsung memutar playlist/album.",
    snippet: `.main-actionBar-ActionBar .action-play-big {\n  background-color: var(--spice-button);\n}`
  },
  {
    id: "tracklist",
    name: "Tabel Daftar Lagu (Tracklist)",
    zone: "3. Main View (Playlist)",
    view: "playlist",
    selectors: [".main-trackList-trackList"],
    vars: ["--spice-main", "--spice-selected-row"],
    desc: "Container daftar lagu pada halaman Playlist, Album, atau Liked Songs.",
    snippet: `.main-trackList-trackList {\n  padding: 0 24px 36px;\n}`
  },
  {
    id: "tracklist-header",
    name: "Header Kolom Tracklist (# / Title / Album)",
    zone: "3. Main View (Playlist)",
    view: "playlist",
    selectors: [".main-trackList-trackListHeader", ".main-trackList-headerRow"],
    vars: ["--spice-subtext", "--spice-main"],
    desc: "Baris judul kolom pada tabel daftar lagu (nomor, judul, album, tanggal ditambahkan, durasi).",
    snippet: `.main-trackList-headerRow {\n  color: var(--spice-subtext);\n  border-bottom: 1px solid rgba(var(--spice-rgb-text), 0.12);\n}`
  },
  {
    id: "tracklist-row",
    name: "Baris Lagu (Track Row)",
    zone: "3. Main View (Playlist)",
    view: "playlist",
    selectors: [".main-trackList-trackListRow", ".main-trackList-active"],
    vars: ["--spice-selected-row", "--spice-button", "--spice-text", "--spice-subtext"],
    desc: "Satu baris lagu berisi nomor/indikator play, cover kecil, judul, artis, album, tanggal, dan durasi.",
    snippet: `.main-trackList-trackListRow {\n  border-radius: 6px;\n}\n.main-trackList-trackListRow:hover {\n  background-color: rgba(var(--spice-rgb-selected-row), 0.1);\n}`
  },
  {
    id: "search-browse-grid",
    name: "Grid Kategori Browse (Halaman Search)",
    zone: "3. Main View (Search)",
    view: "search",
    selectors: [".search-browse-grid", ".search-category-card"],
    vars: ["--spice-text"],
    desc: "Grid kartu warna-warni kategori genre dan mood di halaman Search.",
    snippet: `.search-category-card {\n  border-radius: 12px;\n}`
  },

  // --- 4. RIGHT SIDEBAR ---
  {
    id: "right-sidebar",
    name: "Right Sidebar (Now Playing / Friends)",
    zone: "4. Right Sidebar",
    ensureRightOpen: true,
    selectors: [".Root__right-sidebar"],
    vars: ["--spice-main", "--spice-main-elevated"],
    desc: "Panel kanan yang dapat menampilkan Now Playing View, Queue, atau Friend Activity. Bisa ditutup untuk memberi ruang lebih luas pada Main View.",
    snippet: `.Root__right-sidebar {\n  background-color: var(--spice-main);\n  border-radius: 12px;\n}`
  },
  {
    id: "npv-artwork",
    name: "Cover Art Besar (Now Playing View)",
    zone: "4. Right Sidebar",
    ensureRightOpen: "nowplaying",
    selectors: [".Root__right-sidebar .now-playing-big-art"],
    vars: ["--spice-shadow"],
    desc: "Artwork album ukuran besar (atau looping Canvas video) di panel kanan.",
    snippet: `.Root__right-sidebar .now-playing-big-art {\n  border-radius: 12px;\n}`
  },
  {
    id: "npv-about-artist",
    name: "Kartu About the Artist",
    zone: "4. Right Sidebar",
    ensureRightOpen: "nowplaying",
    selectors: [".artist-artistAbout-container", ".now-playing-card-box"],
    vars: ["--spice-main-elevated", "--spice-text", "--spice-subtext"],
    desc: "Kartu biografi singkat artis & jumlah pendengar bulanan di panel kanan.",
    snippet: `.now-playing-card-box {\n  background-color: var(--spice-main-elevated);\n  border-radius: 10px;\n}`
  },
  {
    id: "npv-next-queue",
    name: "Kartu Next in Queue (Right Sidebar)",
    zone: "4. Right Sidebar",
    ensureRightOpen: "nowplaying",
    selectors: [".Root__right-sidebar .now-playing-card-box"],
    vars: ["--spice-main-elevated", "--spice-text", "--spice-subtext"],
    desc: "Kartu pratinjau lagu berikutnya yang akan diputar di dalam panel Now Playing View.",
    snippet: `.Root__right-sidebar .now-playing-card-box {\n  background-color: var(--spice-main-elevated);\n  border-radius: 10px;\n}`
  },
  {
    id: "buddy-feed",
    name: "Friend Activity (Buddy Feed)",
    zone: "4. Right Sidebar",
    ensureRightOpen: "friends",
    selectors: [".main-buddyFeed-buddyFeed", ".main-buddyFeed-container"],
    vars: ["--spice-highlight", "--spice-text", "--spice-subtext"],
    desc: "Daftar lagu yang sedang didengarkan teman-teman secara real-time.",
    snippet: `.main-buddyFeed-buddyFeed {\n  gap: 10px;\n}`
  },

  // --- 5. NOW PLAYING BAR (PLAYER BAWAH) ---
  {
    id: "now-playing-bar",
    name: "Now Playing Bar (Player Bawah)",
    zone: "5. Bottom Player Bar",
    selectors: [".Root__now-playing-bar", ".main-nowPlayingBar-container"],
    vars: ["--spice-player", "--spice-text"],
    desc: "Bar pemutar musik utama di bagian bawah layar. Terbagi menjadi 3 kolom: Info Lagu (kiri), Kontrol & Progress (tengah), dan Volume/Extra (kanan).",
    snippet: `.Root__now-playing-bar {\n  background-color: var(--spice-player);\n  border-radius: 10px;\n}`
  },
  {
    id: "now-playing-widget",
    name: "Widget Info Lagu Aktif (Kiri Bawah)",
    zone: "5. Bottom Player Bar",
    selectors: [".main-nowPlayingWidget-nowPlaying", ".main-nowPlayingWidget-coverArt"],
    vars: ["--spice-text", "--spice-subtext", "--spice-button"],
    desc: "Menampilkan cover kecil, judul lagu, nama artis, dan tombol Like/Plus.",
    snippet: `.main-nowPlayingWidget-coverArt {\n  border-radius: 8px;\n}`
  },
  {
    id: "player-controls-area",
    name: "Area Tengah Player (Kontrol + Seekbar)",
    zone: "5. Bottom Player Bar",
    selectors: [".main-nowPlayingBar-center", ".player-controls"],
    vars: ["--spice-text", "--spice-button"],
    desc: "Kolom tengah pada Now Playing Bar yang menggabungkan tombol kontrol pemutaran dan progress bar lagu.",
    snippet: `.main-nowPlayingBar-center {\n  gap: 8px;\n}`
  },
  {
    id: "player-controls-buttons",
    name: "Tombol Kontrol Pemutaran (Play/Prev/Next)",
    zone: "5. Bottom Player Bar",
    selectors: [".player-controls__buttons", ".main-nowPlayingBar-center"],
    vars: ["--spice-text", "--spice-subtext", "--spice-button"],
    desc: "Deretan tombol Shuffle, Previous, Play/Pause, Next, dan Repeat di tengah player bar.",
    snippet: `.player-controls__buttons {\n  gap: 18px;\n}`
  },
  {
    id: "playback-bar",
    name: "Progress Bar / Seekbar Lagu",
    zone: "5. Bottom Player Bar",
    selectors: [".playback-bar", ".playback-bar__progress-time-elapsed"],
    vars: ["--spice-text", "--spice-button", "--spice-subtext"],
    desc: "Slider durasi lagu beserta waktu berjalan dan total durasi.",
    snippet: `.playback-bar .progress-fill {\n  background-color: var(--spice-button);\n}`
  },
  {
    id: "extra-controls",
    name: "Kontrol Ekstra (Lyrics, Queue, Device, Volume)",
    zone: "5. Bottom Player Bar",
    selectors: [".main-nowPlayingBar-extraControls"],
    vars: ["--spice-subtext", "--spice-button"],
    desc: "Kumpulan ikon di sisi kanan bawah: Now Playing View, Lirik, Antrean (Queue), Connect Device, Volume, dan Fullscreen.",
    snippet: `.main-nowPlayingBar-extraControls {\n  gap: 12px;\n}`
  },

  {
    id: "volume-bar",
    name: "Slider Volume",
    zone: "5. Bottom Player Bar",
    selectors: [".volume-bar", ".volume-bar__slider-container"],
    vars: ["--spice-text", "--spice-button"],
    desc: "Bar pengatur volume audio di sisi kanan bawah Now Playing Bar.",
    snippet: `.volume-bar .volume-fill {\n  background-color: var(--spice-button);\n}`
  },

  // --- 6. POPUP / OVERLAY ---
  {
    id: "context-menu",
    name: "Context Menu (Klik Kanan / Menu •••)",
    zone: "6. Overlay & Popup",
    ensureContextMenu: true,
    selectors: [".main-contextMenu-menu", ".main-contextMenu-menuItemButton"],
    vars: ["--spice-card", "--spice-text", "--spice-shadow"],
    desc: "Menu melayang yang muncul saat klik kanan lagu/playlist atau tombol titik tiga (•••).",
    snippet: `.main-contextMenu-menu {\n  background-color: var(--spice-card);\n  border-radius: 8px;\n  box-shadow: 0 16px 32px rgba(var(--spice-rgb-shadow), 0.6);\n}`
  }
];

/* Official 18 BASE_COLORS matching bastify/src/theme.rs */
const BASE_COLOR_KEYS = [
  "text", "subtext", "main", "main-elevated",
  "highlight", "highlight-elevated", "sidebar", "player",
  "card", "shadow", "selected-row", "button",
  "button-active", "button-disabled", "tab-active",
  "notification", "notification-error", "misc"
];

const THEME_PRESETS = {
  "Spotify Default": {
    text: "#ffffff", subtext: "#b3b3b3", main: "#121212", "main-elevated": "#242424",
    highlight: "#1a1a1a", "highlight-elevated": "#2a2a2a", sidebar: "#000000", player: "#181818",
    card: "#282828", shadow: "#000000", "selected-row": "#ffffff", button: "#1db954",
    "button-active": "#1ed760", "button-disabled": "#535353", "tab-active": "#333333",
    notification: "#4687d6", "notification-error": "#e22134", misc: "#7f7f7f"
  },
  "Catppuccin Mocha": {
    text: "#cdd6f4", subtext: "#a6adc8", main: "#1e1e2e", "main-elevated": "#313244",
    highlight: "#262637", "highlight-elevated": "#45475a", sidebar: "#11111b", player: "#181825",
    card: "#313244", shadow: "#11111b", "selected-row": "#cdd6f4", button: "#cba6f7",
    "button-active": "#f5c2e7", "button-disabled": "#585b70", "tab-active": "#45475a",
    notification: "#89b4fa", "notification-error": "#f38ba8", misc: "#6c7086"
  },
  "Nord": {
    text: "#eceff4", subtext: "#d8dee9", main: "#2e3440", "main-elevated": "#3b4252",
    highlight: "#353c4a", "highlight-elevated": "#434c5e", sidebar: "#242933", player: "#292e39",
    card: "#3b4252", shadow: "#1c2028", "selected-row": "#eceff4", button: "#88c0d0",
    "button-active": "#8fbcbb", "button-disabled": "#4c566a", "tab-active": "#434c5e",
    notification: "#5e81ac", "notification-error": "#bf616a", misc: "#616e88"
  },
  "Rose Pine": {
    text: "#e0def4", subtext: "#908caa", main: "#191724", "main-elevated": "#26233a",
    highlight: "#1f1d2e", "highlight-elevated": "#403d52", sidebar: "#12101a", player: "#1f1d2e",
    card: "#26233a", shadow: "#0d0b14", "selected-row": "#e0def4", button: "#ebbcba",
    "button-active": "#f6c177", "button-disabled": "#524f67", "tab-active": "#403d52",
    notification: "#31748f", "notification-error": "#eb6f92", misc: "#6e6a86"
  },
  "OLED Pure Black": {
    text: "#ffffff", subtext: "#9ca3af", main: "#050505", "main-elevated": "#141414",
    highlight: "#0f0f0f", "highlight-elevated": "#1f1f1f", sidebar: "#000000", player: "#080808",
    card: "#141414", shadow: "#000000", "selected-row": "#ffffff", button: "#22d3ee",
    "button-active": "#67e8f9", "button-disabled": "#374151", "tab-active": "#1f2937",
    notification: "#38bdf8", "notification-error": "#ef4444", misc: "#6b7280"
  }
};

let inspectorActive = true;
let selectedComponentId = null;
let selectedElement = null;
let currentColors = { ...THEME_PRESETS["Spotify Default"] };
let isPlaying = true;

const hoverBox = document.getElementById("hoverBox");
const selectedBox = document.getElementById("selectedBox");
const hoverLabel = document.getElementById("hoverLabel");

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */
function init() {
  document.getElementById("catalogCount").textContent = COMPONENT_CATALOG.length;
  renderCatalog();
  renderPresets();
  renderColorGrid();
  setupInspectorListeners();

  // Live user.css listener
  const cssArea = document.getElementById("liveUserCss");
  cssArea.addEventListener("input", () => {
    document.getElementById("bastify-live-user-css").textContent = cssArea.value;
  });

  // Keep selected highlight box aligned on resize / scroll
  window.addEventListener("resize", updateSelectedBoxPosition);
  document.querySelector(".Root__main-view").addEventListener("scroll", updateSelectedBoxPosition);
  document.querySelector(".main-yourLibraryX-listContainer").addEventListener("scroll", updateSelectedBoxPosition);

  // Hotkey 'I' toggles inspector mode (unless typing in input/textarea)
  window.addEventListener("keydown", (e) => {
    if (["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
    if (e.key.toLowerCase() === "i") {
      toggleInspectorMode();
    } else if (e.key === "Escape") {
      closeDemoContextMenu();
      clearSelection();
    }
  });
}

/* ==========================================================================
   INSPECTOR ENGINE (Hover + Click Selection)
   ========================================================================== */
function setupInspectorListeners() {
  const viewport = document.querySelector(".spotify-viewport");

  viewport.addEventListener("mousemove", (e) => {
    if (!inspectorActive) {
      hoverBox.style.display = "none";
      hoverLabel.style.display = "none";
      return;
    }
    const target = e.target.closest("[data-component]");
    if (!target) {
      hoverBox.style.display = "none";
      hoverLabel.style.display = "none";
      return;
    }

    const compId = target.getAttribute("data-component");
    const meta = COMPONENT_CATALOG.find((c) => c.id === compId);
    const rect = target.getBoundingClientRect();

    hoverBox.style.display = "block";
    hoverBox.style.left = rect.left + "px";
    hoverBox.style.top = rect.top + "px";
    hoverBox.style.width = rect.width + "px";
    hoverBox.style.height = rect.height + "px";

    hoverLabel.style.display = "block";
    const sel = meta ? meta.selectors[0] : "." + compId;
    hoverLabel.textContent = meta ? `${meta.name}  •  ${sel}` : compId;

    let labelTop = rect.top - 28;
    if (labelTop < 6) labelTop = rect.top + 6;
    let labelLeft = rect.left;
    if (labelLeft + 300 > viewport.clientWidth) {
      labelLeft = Math.max(8, viewport.clientWidth - 320);
    }
    hoverLabel.style.top = labelTop + "px";
    hoverLabel.style.left = labelLeft + "px";
  });

  viewport.addEventListener("mouseleave", () => {
    hoverBox.style.display = "none";
    hoverLabel.style.display = "none";
  });

  viewport.addEventListener(
    "click",
    (e) => {
      if (!inspectorActive) return;
      const target = e.target.closest("[data-component]");
      if (!target) return;

      e.preventDefault();
      e.stopPropagation();

      const compId = target.getAttribute("data-component");
      selectComponent(compId, target);
      switchInspectorTab("detail");
    },
    true
  );
}

function selectComponent(compId, domEl = null) {
  const meta = COMPONENT_CATALOG.find((c) => c.id === compId);
  if (!meta) return;

  // Auto-switch view or open panel if the selected component lives there
  if (meta.view) switchView(meta.view);
  if (meta.ensureRightOpen) {
    const root = document.getElementById("rootTopContainer");
    root.classList.remove("right-hidden");
    if (typeof meta.ensureRightOpen === "string") {
      switchRightTab(meta.ensureRightOpen);
    }
  }
  if (meta.ensureContextMenu) {
    openDemoContextMenuCenter();
  }

  selectedComponentId = compId;
  selectedElement = domEl || document.querySelector(`[data-component="${compId}"]`);

  // Update Detail Pane
  document.getElementById("detTitle").textContent = meta.name;
  document.getElementById("detDesc").textContent = meta.desc;
  document.getElementById("detMetaCard").style.display = "block";
  document.getElementById("detZone").textContent = meta.zone;

  const selWrap = document.getElementById("detSelectors");
  selWrap.innerHTML = meta.selectors.map((s) => `<span class="code-chip">${s}</span>`).join("");

  const varWrap = document.getElementById("detVars");
  varWrap.innerHTML = meta.vars.map((v) => `<span class="code-chip var">${v}</span>`).join("");

  document.getElementById("detSnippet").textContent = meta.snippet;

  if (selectedElement) {
    selectedElement.scrollIntoView({ behavior: "smooth", block: "nearest" });
    setTimeout(updateSelectedBoxPosition, 120);
  }
  renderCatalog();
}

function updateSelectedBoxPosition() {
  if (!selectedElement || !document.body.contains(selectedElement)) {
    selectedBox.style.display = "none";
    return;
  }
  const rect = selectedElement.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) {
    selectedBox.style.display = "none";
    return;
  }
  selectedBox.style.display = "block";
  selectedBox.style.left = rect.left + "px";
  selectedBox.style.top = rect.top + "px";
  selectedBox.style.width = rect.width + "px";
  selectedBox.style.height = rect.height + "px";
}

function clearSelection() {
  selectedComponentId = null;
  selectedElement = null;
  selectedBox.style.display = "none";
  renderCatalog();
}

function toggleInspectorMode() {
  inspectorActive = !inspectorActive;
  document.body.classList.toggle("inspector-active", inspectorActive);
  const btn = document.getElementById("inspectorModeBtn");
  btn.classList.toggle("active", inspectorActive);
  btn.innerHTML = inspectorActive
    ? `<span>🎯</span> Mode Inspeksi: ON <span style="opacity:.65">(I)</span>`
    : `<span>👆</span> Mode Normal: Klik UI <span style="opacity:.65">(I)</span>`;
  if (!inspectorActive) {
    hoverBox.style.display = "none";
    hoverLabel.style.display = "none";
  }
}

function toggleDrawer(open) {
  document.getElementById("inspectorDrawer").classList.toggle("closed", !open);
  document.getElementById("inspectorFab").classList.toggle("hidden", open);
  setTimeout(updateSelectedBoxPosition, 60);
}

function switchInspectorTab(tabName) {
  document.querySelectorAll(".insp-tab").forEach((t) => {
    t.classList.toggle("active", t.dataset.tab === tabName);
  });
  document.querySelectorAll(".insp-pane").forEach((p) => {
    p.classList.toggle("active", p.id === `pane-${tabName}`);
  });
}

/* ==========================================================================
   COMPONENT CATALOG (PETA KOMPONEN)
   ========================================================================== */
function renderCatalog() {
  const q = (document.getElementById("catalogSearch").value || "").toLowerCase().trim();
  const container = document.getElementById("catalogList");

  const filtered = COMPONENT_CATALOG.filter((c) => {
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.zone.toLowerCase().includes(q) ||
      c.selectors.some((s) => s.toLowerCase().includes(q)) ||
      c.vars.some((v) => v.toLowerCase().includes(q))
    );
  });

  const groups = {};
  filtered.forEach((item) => {
    if (!groups[item.zone]) groups[item.zone] = [];
    groups[item.zone].push(item);
  });

  let html = "";
  for (const [zone, items] of Object.entries(groups)) {
    html += `<div class="catalog-group-title">${zone} (${items.length})</div>`;
    items.forEach((c) => {
      const isSel = c.id === selectedComponentId ? "selected" : "";
      html += `
        <div class="catalog-item ${isSel}" onclick="selectComponent('${c.id}'); switchInspectorTab('detail');">
          <div style="min-width:0">
            <div class="catalog-item-name">${c.name}</div>
            <div class="catalog-item-sel">${c.selectors[0]}</div>
          </div>
          <span style="color:#64748b;font-size:12px;">→</span>
        </div>
      `;
    });
  }
  container.innerHTML = html || `<div class="insp-desc">Tidak ada komponen yang cocok.</div>`;
}

/* ==========================================================================
   LIVE THEME & COLOR.INI GENERATOR
   ========================================================================== */
function hexToRgbTuple(hex) {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.substring(0, 2), 16) || 0;
  const g = parseInt(clean.substring(2, 4), 16) || 0;
  const b = parseInt(clean.substring(4, 6), 16) || 0;
  return `${r}, ${g}, ${b}`;
}

function applyColors(colorMap) {
  currentColors = { ...colorMap };
  const root = document.documentElement;
  BASE_COLOR_KEYS.forEach((key) => {
    const hex = currentColors[key] || "#ffffff";
    root.style.setProperty(`--spice-${key}`, hex);
    root.style.setProperty(`--spice-rgb-${key}`, hexToRgbTuple(hex));
  });
  renderColorGrid();
}

function renderPresets() {
  const wrap = document.getElementById("presetButtons");
  wrap.innerHTML = Object.keys(THEME_PRESETS)
    .map(
      (name) =>
        `<button class="insp-btn" onclick="applyColors(THEME_PRESETS['${name}']); showToast('Preset ${name} diterapkan!')">${name}</button>`
    )
    .join("");
}

function renderColorGrid() {
  const grid = document.getElementById("colorGrid");
  grid.innerHTML = BASE_COLOR_KEYS.map((key) => {
    const val = currentColors[key] || "#ffffff";
    return `
      <label class="color-row" title="--spice-${key}">
        <input type="color" value="${val}" oninput="updateSingleColor('${key}', this.value)" />
        <span class="color-row-label">${key}</span>
      </label>
    `;
  }).join("");
}

function updateSingleColor(key, hex) {
  currentColors[key] = hex;
  document.documentElement.style.setProperty(`--spice-${key}`, hex);
  document.documentElement.style.setProperty(`--spice-rgb-${key}`, hexToRgbTuple(hex));
}

function copyColorIni() {
  let lines = ["[CustomBastify]"];
  BASE_COLOR_KEYS.forEach((key) => {
    const hex = (currentColors[key] || "#ffffff").replace("#", "").toUpperCase();
    lines.push(`${key.padEnd(20)} = ${hex}`);
  });
  copyToClipboard(lines.join("\n"), "color.ini berhasil disalin!");
}

function copyUserCss() {
  const css = document.getElementById("liveUserCss").value.trim() || "/* Belum ada custom user.css */";
  copyToClipboard(css, "user.css berhasil disalin!");
}

function copySelectedSnippet() {
  const text = document.getElementById("detSnippet").textContent;
  copyToClipboard(text, "Snippet CSS disalin!");
}

function resetUserCss() {
  document.getElementById("liveUserCss").value = "";
  document.getElementById("bastify-live-user-css").textContent = "";
  showToast("Live user.css di-reset");
}

function copyToClipboard(text, msg) {
  navigator.clipboard.writeText(text).then(
    () => showToast(msg),
    () => showToast("Gagal menyalin ke clipboard")
  );
}

function showToast(msg) {
  const t = document.getElementById("toastMsg");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => t.classList.remove("show"), 1900);
}

/* ==========================================================================
   SPOTIFY REPLICA INTERACTIONS
   ========================================================================== */
function switchView(viewName) {
  document.querySelectorAll(".view-page").forEach((p) => {
    p.classList.toggle("active", p.id === `view-${viewName}`);
  });
  document.getElementById("navHomeBtn").classList.toggle("active", viewName === "home");
  setTimeout(updateSelectedBoxPosition, 40);
}

function toggleLeftSidebar() {
  document.getElementById("rootTopContainer").classList.toggle("left-collapsed");
  setTimeout(updateSelectedBoxPosition, 200);
}

function toggleRightSidebar(tab) {
  const root = document.getElementById("rootTopContainer");
  if (tab) {
    const isHidden = root.classList.contains("right-hidden");
    if (isHidden) {
      root.classList.remove("right-hidden");
      switchRightTab(tab);
    } else {
      switchRightTab(tab);
    }
  } else {
    root.classList.toggle("right-hidden");
  }
  setTimeout(updateSelectedBoxPosition, 200);
}

function switchRightTab(tab) {
  document.getElementById("rightTabNowPlaying").style.display = tab === "nowplaying" ? "block" : "none";
  document.getElementById("rightTabFriends").style.display = tab === "friends" ? "block" : "none";
  document.getElementById("tabNowPlayingBtn").classList.toggle("active", tab === "nowplaying");
  document.getElementById("tabFriendsBtn").classList.toggle("active", tab === "friends");
}

function togglePlayState() {
  isPlaying = !isPlaying;
  document.getElementById("playPauseBtn").textContent = isPlaying ? "⏸" : "▶";
}

function scrubProgress(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
  document.getElementById("progressFill").style.width = pct.toFixed(1) + "%";
}

function scrubVolume(e) {
  const rect = e.currentTarget.getBoundingClientRect();
  const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
  document.getElementById("volumeFill").style.width = pct.toFixed(1) + "%";
}

function openDemoContextMenu(e) {
  const menu = document.getElementById("demoContextMenu");
  menu.style.left = Math.min(e.clientX, window.innerWidth - 600) + "px";
  menu.style.top = Math.min(e.clientY, window.innerHeight - 240) + "px";
  menu.classList.add("open");
}

function openDemoContextMenuCenter() {
  const menu = document.getElementById("demoContextMenu");
  menu.style.left = "360px";
  menu.style.top = "140px";
  menu.classList.add("open");
}

function closeDemoContextMenu() {
  document.getElementById("demoContextMenu").classList.remove("open");
}

init();
