/* Bastify Clean UI, Figma Theme Engine, Reset Default & Marketplace Redesign Helper */
(function () {
  "use strict";

  const CLEAN_STYLE_ID = "bastify-clean-ui-style";
  const STOCK_FALLBACK_ID = "bastify-stock-fallback";
  const THEME_OVERRIDE_ID = "bastify-theme-override";
  const PICKER_STYLE_ID = "bastify-picker-style";
  const PICKER_OVERLAY_ID = "bastify-theme-picker-overlay";
  const TOPBAR_PALETTE_ID = "bastify-topbar-palette-btn";
  const MP_HERO_ID = "bastify-mp-hero-banner";

  const STORAGE_RESET_KEY = "bastify:resetDefault";
  const STORAGE_THEME_KEY = "bastify:customTheme";
  const STORAGE_DYNAMIC_KEY = "bastify:dynamicAmbient";
  const STORAGE_ZEN_NPV_KEY = "bastify:zenNpv";
  const STORAGE_LEFT_MODE_KEY = "bastify:leftSidebarMode";
  const STORAGE_GLASS_BLUR_KEY = "bastify:glassBlur";
  const STORAGE_DOCK_KEY = "bastify:dockConfig";
  const STORAGE_DOCK_IMG_LEFT = "bastify:dockCustomLeft";
  const STORAGE_DOCK_IMG_RIGHT = "bastify:dockCustomRight";

  const DOCK_LEFT_ID = "bastify-dock-left";
  const DOCK_RIGHT_ID = "bastify-dock-right";
  const LEFT_PIN_BTN_ID = "bastify-left-pin-btn";
  const LEFT_EDGE_SENSOR_ID = "bastify-left-edge-sensor";

  const DEFAULT_DOCK_CONFIG = {
    left: "pixel-house",
    right: "pixel-villagers",
    timeOfDay: "auto",
    weather: "clear",
    customBounce: true,
  };

  const DOCK_WIDGET_OPTIONS = [
    ["off", "Nonaktif (Kosong)"],
    ["pixel-house", "Pixel: Rumah & Kucing"],
    ["pixel-villagers", "Pixel: Warga Joget & Anjing"],
    ["vector-loft", "Vector: Cozy Loft & Kucing"],
    ["vector-dancers", "Vector: Warga & Taman"],
    ["clock", "Jam Digital Minimalis"],
    ["pomodoro", "Pomodoro Focus Timer"],
    ["vinyl", "Mini Vinyl Turntable"],
    ["custom", "Custom 2D (GIF / PNG / WebP)"],
  ];

  const STOCK_SPOTIFY_COLORS = {
    text: "#ffffff",
    subtext: "#b3b3b3",
    main: "#121212",
    "main-elevated": "#242424",
    highlight: "#1a1a1a",
    "highlight-elevated": "#2a2a2a",
    sidebar: "#000000",
    player: "#181818",
    card: "#282828",
    shadow: "#000000",
    "selected-row": "#ffffff",
    button: "#1db954",
    "button-active": "#1ed760",
    "button-disabled": "#535353",
    "tab-active": "#333333",
    notification: "#4687d6",
    "notification-error": "#e22134",
    misc: "#7f7f7f",
  };

  const VIOLET_DEFAULT = {
    text: "#ffffff",
    subtext: "#c3b8df",
    main: "#291950",
    "main-elevated": "#58329b",
    highlight: "#523580",
    "highlight-elevated": "#462d7a",
    sidebar: "#1d103c",
    player: "#1d103e",
    card: "#352461",
    shadow: "#100228",
    "selected-row": "#b297ff",
    button: "#ff426b",
    "button-active": "#ff7195",
    "button-disabled": "#4d3c74",
    "tab-active": "#553496",
    notification: "#42a6ff",
    "notification-error": "#ff426b",
    misc: "#9f8ec7",
  };

  function makePalette(main, glow, sidebar, button, highlight, card, elevated) {
    return {
      ...VIOLET_DEFAULT,
      main,
      sidebar,
      player: sidebar,
      card: card || main,
      button,
      subtext: "#cbd2df",
      "main-elevated": glow,
      "button-active": highlight,
      "selected-row": highlight,
      highlight: card || glow,
      "highlight-elevated": elevated || card || main,
      "tab-active": glow,
    };
  }

  const THEME_PRESETS = {
    Violet: VIOLET_DEFAULT,
    "Midnight Blue": makePalette("#0c1c39", "#174582", "#061126", "#357df5", "#7cbfff", "#123260", "#1c3a68"),
    "Deep Red": makePalette("#390f1b", "#852136", "#210911", "#df2946", "#ff8999", "#571828", "#6b1c2e"),
    Graphite: makePalette("#24262b", "#51545c", "#131417", "#626976", "#e3e6ec", "#353840", "#42464f"),
    Emerald: makePalette("#0a2925", "#116357", "#051b19", "#008863", "#52ecc0", "#0f453d", "#144f46"),
    Amber: makePalette("#341f18", "#854321", "#21120f", "#c65719", "#ffb56c", "#4f2b1b", "#63331c"),
  };

  const PICKER_FIELDS = [
    ["main", "Background"],
    ["main-elevated", "Gradient"],
    ["button", "Accent"],
    ["sidebar", "Sidebar"],
    ["player", "Player"],
  ];

  let resetMenuItemRef = null;
  let origSetButtonsVisibility = null;
  let origSetTitlebarHeight = null;
  let controlsTemporarilyShown = false;
  let lastAmbientUri = "";

  function isDynamicAmbientEnabled() {
    try {
      return localStorage.getItem(STORAGE_DYNAMIC_KEY) !== "0";
    } catch {
      return true;
    }
  }

  function setDynamicAmbientEnabled(val) {
    try {
      localStorage.setItem(STORAGE_DYNAMIC_KEY, val ? "1" : "0");
    } catch {}
    lastAmbientUri = "";
    if (val && !isDefaultMode()) {
      updateAmbientFromCurrentTrack(true);
    } else if (!isDefaultMode()) {
      applyCustomThemeColors(loadSavedColors());
    }
  }

  function isZenNpvEnabled() {
    try {
      return localStorage.getItem(STORAGE_ZEN_NPV_KEY) !== "0";
    } catch {
      return true;
    }
  }

  function setZenNpvEnabled(val) {
    try {
      localStorage.setItem(STORAGE_ZEN_NPV_KEY, val ? "1" : "0");
    } catch {}
    document.documentElement.classList.toggle("bastify-zen-npv", val && !isDefaultMode());
    if (val && !isDefaultMode()) tagZenNowPlayingSections();
  }

  function getLeftSidebarMode() {
    try {
      return localStorage.getItem(STORAGE_LEFT_MODE_KEY) === "hide" ? "hide" : "pin";
    } catch {
      return "pin";
    }
  }

  function updateNonHomeRouteState() {
    if (isDefaultMode()) {
      document.documentElement.classList.remove("bastify-non-home");
      return;
    }
    const path = window.Spicetify?.Platform?.History?.location?.pathname;
    let isHome = false;
    if (typeof path === "string" && path.length > 0) {
      isHome = path === "/" || path === "/home";
    } else {
      isHome = !!document.querySelector('[data-testid="home-page"]');
    }
    document.documentElement.classList.toggle("bastify-non-home", !isHome);
    if (isHome) {
      document.documentElement.classList.remove("bastify-edge-reveal");
    }
  }

  function initNonHomeRouteListener() {
    if (window.__bastifyRouteListenerBound) return;
    const hist = window.Spicetify?.Platform?.History;
    if (!hist || typeof hist.listen !== "function") {
      setTimeout(initNonHomeRouteListener, 250);
      return;
    }
    window.__bastifyRouteListenerBound = true;
    hist.listen(() => {
      updateNonHomeRouteState();
    });
    updateNonHomeRouteState();
  }

  let edgeHideTimer = 0;
  let edgePointerActive = false;

  function hideEdgeSidebarNow() {
    clearTimeout(edgeHideTimer);
    edgeHideTimer = 0;
    document.documentElement.classList.remove("bastify-edge-reveal");
    if (edgePointerActive) {
      edgePointerActive = false;
      window.removeEventListener("pointermove", onEdgePointerMove, { passive: true });
    }
  }

  function scheduleEdgeSidebarHide(delayMs) {
    clearTimeout(edgeHideTimer);
    edgeHideTimer = window.setTimeout(() => {
      hideEdgeSidebarNow();
    }, delayMs);
  }

  function onEdgePointerMove(e) {
    if (!document.documentElement.classList.contains("bastify-edge-reveal")) {
      hideEdgeSidebarNow();
      return;
    }
    const nav = document.querySelector(".Root__nav-bar");
    const rightBound = nav ? Math.max(96, nav.getBoundingClientRect().right + 10) : 98;
    const topBound = nav ? Math.max(0, nav.getBoundingClientRect().top - 12) : 58;
    const bottomBound = nav ? nav.getBoundingClientRect().bottom + 12 : window.innerHeight - 90;

    const insideZone = e.clientX <= rightBound && e.clientY >= topBound && e.clientY <= bottomBound;
    if (insideZone) {
      clearTimeout(edgeHideTimer);
      edgeHideTimer = 0;
    } else if (!edgeHideTimer) {
      scheduleEdgeSidebarHide(120);
    }
  }

  function revealEdgeSidebar() {
    clearTimeout(edgeHideTimer);
    edgeHideTimer = 0;
    document.documentElement.classList.add("bastify-edge-reveal");
    if (!edgePointerActive) {
      edgePointerActive = true;
      window.addEventListener("pointermove", onEdgePointerMove, { passive: true });
    }
  }

  function injectLeftEdgeSensor() {
    if (isDefaultMode()) {
      removeLeftEdgeSensor();
      return;
    }

    if (!document.getElementById(LEFT_EDGE_SENSOR_ID)) {
      const sensor = document.createElement("div");
      sensor.id = LEFT_EDGE_SENSOR_ID;
      sensor.addEventListener("mouseenter", revealEdgeSidebar);
      document.body.appendChild(sensor);
    }

    if (!window.__bastifyEdgeGlobalBound) {
      window.__bastifyEdgeGlobalBound = true;
      document.addEventListener("mouseleave", hideEdgeSidebarNow);
      window.addEventListener("blur", hideEdgeSidebarNow);
    }

    updateNonHomeRouteState();
  }

  function removeLeftEdgeSensor() {
    hideEdgeSidebarNow();
    document.documentElement.classList.remove("bastify-non-home");
    const s = document.getElementById(LEFT_EDGE_SENSOR_ID);
    if (s) s.remove();
  }

  function setLeftSidebarMode(mode) {
    const next = mode === "hide" ? "hide" : "pin";
    try {
      localStorage.setItem(STORAGE_LEFT_MODE_KEY, next);
    } catch {}
    document.documentElement.classList.toggle("bastify-left-hide", next === "hide" && !isDefaultMode());
    updateLeftPinButtonState();
  }

  function isGlassBlurEnabled() {
    try {
      return localStorage.getItem(STORAGE_GLASS_BLUR_KEY) !== "0";
    } catch {
      return true;
    }
  }

  function setGlassBlurEnabled(val) {
    try {
      localStorage.setItem(STORAGE_GLASS_BLUR_KEY, val ? "1" : "0");
    } catch {}
    document.documentElement.classList.toggle("bastify-glass-blur", !!val && !isDefaultMode());
  }

  function hexToRgbTuple(hex) {
    const clean = (hex || "#58329b").replace("#", "").trim();
    const full =
      clean.length === 3
        ? clean
            .split("")
            .map((c) => c + c)
            .join("")
        : clean.padEnd(6, "0").slice(0, 6);
    return [
      parseInt(full.slice(0, 2), 16) || 0,
      parseInt(full.slice(2, 4), 16) || 0,
      parseInt(full.slice(4, 6), 16) || 0,
    ];
  }

  function rgbToHex(r, g, b) {
    const c = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
    return `#${c(r)}${c(g)}${c(b)}`;
  }

  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }

  function hslToHex(h, s, l) {
    const hue2rgb = (p, q, t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    let r, g, b;
    if (s === 0) {
      r = g = b = l;
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }
    return rgbToHex(r * 255, g * 255, b * 255);
  }

  function buildAmbientPaletteFromHex(seedHex) {
    const [r, g, b] = hexToRgbTuple(seedHex);
    const [h, s] = rgbToHsl(r, g, b);
    const sat = Math.max(0.28, Math.min(0.68, s));
    const accentSat = Math.max(0.55, Math.min(0.88, s + 0.15));

    const main = hslToHex(h, sat * 0.85, 0.14);
    const glow = hslToHex(h, sat, 0.30);
    const sidebar = hslToHex(h, sat * 0.8, 0.085);
    const card = hslToHex(h, sat * 0.82, 0.18);
    const elevated = hslToHex(h, sat * 0.8, 0.23);
    const button = hslToHex(h, accentSat, 0.56);
    const active = hslToHex(h, accentSat, 0.72);

    return {
      ...VIOLET_DEFAULT,
      subtext: "#cbd2df",
      main,
      "main-elevated": glow,
      sidebar,
      player: sidebar,
      card,
      highlight: card,
      "highlight-elevated": elevated,
      "selected-row": active,
      button,
      "button-active": active,
      "tab-active": glow,
    };
  }

  function resolveCoverImageUrl() {
    const meta = window.Spicetify?.Player?.data?.item?.metadata;
    const raw =
      meta?.image_xlarge_url || meta?.image_large_url || meta?.image_url || meta?.image_small_url;
    if (raw) {
      if (raw.startsWith("spotify:image:")) {
        return "https://i.scdn.co/image/" + raw.slice("spotify:image:".length);
      }
      if (raw.startsWith("http://") || raw.startsWith("https://")) {
        return raw;
      }
    }
    const imgEl = document.querySelector(
      ".main-nowPlayingWidget-coverArt img, .main-nowPlayingView-coverArtContainer img, .main-coverSlotCollapsed-container img"
    );
    return imgEl?.src || "";
  }

  function extractVibrantHexFromImageUrl(imgUrl) {
    return new Promise((resolve) => {
      if (!imgUrl) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const size = 16;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          if (!ctx) return resolve(null);
          ctx.drawImage(img, 0, 0, size, size);
          const data = ctx.getImageData(0, 0, size, size).data;

          let bestScore = -1;
          let bestRgb = null;
          let sumR = 0,
            sumG = 0,
            sumB = 0,
            weightSum = 0;

          for (let i = 0; i < data.length; i += 4) {
            const a = data[i + 3];
            if (a < 180) continue;
            const r = data[i],
              g = data[i + 1],
              b = data[i + 2];
            const [, s, l] = rgbToHsl(r, g, b);
            // Skip near-pure black and near-pure white pixels
            if (l < 0.08 || l > 0.92) continue;
            const lumWeight = 1 - Math.abs(l - 0.5) * 1.6;
            const score = s * s * Math.max(0.15, lumWeight);
            if (score > bestScore) {
              bestScore = score;
              bestRgb = [r, g, b];
            }
            const w = Math.max(0.05, s * lumWeight);
            sumR += r * w;
            sumG += g * w;
            sumB += b * w;
            weightSum += w;
          }

          if (bestRgb && bestScore > 0.06) {
            // Blend 65% most vibrant + 35% weighted average for balanced, non-harsh hue
            if (weightSum > 0) {
              const avgR = sumR / weightSum;
              const avgG = sumG / weightSum;
              const avgB = sumB / weightSum;
              return resolve(
                rgbToHex(
                  bestRgb[0] * 0.65 + avgR * 0.35,
                  bestRgb[1] * 0.65 + avgG * 0.35,
                  bestRgb[2] * 0.65 + avgB * 0.35
                )
              );
            }
            return resolve(rgbToHex(bestRgb[0], bestRgb[1], bestRgb[2]));
          }
          if (weightSum > 0) {
            return resolve(rgbToHex(sumR / weightSum, sumG / weightSum, sumB / weightSum));
          }
          resolve(null);
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = imgUrl;
    });
  }

  async function updateAmbientFromCurrentTrack(force) {
    if (isDefaultMode() || !isDynamicAmbientEnabled()) return;
    const imgUrl = resolveCoverImageUrl();
    const item = window.Spicetify?.Player?.data?.item;
    const key = imgUrl || item?.uri || "";
    if (!key) return;
    if (!force && key === lastAmbientUri) return;
    lastAmbientUri = key;

    let seed = await extractVibrantHexFromImageUrl(imgUrl);

    if (!seed && imgUrl && typeof window.Spicetify?.extractColorPreset === "function") {
      try {
        const res = await window.Spicetify.extractColorPreset(imgUrl);
        const first = Array.isArray(res) ? res[0] : res;
        seed =
          first?.colorRaw?.hex ||
          first?.colorLight?.hex ||
          first?.colorDark?.hex ||
          null;
      } catch {}
    }

    if (seed && !isDefaultMode() && isDynamicAmbientEnabled()) {
      applyCustomThemeColors(buildAmbientPaletteFromHex(seed));
    }
  }

  function initDynamicAmbientListener() {
    if (window.__bastifyAmbientInit) return;
    if (!window.Spicetify?.Player?.addEventListener) {
      setTimeout(initDynamicAmbientListener, 250);
      return;
    }
    window.__bastifyAmbientInit = true;
    window.Spicetify.Player.addEventListener("songchange", () => {
      // Wait briefly so cover metadata/DOM settles on song change
      setTimeout(() => {
        updateAmbientFromCurrentTrack(false);
        tagZenNowPlayingSections();
        syncPlaybackStateToDocks();
      }, 140);
      setTimeout(tagZenNowPlayingSections, 700);
    });
    window.Spicetify.Player.addEventListener("onplaypause", () => {
      syncPlaybackStateToDocks();
    });
    updateAmbientFromCurrentTrack(true);
    syncPlaybackStateToDocks();
  }

  const ZEN_HIDE_KEYWORDS = [
    "credits",
    "kredit",
    "merch",
    "on tour",
    "live events",
    "acara langsung",
    "tur",
    "related music videos",
    "video musik terkait",
    "concerts",
    "konser",
  ];

  function matchesZenHideKeyword(txt) {
    if (!txt) return false;
    return ZEN_HIDE_KEYWORDS.some(
      (kw) => txt === kw || txt.startsWith(kw + " ") || (kw.length >= 5 && txt.startsWith(kw))
    );
  }

  function tagZenNowPlayingSections() {
    if (isDefaultMode() || !isZenNpvEnabled()) return;
    const panel = document.getElementById("Desktop_PanelContainer_Id");
    if (!panel) return;
    const sections = panel.querySelectorAll(".main-nowPlayingView-section, section");
    for (const sec of sections) {
      // Check h2/h3 FIRST because .main-nowPlayingView-sectionHeader concatenates "On tour" + "Show all" -> "on tourshow all"
      const heading =
        sec.querySelector("h2, h3") ||
        sec.querySelector(".main-nowPlayingView-sectionHeader > :first-child") ||
        sec.querySelector(".main-nowPlayingView-sectionHeader, [data-encore-id='text']");
      const txt = (heading?.textContent || "").trim().toLowerCase();
      const shouldHide =
        matchesZenHideKeyword(txt) ||
        !!sec.querySelector('a[href*="/concert"], a[href*="/concerts"], a[href*="/merch"]');
      const currentlyHidden = sec.getAttribute("data-bastify-zen-hide") === "1";
      if (shouldHide && !currentlyHidden) {
        sec.setAttribute("data-bastify-zen-hide", "1");
      } else if (!shouldHide && currentlyHidden && txt) {
        sec.removeAttribute("data-bastify-zen-hide");
      }
    }
  }

  function applyWindowControlsVisibility(show) {
    document.documentElement.classList.toggle("bastify-show-controls", !!show);
    const nativeApi = window.Spicetify?.Platform?.NativeAPI;
    const ctrlApi = window.Spicetify?.Platform?.ControlMessageAPI;

    // IMPORTANT: Protobuf3 omits integer 0 (default value), so setTitlebarHeight(0) is ignored
    // by Spotify's C++ backend and leaves invisible 64px Win32 Minimize/Restore/Close hit-boxes
    // right on top of our Right Capsule! Always pass 1 (serialized as 08 01) so the Win32
    // hit-test zone shrinks to y=0..1px (11px above the Right Capsule at y=12..60px).
    if (ctrlApi && typeof ctrlApi.setTitlebarHeight === "function") {
      if (!origSetTitlebarHeight) {
        origSetTitlebarHeight = ctrlApi.setTitlebarHeight.bind(ctrlApi);
        ctrlApi.setTitlebarHeight = (h) => {
          if (!isDefaultMode() && !controlsTemporarilyShown) {
            return origSetTitlebarHeight(1);
          }
          return origSetTitlebarHeight(h);
        };
      }
      try {
        // 58px aligns the bottom edge of Win32 caption buttons flush with our 48px capsules (top:10px..58px)
        origSetTitlebarHeight(show ? 58 : 1);
      } catch {}
    }

    if (nativeApi && typeof nativeApi.setWindowButtonsVisibility === "function") {
      if (!origSetButtonsVisibility) {
        origSetButtonsVisibility = nativeApi.setWindowButtonsVisibility.bind(nativeApi);
        nativeApi.setWindowButtonsVisibility = (visible) => {
          if (!isDefaultMode() && !controlsTemporarilyShown) {
            return origSetButtonsVisibility(false);
          }
          return origSetButtonsVisibility(visible);
        };
      }
      try {
        origSetButtonsVisibility(!!show);
      } catch {}
    }
  }

  function initWindowControlsHiding() {
    const ready =
      window.Spicetify?.Platform?.NativeAPI && window.Spicetify?.Platform?.ControlMessageAPI;
    if (!ready) {
      setTimeout(initWindowControlsHiding, 150);
      return;
    }
    const enforce = () => {
      if (!isDefaultMode() && !controlsTemporarilyShown) {
        applyWindowControlsVisibility(false);
      }
    };
    applyWindowControlsVisibility(isDefaultMode() || controlsTemporarilyShown);
    // Re-enforce after Spotify finishes initial boot/layout
    setTimeout(enforce, 400);
    setTimeout(enforce, 1200);
    setTimeout(enforce, 2500);

    if (!window.__bastifyControlsEventsBound) {
      window.__bastifyControlsEventsBound = true;
      let resizeTimer = 0;
      window.addEventListener("resize", () => {
        clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(enforce, 200);
      });
      window.addEventListener("focus", () => {
        setTimeout(enforce, 80);
      });
      document.addEventListener("fullscreenchange", () => {
        setTimeout(enforce, 120);
      });
    }
  }

  function hexToRgbString(hex) {
    const clean = (hex || "#ffffff").replace("#", "").trim();
    const full =
      clean.length === 3
        ? clean
            .split("")
            .map((c) => c + c)
            .join("")
        : clean.padEnd(6, "f").slice(0, 6);
    const r = parseInt(full.slice(0, 2), 16) || 0;
    const g = parseInt(full.slice(2, 4), 16) || 0;
    const b = parseInt(full.slice(4, 6), 16) || 0;
    return `${r},${g},${b}`;
  }

  function buildRootVarsCSS(colorMap, important) {
    const imp = important ? " !important" : "";
    const lines = [];
    for (const [k, v] of Object.entries(colorMap)) {
      lines.push(`  --spice-${k}: ${v}${imp};`);
      lines.push(`  --spice-rgb-${k}: ${hexToRgbString(v)}${imp};`);
    }
    return `:root {\n${lines.join("\n")}\n}`;
  }

  function isDefaultMode() {
    try {
      return localStorage.getItem(STORAGE_RESET_KEY) === "1";
    } catch {
      return false;
    }
  }

  function loadSavedColors() {
    try {
      const raw = localStorage.getItem(STORAGE_THEME_KEY);
      if (!raw) return { ...VIOLET_DEFAULT };
      const parsed = JSON.parse(raw);
      return { ...VIOLET_DEFAULT, ...parsed };
    } catch {
      return { ...VIOLET_DEFAULT };
    }
  }

  function saveColors(colors) {
    try {
      localStorage.setItem(STORAGE_THEME_KEY, JSON.stringify(colors));
    } catch {}
  }

  function notify(msg) {
    if (window.Spicetify?.showNotification) {
      window.Spicetify.showNotification(msg);
    }
  }

  /* ==========================================================================
     1. THEME & RESET DEFAULT ENGINE
     ========================================================================== */
  function normalizeElevatedSurface(colors) {
    const out = { ...colors };
    const elev = out["highlight-elevated"];
    if (elev) {
      const [r, g, b] = hexToRgbTuple(elev);
      const [h, s, l] = rgbToHsl(r, g, b);
      // Guard against legacy saved presets where highlight-elevated used bright neon accents
      if (l > 0.36) {
        out["highlight-elevated"] = hslToHex(h, Math.min(s, 0.62), 0.22);
      }
    }
    return out;
  }

  function applyCustomThemeColors(colors) {
    if (isDefaultMode()) return;
    const normalized = normalizeElevatedSurface(colors);
    let style = document.getElementById(THEME_OVERRIDE_ID);
    if (!style) {
      style = document.createElement("style");
      style.id = THEME_OVERRIDE_ID;
      document.head.appendChild(style);
    }
    style.textContent = buildRootVarsCSS(normalized, true);

    const isNonViolet =
      (normalized["main-elevated"] || "").toLowerCase() !==
      VIOLET_DEFAULT["main-elevated"].toLowerCase();
    document.documentElement.classList.toggle("bastify-tinted-bg", isNonViolet);
  }

  function setStylesheetsDisabled(disabled) {
    const links = document.querySelectorAll(
      "link[href*='colors.css'], link[href*='user.css'], link.userCSS"
    );
    for (const link of links) {
      link.disabled = disabled;
    }
    const mpStyles = document.querySelectorAll("style.marketplaceCSS");
    for (const s of mpStyles) {
      s.disabled = disabled;
    }
    const themeOverride = document.getElementById(THEME_OVERRIDE_ID);
    if (themeOverride) themeOverride.disabled = disabled;
  }

  function applyDefaultModeState() {
    const def = isDefaultMode();
    document.documentElement.classList.toggle("bastify-default-mode", def);
    setStylesheetsDisabled(def);

    let fallback = document.getElementById(STOCK_FALLBACK_ID);
    if (def) {
      if (!fallback) {
        fallback = document.createElement("style");
        fallback.id = STOCK_FALLBACK_ID;
        document.head.appendChild(fallback);
      }
      fallback.textContent = buildRootVarsCSS(STOCK_SPOTIFY_COLORS, true);
      document.documentElement.classList.remove("bastify-tinted-bg");
      document.documentElement.classList.remove("bastify-zen-npv");
      document.documentElement.classList.remove("bastify-left-hide");
      document.documentElement.classList.remove("bastify-glass-blur");

      const paletteBtn = document.getElementById(TOPBAR_PALETTE_ID);
      if (paletteBtn) paletteBtn.remove();
      const mpHero = document.getElementById(MP_HERO_ID);
      if (mpHero) mpHero.remove();
      const leftPinBtn = document.getElementById(LEFT_PIN_BTN_ID);
      if (leftPinBtn) leftPinBtn.remove();
      removeLeftEdgeSensor();
      removeBottomDocks();
      closeThemePicker();
      applyWindowControlsVisibility(true);
    } else {
      if (fallback) fallback.remove();
      document.documentElement.classList.toggle("bastify-zen-npv", isZenNpvEnabled());
      document.documentElement.classList.toggle("bastify-left-hide", getLeftSidebarMode() === "hide");
      document.documentElement.classList.toggle("bastify-glass-blur", isGlassBlurEnabled());
      const saved = loadSavedColors();
      applyCustomThemeColors(saved);
      if (isDynamicAmbientEnabled()) {
        updateAmbientFromCurrentTrack(true);
      }
      injectTopbarPaletteButton();
      injectLeftPinButton();
      injectLeftEdgeSensor();
      enhanceMarketplacePage();
      tagZenNowPlayingSections();
      renderBottomDocks();
      syncPlaybackStateToDocks();
      applyWindowControlsVisibility(controlsTemporarilyShown);
    }

    if (resetMenuItemRef) {
      resetMenuItemRef.children = def ? "Aktifkan Redesign" : "Reset Default";
      if (typeof resetMenuItemRef.setState === "function") {
        resetMenuItemRef.setState(false);
      }
    }
  }

  function toggleDefaultMode() {
    const nextDef = !isDefaultMode();
    try {
      if (nextDef) {
        localStorage.setItem(STORAGE_RESET_KEY, "1");
      } else {
        localStorage.removeItem(STORAGE_RESET_KEY);
      }
    } catch {}

    applyDefaultModeState();
    initWindowControlsHiding();
    if (nextDef) {
      notify("UI direset ke Default Spotify. Klik 'Aktifkan Redesign' di bawah Log out untuk kembali.");
    } else {
      notify("Bastify Figma Redesign diaktifkan kembali!");
    }
  }

  /* ==========================================================================
     2. CLEAN TOPBAR & TOPBAR PALETTE BUTTON
     ========================================================================== */
  function injectCleanTopbarCSS() {
    if (document.getElementById(CLEAN_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = CLEAN_STYLE_ID;
    style.textContent = `
      /* Hide Marketplace shopping-cart navlink in global topbar */
      #global-nav-bar .custom-navlinks-scrollable_container,
      #global-nav-bar .custom-navlink,
      #global-nav-bar button[aria-label="Marketplace"],
      /* Hide extra topbar buttons (sparkles / Spicy Lyrics / AI prompt) next to history arrows */
      #global-nav-bar .main-globalNav-historyButtonsContainer .spicetify-topbar-button,
      #global-nav-bar .main-globalNav-historyButtons .spicetify-topbar-button,
      #global-nav-bar .main-globalNav-historyButtonsContainer button[aria-label*="Spicy" i],
      #global-nav-bar .main-globalNav-historyButtonsContainer button[aria-label*="Prompt" i],
      #global-nav-bar .main-globalNav-historyButtonsContainer button[aria-label*="AI" i],
      #global-nav-bar .main-globalNav-historyButtonsContainer button[aria-label*="DJ" i],
      #global-nav-bar .main-globalNav-historyButtonsContainer button[aria-label*="Explore" i],
      #global-nav-bar .main-globalNav-historyButtonsContainer a[href*="/marketplace"] {
        display: none !important;
      }

      /* Palette icon button in topbar */
      #${TOPBAR_PALETTE_ID} {
        -webkit-app-region: no-drag;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(var(--spice-rgb-sidebar), 0.42);
        color: #ffffff;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        flex-shrink: 0;
        transition: background 0.2s ease, transform 0.18s ease, border-color 0.2s ease;
      }
      #${TOPBAR_PALETTE_ID}:hover {
        background: rgba(255, 255, 255, 0.18);
        border-color: rgba(255, 255, 255, 0.34);
        transform: scale(1.06);
      }
    `;
    document.head.appendChild(style);
  }

  function hideSparklesIconFallback() {
    const container = document.querySelector("#global-nav-bar .main-globalNav-historyButtonsContainer");
    if (!container) return;
    const buttons = container.querySelectorAll("button");
    for (const btn of buttons) {
      const label = (btn.getAttribute("aria-label") || "").toLowerCase();
      if (
        label.includes("back") ||
        label.includes("forward") ||
        label.includes("kembali") ||
        label.includes("maju") ||
        label.includes("home") ||
        label.includes("beranda") ||
        label.includes("menu")
      ) {
        continue;
      }
      if (
        btn.classList.contains("custom-navlink") ||
        btn.closest(".spicetify-topbar-button") ||
        btn.closest(".custom-navlinks-scrollable_container") ||
        label.includes("marketplace") ||
        label.includes("what's new") ||
        label.includes("prompt") ||
        label.includes("spicy") ||
        label.includes("sparkle") ||
        label.includes("ai")
      ) {
        const wrapper = btn.closest(".spicetify-topbar-button") || btn;
        wrapper.style.setProperty("display", "none", "important");
      }
    }
  }

  function tagPrivateSessionTopbarButton() {
    if (isDefaultMode()) return;
    const rightArea =
      document.querySelector(".main-globalNav-contentRight") ||
      document.querySelector(".main-topBar-topbarContentRight");
    if (!rightArea) return;
    const btns = rightArea.querySelectorAll("button");
    for (const btn of btns) {
      if (btn.id === TOPBAR_PALETTE_ID || btn.classList.contains("main-userWidget-box")) continue;
      const txt = (btn.textContent || "").trim();
      const aria = (btn.getAttribute("aria-label") || "").trim();
      const combined = `${txt} ${aria}`.toLowerCase();
      if (combined.includes("private session") || combined.includes("sesi privat")) {
        if (btn.getAttribute("data-bastify-private-btn") !== "1") {
          btn.setAttribute("data-bastify-private-btn", "1");
          if (!btn.title) btn.title = txt || aria || "Private session";
        }
      }
    }
  }

  function buildPinIconSVG(pinned) {
    if (pinned) {
      return `<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
    }
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="transform:rotate(38deg)"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
  }

  function updateLeftPinButtonState() {
    const btn = document.getElementById(LEFT_PIN_BTN_ID);
    if (!btn) return;
    const pinned = getLeftSidebarMode() !== "hide";
    btn.setAttribute("data-pinned", String(pinned));
    btn.setAttribute("aria-pressed", String(pinned));
    btn.title = pinned
      ? "Sidebar Kiri: Pin (klik untuk ubah ke Hide)"
      : "Sidebar Kiri: Hide (klik untuk Pin)";
    btn.setAttribute("aria-label", pinned ? "Unpin sidebar kiri (Hide)" : "Pin sidebar kiri");
    btn.innerHTML = buildPinIconSVG(pinned);
  }

  function injectLeftPinButton() {
    if (isDefaultMode()) return;
    if (document.getElementById(LEFT_PIN_BTN_ID)) {
      updateLeftPinButtonState();
      return;
    }
    const headerContent = document.querySelector(".main-yourLibraryX-headerContent");
    if (!headerContent) return;

    const btn = document.createElement("button");
    btn.id = LEFT_PIN_BTN_ID;
    btn.type = "button";
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nextMode = getLeftSidebarMode() === "hide" ? "pin" : "hide";
      setLeftSidebarMode(nextMode);
      notify(nextMode === "pin" ? "Sidebar kiri: Mode Pin" : "Sidebar kiri: Mode Hide");
    });

    const actionGroup = headerContent.querySelector(":scope > div:last-child");
    if (actionGroup && !actionGroup.classList.contains("main-yourLibraryX-collapseButton")) {
      actionGroup.appendChild(btn);
    } else {
      headerContent.appendChild(btn);
    }
    updateLeftPinButtonState();
  }

  function injectTopbarPaletteButton() {
    if (isDefaultMode()) return;
    if (document.getElementById(TOPBAR_PALETTE_ID)) return;

    const rightArea =
      document.querySelector(".main-globalNav-contentRight") ||
      document.querySelector(".main-topBar-topbarContentRight");
    if (!rightArea) return;

    const btn = document.createElement("button");
    btn.id = TOPBAR_PALETTE_ID;
    btn.type = "button";
    btn.title = "Adjust";
    btn.setAttribute("aria-label", "Adjust");
    btn.innerHTML = `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>`;
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openThemePicker();
    });

    const profileBtn =
      rightArea.querySelector(".main-userWidget-box") ||
      rightArea.querySelector("button[data-testid='user-widget-link']");
    if (profileBtn && profileBtn.parentElement) {
      profileBtn.parentElement.insertBefore(btn, profileBtn);
    } else {
      const firstChild = rightArea.firstElementChild;
      if (firstChild) {
        rightArea.insertBefore(btn, firstChild);
      } else {
        rightArea.appendChild(btn);
      }
    }
  }

  /* ==========================================================================
     3. FIGMA COLOR THEME PICKER MODAL (6 Presets + Custom Colors)
     ========================================================================== */
  function injectPickerStyles() {
    if (document.getElementById(PICKER_STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = PICKER_STYLE_ID;
    style.textContent = `
      #${PICKER_OVERLAY_ID} {
        position: fixed;
        inset: 0;
        z-index: 99999;
        background: rgba(5, 5, 10, 0.56);
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding: 24px 4vw;
      }
      @keyframes bastifyFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      .bastify-theme-panel {
        width: min(392px, 94vw);
        max-height: 92vh;
        overflow-y: auto;
        background: #181920;
        color: #ffffff;
        border-radius: 24px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        box-shadow: 0 24px 72px rgba(0, 0, 0, 0.65);
        padding: 24px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif;
      }
      .bastify-tp-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .bastify-tp-head h2 {
        margin: 0;
        font-size: 21px;
        font-weight: 700;
        letter-spacing: -0.03em;
      }
      .bastify-tp-close {
        width: 32px;
        height: 32px;
        border-radius: 50%;
        border: none;
        background: rgba(255, 255, 255, 0.08);
        color: #d4d4de;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
      }
      .bastify-tp-close:hover {
        background: rgba(255, 255, 255, 0.18);
        color: #ffffff;
      }
      .bastify-tp-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 10px 8px;
      }
      .bastify-tp-swatch-btn {
        background: none;
        border: none;
        padding: 0;
        display: grid;
        gap: 6px;
        text-align: center;
        font-size: 12px;
        color: #d4d4de;
        cursor: pointer;
      }
      .bastify-tp-swatch {
        display: flex;
        align-items: center;
        justify-content: space-between;
        height: 54px;
        padding: 9px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        transition: outline 0.15s ease, transform 0.15s ease;
      }
      .bastify-tp-swatch i {
        width: 11px;
        height: 11px;
        border-radius: 50%;
        display: block;
      }
      .bastify-tp-swatch-btn[aria-pressed="true"] .bastify-tp-swatch,
      .bastify-tp-swatch-btn:hover .bastify-tp-swatch {
        outline: 2px solid #ffffff;
        outline-offset: 1px;
      }
      .bastify-tp-swatch-btn[aria-pressed="true"] {
        color: #ffffff;
        font-weight: 650;
      }
      .bastify-tp-subhead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-top: 14px;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
      }
      .bastify-tp-subhead h3 {
        margin: 0;
        font-size: 15px;
        font-weight: 650;
      }
      .bastify-tp-link {
        background: none;
        border: none;
        color: #cbcbd3;
        font-size: 12.5px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .bastify-tp-link:hover { color: #ffffff; }
      .bastify-tp-custom {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .bastify-tp-custom label {
        display: flex;
        align-items: center;
        gap: 10px;
        font-size: 13.5px;
        color: #e4e4ec;
        cursor: pointer;
      }
      .bastify-tp-custom code {
        margin-left: auto;
        color: #b4b5c2;
        font-size: 12px;
        font-family: ui-monospace, Consolas, monospace;
      }
      .bastify-tp-custom input[type="color"] {
        padding: 0;
        width: 37px;
        height: 28px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.28);
        background: transparent;
        cursor: pointer;
        overflow: hidden;
      }
      .bastify-tp-custom input[type="color"]::-webkit-color-swatch-wrapper { padding: 0; }
      .bastify-tp-custom input[type="color"]::-webkit-color-swatch { border: 0; border-radius: 7px; }
      .bastify-tp-toggles {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding-top: 12px;
        border-top: 1px solid rgba(255, 255, 255, 0.12);
      }
      .bastify-tp-toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        font-size: 13px;
        color: #e4e4ec;
        cursor: pointer;
      }
      .bastify-tp-toggle-row small {
        display: block;
        font-size: 11px;
        color: #9e9fae;
      }
      .bastify-tp-switch {
        appearance: none;
        width: 38px;
        height: 22px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.18);
        position: relative;
        cursor: pointer;
        flex-shrink: 0;
        transition: background-color 0.16s ease;
      }
      .bastify-tp-switch::after {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #ffffff;
        transition: transform 0.16s ease;
      }
      .bastify-tp-switch:checked {
        background: var(--spice-button, #ff426b);
      }
      .bastify-tp-switch:checked::after {
        transform: translateX(16px);
      }
      .bastify-tp-seg {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 3px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.12);
        flex-shrink: 0;
      }
      .bastify-tp-seg button {
        border: none;
        background: transparent;
        color: #c5c6d2;
        font-size: 11.5px;
        font-weight: 650;
        padding: 4px 11px;
        border-radius: 999px;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease;
      }
      .bastify-tp-seg button:hover {
        color: #ffffff;
      }
      .bastify-tp-seg button.is-active {
        background: var(--spice-button, #ff426b);
        color: #ffffff;
      }
      .bastify-tp-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-top: 6px;
      }
      .bastify-tp-done {
        background: #ffffff;
        color: #181920;
        border: none;
        border-radius: 24px;
        padding: 9px 24px;
        font-size: 13.5px;
        font-weight: 650;
        cursor: pointer;
        transition: background 0.15s ease;
      }
      .bastify-tp-done:hover { background: #e6e6ed; }
      .bastify-tp-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 6px;
        padding: 4px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
      }
      .bastify-tp-tab {
        border: none;
        background: transparent;
        color: #c5c6d2;
        font-size: 12.5px;
        font-weight: 650;
        padding: 7px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: background-color 0.15s ease, color 0.15s ease;
      }
      .bastify-tp-tab.is-active {
        background: var(--spice-button, #ff426b);
        color: #ffffff;
      }
      .bastify-dock-presets {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
      }
      .bastify-dock-preset-btn {
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #ececf4;
        border-radius: 12px;
        padding: 8px 6px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        text-align: center;
        transition: background-color 0.15s ease, border-color 0.15s ease;
      }
      .bastify-dock-preset-btn:hover {
        background: rgba(255, 255, 255, 0.15);
        border-color: rgba(255, 255, 255, 0.28);
      }
      .bastify-dock-field {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .bastify-dock-field label {
        font-size: 12.5px;
        font-weight: 650;
        color: #dcdde8;
      }
      .bastify-dock-select {
        width: 100%;
        background: #232531;
        color: #ffffff;
        border: 1px solid rgba(255, 255, 255, 0.18);
        border-radius: 11px;
        padding: 8px 10px;
        font-size: 12.5px;
        outline: none;
        cursor: pointer;
      }
      .bastify-dock-select:focus {
        border-color: var(--spice-button-active, #ff7195);
      }
      .bastify-dock-pills {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
      }
      .bastify-dock-pill {
        background: rgba(255, 255, 255, 0.07);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #d4d5e2;
        border-radius: 10px;
        padding: 6px 4px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        text-align: center;
      }
      .bastify-dock-pill.is-active {
        background: rgba(var(--spice-rgb-button), 0.28);
        border-color: var(--spice-button-active, #ff7195);
        color: #ffffff;
      }
      .bastify-custom-row {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-top: 2px;
      }
      .bastify-custom-btn {
        flex: 1;
        background: rgba(255, 255, 255, 0.09);
        border: 1px dashed rgba(255, 255, 255, 0.28);
        color: #ffffff;
        border-radius: 10px;
        padding: 7px 10px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .bastify-custom-btn:hover {
        background: rgba(255, 255, 255, 0.16);
      }
      .bastify-custom-clear {
        background: rgba(255, 70, 95, 0.18);
        border: 1px solid rgba(255, 70, 95, 0.38);
        color: #ff99aa;
        border-radius: 10px;
        padding: 7px 10px;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
      }
    `;
    document.head.appendChild(style);
  }

  function closeThemePicker() {
    const existing = document.getElementById(PICKER_OVERLAY_ID);
    if (existing) existing.remove();
  }

  function openThemePicker(initialTab) {
    injectPickerStyles();
    closeThemePicker();

    let current = loadSavedColors();
    let activeTab = initialTab === "dock" ? "dock" : "colors";

    const overlay = document.createElement("div");
    overlay.id = PICKER_OVERLAY_ID;
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeThemePicker();
    });

    const panel = document.createElement("div");
    panel.className = "bastify-theme-panel";

    function renderPanel() {
      panel.innerHTML = "";

      const head = document.createElement("div");
      head.className = "bastify-tp-head";
      head.innerHTML = `<h2>Bastify Studio</h2><button type="button" class="bastify-tp-close" aria-label="Close">✕</button>`;
      head.querySelector("button").addEventListener("click", closeThemePicker);
      panel.appendChild(head);

      const tabs = document.createElement("div");
      tabs.className = "bastify-tp-tabs";
      tabs.innerHTML = `
        <button type="button" class="bastify-tp-tab ${activeTab === "colors" ? "is-active" : ""}" data-tab="colors">Warna & Tema</button>
        <button type="button" class="bastify-tp-tab ${activeTab === "dock" ? "is-active" : ""}" data-tab="dock">Dock & Diorama</button>
      `;
      tabs.querySelectorAll("button").forEach((b) => {
        b.addEventListener("click", () => {
          activeTab = b.getAttribute("data-tab") || "colors";
          renderPanel();
        });
      });
      panel.appendChild(tabs);

      if (activeTab === "colors") {
        const grid = document.createElement("div");
        grid.className = "bastify-tp-grid";
        for (const [name, preset] of Object.entries(THEME_PRESETS)) {
          const active =
            (current.main || "").toLowerCase() === preset.main.toLowerCase() &&
            (current.button || "").toLowerCase() === preset.button.toLowerCase() &&
            (current["main-elevated"] || "").toLowerCase() === preset["main-elevated"].toLowerCase();

          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "bastify-tp-swatch-btn";
          btn.setAttribute("aria-pressed", String(active));
          btn.innerHTML = `
            <span class="bastify-tp-swatch" style="background:linear-gradient(115deg, ${preset.sidebar} 25%, ${preset.main} 25%, ${preset["main-elevated"]})">
              <i style="background:${preset.button}"></i>
              ${active ? "✓" : ""}
            </span>
            <span>${name}</span>
          `;
          btn.addEventListener("click", () => {
            current = { ...preset };
            saveColors(current);
            try { localStorage.setItem(STORAGE_DYNAMIC_KEY, "0"); } catch {}
            if (isDefaultMode()) {
              try { localStorage.removeItem(STORAGE_RESET_KEY); } catch {}
              applyDefaultModeState();
            } else {
              applyCustomThemeColors(current);
            }
            renderPanel();
          });
          grid.appendChild(btn);
        }
        panel.appendChild(grid);

        const subhead = document.createElement("div");
        subhead.className = "bastify-tp-subhead";
        subhead.innerHTML = `<h3>Custom colors</h3><button type="button" class="bastify-tp-link">↺ Reset Violet</button>`;
        subhead.querySelector("button").addEventListener("click", () => {
          current = { ...VIOLET_DEFAULT };
          saveColors(current);
          try { localStorage.setItem(STORAGE_DYNAMIC_KEY, "0"); } catch {}
          applyCustomThemeColors(current);
          renderPanel();
        });
        panel.appendChild(subhead);

        const customWrap = document.createElement("div");
        customWrap.className = "bastify-tp-custom";
        for (const [key, label] of PICKER_FIELDS) {
          const row = document.createElement("label");
          const val = (current[key] || "#ffffff").toUpperCase();
          row.innerHTML = `<span>${label}</span><code>${val}</code><input type="color" value="${current[key] || "#ffffff"}" />`;
          const codeEl = row.querySelector("code");
          const inputEl = row.querySelector("input");
          inputEl.addEventListener("input", (e) => {
            const v = e.target.value;
            current = {
              ...current,
              [key]: v,
              ...(key === "button" ? { "button-active": v, "selected-row": v } : {}),
            };
            codeEl.textContent = v.toUpperCase();
            try { localStorage.setItem(STORAGE_DYNAMIC_KEY, "0"); } catch {}
            saveColors(current);
            applyCustomThemeColors(current);
          });
          customWrap.appendChild(row);
        }
        panel.appendChild(customWrap);

        const leftMode = getLeftSidebarMode();
        const togglesWrap = document.createElement("div");
        togglesWrap.className = "bastify-tp-toggles";
        togglesWrap.innerHTML = `
          <label class="bastify-tp-toggle-row">
            <span>Ambient ikut cover lagu<small>Otomatis ubah warna saat ganti lagu (0% lag)</small></span>
            <input type="checkbox" class="bastify-tp-switch" id="bastify-dyn-toggle" ${isDynamicAmbientEnabled() ? "checked" : ""} />
          </label>
          <label class="bastify-tp-toggle-row">
            <span>Zen Now Playing View<small>Sembunyikan Merch, Tur & Credits di sidebar kanan</small></span>
            <input type="checkbox" class="bastify-tp-switch" id="bastify-zen-toggle" ${isZenNpvEnabled() ? "checked" : ""} />
          </label>
          <label class="bastify-tp-toggle-row">
            <span>Liquid Glass (0% Lag)<small>Kilau kaca & tepi Fresnel murni CSS tanpa blur berat</small></span>
            <input type="checkbox" class="bastify-tp-switch" id="bastify-blur-toggle" ${isGlassBlurEnabled() ? "checked" : ""} />
          </label>
          <div class="bastify-tp-toggle-row" style="cursor:default">
            <span>Sidebar Kiri<small>Pin (normal) atau Hide (floating & auto-hide saat minimize)</small></span>
            <div class="bastify-tp-seg" id="bastify-left-mode-seg">
              <button type="button" data-mode="pin" class="${leftMode === "pin" ? "is-active" : ""}">Pin</button>
              <button type="button" data-mode="hide" class="${leftMode === "hide" ? "is-active" : ""}">Hide</button>
            </div>
          </div>
        `;
        togglesWrap.querySelector("#bastify-dyn-toggle").addEventListener("change", (e) => {
          setDynamicAmbientEnabled(e.target.checked);
        });
        togglesWrap.querySelector("#bastify-zen-toggle").addEventListener("change", (e) => {
          setZenNpvEnabled(e.target.checked);
        });
        togglesWrap.querySelector("#bastify-blur-toggle").addEventListener("change", (e) => {
          setGlassBlurEnabled(e.target.checked);
        });
        togglesWrap.querySelectorAll("#bastify-left-mode-seg button").forEach((btn) => {
          btn.addEventListener("click", () => {
            const nextMode = btn.getAttribute("data-mode") || "pin";
            setLeftSidebarMode(nextMode);
            togglesWrap.querySelectorAll("#bastify-left-mode-seg button").forEach((b) => {
              b.classList.toggle("is-active", b.getAttribute("data-mode") === nextMode);
            });
          });
        });
        panel.appendChild(togglesWrap);
      } else {
        const cfg = loadDockConfig();

        const presetHead = document.createElement("div");
        presetHead.className = "bastify-dock-field";
        presetHead.innerHTML = `<label>Preset Cepat Dunia Menyatu</label>`;
        const presets = document.createElement("div");
        presets.className = "bastify-dock-presets";
        const presetDefs = [
          ["Cozy Village", { left: "pixel-house", right: "pixel-villagers" }],
          ["Cozy Loft", { left: "vector-loft", right: "vector-dancers" }],
          ["Matikan Semua", { left: "off", right: "off" }],
        ];
        for (const [label, patch] of presetDefs) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "bastify-dock-preset-btn";
          b.textContent = label;
          b.addEventListener("click", () => {
            saveDockConfig({ ...cfg, ...patch });
            renderBottomDocks();
            renderPanel();
          });
          presets.appendChild(b);
        }
        presetHead.appendChild(presets);
        panel.appendChild(presetHead);

        for (const [sideKey, sideLabel] of [
          ["left", "Slot Kiri Kapsul Bawah"],
          ["right", "Slot Kanan Kapsul Bawah"],
        ]) {
          const field = document.createElement("div");
          field.className = "bastify-dock-field";
          field.innerHTML = `<label>${sideLabel}</label>`;
          const sel = document.createElement("select");
          sel.className = "bastify-dock-select";
          for (const [val, text] of DOCK_WIDGET_OPTIONS) {
            const opt = document.createElement("option");
            opt.value = val;
            opt.textContent = text;
            if (cfg[sideKey] === val) opt.selected = true;
            sel.appendChild(opt);
          }
          sel.addEventListener("change", () => {
            saveDockConfig({ ...loadDockConfig(), [sideKey]: sel.value });
            renderBottomDocks();
            renderPanel();
          });
          field.appendChild(sel);

          if (cfg[sideKey] === "custom") {
            const hasImg = !!loadCustomDockImage(sideKey);
            const row = document.createElement("div");
            row.className = "bastify-custom-row";
            const fileInput = document.createElement("input");
            fileInput.type = "file";
            fileInput.accept = "image/gif,image/png,image/webp,image/jpeg,image/svg+xml";
            fileInput.style.display = "none";
            fileInput.addEventListener("change", () => {
              const file = fileInput.files?.[0];
              if (!file) return;
              if (file.size > 1.8 * 1024 * 1024) {
                notify("Ukuran file maksimal 1.8 MB agar ringan & tersimpan otomatis.");
                return;
              }
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === "string") {
                  const ok = saveCustomDockImage(sideKey, reader.result);
                  if (ok) {
                    notify("Custom 2D berhasil dipasang!");
                    renderBottomDocks();
                    renderPanel();
                  } else {
                    notify("Gagal menyimpan: ukuran gambar terlalu besar untuk penyimpanan lokal.");
                  }
                }
              };
              reader.readAsDataURL(file);
            });

            const uploadBtn = document.createElement("button");
            uploadBtn.type = "button";
            uploadBtn.className = "bastify-custom-btn";
            uploadBtn.textContent = hasImg ? "Ganti GIF / PNG / WebP" : "+ Pilih GIF / PNG / WebP";
            uploadBtn.addEventListener("click", () => fileInput.click());
            row.appendChild(fileInput);
            row.appendChild(uploadBtn);

            if (hasImg) {
              const clearBtn = document.createElement("button");
              clearBtn.type = "button";
              clearBtn.className = "bastify-custom-clear";
              clearBtn.textContent = "Hapus";
              clearBtn.addEventListener("click", () => {
                saveCustomDockImage(sideKey, "");
                renderBottomDocks();
                renderPanel();
              });
              row.appendChild(clearBtn);
            }
            field.appendChild(row);
          }

          panel.appendChild(field);
        }

        const todField = document.createElement("div");
        todField.className = "bastify-dock-field";
        todField.innerHTML = `<label>Suasana Waktu Diorama</label>`;
        const todPills = document.createElement("div");
        todPills.className = "bastify-dock-pills";
        for (const [val, label] of [
          ["auto", "Auto"],
          ["day", "Siang"],
          ["sunset", "Sore"],
          ["night", "Malam"],
        ]) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "bastify-dock-pill" + (cfg.timeOfDay === val ? " is-active" : "");
          b.textContent = label;
          b.addEventListener("click", () => {
            saveDockConfig({ ...loadDockConfig(), timeOfDay: val });
            renderBottomDocks();
            renderPanel();
          });
          todPills.appendChild(b);
        }
        todField.appendChild(todPills);
        panel.appendChild(todField);

        const wField = document.createElement("div");
        wField.className = "bastify-dock-field";
        wField.innerHTML = `<label>Cuaca Diorama (0% Lag)</label>`;
        const wPills = document.createElement("div");
        wPills.className = "bastify-dock-pills";
        for (const [val, label] of [
          ["clear", "Cerah"],
          ["rain", "Gerimis"],
          ["fireflies", "Kunang²"],
          ["snow", "Salju"],
        ]) {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "bastify-dock-pill" + (cfg.weather === val ? " is-active" : "");
          b.textContent = label;
          b.addEventListener("click", () => {
            saveDockConfig({ ...loadDockConfig(), weather: val });
            renderBottomDocks();
            renderPanel();
          });
          wPills.appendChild(b);
        }
        wField.appendChild(wPills);
        panel.appendChild(wField);

        const dockToggleWrap = document.createElement("div");
        dockToggleWrap.className = "bastify-tp-toggles";
        dockToggleWrap.innerHTML = `
          <label class="bastify-tp-toggle-row">
            <span>Custom 2D memantul saat Play<small>Animasi ringan ikut status Play/Pause</small></span>
            <input type="checkbox" class="bastify-tp-switch" id="bastify-custom-bounce" ${cfg.customBounce ? "checked" : ""} />
          </label>
        `;
        dockToggleWrap.querySelector("#bastify-custom-bounce").addEventListener("change", (e) => {
          saveDockConfig({ ...loadDockConfig(), customBounce: e.target.checked });
          renderBottomDocks();
        });
        panel.appendChild(dockToggleWrap);
      }

      const foot = document.createElement("div");
      foot.className = "bastify-tp-footer";
      foot.innerHTML = `<button type="button" class="bastify-tp-link" id="bastify-tp-reset-def">Reset Default Spotify</button><button type="button" class="bastify-tp-done">Done</button>`;
      foot.querySelector("#bastify-tp-reset-def").addEventListener("click", () => {
        closeThemePicker();
        if (!isDefaultMode()) toggleDefaultMode();
      });
      foot.querySelector(".bastify-tp-done").addEventListener("click", closeThemePicker);
      panel.appendChild(foot);
    }

    renderPanel();
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
  }

  /* ==========================================================================
     3B. MODULAR BOTTOM DOCKS — 2D DIORAMAS, CLOCK, POMODORO, VINYL & CUSTOM 2D
     ========================================================================== */
  let clockIntervalId = 0;
  let todIntervalId = 0;
  const pomoState = {
    mode: "focus", // "focus" | "break"
    remainingSec: 25 * 60,
    totalSec: 25 * 60,
    running: false,
    intervalId: 0,
  };

  function loadDockConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_DOCK_KEY);
      if (!raw) return { ...DEFAULT_DOCK_CONFIG };
      return { ...DEFAULT_DOCK_CONFIG, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_DOCK_CONFIG };
    }
  }

  function saveDockConfig(cfg) {
    try {
      localStorage.setItem(STORAGE_DOCK_KEY, JSON.stringify(cfg));
    } catch {}
  }

  function loadCustomDockImage(side) {
    try {
      return localStorage.getItem(side === "left" ? STORAGE_DOCK_IMG_LEFT : STORAGE_DOCK_IMG_RIGHT) || "";
    } catch {
      return "";
    }
  }

  function saveCustomDockImage(side, dataUrl) {
    try {
      const key = side === "left" ? STORAGE_DOCK_IMG_LEFT : STORAGE_DOCK_IMG_RIGHT;
      if (!dataUrl) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, dataUrl);
      }
      return true;
    } catch {
      return false;
    }
  }

  function resolveTimeOfDay(setting) {
    if (setting && setting !== "auto") return setting;
    const h = new Date().getHours();
    if (h >= 6 && h < 16) return "day";
    if (h >= 16 && h < 19) return "sunset";
    return "night";
  }

  function buildWeatherHTML(weather) {
    if (weather === "rain") {
      const drops = [6, 15, 24, 33, 42, 51, 60, 69, 78, 86, 94];
      return `<div class="bastify-weather-layer">${drops
        .map(
          (x, idx) =>
            `<i class="bastify-rain-drop" style="left:${x}%;animation-delay:${((idx * 0.13) % 0.9).toFixed(2)}s;animation-duration:${(0.72 + (idx % 3) * 0.12).toFixed(2)}s"></i>`
        )
        .join("")}</div>`;
    }
    if (weather === "snow") {
      const dots = [8, 19, 31, 43, 55, 67, 79, 91];
      return `<div class="bastify-weather-layer">${dots
        .map(
          (x, idx) =>
            `<i class="bastify-snow-dot" style="left:${x}%;animation-delay:${(idx * 0.42).toFixed(2)}s;animation-duration:${(2.6 + (idx % 3) * 0.55).toFixed(2)}s"></i>`
        )
        .join("")}</div>`;
    }
    if (weather === "fireflies") {
      const flies = [
        [12, 24],
        [30, 40],
        [52, 20],
        [72, 42],
        [88, 26],
      ];
      return `<div class="bastify-weather-layer">${flies
        .map(
          ([x, y], idx) =>
            `<i class="bastify-firefly-dot" style="left:${x}%;top:${y}px;animation-delay:${(idx * 0.55).toFixed(2)}s"></i>`
        )
        .join("")}</div>`;
    }
    return "";
  }

  function buildSkyDecorSVG() {
    return `
      <g class="bastify-day-only">
        <circle cx="222" cy="18" r="8" fill="#ffe27a"/>
        <rect x="24" y="13" width="24" height="5" rx="2.5" fill="rgba(255,255,255,0.75)"/>
        <rect x="30" y="10" width="14" height="4" rx="2" fill="rgba(255,255,255,0.85)"/>
        <rect x="138" y="14" width="20" height="4.5" rx="2.2" fill="rgba(255,255,255,0.62)"/>
      </g>
      <g class="bastify-sunset-only">
        <circle cx="218" cy="24" r="10" fill="#ffbe73" opacity="0.92"/>
        <rect x="28" y="16" width="26" height="4" rx="2" fill="rgba(255,204,166,0.45)"/>
        <rect x="132" y="13" width="22" height="3.5" rx="1.8" fill="rgba(255,180,150,0.4)"/>
      </g>
      <g class="bastify-night-only">
        <circle cx="224" cy="17" r="7" fill="#fff2b2"/>
        <circle cx="227" cy="15" r="6" fill="#131937"/>
        <rect class="bastify-anim-star" x="18" y="10" width="2" height="2" fill="#fff"/>
        <rect class="bastify-anim-star" x="56" y="16" width="2" height="2" fill="#ffe89e"/>
        <rect class="bastify-anim-star" x="108" y="9" width="2" height="2" fill="#fff"/>
        <rect class="bastify-anim-star" x="156" y="14" width="2" height="2" fill="#c7dcff"/>
        <rect class="bastify-anim-star" x="192" y="11" width="2" height="2" fill="#ffe89e"/>
      </g>
    `;
  }

  function buildPixelHouseSVG() {
    return `<svg class="bastify-scene-svg bastify-scene-pixel" viewBox="0 0 260 76" preserveAspectRatio="xMidYMax slice">
      ${buildSkyDecorSVG()}
      <!-- Ground & grass -->
      <rect x="0" y="62" width="260" height="14" fill="#204936"/>
      <rect x="0" y="62" width="260" height="3" fill="#357a54"/>
      <rect x="16" y="67" width="10" height="2" fill="#2d6647"/>
      <rect x="148" y="68" width="12" height="2" fill="#2d6647"/>
      <rect x="220" y="66" width="10" height="2" fill="#2d6647"/>

      <!-- Pixel Pine Tree (left) -->
      <g class="bastify-anim-tree">
        <rect x="24" y="54" width="6" height="10" fill="#6b4226"/>
        <rect x="14" y="46" width="26" height="8" fill="#1e5c3e"/>
        <rect x="17" y="38" width="20" height="8" fill="#29754f"/>
        <rect x="20" y="31" width="14" height="7" fill="#369163"/>
        <rect x="24" y="26" width="6" height="5" fill="#46ab77"/>
      </g>

      <!-- Small second Pine Tree (far right) -->
      <g class="bastify-anim-tree">
        <rect x="230" y="55" width="5" height="9" fill="#6b4226"/>
        <rect x="222" y="48" width="21" height="7" fill="#1e5c3e"/>
        <rect x="225" y="41" width="15" height="7" fill="#29754f"/>
        <rect x="228" y="35" width="9" height="6" fill="#369163"/>
      </g>

      <!-- Chimney & rising smoke / music notes -->
      <rect x="112" y="18" width="8" height="14" fill="#7c4738"/>
      <rect x="110" y="16" width="12" height="3" fill="#5e3227"/>
      <rect class="bastify-anim-smoke" x="114" y="11" width="4" height="4" fill="rgba(255,255,255,0.58)"/>
      <text class="bastify-anim-note" x="115" y="15" font-size="10" fill="#ffe17d" font-family="sans-serif">♪</text>
      <text class="bastify-anim-note bastify-anim-note-2" x="124" y="19" font-size="9" fill="#ff8fab" font-family="sans-serif">♫</text>

      <!-- Cozy Pixel Cottage -->
      <rect x="64" y="34" width="70" height="30" fill="#d9c6b0"/>
      <rect x="64" y="34" width="70" height="3" fill="#bba48c"/>
      <!-- Pitched pixel roof -->
      <rect x="58" y="30" width="82" height="5" fill="#a8434a"/>
      <rect x="64" y="25" width="70" height="5" fill="#bf4e56"/>
      <rect x="72" y="20" width="54" height="5" fill="#d15b64"/>
      <rect x="82" y="16" width="34" height="4" fill="#df6b74"/>
      <!-- Door & cozy porch lantern -->
      <rect x="74" y="46" width="13" height="18" fill="#6b3e26"/>
      <rect x="76" y="48" width="9" height="16" fill="#824c30"/>
      <rect x="82" y="55" width="2" height="2" fill="#ffd970"/>
      <rect class="bastify-win-glow" x="89" y="46" width="3" height="4" fill="#ffd970"/>
      <!-- Glowing 2x2 paned window -->
      <rect x="98" y="41" width="24" height="15" fill="#4f3328"/>
      <rect class="bastify-win-glow" x="100" y="43" width="9" height="5" fill="#ffd970"/>
      <rect class="bastify-win-glow" x="111" y="43" width="9" height="5" fill="#ffcb57"/>
      <rect class="bastify-win-glow" x="100" y="50" width="9" height="4" fill="#ffcb57"/>
      <rect class="bastify-win-glow" x="111" y="50" width="9" height="4" fill="#ffd970"/>

      <!-- Cute Pixel Cat on lawn (sleeps zZz when paused, hops when playing!) -->
      <g class="bastify-anim-pet">
        <rect x="166" y="54" width="14" height="9" fill="#f4a261"/>
        <rect x="168" y="47" width="10" height="8" fill="#f4a261"/>
        <rect x="168" y="44" width="3" height="3" fill="#f4a261"/>
        <rect x="175" y="44" width="3" height="3" fill="#f4a261"/>
        <rect x="170" y="50" width="2" height="2" fill="#1e1b2e"/>
        <rect x="175" y="50" width="2" height="2" fill="#1e1b2e"/>
        <rect x="172" y="52" width="2" height="1" fill="#ff6b8b"/>
        <rect x="180" y="51" width="3" height="8" fill="#e78c49"/>
        <rect x="182" y="49" width="3" height="3" fill="#e78c49"/>
        <!-- Tiny pixel headphones on cat -->
        <rect x="167" y="46" width="12" height="2" fill="var(--spice-button, #ff426b)"/>
        <rect x="166" y="48" width="2" height="4" fill="var(--spice-button-active, #ff7195)"/>
        <rect x="178" y="48" width="2" height="4" fill="var(--spice-button-active, #ff7195)"/>
      </g>
      <text class="bastify-anim-note" x="174" y="41" font-size="10" fill="#7ce8ff" font-family="sans-serif">♪</text>
      <text class="bastify-anim-zzz" x="182" y="43" font-size="8" fill="#dbe6ff" font-family="monospace">zZz</text>
    </svg>`;
  }

  function buildPixelVillagersSVG() {
    return `<svg class="bastify-scene-svg bastify-scene-pixel" viewBox="0 0 260 76" preserveAspectRatio="xMidYMax slice">
      ${buildSkyDecorSVG()}
      <!-- Ground & grass -->
      <rect x="0" y="62" width="260" height="14" fill="#204936"/>
      <rect x="0" y="62" width="260" height="3" fill="#357a54"/>

      <!-- Wooden fence in background -->
      <rect x="12" y="54" width="4" height="10" fill="#7d5336"/>
      <rect x="28" y="54" width="4" height="10" fill="#7d5336"/>
      <rect x="44" y="54" width="4" height="10" fill="#7d5336"/>
      <rect x="10" y="56" width="42" height="2" fill="#9c6a47"/>

      <!-- Cozy Streetlamp (right) -->
      <rect x="214" y="28" width="3" height="36" fill="#363c54"/>
      <rect x="207" y="28" width="10" height="3" fill="#363c54"/>
      <rect class="bastify-win-glow" x="205" y="31" width="6" height="6" fill="#ffe17d"/>
      <polygon class="bastify-night-only" points="205,37 211,37 221,62 195,62" fill="rgba(255,225,125,0.12)"/>

      <!-- Villager 1 (left, cap + red sweater) -->
      <g class="bastify-anim-dancer-a">
        <rect x="66" y="36" width="10" height="9" fill="#ffd6b3"/>
        <rect x="65" y="33" width="12" height="4" fill="#3b82f6"/>
        <rect x="68" y="39" width="2" height="2" fill="#1e1b2e"/>
        <rect x="73" y="39" width="2" height="2" fill="#1e1b2e"/>
        <rect x="65" y="45" width="12" height="11" fill="var(--spice-button, #ff426b)"/>
        <rect x="61" y="44" width="4" height="7" fill="var(--spice-button-active, #ff7195)"/>
        <rect x="77" y="44" width="4" height="7" fill="var(--spice-button-active, #ff7195)"/>
        <rect x="66" y="56" width="4" height="7" fill="#2c3352"/>
        <rect x="72" y="56" width="4" height="7" fill="#2c3352"/>
      </g>

      <!-- Villager 2 (center, purple hair + mint hoodie) -->
      <g class="bastify-anim-dancer-b">
        <rect x="112" y="37" width="10" height="9" fill="#f5c6a5"/>
        <rect x="110" y="34" width="14" height="5" fill="#7c5cff"/>
        <rect x="114" y="40" width="2" height="2" fill="#1e1b2e"/>
        <rect x="119" y="40" width="2" height="2" fill="#1e1b2e"/>
        <rect x="111" y="46" width="12" height="10" fill="#40c9a2"/>
        <rect x="107" y="47" width="4" height="6" fill="#63e2bd"/>
        <rect x="123" y="45" width="4" height="7" fill="#63e2bd"/>
        <rect x="112" y="56" width="4" height="7" fill="#373c5c"/>
        <rect x="118" y="56" width="4" height="7" fill="#373c5c"/>
      </g>

      <!-- Pixel Puppy (Shiba) hopping right next to them -->
      <g class="bastify-anim-pet">
        <rect x="154" y="54" width="14" height="8" fill="#e9a95b"/>
        <rect x="154" y="57" width="12" height="5" fill="#fff2dc"/>
        <rect x="152" y="47" width="10" height="8" fill="#e9a95b"/>
        <rect x="152" y="44" width="3" height="3" fill="#d18b3c"/>
        <rect x="159" y="44" width="3" height="3" fill="#d18b3c"/>
        <rect x="154" y="50" width="2" height="2" fill="#1e1b2e"/>
        <rect x="159" y="50" width="2" height="2" fill="#1e1b2e"/>
        <rect x="167" y="51" width="3" height="5" fill="#e9a95b"/>
      </g>

      <!-- Floating notes when playing / zZz when paused -->
      <text class="bastify-anim-note" x="90" y="33" font-size="11" fill="#ffe17d" font-family="sans-serif">♪</text>
      <text class="bastify-anim-note bastify-anim-note-2" x="138" y="31" font-size="10" fill="#7ce8ff" font-family="sans-serif">♫</text>
      <text class="bastify-anim-zzz" x="162" y="42" font-size="8" fill="#dbe6ff" font-family="monospace">zZz</text>
    </svg>`;
  }

  function buildVectorLoftSVG() {
    return `<svg class="bastify-scene-svg" viewBox="0 0 260 76" preserveAspectRatio="xMidYMax slice">
      ${buildSkyDecorSVG()}
      <!-- Soft distant hill -->
      <path d="M0 64 Q68 50 136 60 T260 56 L260 76 L0 76 Z" fill="rgba(16, 20, 42, 0.55)"/>
      <!-- Modern Glass Loft Apartment -->
      <rect x="36" y="20" width="112" height="56" rx="8" fill="#23223b" stroke="rgba(255,255,255,0.16)" stroke-width="1"/>
      <rect x="46" y="28" width="60" height="32" rx="6" class="bastify-win-glow" fill="#ffd27d" opacity="0.9"/>
      <!-- Warm window frame divider -->
      <line x1="76" y1="28" x2="76" y2="60" stroke="#23223b" stroke-width="2"/>
      <!-- Hanging pendant lamp inside loft -->
      <line x1="61" y1="28" x2="61" y2="35" stroke="#3a324d" stroke-width="1.5"/>
      <path d="M55 39 Q61 33 67 39 Z" fill="#3a324d"/>
      <!-- Loft Balcony rail & potted plant -->
      <rect x="114" y="34" width="26" height="36" rx="4" fill="#18172b"/>
      <g class="bastify-anim-tree">
        <ellipse cx="127" cy="48" rx="6" ry="8" fill="#34a87a"/>
        <ellipse cx="122" cy="52" rx="4" ry="5" fill="#46c995"/>
        <rect x="123" y="55" width="8" height="7" rx="2" fill="#c97954"/>
      </g>
      <!-- Minimalist Vector Cat wearing Headphones on rooftop/ledge -->
      <g class="bastify-anim-pet">
        <ellipse cx="188" cy="60" rx="11" ry="8" fill="#f2f0fa"/>
        <circle cx="188" cy="50" r="7.5" fill="#f2f0fa"/>
        <polygon points="181,47 183,39 187,44" fill="#f2f0fa"/>
        <polygon points="195,47 193,39 189,44" fill="#f2f0fa"/>
        <path d="M180 49 A8 8 0 0 1 196 49" fill="none" stroke="var(--spice-button, #ff426b)" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="178" y="47" width="3" height="6" rx="1.5" fill="var(--spice-button-active, #ff7195)"/>
        <rect x="195" y="47" width="3" height="6" rx="1.5" fill="var(--spice-button-active, #ff7195)"/>
        <circle cx="185.5" cy="50" r="1.2" fill="#23223b"/>
        <circle cx="190.5" cy="50" r="1.2" fill="#23223b"/>
        <path d="M198 60 Q206 56 203 49" fill="none" stroke="#f2f0fa" stroke-width="2.5" stroke-linecap="round"/>
      </g>
      <text class="bastify-anim-note" x="176" y="37" font-size="11" fill="#ffe17d" font-family="sans-serif">♪</text>
      <text class="bastify-anim-note bastify-anim-note-2" x="197" y="34" font-size="10" fill="#ff8fab" font-family="sans-serif">♫</text>
      <text class="bastify-anim-zzz" x="196" y="42" font-size="9" fill="#e5ecff" font-family="sans-serif">zZz</text>
    </svg>`;
  }

  function buildVectorDancersSVG() {
    return `<svg class="bastify-scene-svg" viewBox="0 0 260 76" preserveAspectRatio="xMidYMax slice">
      ${buildSkyDecorSVG()}
      <!-- Soft park silhouette -->
      <path d="M0 62 Q86 52 170 60 T260 58 L260 76 L0 76 Z" fill="#1e3c42"/>
      <!-- Curved modern park lamp -->
      <path d="M36 68 L36 24 Q36 18 44 18 L50 18" fill="none" stroke="#9aa6c9" stroke-width="2.2" stroke-linecap="round"/>
      <circle class="bastify-win-glow" cx="50" cy="21" r="4" fill="#ffe58f"/>
      <polygon class="bastify-night-only" points="46,24 54,24 68,66 32,66" fill="rgba(255,229,143,0.11)"/>

      <!-- Flat Vector Dancer A -->
      <g class="bastify-anim-dancer-a">
        <circle cx="102" cy="36" r="6.5" fill="#ffd8bc"/>
        <path d="M95 36 A7 7 0 0 1 109 36" fill="none" stroke="var(--spice-button, #ff426b)" stroke-width="2"/>
        <rect x="95" y="44" width="14" height="15" rx="6" fill="var(--spice-button, #ff426b)"/>
        <line x1="95" y1="48" x2="88" y2="42" stroke="var(--spice-button-active, #ff7195)" stroke-width="3" stroke-linecap="round"/>
        <line x1="109" y1="48" x2="116" y2="43" stroke="var(--spice-button-active, #ff7195)" stroke-width="3" stroke-linecap="round"/>
        <line x1="99" y1="58" x2="98" y2="68" stroke="#242742" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="105" y1="58" x2="107" y2="68" stroke="#242742" stroke-width="3.2" stroke-linecap="round"/>
      </g>

      <!-- Flat Vector Dancer B -->
      <g class="bastify-anim-dancer-b">
        <circle cx="152" cy="38" r="6" fill="#f7c8a8"/>
        <path d="M146 37 Q152 29 158 37" fill="#5e43c9"/>
        <rect x="146" y="45" width="12" height="14" rx="5.5" fill="#4dc7b7"/>
        <line x1="146" y1="49" x2="139" y2="44" stroke="#7ce6d8" stroke-width="2.8" stroke-linecap="round"/>
        <line x1="158" y1="49" x2="165" y2="42" stroke="#7ce6d8" stroke-width="2.8" stroke-linecap="round"/>
        <line x1="149" y1="58" x2="148" y2="68" stroke="#242742" stroke-width="3" stroke-linecap="round"/>
        <line x1="155" y1="58" x2="157" y2="68" stroke="#242742" stroke-width="3" stroke-linecap="round"/>
      </g>

      <!-- Stylized Vector Tree (right) -->
      <g class="bastify-anim-tree">
        <rect x="214" y="52" width="4" height="15" rx="2" fill="#6b4d3e"/>
        <circle cx="216" cy="43" r="11" fill="#2d8064"/>
        <circle cx="210" cy="47" r="7" fill="#3ca17f"/>
      </g>

      <text class="bastify-anim-note" x="122" y="30" font-size="11" fill="#ffe17d" font-family="sans-serif">♪</text>
      <text class="bastify-anim-note bastify-anim-note-2" x="170" y="32" font-size="10" fill="#ff8fab" font-family="sans-serif">♫</text>
      <text class="bastify-anim-zzz" x="160" y="36" font-size="9" fill="#e5ecff" font-family="sans-serif">zZz</text>
    </svg>`;
  }

  function spawnPopNote(container, sym) {
    const el = document.createElement("span");
    el.className = "bastify-pop-note";
    el.textContent = sym;
    container.appendChild(el);
    setTimeout(() => el.remove(), 880);
  }

  function formatPomoTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function updatePomoDisplays() {
    const pct = Math.max(0, Math.min(100, ((pomoState.totalSec - pomoState.remainingSec) / pomoState.totalSec) * 100));
    document.querySelectorAll(".bastify-dock-pomo").forEach((el) => {
      const t = el.querySelector(".bastify-pomo-time");
      const m = el.querySelector(".bastify-pomo-mode");
      const play = el.querySelector(".bastify-pomo-play");
      const bar = el.querySelector(".bastify-pomo-bar > i");
      if (t) t.textContent = formatPomoTime(pomoState.remainingSec);
      if (m) m.textContent = pomoState.mode === "focus" ? "Fokus" : "Rehat";
      if (play) play.textContent = pomoState.running ? "⏸" : "▶";
      if (bar) bar.style.width = `${pct}%`;
    });
  }

  function togglePomoRunning() {
    if (pomoState.running) {
      pomoState.running = false;
      if (pomoState.intervalId) {
        clearInterval(pomoState.intervalId);
        pomoState.intervalId = 0;
      }
      updatePomoDisplays();
      return;
    }
    pomoState.running = true;
    updatePomoDisplays();
    pomoState.intervalId = window.setInterval(() => {
      if (pomoState.remainingSec > 0) {
        pomoState.remainingSec -= 1;
        updatePomoDisplays();
      } else {
        clearInterval(pomoState.intervalId);
        pomoState.intervalId = 0;
        pomoState.running = false;
        const wasFocus = pomoState.mode === "focus";
        notify(wasFocus ? "Sesi Fokus 25 menit selesai! Waktunya rehat 5 menit." : "Waktu rehat selesai! Siap fokus lagi.");
        pomoState.mode = wasFocus ? "break" : "focus";
        pomoState.totalSec = wasFocus ? 5 * 60 : 25 * 60;
        pomoState.remainingSec = pomoState.totalSec;
        updatePomoDisplays();
      }
    }, 1000);
  }

  function switchPomoMode(resetOnly) {
    if (pomoState.intervalId) {
      clearInterval(pomoState.intervalId);
      pomoState.intervalId = 0;
    }
    pomoState.running = false;
    if (!resetOnly) {
      pomoState.mode = pomoState.mode === "focus" ? "break" : "focus";
    }
    pomoState.totalSec = pomoState.mode === "focus" ? 25 * 60 : 5 * 60;
    pomoState.remainingSec = pomoState.totalSec;
    updatePomoDisplays();
  }

  function updateClockDisplays() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const days = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const dateStr = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]}`;
    const tod = resolveTimeOfDay("auto");
    const icon = tod === "day" ? "☀" : tod === "sunset" ? "🌇" : "🌙";
    document.querySelectorAll(".bastify-dock-clock").forEach((el) => {
      const t = el.querySelector(".bastify-clock-time");
      const d = el.querySelector(".bastify-clock-date");
      const ic = el.querySelector(".bastify-clock-icon");
      if (t) t.textContent = `${hh}:${mm}`;
      if (d) d.textContent = dateStr;
      if (ic) ic.textContent = icon;
    });
  }

  function syncPlaybackStateToDocks() {
    let isPlaying = false;
    try {
      if (typeof window.Spicetify?.Player?.isPlaying === "function") {
        isPlaying = !!window.Spicetify.Player.isPlaying();
      } else if (window.Spicetify?.Player?.data && typeof window.Spicetify.Player.data.isPaused === "boolean") {
        isPlaying = !window.Spicetify.Player.data.isPaused;
      }
    } catch {}

    if (!isPlaying) {
      const btn = document.querySelector('button[data-testid="control-button-playpause"]');
      const lbl = (btn?.getAttribute("aria-label") || "").toLowerCase();
      if (lbl.includes("pause") || lbl.includes("jeda")) {
        isPlaying = true;
      }
    }

    document.documentElement.classList.toggle("bastify-music-playing", isPlaying);

    const coverUrl = resolveCoverImageUrl();
    const title = window.Spicetify?.Player?.data?.item?.metadata?.title || "Now Playing";
    document.querySelectorAll(".bastify-dock-vinyl").forEach((el) => {
      const img = el.querySelector(".bastify-vinyl-label");
      const st = el.querySelector(".bastify-vinyl-state");
      const ttl = el.querySelector(".bastify-vinyl-title");
      if (img && coverUrl && img.src !== coverUrl) img.src = coverUrl;
      if (st) st.textContent = isPlaying ? "Spinning" : "Paused";
      if (ttl) ttl.textContent = title;
    });
  }

  function populateDockPod(pod, side, mode, cfg) {
    pod.setAttribute("data-mode", mode);
    pod.innerHTML = "";
    if (mode === "off") return;

    const tod = resolveTimeOfDay(cfg.timeOfDay);

    if (
      mode === "pixel-house" ||
      mode === "pixel-villagers" ||
      mode === "vector-loft" ||
      mode === "vector-dancers"
    ) {
      const wrap = document.createElement("div");
      wrap.className = "bastify-scene-wrap";
      wrap.setAttribute("data-tod", tod);
      wrap.setAttribute("data-lights", tod === "day" ? "auto" : "on");
      wrap.title =
        mode === "pixel-house" || mode === "vector-loft"
          ? "Klik untuk nyala/matikan lampu rumah"
          : "Klik untuk sapa warga mini ♪";

      const svgHtml =
        mode === "pixel-house"
          ? buildPixelHouseSVG()
          : mode === "pixel-villagers"
            ? buildPixelVillagersSVG()
            : mode === "vector-loft"
              ? buildVectorLoftSVG()
              : buildVectorDancersSVG();

      wrap.innerHTML = svgHtml + buildWeatherHTML(cfg.weather);
      wrap.addEventListener("click", () => {
        if (mode === "pixel-house" || mode === "vector-loft") {
          const cur = wrap.getAttribute("data-lights");
          const next = cur === "off" ? "on" : "off";
          wrap.setAttribute("data-lights", next);
          spawnPopNote(wrap, next === "on" ? "💡 ♪" : "🌙");
        } else {
          const syms = ["♪", "♫", "♥", "✨"];
          spawnPopNote(wrap, syms[Math.floor(Math.random() * syms.length)]);
        }
      });
      pod.appendChild(wrap);
      return;
    }

    if (mode === "clock") {
      const box = document.createElement("div");
      box.className = "bastify-dock-clock";
      box.title = "Klik kanan/kiri: buka pengaturan Dock";
      box.innerHTML = `
        <div class="bastify-clock-row">
          <span class="bastify-clock-icon" style="font-size:14px">🌙</span>
          <span class="bastify-clock-time">--:--</span>
        </div>
        <span class="bastify-clock-date">---</span>
      `;
      pod.appendChild(box);
      updateClockDisplays();
      return;
    }

    if (mode === "pomodoro") {
      const box = document.createElement("div");
      box.className = "bastify-dock-pomo";
      box.innerHTML = `
        <div class="bastify-pomo-top">
          <button type="button" class="bastify-pomo-mode" title="Ganti Fokus / Rehat">Fokus</button>
          <span style="font-size:10px;color:#9ea2b8">Timer</span>
        </div>
        <div class="bastify-pomo-main">
          <span class="bastify-pomo-time">25:00</span>
          <div class="bastify-pomo-btns">
            <button type="button" class="bastify-pomo-btn is-primary bastify-pomo-play" title="Mulai / Jeda">▶</button>
            <button type="button" class="bastify-pomo-btn bastify-pomo-reset" title="Reset">↺</button>
          </div>
        </div>
        <div class="bastify-pomo-bar"><i style="width:0%"></i></div>
      `;
      box.querySelector(".bastify-pomo-mode").addEventListener("click", () => switchPomoMode(false));
      box.querySelector(".bastify-pomo-play").addEventListener("click", togglePomoRunning);
      box.querySelector(".bastify-pomo-reset").addEventListener("click", () => switchPomoMode(true));
      pod.appendChild(box);
      updatePomoDisplays();
      return;
    }

    if (mode === "vinyl") {
      const box = document.createElement("div");
      box.className = "bastify-dock-vinyl";
      box.title = "Klik untuk Play / Pause";
      box.innerHTML = `
        <div class="bastify-vinyl-stage">
          <div class="bastify-vinyl-disc">
            <img class="bastify-vinyl-label" alt="" />
            <span class="bastify-vinyl-spindle"></span>
          </div>
          <svg class="bastify-vinyl-arm" viewBox="0 0 18 36">
            <circle cx="12" cy="5" r="3.5" fill="#d4d7e6"/>
            <path d="M12 5 L8 26 L4 31" fill="none" stroke="#e4e7f2" stroke-width="2" stroke-linecap="round"/>
            <rect x="2" y="29" width="4" height="5" rx="1" fill="var(--spice-button-active, #ff7195)"/>
          </svg>
        </div>
        <div class="bastify-vinyl-meta">
          <span class="bastify-vinyl-state">Paused</span>
          <span class="bastify-vinyl-title">Now Playing</span>
        </div>
      `;
      box.addEventListener("click", () => {
        if (window.Spicetify?.Player?.togglePlay) {
          window.Spicetify.Player.togglePlay();
        }
      });
      pod.appendChild(box);
      syncPlaybackStateToDocks();
      return;
    }

    if (mode === "custom") {
      const box = document.createElement("div");
      box.className = "bastify-dock-custom" + (cfg.customBounce ? " is-reactive" : "");
      const imgUrl = loadCustomDockImage(side);
      if (imgUrl) {
        box.title = "Klik untuk ganti Custom 2D";
        const img = document.createElement("img");
        img.src = imgUrl;
        img.alt = "Custom 2D";
        box.appendChild(img);
      } else {
        box.title = "Klik untuk upload GIF / PNG / WebP";
        box.innerHTML = `<div class="bastify-dock-custom-empty"><strong>+ Upload 2D</strong><span>GIF / PNG / WebP</span></div>`;
      }
      box.addEventListener("click", () => openThemePicker("dock"));
      pod.appendChild(box);
    }
  }

  function removeBottomDocks() {
    document.documentElement.classList.remove("bastify-dock-active");
    const l = document.getElementById(DOCK_LEFT_ID);
    const r = document.getElementById(DOCK_RIGHT_ID);
    if (l) l.remove();
    if (r) r.remove();
    if (clockIntervalId) {
      clearInterval(clockIntervalId);
      clockIntervalId = 0;
    }
    if (todIntervalId) {
      clearInterval(todIntervalId);
      todIntervalId = 0;
    }
  }

  function renderBottomDocks() {
    if (isDefaultMode()) {
      removeBottomDocks();
      return;
    }
    const cfg = loadDockConfig();
    const anyActive = cfg.left !== "off" || cfg.right !== "off";
    document.documentElement.classList.toggle("bastify-dock-active", anyActive);

    if (!anyActive) {
      removeBottomDocks();
      return;
    }

    let leftPod = document.getElementById(DOCK_LEFT_ID);
    if (!leftPod) {
      leftPod = document.createElement("div");
      leftPod.id = DOCK_LEFT_ID;
      leftPod.className = "bastify-dock-pod";
      document.body.appendChild(leftPod);
    }
    let rightPod = document.getElementById(DOCK_RIGHT_ID);
    if (!rightPod) {
      rightPod = document.createElement("div");
      rightPod.id = DOCK_RIGHT_ID;
      rightPod.className = "bastify-dock-pod";
      document.body.appendChild(rightPod);
    }

    populateDockPod(leftPod, "left", cfg.left, cfg);
    populateDockPod(rightPod, "right", cfg.right, cfg);

    if (clockIntervalId) {
      clearInterval(clockIntervalId);
      clockIntervalId = 0;
    }
    if (cfg.left === "clock" || cfg.right === "clock") {
      updateClockDisplays();
      clockIntervalId = window.setInterval(updateClockDisplays, 15000);
    }

    if (todIntervalId) {
      clearInterval(todIntervalId);
      todIntervalId = 0;
    }
    if (cfg.timeOfDay === "auto") {
      todIntervalId = window.setInterval(() => {
        const tod = resolveTimeOfDay("auto");
        document.querySelectorAll(".bastify-scene-wrap").forEach((w) => {
          w.setAttribute("data-tod", tod);
        });
      }, 300000);
    }

    syncPlaybackStateToDocks();
  }

  /* ==========================================================================
     4. BASTIFY MARKETPLACE HERO & ENHANCEMENT
     ========================================================================== */
  function enhanceMarketplacePage() {
    if (isDefaultMode()) return;
    const mpHeader = document.querySelector(".marketplace-header");
    if (!mpHeader) return;
    if (document.getElementById(MP_HERO_ID)) return;

    const section = mpHeader.closest("section.contentSpacing") || mpHeader.parentElement;
    if (!section) return;

    const hero = document.createElement("div");
    hero.id = MP_HERO_ID;
    hero.className = "bastify-mp-hero";
    hero.innerHTML = `
      <div>
        <div class="bastify-mp-hero-badge">✦ BASTIFY MARKETPLACE</div>
        <h1 class="bastify-mp-hero-title">Bastify Marketplace</h1>
        <p class="bastify-mp-hero-sub">Kelola ekstensi, tema, dan snippet custom dalam tampilan modern yang menyatu dengan Spotify.</p>
      </div>
      <div class="bastify-mp-hero-actions">
        <button type="button" class="bastify-mp-btn-primary" id="bastify-mp-open-themes">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>
          Adjust
        </button>
        <button type="button" class="bastify-mp-btn-outline" id="bastify-mp-reset-default">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
          Reset Default
        </button>
      </div>
    `;
    hero.querySelector("#bastify-mp-open-themes").addEventListener("click", openThemePicker);
    hero.querySelector("#bastify-mp-reset-default").addEventListener("click", () => {
      if (!isDefaultMode()) toggleDefaultMode();
    });

    section.insertBefore(hero, mpHeader);
  }

  /* ==========================================================================
     5. PROFILE DROPDOWN MENU:
        - File / Edit / View / Playback / Help (moved from top-left ••• menu)
        - "Bastify" ABOVE Logout & "Reset Default" BELOW Logout
     ========================================================================== */
  function findZoomApi() {
    const plat = window.Spicetify?.Platform;
    if (!plat) return null;
    for (const val of Object.values(plat)) {
      if (val && typeof val.zoomIn === "function" && typeof val.zoomOut === "function") {
        return val;
      }
    }
    return null;
  }

  async function quitSpotifyApp() {
    const ctrl = window.Spicetify?.Platform?.ControlMessageAPI;
    if (ctrl?._lifecycleClient?.shutdown) {
      try {
        await ctrl._lifecycleClient.shutdown({});
        return;
      } catch {}
    }
    const transport = window.Spicetify?.Platform?.Transport;
    if (transport?.callSingle) {
      try {
        await transport.callSingle({
          service: "spotify.desktop.lifecycle_esperanto.proto.DesktopLifecycle",
          method: "Shutdown",
          payload: new Uint8Array(0),
        });
        return;
      } catch {}
    }
    window.close();
  }

  function showAboutModal() {
    if (!window.Spicetify?.PopupModal) return;
    const cfg = window.Spicetify.Config || {};
    const spVer = window.Spicetify.Platform?.version || "Spotify Desktop";
    const div = document.createElement("div");
    div.style.cssText =
      "display:flex;flex-direction:column;gap:10px;padding:6px 0;font-size:14px;line-height:1.5;";
    div.innerHTML = `
      <div><b>Spotify Desktop</b>: <span style="opacity:0.85">${spVer}</span></div>
      <div><b>Bastify</b>: <span style="opacity:0.85">${cfg.version || "bastify"}</span></div>
      <div><b>Theme</b>: <span style="opacity:0.85">${cfg.current_theme || "(default)"} / ${cfg.color_scheme || "Violet"}</span></div>
      <div><b>Extensions</b>: <span style="opacity:0.85">${(cfg.extensions || []).length}</span> &middot; <b>Custom Apps</b>: <span style="opacity:0.85">${(cfg.custom_apps || []).length}</span></div>
      <div style="opacity:0.7;font-size:12px;margin-top:4px;">Tip: Tekan <b>F8</b> kapan saja untuk tampilkan/sembunyikan tombol jendela (— □ ✕).</div>
    `;
    window.Spicetify.PopupModal.display({
      title: "About Spotify & Bastify",
      content: div,
    });
  }

  function openBastifyAction() {
    const apps = window.Spicetify?.Config?.custom_apps || [];
    if (apps.includes("marketplace") && window.Spicetify?.Platform?.History) {
      window.Spicetify.Platform.History.push("/marketplace");
      return;
    }
    showAboutModal();
  }

  const APP_MENU_OVERLAY_ID = "bastify-app-menu-overlay";

  function closeAppMenuPopup() {
    const el = document.getElementById(APP_MENU_OVERLAY_ID);
    if (el) el.remove();
  }

  function openAppMenuPopup() {
    injectPickerStyles();
    closeAppMenuPopup();
    closeThemePicker();

    const groups = [
      {
        title: "File",
        items: [
          {
            label: "New Playlist",
            shortcut: "",
            run: async () => {
              try {
                const uri = await window.Spicetify?.Platform?.RootlistAPI?.createPlaylist?.(
                  "My Playlist",
                  { before: "start" }
                );
                if (uri && window.Spicetify?.Platform?.History) {
                  const id = String(uri).split(":").pop();
                  if (id) window.Spicetify.Platform.History.push(`/playlist/${id}`);
                }
              } catch {
                notify("Gagal membuat playlist baru");
              }
            },
          },
          {
            label: "New Playlist Folder",
            shortcut: "",
            run: async () => {
              try {
                await window.Spicetify?.Platform?.RootlistAPI?.createFolder?.("New Folder", {
                  before: "start",
                });
                notify("Folder playlist baru dibuat");
              } catch {
                notify("Gagal membuat folder");
              }
            },
          },
          { label: "Reload UI", shortcut: "Ctrl+Shift+R", run: () => window.location.reload() },
          { label: "Exit Spotify", shortcut: "Alt+F4", run: () => quitSpotifyApp() },
        ],
      },
      {
        title: "Edit",
        items: [
          { label: "Undo", shortcut: "Ctrl+Z", run: () => document.execCommand("undo") },
          { label: "Redo", shortcut: "Ctrl+Y", run: () => document.execCommand("redo") },
          { label: "Cut", shortcut: "Ctrl+X", run: () => document.execCommand("cut") },
          { label: "Copy", shortcut: "Ctrl+C", run: () => document.execCommand("copy") },
          { label: "Paste", shortcut: "Ctrl+V", run: () => document.execCommand("paste") },
          { label: "Select All", shortcut: "Ctrl+A", run: () => document.execCommand("selectAll") },
          {
            label: "Search",
            shortcut: "Ctrl+K",
            run: () => {
              const input = document.querySelector(
                '.main-globalNav-searchInputContainer input[type="search"], input[data-testid="search-input"]'
              );
              if (input) {
                input.focus();
                input.select?.();
              } else {
                window.Spicetify?.Platform?.History?.push?.("/search");
              }
            },
          },
        ],
      },
      {
        title: "View",
        items: [
          {
            label: "Zoom In",
            shortcut: "Ctrl++",
            run: () => {
              const z = findZoomApi();
              if (z) z.zoomIn();
              else notify("Gunakan Ctrl + (+) untuk Zoom In");
            },
          },
          {
            label: "Zoom Out",
            shortcut: "Ctrl+-",
            run: () => {
              const z = findZoomApi();
              if (z) z.zoomOut();
              else notify("Gunakan Ctrl + (-) untuk Zoom Out");
            },
          },
          {
            label: "Reset Zoom",
            shortcut: "Ctrl+0",
            run: () => {
              const z = findZoomApi();
              if (z && typeof z.setZoomLevel === "function") z.setZoomLevel(0);
              else notify("Gunakan Ctrl + 0 untuk Reset Zoom");
            },
          },
          {
            label: "Toggle Fullscreen",
            shortcut: "F11",
            run: () => {
              if (document.fullscreenElement) document.exitFullscreen?.();
              else document.documentElement.requestFullscreen?.();
            },
          },
          {
            label: "Toggle Window Controls",
            shortcut: "F8",
            run: () => {
              controlsTemporarilyShown = !controlsTemporarilyShown;
              applyWindowControlsVisibility(controlsTemporarilyShown);
            },
          },
          { label: "Adjust", shortcut: "", run: () => openThemePicker() },
        ],
      },
      {
        title: "Playback",
        items: [
          { label: "Play / Pause", shortcut: "Space", run: () => window.Spicetify?.Player?.togglePlay?.() },
          { label: "Next Track", shortcut: "Ctrl+→", run: () => window.Spicetify?.Player?.next?.() },
          { label: "Previous Track", shortcut: "Ctrl+←", run: () => window.Spicetify?.Player?.back?.() },
          { label: "Toggle Shuffle", shortcut: "Ctrl+S", run: () => window.Spicetify?.Player?.toggleShuffle?.() },
          { label: "Toggle Repeat", shortcut: "Ctrl+R", run: () => window.Spicetify?.Player?.toggleRepeat?.() },
          { label: "Volume Up", shortcut: "Ctrl+↑", run: () => window.Spicetify?.Player?.increaseVolume?.() },
          { label: "Volume Down", shortcut: "Ctrl+↓", run: () => window.Spicetify?.Player?.decreaseVolume?.() },
          { label: "Mute / Unmute", shortcut: "", run: () => window.Spicetify?.Player?.toggleMute?.() },
        ],
      },
      {
        title: "Help",
        items: [
          { label: "About Spotify & Bastify", shortcut: "", run: () => showAboutModal() },
          {
            label: "Spotify Support",
            shortcut: "",
            run: () => window.open("https://support.spotify.com", "_blank", "noopener"),
          },
        ],
      },
    ];

    let activeTab = "File";
    const overlay = document.createElement("div");
    overlay.id = APP_MENU_OVERLAY_ID;
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:99999;background:rgba(5,5,10,0.45);display:flex;align-items:flex-start;justify-content:flex-end;padding:66px 16px 24px;";
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) closeAppMenuPopup();
    });

    const panel = document.createElement("div");
    panel.className = "bastify-theme-panel";
    panel.style.cssText = "width:min(360px,92vw);padding:18px;gap:12px;";

    function renderMenu() {
      panel.innerHTML = "";

      const head = document.createElement("div");
      head.className = "bastify-tp-head";
      head.innerHTML = `<h2 style="font-size:18px">Menu Aplikasi</h2><button type="button" class="bastify-tp-close" aria-label="Close">✕</button>`;
      head.querySelector("button").addEventListener("click", closeAppMenuPopup);
      panel.appendChild(head);

      const tabs = document.createElement("div");
      tabs.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;";
      for (const g of groups) {
        const tbtn = document.createElement("button");
        tbtn.type = "button";
        const isAct = g.title === activeTab;
        tbtn.textContent = g.title;
        tbtn.style.cssText = `padding:6px 12px;border-radius:999px;border:1px solid ${
          isAct ? "transparent" : "rgba(255,255,255,0.14)"
        };background:${
          isAct ? "var(--spice-button, #ff426b)" : "rgba(255,255,255,0.06)"
        };color:#fff;font-size:12.5px;font-weight:600;cursor:pointer;`;
        tbtn.addEventListener("click", () => {
          activeTab = g.title;
          renderMenu();
        });
        tabs.appendChild(tbtn);
      }
      panel.appendChild(tabs);

      const list = document.createElement("div");
      list.style.cssText = "display:flex;flex-direction:column;gap:4px;";
      const grp = groups.find((g) => g.title === activeTab) || groups[0];
      for (const it of grp.items) {
        const row = document.createElement("button");
        row.type = "button";
        row.style.cssText =
          "display:flex;align-items:center;justify-content:space-between;width:100%;padding:10px 12px;border-radius:10px;border:none;background:transparent;color:#f4f4f8;font-size:13.5px;cursor:pointer;text-align:left;";
        row.innerHTML = `<span>${it.label}</span>${
          it.shortcut
            ? `<kbd style="font-size:11px;color:#9e9fae;background:rgba(255,255,255,0.08);padding:2px 6px;border-radius:6px;font-family:inherit;">${it.shortcut}</kbd>`
            : ""
        }`;
        row.addEventListener("mouseenter", () => {
          row.style.background = "rgba(255,255,255,0.1)";
        });
        row.addEventListener("mouseleave", () => {
          row.style.background = "transparent";
        });
        row.addEventListener("click", () => {
          closeAppMenuPopup();
          it.run();
        });
        list.appendChild(row);
      }
      panel.appendChild(list);
    }

    renderMenu();
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
  }

  function registerNativeProfileMenuItems() {
    if (window.__bastifyMenuRegistered) return;
    if (!window.Spicetify?.Menu?.Item) {
      setTimeout(registerNativeProfileMenuItems, 150);
      return;
    }
    window.__bastifyMenuRegistered = true;

    const { Item } = window.Spicetify.Menu;

    // 1. App Menu (File / Edit / View / Playback / Help) — safe native Menu.Item, zero React crash!
    const appMenuItem = new Item("Menu", false, () => {
      openAppMenuPopup();
    });
    appMenuItem.register();

    // 2. Bastify (positioned right above Log out)
    const bastifyItem = new Item("Bastify", false, () => {
      openBastifyAction();
    });
    bastifyItem.register();

    // 3. Reset Default (positioned right below Log out)
    resetMenuItemRef = new Item(
      isDefaultMode() ? "Aktifkan Redesign" : "Reset Default",
      false,
      () => {
        toggleDefaultMode();
      }
    );
    resetMenuItemRef.register();
  }

  function findListItemAncestor(el, menuRoot) {
    let cur = el;
    while (cur && cur.parentElement && cur.parentElement !== menuRoot) {
      if (cur.tagName === "LI") return cur;
      cur = cur.parentElement;
    }
    return cur;
  }

  function repositionProfileMenuItems() {
    const menus = document.querySelectorAll('[role="menu"]');
    const logoutNames = new Set(["log out", "logout", "keluar", "sign out"]);
    const resetNames = new Set(["reset default", "aktifkan redesign"]);
    const hideNames = new Set([
      "upgrade to premium",
      "tingkatkan ke premium",
      "upgrade",
      "support",
      "dukungan",
      "bantuan",
    ]);
    const appMenuName = "menu";

    for (const menu of menus) {
      const items = Array.from(menu.querySelectorAll('[role="menuitem"]'));
      if (items.length < 2) continue;

      let appMenuEl = null;
      let bastifyEl = null;
      let logoutEl = null;
      let resetEl = null;

      for (const el of items) {
        const text = (el.textContent || "").trim().toLowerCase();
        if (text === appMenuName) appMenuEl = el;
        if (text === "bastify") bastifyEl = el;
        if (logoutNames.has(text)) logoutEl = el;
        if (resetNames.has(text)) resetEl = el;
      }

      if (!logoutEl) continue;
      const logoutNode = findListItemAncestor(logoutEl, menu);
      if (!logoutNode || !logoutNode.parentElement) continue;
      const parent = logoutNode.parentElement;

      // Hide "Upgrade to Premium", "Support", and "Your Updates" clutter in redesign mode
      if (!isDefaultMode()) {
        for (const el of items) {
          const text = (el.textContent || "").trim().toLowerCase();
          if (hideNames.has(text)) {
            const node = findListItemAncestor(el, menu);
            if (node && node.getAttribute("data-bastify-hide-item") !== "1") {
              node.setAttribute("data-bastify-hide-item", "1");
            }
          }
        }
        // Hide "Your Updates" section & any orphaned trailing divider below Log out
        for (const child of Array.from(parent.children)) {
          if (child === logoutNode) continue;
          const txt = (child.textContent || "").trim().toLowerCase();
          if (
            txt.startsWith("your updates") ||
            txt.startsWith("pembaruan anda") ||
            txt.includes("you're all caught up") ||
            child.querySelector?.(".QcRz2QRl6_yDuIRsdxaH, .lL9KtEu4nfqvzR94fBAt")
          ) {
            if (child.getAttribute("data-bastify-hide-item") !== "1") {
              child.setAttribute("data-bastify-hide-item", "1");
            }
          }
        }
        if (logoutNode.getAttribute("data-bastify-no-divider") !== "1") {
          logoutNode.setAttribute("data-bastify-no-divider", "1");
        }
      }

      if (!isDefaultMode()) {
        // Collect visible menu item rows and sort them strictly A-Z by label
        const sortableNodes = [];
        for (const child of Array.from(parent.children)) {
          if (child.getAttribute("data-bastify-hide-item") === "1") continue;
          const menuEl =
            child.matches?.('[role="menuitem"]')
              ? child
              : child.querySelector?.('[role="menuitem"]');
          if (!menuEl) {
            // Hide stray dividers/separators so the alphabetical list stays clean
            if (
              child.matches?.('hr, [role="separator"], .main-contextMenu-dividerAfter, .e-101111-menu-divider, .e-101111-divider')
            ) {
              child.setAttribute("data-bastify-hide-item", "1");
            }
            continue;
          }
          const label = (menuEl.textContent || "").trim().toLowerCase();
          if (hideNames.has(label)) continue;
          sortableNodes.push({ node: child, label });
        }

        const sorted = [...sortableNodes].sort((a, b) =>
          a.label.localeCompare(b.label, undefined, { sensitivity: "base" })
        );

        let needsReorder = false;
        for (let i = 0; i < sorted.length; i++) {
          if (sortableNodes[i]?.node !== sorted[i].node) {
            needsReorder = true;
            break;
          }
        }
        if (needsReorder) {
          for (const entry of sorted) {
            parent.appendChild(entry.node);
          }
        }
      } else {
        for (const el of [appMenuEl, bastifyEl]) {
          if (!el) continue;
          const node = findListItemAncestor(el, menu);
          if (node && node !== logoutNode && node.parentElement === parent) {
            parent.insertBefore(node, logoutNode);
          }
        }

        if (resetEl) {
          const resetNode = findListItemAncestor(resetEl, menu);
          if (
            resetNode &&
            resetNode !== logoutNode &&
            resetNode.parentElement === parent &&
            logoutNode.nextElementSibling !== resetNode
          ) {
            parent.insertBefore(resetNode, logoutNode.nextElementSibling);
          }
        }
      }
    }
  }

  function autoCollapseRightSidebarOnBoot() {
    if (window.__bastifyRightBootCollapsed || isDefaultMode()) return;
    let attempts = 0;
    const maxAttempts = 32; // ~8s max while Spotify finishes mounting

    const clearFocus = () => {
      try {
        const active = document.activeElement;
        if (active && active !== document.body && typeof active.blur === "function") {
          active.blur();
        }
      } catch {}
    };

    const tryCollapse = () => {
      if (window.__bastifyRightBootCollapsed || isDefaultMode()) return;
      attempts += 1;

      const isExpanded = !!document.querySelector(".Root__right-sidebar-expanded");
      const btn =
        document.querySelector(".main-nowPlayingView-headerCloseButton") ||
        document.querySelector(".main-nowPlayingView-headerCloseButtonWrapper button") ||
        document.querySelector('#Desktop_PanelContainer_Id button[data-testid="panel-close-button"]');

      if (btn && (isExpanded || !document.querySelector(".Root__right-sidebar-collapsed"))) {
        window.__bastifyRightBootCollapsed = true;
        btn.click();
        clearFocus();
        // Spotify focuses NPV_PEEK_EXPAND_BUTTON on the next frame after collapse; clear it so peek stays hidden
        setTimeout(clearFocus, 60);
        setTimeout(clearFocus, 220);
        return;
      }

      if (attempts < maxAttempts) {
        setTimeout(tryCollapse, 250);
      } else {
        window.__bastifyRightBootCollapsed = true;
      }
    };

    setTimeout(tryCollapse, 350);
  }

  function startObserver() {
    const uiCfg = window.__bastifyUI || { clean_topbar: true, profile_menu_bastify: true };

    applyDefaultModeState();
    initWindowControlsHiding();
    initDynamicAmbientListener();
    initNonHomeRouteListener();
    autoCollapseRightSidebarOnBoot();

    // F8 hotkey toggles native window controls (— □ ✕) on/off anytime
    window.addEventListener("keydown", (e) => {
      if (e.key === "F8" && !isDefaultMode()) {
        controlsTemporarilyShown = !controlsTemporarilyShown;
        applyWindowControlsVisibility(controlsTemporarilyShown);
        notify(
          controlsTemporarilyShown
            ? "Tombol jendela ditampilkan (tekan F8 untuk sembunyikan)"
            : "Tombol jendela disembunyikan (tekan F8 untuk tampilkan)"
        );
      }
    });

    if (uiCfg.clean_topbar) {
      injectCleanTopbarCSS();
      hideSparklesIconFallback();
    }
    if (uiCfg.profile_menu_bastify) {
      registerNativeProfileMenuItems();
    }
    injectTopbarPaletteButton();
    injectLeftPinButton();
    tagPrivateSessionTopbarButton();
    enhanceMarketplacePage();

    let slowTimer = 0;
    let menuRaf = false;
    const observer = new MutationObserver((mutations) => {
      let sawMenu = false;
      for (const m of mutations) {
        if (m.addedNodes.length === 0) continue;
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (
            node.getAttribute?.("role") === "menu" ||
            node.id === "context-menu" ||
            node.querySelector?.('[role="menu"]')
          ) {
            sawMenu = true;
            break;
          }
        }
        if (sawMenu) break;
      }

      if (sawMenu && uiCfg.profile_menu_bastify && !menuRaf) {
        menuRaf = true;
        requestAnimationFrame(() => {
          menuRaf = false;
          repositionProfileMenuItems();
        });
      }

      if (!slowTimer) {
        slowTimer = window.setTimeout(() => {
          slowTimer = 0;
          if (uiCfg.clean_topbar) {
            hideSparklesIconFallback();
          }
          if (isDefaultMode()) {
            setStylesheetsDisabled(true);
          } else {
            if (!document.getElementById(TOPBAR_PALETTE_ID)) {
              injectTopbarPaletteButton();
            }
            if (!document.getElementById(LEFT_PIN_BTN_ID)) {
              injectLeftPinButton();
            }
            if (!document.getElementById(LEFT_EDGE_SENSOR_ID)) {
              injectLeftEdgeSensor();
            }
            updateNonHomeRouteState();
            tagPrivateSessionTopbarButton();
            if (!document.getElementById(MP_HERO_ID)) {
              enhanceMarketplacePage();
            }
            if (isZenNpvEnabled()) {
              tagZenNowPlayingSections();
            }
            if (isDynamicAmbientEnabled()) {
              const curUrl = resolveCoverImageUrl();
              if (curUrl && curUrl !== lastAmbientUri) {
                updateAmbientFromCurrentTrack(false);
              }
            }
            syncPlaybackStateToDocks();
          }
        }, 350);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  // Apply default mode class as early as possible to avoid flash on startup
  if (isDefaultMode()) {
    document.documentElement.classList.add("bastify-default-mode");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startObserver, { once: true });
  } else {
    startObserver();
  }
})();
