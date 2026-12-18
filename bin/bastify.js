#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");
const os = require("os");
const https = require("https");
const { spawnSync } = require("child_process");

const REPO_OWNER = "Buzzz16";
const REPO_NAME = "bastify-from-spicetify";
const ASSET_NAME = "bastify-windows-x64.zip";

const PKG_ROOT = path.resolve(__dirname, "..");
const LOCAL_APP_DATA = process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local");
const APP_DATA = process.env.APPDATA || path.join(os.homedir(), "AppData", "Roaming");

const BIN_DIR = path.join(LOCAL_APP_DATA, "bastify", "bin");
const BIN_EXE = path.join(BIN_DIR, "bastify.exe");
const LAUNCH_EXE = path.join(BIN_DIR, "bastify-launch.exe");
const DATA_DIR = path.join(APP_DATA, "bastify");
const THEMES_DIR = path.join(DATA_DIR, "Themes");
const CONFIG_PATH = path.join(DATA_DIR, "bastify.toml");

function logInfo(msg) {
  console.log(`[bastify] ${msg}`);
}

function logOk(msg) {
  console.log(`[ok]      ${msg}`);
}

function logErr(msg) {
  console.error(`[error]   ${msg}`);
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function findFileRecursive(dir, fileName) {
  if (!fs.existsSync(dir)) return null;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const hit = findFileRecursive(full, fileName);
      if (hit) return hit;
    } else if (entry.name.toLowerCase() === fileName.toLowerCase()) {
      return full;
    }
  }
  return null;
}

function downloadFile(url, destPath, redirectCount = 0) {
  return new Promise((resolve, reject) => {
    if (redirectCount > 8) {
      return reject(new Error("Too many redirects while downloading " + url));
    }
    const req = https.get(
      url,
      { headers: { "User-Agent": "bastify-npm-cli" } },
      (res) => {
        if (
          res.statusCode &&
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, url).toString();
          return resolve(downloadFile(nextUrl, destPath, redirectCount + 1));
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} for ${url}`));
        }
        const file = fs.createWriteStream(destPath);
        res.pipe(file);
        file.on("finish", () => file.close(() => resolve(destPath)));
        file.on("error", (err) => {
          fs.unlink(destPath, () => {});
          reject(err);
        });
      }
    );
    req.on("error", reject);
  });
}

function expandZipWindows(zipPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const psCmd = `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`;
  const res = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", psCmd],
    { stdio: "inherit" }
  );
  if (res.status !== 0) {
    throw new Error(`Expand-Archive gagal dengan exit code ${res.status}`);
  }
}

function installBundledTheme() {
  const bundledTheme = path.join(PKG_ROOT, "themes", "BastifyViolet");
  if (!fs.existsSync(bundledTheme)) return;

  const targetTheme = path.join(THEMES_DIR, "BastifyViolet");
  copyDirRecursive(bundledTheme, targetTheme);

  const mpTheme = path.join(THEMES_DIR, "marketplace");
  if (fs.existsSync(mpTheme)) {
    copyDirRecursive(bundledTheme, mpTheme);
  }
}

async function ensureBinary(forceDownload) {
  const devBin = path.join(PKG_ROOT, "target", "release", "bastify.exe");
  if (!forceDownload && fs.existsSync(BIN_EXE)) {
    return BIN_EXE;
  }
  if (!forceDownload && fs.existsSync(devBin)) {
    return devBin;
  }

  fs.mkdirSync(BIN_DIR, { recursive: true });
  const versionTag = process.env.BASTIFY_VERSION;
  const downloadUrl = versionTag
    ? `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/download/${versionTag}/${ASSET_NAME}`
    : `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest/download/${ASSET_NAME}`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "bastify-npx-"));
  const zipPath = path.join(tmpDir, ASSET_NAME);
  const extractDir = path.join(tmpDir, "extracted");

  try {
    logInfo(`Mengunduh Bastify binary dari ${downloadUrl} ...`);
    await downloadFile(downloadUrl, zipPath);
    expandZipWindows(zipPath, extractDir);

    const foundExe = findFileRecursive(extractDir, "bastify.exe");
    const foundLaunch = findFileRecursive(extractDir, "bastify-launch.exe");
    if (!foundExe) {
      throw new Error("bastify.exe tidak ditemukan di dalam arsip release.");
    }

    fs.copyFileSync(foundExe, BIN_EXE);
    if (foundLaunch) {
      fs.copyFileSync(foundLaunch, LAUNCH_EXE);
    }

    const extractedTheme = path.join(extractDir, "themes", "BastifyViolet");
    if (fs.existsSync(extractedTheme)) {
      copyDirRecursive(extractedTheme, path.join(THEMES_DIR, "BastifyViolet"));
    }

    logOk(`Binary terpasang di ${BIN_DIR}`);
    return BIN_EXE;
  } catch (err) {
    // Fallback: if inside a Rust source checkout with Cargo installed, compile locally
    if (fs.existsSync(path.join(PKG_ROOT, "Cargo.toml"))) {
      logInfo(`Release belum tersedia (${err.message}). Mencoba fallback 'cargo build --release'...`);
      const build = spawnSync("cargo", ["build", "--release"], {
        cwd: PKG_ROOT,
        stdio: "inherit",
      });
      if (build.status === 0 && fs.existsSync(devBin)) {
        fs.copyFileSync(devBin, BIN_EXE);
        const devLaunch = path.join(PKG_ROOT, "target", "release", "bastify-launch.exe");
        if (fs.existsSync(devLaunch)) {
          fs.copyFileSync(devLaunch, LAUNCH_EXE);
        }
        return BIN_EXE;
      }
    }
    throw new Error(
      `Gagal mengunduh Bastify release (${err.message}). Pastikan release tag sudah dibuat di GitHub Releases (mis. v0.1.0).`
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function runExe(exePath, args) {
  const res = spawnSync(exePath, args, { stdio: "inherit" });
  if (res.error) {
    throw res.error;
  }
  return res.status ?? 0;
}

function runFullSetup(exePath) {
  const isFresh = !fs.existsSync(CONFIG_PATH);
  logInfo("Menjalankan setup otomatis Bastify (tema BastifyViolet + Smart Launcher)...");
  installBundledTheme();

  let code = runExe(exePath, ["init"]);
  if (code !== 0) return code;

  if (isFresh && fs.existsSync(CONFIG_PATH)) {
    let toml = fs.readFileSync(CONFIG_PATH, "utf8");
    toml = toml.replace(/current_theme\s*=\s*""/, 'current_theme = "BastifyViolet"');
    toml = toml.replace(/color_scheme\s*=\s*""/, 'color_scheme = "Violet"');
    toml = toml.replace(/overwrite_assets\s*=\s*false/, "overwrite_assets = true");
    fs.writeFileSync(CONFIG_PATH, toml, "utf8");
    logOk("Tema default diset ke BastifyViolet (Violet).");
  }

  code = runExe(exePath, ["sync"]);
  if (code !== 0) return code;

  code = runExe(exePath, ["install-launcher"]);
  if (code !== 0) return code;

  logOk("Setup Bastify selesai! Buka Spotify lewat shortcut 'Spotify (Bastify)'.");
  return 0;
}

async function main() {
  if (process.platform !== "win32") {
    logErr("Bastify saat ini mendukung Windows (win32 x64) untuk Spotify Desktop.");
    process.exit(1);
  }

  const rawArgs = process.argv.slice(2);
  const forceUpgrade = rawArgs.includes("--upgrade-bin");
  const args = rawArgs.filter((a) => a !== "--upgrade-bin");

  try {
    const exePath = await ensureBinary(forceUpgrade);
    installBundledTheme();

    if (forceUpgrade && args.length === 0) {
      logOk("Binary Bastify berhasil diperbarui.");
      process.exit(0);
    }

    // Running `npx ...` with no args or `setup` executes full 1-step install + sync + launcher!
    if (args.length === 0 || args[0] === "setup") {
      const code = runFullSetup(exePath);
      process.exit(code);
    }

    const code = runExe(exePath, args);
    process.exit(code);
  } catch (err) {
    logErr(err.message || String(err));
    process.exit(1);
  }
}

main();
