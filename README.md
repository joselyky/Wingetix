<div align="center">

  > **100% Free Forever & Open Source (GPLv3) — Zero In-App Ads or Telemetry, No Premium Tier.**

  <br />

  <img src="logo.png" alt="Wingetix Logo" width="120" height="120" />

  # Wingetix

  ### *The Ultimate Visual Control Panel for Windows Software & Modern WinGet GUI*

  <p align="center">
    <a href="https://github.com/joselyky/Wingetix/releases/latest"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/btn-download.svg?v=3" height="36" alt="Download Wingetix" /></a>&nbsp;
    <a href="https://wingetix.com/docs.html"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/btn-docs.svg?v=3" height="36" alt="Documentation and Guides" /></a>&nbsp;
    <a href="https://wingetix.com"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/btn-website.svg?v=3" height="36" alt="Official Website" /></a>&nbsp;
    <a href="https://alternativeto.net/software/wingetix/"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/btn-alternativeto.svg?v=3" height="36" alt="Vote on AlternativeTo" /></a>&nbsp;
    <a href="https://ko-fi.com/joselyky"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/btn-kofi.svg?v=3" height="36" alt="Support on Ko-fi" /></a>
  </p>

  <p align="center">
    <a href="#system-requirements"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/pill-platform.svg?v=3" height="28" alt="Windows 10 and 11" /></a>&nbsp;
    <a href="#quick-install-via-windows-terminal"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/pill-winget.svg?v=3" height="28" alt="winget install wingetix" /></a>&nbsp;
    <a href="#key-features"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/pill-catalog.svg?v=3" height="28" alt="12,000+ Official Apps" /></a>&nbsp;
    <a href="#download--installation"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/pill-portable.svg?v=3" height="28" alt="Setup and Zero-Footprint USB" /></a>
  </p>

  <p align="center">
    <a href="#security-trust--guaranteed-privacy"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/pill-virustotal.svg?v=3" height="28" alt="VirusTotal 0/70 Clean" /></a>&nbsp;
    <a href="#security-trust--guaranteed-privacy"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/pill-privacy.svg?v=3" height="28" alt="Zero Ads and Telemetry" /></a>&nbsp;
    <a href="LICENSE"><img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/pill-license.svg?v=3" height="28" alt="GNU GPLv3 License" /></a>
  </p>

  <br />

  <p align="center">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/joselyky/Wingetix/cards/overview-dark.svg?v=3" />
      <img src="https://raw.githubusercontent.com/joselyky/Wingetix/cards/overview-light.svg?v=3" width="830" alt="Wingetix Release Downloads and Project Stats" />
    </picture>
  </p>

  <p align="center">
    <b>Wingetix</b> transforms the official Microsoft Windows Package Manager (<code>winget</code>) into a sleek, responsive, and intuitive desktop experience. Scan installed programs in seconds, 1-click batch update all outdated software, deeply uninstall bloatware without leaving registry residue, and safeguard your PC with native system restore points and launcher armor.
  </p>

  <p align="center">
    <a href="https://wingetix.com"><strong>Official Website »</strong></a> •
    <a href="https://www.reddit.com/r/Wingetix/"><strong>Reddit Community »</strong></a> •
    <a href="https://ko-fi.com/joselyky"><strong>Support on Ko-fi »</strong></a> •
    <a href="#download--installation"><strong>Download App »</strong></a> •
    <a href="#interface-showcase--visual-tour">Screenshots</a> •
    <a href="#key-features">Key Features</a> •
    <a href="#why-wingetix-comparison">Comparison</a> •
    <a href="#security-trust--guaranteed-privacy">Security & Trust</a> •
    <a href="#build-from-source">Build from Source</a>
  </p>

</div>

---

## Quick Install via Windows Terminal

You can install Wingetix with a single terminal command via Microsoft WinGet:

```powershell
winget install wingetix
```

*(Or download the standalone GUI installer from [Releases](https://github.com/joselyky/Wingetix/releases/latest) or [wingetix.com](https://wingetix.com)).*

---

## What is Wingetix?

Microsoft WinGet is powerful, but running PowerShell, remembering command flags, and inspecting silent installer parameters can be intimidating or time-consuming.

**Wingetix** bridges that gap by offering:
1. **Minimalist Software Hub & Single-UAC Elevation:** Manage all your desktop software inside a fast, distraction-free dark architectural interface with a live progress queue, 1-click **`Run as Admin`** elevation (with automatic batch queue resume), and **Activity History**.
2. **Multi-Source Update Discovery:** Scans installed software against Microsoft's official WinGet catalog (12,000+ packages), **GitHub Releases** (with Registry auto-detection & ETag caching), and opt-in developer managers (**Python `pip`**, **PowerShell Gallery**, **Chocolatey**, **Scoop**), with smart loop-filtering for self-updating apps.
3. **Background User Apps Manager:** Detects user apps and MSIX/Win32 background services running silently without an open window (e.g., Discord, WhatsApp, Claude, OpenVPN), allowing 1-click termination, **Block Background** permissions for MSIX apps, **Disable Auto-Start**, and **Pinned / Protected** exclusions.
4. **Unified Uninstaller & Platform Shield:** Detects Win32, **Microsoft Store (MSIX)**, and Portable apps, purges orphaned directories and Registry keys, and armors game launchers (**Steam, Epic Games, Riot, EA App, Ubisoft Connect**) to prevent accidental deletion.
5. **Storage & Cache Cleaner:** Reclaims gigabytes of disk space by sweeping WinGet installer caches, **DirectX & GPU Shader Caches**, **Windows Update Download Cache**, **`pip` & `npm` caches**, crash dumps, and temp files.
6. **System Restore Points & Profile Backup:** Create, restore, and batch-delete native Windows Restore Points in a single UAC prompt, optionally create a safety snapshot before batch updates, and export/import your complete Wingetix profile (`.json`).
7. **Built-in Auto-Updater & Portable Mode:** Checks for updates securely via GitHub Releases and runs zero-footprint from any USB drive (`.\data\`).

---

## Interface Showcase & Visual Tour

Click on any screenshot to inspect the full-resolution uncompressed interface.

<div align="center">
  <table>
    <tr>
      <td width="50%" align="center">
        <b>Updates & Floating Live Queue</b><br/>
        <sub>1-Click batch scans, Everyday/Dev/GitHub/Pinned tabs, and live MB/s floating queue</sub><br/><br/>
        <a href="docs/screenshots/01-updates.png"><img src="docs/screenshots/01-updates.png" alt="Updates Dashboard" width="100%" /></a>
      </td>
      <td width="50%" align="center">
        <b>Deep Uninstaller & Platform Shield</b><br/>
        <sub>Win32, MS Store (MSIX) & Portable removal with automatic Steam, Epic, and EA protection</sub><br/><br/>
        <a href="docs/screenshots/02-uninstaller.png"><img src="docs/screenshots/02-uninstaller.png" alt="Uninstaller and Platform Shield" width="100%" /></a>
      </td>
    </tr>
    <tr>
      <td width="50%" align="center">
        <b>Graphics & Performance Center</b><br/>
        <sub>NVIDIA, AMD & Intel GPU selector, real-time VRAM/thermals/power, and official driver updates</sub><br/><br/>
        <a href="docs/screenshots/03-graphics.png"><img src="docs/screenshots/03-graphics.png" alt="GPU & Graphics Center" width="100%" /></a>
      </td>
      <td width="50%" align="center">
        <b>Storage & WinGet Cache Cleaner</b><br/>
        <sub>Reclaim wasted disk gigabytes by purging WinGet installer caches, crash dumps, and temp files</sub><br/><br/>
        <a href="docs/screenshots/05-storage-cleaner.png"><img src="docs/screenshots/05-storage-cleaner.png" alt="Storage and Cache Cleaner" width="100%" /></a>
      </td>
    </tr>
    <tr>
      <td width="50%" align="center">
        <b>GitHub Release Watcher</b><br/>
        <sub>Track any <code>owner/repo</code>, auto-detect installed versions, and download Windows installers directly</sub><br/><br/>
        <a href="docs/screenshots/08-github-releases.png"><img src="docs/screenshots/08-github-releases.png" alt="GitHub Release Watcher" width="100%" /></a>
      </td>
      <td width="50%" align="center">
        <b>Opt-In Developer Sources</b><br/>
        <sub>Zero-overhead opt-in toggles for Python (<code>pip</code>), PowerShell Gallery, Chocolatey & Scoop</sub><br/><br/>
        <a href="docs/screenshots/09-dev-sources.png"><img src="docs/screenshots/09-dev-sources.png" alt="Opt-In Developer Sources" width="100%" /></a>
      </td>
    </tr>
    <tr>
      <td width="50%" align="center">
        <b>Software Packs & Restore Points</b><br/>
        <sub>Export/deploy unattended <code>.wingetix</code> bundles and create Windows VSS restore snapshots</sub><br/><br/>
        <a href="docs/screenshots/07-software-packs.png"><img src="docs/screenshots/07-software-packs.png" alt="Software Packs" width="100%" /></a>
      </td>
      <td width="50%" align="center">
        <b>Windows System Restore Points</b><br/>
        <sub>Instant pre-update OS snapshots, restore point manager, and direct recovery launch</sub><br/><br/>
        <a href="docs/screenshots/04-restore-points.png"><img src="docs/screenshots/04-restore-points.png" alt="System Restore Points" width="100%" /></a>
      </td>
    </tr>
    <tr>
      <td width="50%" align="center">
        <b>Background User Apps Manager</b><br/>
        <sub>Detect &amp; end hidden apps/services (Discord, Claude, WhatsApp), block MSIX background permissions &amp; pin/protect</sub><br/><br/>
        <a href="docs/screenshots/10-background-apps.png"><img src="docs/screenshots/10-background-apps.png" alt="Background User Apps Manager" width="100%" /></a>
      </td>
      <td width="50%" align="center">
        <b>Bilingual UI &amp; Quick Settings Menu</b><br/>
        <sub>1-click English/Spanish switch, Activity History, Profile Backup &amp; quick tools</sub><br/><br/>
        <a href="docs/screenshots/06-quick-menu.png"><img src="docs/screenshots/06-quick-menu.png" alt="Language & Quick Menu" width="52%" /></a>
      </td>
    </tr>
  </table>
</div>

---

## Key Features

### 1. Multi-Source Updates & Floating Live Queue
- **Rapid System Scan:** Evaluates WinGet, GitHub Releases, and enabled developer sources in seconds.
- **GitHub Release Watcher:** Track any `owner/repo`, auto-detect installed versions from the Windows Registry, and download Windows installers (`.exe`/`.msi`/`.msix`/`.zip`) directly with ETag caching.
- **Opt-In Developer Sources:** Disabled by default for ~2s startup; enable **Python (`pip`)**, **PowerShell Gallery**, **Chocolatey**, and **Scoop** on demand with sub-tabs, grouped headers, and direct upgrades.
- **Floating Progress Queue & Auto-Elevation:** Streams live MB/s progress in a right-side floating panel and automatically retries per-machine MSI `1603` errors elevated with `ALLUSERS=1`.
- **Optional `--include-unknown` Toggle:** Uncover WinGet packages with unknown local versions directly from the top-left menu.

### 2. Storage & Cache Cleaner
- **WinGet Installer Scrubbing:** Automatically detects and purges cached `.exe`, `.msi`, and `.msix` setup packages.
- **Crash Dumps & Temp Files:** Sweeps user `%TEMP%`, Windows Error Reporting dumps (`.dmp`), and setup leftovers.
- **Active Process Shield:** Safely skips files locked by active background processes to avoid system locks or crashes.
- **Visual Disk Telemetry:** Real-time reclaimed byte counters, cleanup animations, and direct "Open Folder" explorer links.

### 3. Package Pinning & Version Freezing
- **Version Lock:** Exclude specific packages from update notifications via native `winget pin`.
- **Preserve Compatibility:** Perfect for enterprise software, specialized plugins, or graphics drivers that require fixed versions.
- **Dedicated Pinned Manager:** Easily inspect and unfreeze pinned software at any time.

### 4. Clean Uninstaller with Platform Shield
- **Deep Orphan Purge:** Analyzes `%ProgramFiles%`, `%AppData%`, `%LocalAppData%`, and the Windows Registry (`HKLM` / `HKCU`).
- **Platform Shield Integration:** Protects **Steam, Epic Games, Ubisoft Connect, EA App, Riot Vanguard, Battle.net, and GOG Galaxy**. Safely uninstall games without risking launcher corruption or collateral damage to your game library.

### 5. GPU Telemetry & Official Driver Suites
- **Adapter Detection:** Automatic hardware recognition for **NVIDIA GeForce**, **AMD Radeon**, and **Intel Arc / Iris** GPUs.
- **Live Hardware Sensors:** Real-time VRAM allocation, GPU core temperatures, display resolution, and power metrics.
- **Official Driver Shortcuts:** Direct access to manufacturer suites (GeForce Experience / NVIDIA App, AMD Software Adrenalin, Intel Graphics Command Center).

### 6. Windows System Restore Points
- **Pre-emptive OS Snapshots:** Create complete Windows System Restore points before installing drivers or removing software.
- **Snapshot Manager:** Review existing restore points, clean older snapshots to reclaim disk space, or launch `rstrui.exe` directly.

---

## Why Wingetix? (Comparison)

| Feature | Wingetix | WinGet CLI | Generic Cleaners (CCleaner, etc.) |
| :--- | :---: | :---: | :---: |
| **User Interface** | Minimalist Architectural Dark UI | Console / PowerShell only | Dated, ad-heavy UI |
| **Official Microsoft Sources** | Yes (100% Verified Catalog) | Yes | No (Proprietary / Unknown mirrors) |
| **Package Catalog** | 12,000+ Packages | 12,000+ Packages | Limited curated catalog |
| **1-Click Bulk Updates** | Yes (Interactive Queue) | Manual `upgrade --all` | Paid / Premium paywall |
| **Platform Shield (Game Protection)** | Built-in | None | None (Risks wiping games) |
| **Storage & Installer Cleaner** | Built-in | None | Aggressive / Deletes valid keys |
| **Package Pinning (Freeze Versions)** | Visual Tab | CLI flag only | None |
| **System Restore Integration** | Native `rstrui.exe` | None | Paid version only |
| **Privacy & Telemetry** | 100% Local (Zero Tracking) | Microsoft Telemetry | Aggressive ad tracking |
| **License & Price** | **100% Free & Open Source (GPLv3)** | Free | Adware / Subscription nag screens |

---

## Security, Trust & Guaranteed Privacy

Wingetix is engineered under a **zero-malware tolerance, full transparency, and local-first** standard:

- **SHA-256 Hash Verification:** Every installer downloaded is verified against official cryptographic hashes before execution.
- **Zero Middlemen:** Binaries are fetched directly from official developer CDNs and Microsoft infrastructure (no repackaged installers).
- **Explicit User Consent:** Nothing updates or deletes silently in the background. Every action requires your explicit confirmation.
- **100% Local Execution & Zero In-App Ads or Telemetry:** The Wingetix desktop application contains **zero advertisements, zero tracking SDKs, and zero telemetry**. *(Note: only the informational documentation website `wingetix.com` displays GDPR-consented web ads to cover domain/hosting costs; the desktop app itself never connects to ad networks).*
- **Safe Recycle Bin Uninstallation:** Residual folders in `%AppData%` / `%LocalAppData%` are sent to the native **Windows Recycle Bin** by default (`SendToRecycleBin`), preventing accidental data loss from heuristic matches.
- **VirusTotal 0/70 Clean & Auditable:** All release binaries pass 70+ antivirus engines on VirusTotal with zero detections and mandatory SHA-256 checksum verification in the built-in Auto-Updater.
- **GNU GPLv3 Open Source:** All source code is completely public and auditable by the community.
- **Code Signing Policy:** Free code signing provided by [SignPath.io](https://signpath.io), certificate by [SignPath Foundation](https://signpath.org). This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it.

---

## Why WinGet-First (With Opt-In Developer Sources)?

A common question from the community is why Wingetix is built **WinGet-first** instead of bundling third-party package managers out of the box:

1. **100% Native Windows 10 & 11 Default Engine:** `winget` is engineered and maintained directly by Microsoft as part of modern Windows. Out of the box, Wingetix never bundles, installs, or forces Chocolatey, Scoop, or extra background runtimes on your PC.
2. **Direct Manufacturer CDNs & GitHub Releases:** WinGet fetches untouched installers directly from official publisher servers (Microsoft, Valve, Mozilla, Google, etc.) verified by **SHA-256 hashes** and SmartScreen, complemented by the built-in **GitHub Release Watcher** for open-source apps published directly on GitHub.
3. **Opt-In Multi-Engine Power (Zero Bloat):** For developers who already have **Python (`pip`)**, **PowerShell Gallery**, **Chocolatey**, or **Scoop** installed on their system, Wingetix lets you opt in per provider under *Developer & Tools → Sources*—keeping startup fast (~2s) and footprint zero for everyone else.

---

## Interface Modules

| Module | Purpose |
| :--- | :--- |
| **Updates Hub** | Scan outdated software, apply filters, and trigger 1-click batch upgrades. |
| **Clean Uninstaller** | Detailed software registry with deep leftover folder and registry key cleaner. |
| **Storage Cleaner** | Scan and purge installer caches, temporary setup files, and crash dumps. |
| **Package Pinning** | Freeze versions and exclude specific packages from update notifications. |
| **GPU Telemetry** | Live Multi-GPU hardware monitor (Dedicated & Integrated selector), thermals, VRAM, and driver suites. |
| **Software Packs** | Create, export, and deploy custom `.wingetix` software bundles in 1 click across PCs. |
| **Restore Points** | Create and manage native Windows System Restore snapshots (`rstrui.exe`). |
| **Auto-Updater** | Seamlessly downloads and applies new official releases from GitHub. |

---

## Download & Installation

### Option 1: Microsoft WinGet (Terminal) — Fastest
```powershell
winget install wingetix
```

### Option 2: Guided Installer (.exe) — Recommended
Download **`Wingetix.Setup.1.2.1.exe`** from [**GitHub Releases**](https://github.com/joselyky/Wingetix/releases/latest) or [**wingetix.com**](https://wingetix.com).
- Guided setup wizard with desktop shortcut creation.
- Automatically configures `winget` in your terminal if absent.
- Full clean uninstallation support from the Windows Control Panel.

### Option 3: Portable Standalone (.exe) — Self-Contained Portable Mode (`.\data\`)
Download **`Wingetix.1.2.1.exe`** for standalone USB/portable execution without installation (stores all settings, packs, registry backups, and profile data inside `.\data\` with no `%APPDATA%` clutter on the host PC).

---

## System Requirements

- **Operating System:** Windows 10 (version 1809+) or Windows 11 (64-bit).
- **WinGet CLI:** Built into modern Windows 10 & 11 *(automatically enabled if absent)*.
- **Permissions:** Standard user privileges for scanning/updates; Administrator elevation (UAC) only when cleaning system-wide registry keys or creating restore points.

---

## Build from Source

### Prerequisites
- [Node.js](https://nodejs.org/) (v18.0.0 or higher recommended)
- [Git](https://git-scm.com/)

### Steps
```bash
# Clone the repository
git clone https://github.com/joselyky/Wingetix.git

# Navigate to directory
cd Wingetix

# Install dependencies
npm install

# Run application in development mode
npm start

# Build production installer & portable binaries
npm run build
```

---

## Contributing

Contributions, bug reports, and feature requests are welcome!
1. Fork the Project.
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`).
3. Commit your Changes (`git commit -m 'feat: Add some AmazingFeature'`).
4. Push to the Branch (`git push origin feature/AmazingFeature`).
5. Open a Pull Request.

---

## License & Brand Protection

This project's source code is licensed under the **GNU General Public License v3.0 (GPLv3)** supplemented by **Section 7 Additional Terms** ([TRADEMARK.md](TRADEMARK.md) & [NOTICE](NOTICE)):

- **Open Source Copyleft (`GPLv3`):** You are free to inspect, run, study, and contribute to the code. Any derivative work must remain open source under the same **GNU GPLv3** license and **preserve prominent attribution** to original author **Jose Antonio Baeza Pineda (`@joselyky`)** ([LICENSE](LICENSE)).
- **Trademark & Anti-Clone Protection (`GPLv3 Section 7`):** Pursuant to Section 7(b)–(e) of the GPLv3, no license is granted to use the **"Wingetix"** name, official logos/icons, `com.wingetix.app` identifier, or `wingetix.com` brand identity in unofficial builds, clones, or third-party redistributions. Any redistributed fork must be distinctly rebranded and clearly marked as unofficial. See [TRADEMARK.md](TRADEMARK.md) for complete terms.
- **Non-Affiliation Notice:** Wingetix is an independent open-source project and is **not affiliated with, endorsed by, or sponsored by Microsoft Corporation**. Windows and WinGet are registered trademarks of Microsoft Corporation.

<div align="center">
  <sub>Developed by <b><a href="https://github.com/joselyky">Jose Antonio Baeza Pineda (@joselyky)</a></b></sub>
</div>
