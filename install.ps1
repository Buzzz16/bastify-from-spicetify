# Bastify One-Liner Installer for Windows PowerShell
# Usage:
#   irm https://raw.githubusercontent.com/Buzzz16/bastify-from-spicetify/main/install.ps1 | iex
# Optional environment variables:
#   $env:BASTIFY_VERSION = "v0.1.0"  # Install a specific release tag (default: latest)
#   $env:BASTIFY_NO_SYNC = "1"       # Install binaries & theme only without auto-patching Spotify

$ErrorActionPreference = "Stop"

$RepoOwner = "Buzzz16"
$RepoName = "bastify-from-spicetify"
$RepoUrl = "https://github.com/$RepoOwner/$RepoName"
$AssetName = "bastify-windows-x64.zip"

$InstallRoot = Join-Path $env:LOCALAPPDATA "bastify"
$BinDir = Join-Path $InstallRoot "bin"
$DataDir = Join-Path $env:APPDATA "bastify"
$ThemesDir = Join-Path $DataDir "Themes"
$ConfigPath = Join-Path $DataDir "bastify.toml"

function Write-Info($msg) { Write-Host "[bastify] $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "[ok]      $msg" -ForegroundColor Green }
function Write-Warn($msg) { Write-Host "[warn]    $msg" -ForegroundColor Yellow }

Write-Host ""
Write-Host "  ____            _   _  __       " -ForegroundColor Magenta
Write-Host " | __ )  __ _ ___| |_(_)/ _|_   _ " -ForegroundColor Magenta
Write-Host " |  _ \ / _`` / __| __| | |_| | | |" -ForegroundColor Magenta
Write-Host " | |_) | (_| \__ \ |_| |  _| |_| |" -ForegroundColor Magenta
Write-Host " |____/ \__,_|___/\__|_|_|  \__, |" -ForegroundColor Magenta
Write-Host "                            |___/ " -ForegroundColor Magenta
Write-Host "  Fast Rust Patcher & Glass UI Redesign for Spotify Desktop" -ForegroundColor DarkGray
Write-Host ""

New-Item -ItemType Directory -Force -Path $BinDir | Out-Null
New-Item -ItemType Directory -Force -Path $ThemesDir | Out-Null

$TempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("bastify-install-" + [System.Guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Force -Path $TempDir | Out-Null

try {
    $DownloadUrl = if ($env:BASTIFY_VERSION) {
        "$RepoUrl/releases/download/$($env:BASTIFY_VERSION)/$AssetName"
    } else {
        "$RepoUrl/releases/latest/download/$AssetName"
    }

    $ZipPath = Join-Path $TempDir $AssetName
    $ExtractDir = Join-Path $TempDir "extracted"
    $GotBinary = $false

    Write-Info "Mengunduh release dari $DownloadUrl ..."
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -Uri $DownloadUrl -OutFile $ZipPath -UseBasicParsing
        Expand-Archive -Path $ZipPath -DestinationPath $ExtractDir -Force

        $FoundExe = Get-ChildItem -Path $ExtractDir -Recurse -Filter "bastify.exe" | Select-Object -First 1
        $FoundLaunch = Get-ChildItem -Path $ExtractDir -Recurse -Filter "bastify-launch.exe" | Select-Object -First 1

        if ($FoundExe) {
            Copy-Item $FoundExe.FullName (Join-Path $BinDir "bastify.exe") -Force
            if ($FoundLaunch) {
                Copy-Item $FoundLaunch.FullName (Join-Path $BinDir "bastify-launch.exe") -Force
            }
            $GotBinary = $true
            Write-Ok "Binary berhasil diunduh ke $BinDir"
        }

        $ThemeSrc = Get-ChildItem -Path $ExtractDir -Recurse -Directory -Filter "BastifyViolet" | Select-Object -First 1
        if ($ThemeSrc) {
            $TargetTheme = Join-Path $ThemesDir "BastifyViolet"
            New-Item -ItemType Directory -Force -Path $TargetTheme | Out-Null
            Copy-Item (Join-Path $ThemeSrc.FullName "*") $TargetTheme -Recurse -Force
            Write-Ok "Tema BastifyViolet terpasang di $TargetTheme"
        }
    } catch {
        Write-Warn "Release binary belum tersedia di GitHub Releases ($($_.Exception.Message))."
    }

    if (-not $GotBinary) {
        $HasGit = [bool](Get-Command git -ErrorAction SilentlyContinue)
        $HasCargo = [bool](Get-Command cargo -ErrorAction SilentlyContinue)

        if ($HasGit -and $HasCargo) {
            Write-Info "Fallback: meng-clone repo & mem-build dari source via Cargo..."
            $SrcDir = Join-Path $TempDir "src"
            & git clone --depth 1 "$RepoUrl.git" $SrcDir
            if ($LASTEXITCODE -ne 0) { throw "git clone gagal (exit code $LASTEXITCODE)." }

            Push-Location $SrcDir
            try {
                & cargo build --release
                if ($LASTEXITCODE -ne 0) { throw "cargo build --release gagal (exit code $LASTEXITCODE)." }
            } finally {
                Pop-Location
            }

            Copy-Item (Join-Path $SrcDir "target\release\bastify.exe") (Join-Path $BinDir "bastify.exe") -Force
            if (Test-Path (Join-Path $SrcDir "target\release\bastify-launch.exe")) {
                Copy-Item (Join-Path $SrcDir "target\release\bastify-launch.exe") (Join-Path $BinDir "bastify-launch.exe") -Force
            }

            $SrcTheme = Join-Path $SrcDir "themes\BastifyViolet"
            if (Test-Path $SrcTheme) {
                $TargetTheme = Join-Path $ThemesDir "BastifyViolet"
                New-Item -ItemType Directory -Force -Path $TargetTheme | Out-Null
                Copy-Item (Join-Path $SrcTheme "*") $TargetTheme -Recurse -Force
            }
            $GotBinary = $true
            Write-Ok "Build dari source berhasil!"
        } else {
            throw "Release binary belum dipublikasikan di GitHub Releases, dan 'git' / 'cargo' tidak ditemukan di PATH. Buat tag release dulu (mis. git tag v0.1.0 && git push origin v0.1.0) atau install Rust."
        }
    }

    # Ensure BastifyViolet theme exists (fallback download from raw GitHub if missing)
    $TargetTheme = Join-Path $ThemesDir "BastifyViolet"
    if (-not (Test-Path (Join-Path $TargetTheme "user.css"))) {
        Write-Info "Mengunduh file tema BastifyViolet dari GitHub..."
        New-Item -ItemType Directory -Force -Path (Join-Path $TargetTheme "assets") | Out-Null
        $RawBase = "https://raw.githubusercontent.com/$RepoOwner/$RepoName/main/themes/BastifyViolet"
        Invoke-WebRequest -Uri "$RawBase/color.ini" -OutFile (Join-Path $TargetTheme "color.ini") -UseBasicParsing
        Invoke-WebRequest -Uri "$RawBase/user.css" -OutFile (Join-Path $TargetTheme "user.css") -UseBasicParsing
        try {
            Invoke-WebRequest -Uri "$RawBase/assets/bastify-bg.webp" -OutFile (Join-Path $TargetTheme "assets\bastify-bg.webp") -UseBasicParsing
        } catch {}
    }

    # Mirror theme into marketplace theme folder if Marketplace theme exists
    $MpThemeDir = Join-Path $ThemesDir "marketplace"
    if (Test-Path $MpThemeDir) {
        Copy-Item (Join-Path $TargetTheme "*") $MpThemeDir -Recurse -Force
    }

    # Add BinDir to User PATH if not already present
    $UserPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if (-not $UserPath) { $UserPath = "" }
    $PathParts = $UserPath -split ";" | Where-Object { $_.Trim() -ne "" }
    $AlreadyInPath = $PathParts | Where-Object { $_.TrimEnd("\") -ieq $BinDir.TrimEnd("\") }
    if (-not $AlreadyInPath) {
        $NewUserPath = if ($UserPath.Trim() -eq "") { $BinDir } else { "$UserPath;$BinDir" }
        [Environment]::SetEnvironmentVariable("Path", $NewUserPath, "User")
        Write-Ok "Ditambahkan ke User PATH: $BinDir"
    }
    if (($env:Path -split ";") -notcontains $BinDir) {
        $env:Path = "$BinDir;$env:Path"
    }

    $BastifyExe = Join-Path $BinDir "bastify.exe"

    # Initialize config if missing and enable BastifyViolet by default on fresh install
    $IsFreshConfig = -not (Test-Path $ConfigPath)
    Write-Info "Menjalankan bastify init..."
    & $BastifyExe init

    if ($IsFreshConfig -and (Test-Path $ConfigPath)) {
        $Toml = Get-Content $ConfigPath -Raw
        $Toml = $Toml -replace 'current_theme\s*=\s*""', 'current_theme = "BastifyViolet"'
        $Toml = $Toml -replace 'color_scheme\s*=\s*""', 'color_scheme = "Violet"'
        $Toml = $Toml -replace 'overwrite_assets\s*=\s*false', 'overwrite_assets = true'
        Set-Content -Path $ConfigPath -Value $Toml -Encoding UTF8
        Write-Ok "Tema default diset ke BastifyViolet (Violet)."
    }

    if ($env:BASTIFY_NO_SYNC -ne "1") {
        Write-Info "Menjalankan bastify sync & memasang shortcut Smart Launcher..."
        & $BastifyExe sync
        & $BastifyExe install-launcher
    }

    Write-Host ""
    Write-Ok "Bastify siap digunakan!"
    Write-Host "  Perintah tersedia : bastify status | bastify sync | bastify refresh | bastify doctor | bastify restore" -ForegroundColor Gray
    Write-Host "  Shortcut Launcher : Desktop & Start Menu -> 'Spotify (Bastify)'" -ForegroundColor Gray
    Write-Host "  Tip               : Buka terminal baru jika perintah 'bastify' belum dikenali di jendela lama." -ForegroundColor DarkGray
    Write-Host ""
} finally {
    if (Test-Path $TempDir) {
        Remove-Item $TempDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}
