# scan-background-apps.ps1 — Safe Background User Apps Detector for Wingetix
# Detects user-installed applications running with NO visible (non-cloaked) window.
# Strictly excludes Windows OS internals, drivers, antivirus, and Wingetix itself.
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$ErrorActionPreference = 'SilentlyContinue'

Add-Type -AssemblyName System.Drawing

Add-Type @"
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

public static class WingetixWindowScanner {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern int GetWindowTextLength(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

    [DllImport("dwmapi.dll")]
    public static extern int DwmGetWindowAttribute(IntPtr hwnd, int dwAttribute, out int pvAttribute, int cbAttribute);

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT {
        public int Left;
        public int Top;
        public int Right;
        public int Bottom;
    }

    public static HashSet<int> GetVisibleWindowPids() {
        var pids = new HashSet<int>();
        EnumWindows((hWnd, lParam) => {
            if (!IsWindowVisible(hWnd)) return true;
            if (GetWindowTextLength(hWnd) <= 0) return true;

            // Check DWMWA_CLOAKED (14) — catches hidden UWP/Store apps like WhatsApp
            int cloaked = 0;
            try {
                if (DwmGetWindowAttribute(hWnd, 14, out cloaked, sizeof(int)) == 0 && cloaked != 0) {
                    return true;
                }
            } catch {}

            RECT r;
            if (GetWindowRect(hWnd, out r)) {
                int w = r.Right - r.Left;
                int h = r.Bottom - r.Top;
                if (w < 60 || h < 40) return true;
            }

            uint pid = 0;
            GetWindowThreadProcessId(hWnd, out pid);
            if (pid > 0) pids.Add((int)pid);
            return true;
        }, IntPtr.Zero);
        return pids;
    }
}
"@

# 1. Collect PIDs with genuinely visible windows
$visiblePids = [WingetixWindowScanner]::GetVisibleWindowPids()

# 2. Collect Startup entries (HKCU Run + User Startup folder) to flag auto-start apps
$startupEntries = @()
try {
    $hkcuRun = Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -ErrorAction SilentlyContinue
    if ($hkcuRun) {
        foreach ($prop in $hkcuRun.PSObject.Properties) {
            if ($prop.Name -notin @('PSPath','PSParentPath','PSChildName','PSDrive','PSProvider')) {
                $startupEntries += [PSCustomObject]@{
                    Name = $prop.Name
                    Value = [string]$prop.Value
                    Scope = 'hkcu_run'
                }
            }
        }
    }
} catch {}

try {
    $startupDir = [Environment]::GetFolderPath('Startup')
    if ($startupDir -and (Test-Path $startupDir)) {
        Get-ChildItem -Path $startupDir -File -ErrorAction SilentlyContinue | ForEach-Object {
            $startupEntries += [PSCustomObject]@{
                Name = $_.BaseName
                Value = $_.FullName
                Scope = 'startup_folder'
            }
        }
    }
} catch {}

# 3. Strict exclusion list (OS, drivers, security, shells, Wingetix itself)
$excludedProcessNames = @(
    'explorer','dwm','csrss','winlogon','wininit','services','lsass','smss','svchost','sihost',
    'taskhostw','ctfmon','fontdrvhost','runtimebroker','applicationframehost','dllhost','conhost',
    'searchhost','searchindexer','startmenuexperiencehost','shellexperiencehost','textinputhost',
    'lockapp','widgets','widgetservice','phoneexperiencehost','smartscreen','securityhealthsystray',
    'securityhealthservice','msmpeng','nissrv','mpdefendercoreservice','audiodg','spoolsv',
    'nvcontainer','nvdisplay.container','nvidia web helper','nvtelemetrycontainer','nvsphelper64',
    'nvidia share','nvidia overlay','amdrsserv','radeonsoftware','amddvr','igfxem','igfxtray',
    'oneapp.igcc.winservice','rtkauduservice64','ravbg64','nahimicservice','realtek','asus',
    'armourycrate','icue','lghub_agent','razercentralservice','synapse','vgc','vgtray',
    'powershell','pwsh','cmd','windowsterminal','openconsole','winget','electron','wingetix',
    'crashpad_handler','werfault','wermgr','msiexec','tiworker','trustedinstaller','wuauclt',
    'musnotification','compattelrunner','gamebar','gamebarftserver','xboxpcappft','crossdeviceresume',
    'msedgewebview2','webviewhost','backgroundtaskhost','systemsettings','systemsettingsbroker',
    'useroobebroker','cloudexperiencehost','accountscontrolhost','credentialuibroker',
    'gameinputsvc','gameinputredistservice','winrtutil64','winrtutil32','agy','antigravity',
    'language_server_windows_x64','node','git'
)

$excludedPathRegex = '(?i)^([a-z]:\\windows\\|.*\\ProgramData\\Microsoft\\Windows Defender\\|.*\\Microsoft GameInput\\|.*\\WindowsApps\\Microsoft\.(Windows|UI|VCLibs|NET|DesktopAppInstaller|SecHealthUI|StorePurchaseApp|WindowsStore|XboxGamingOverlay|GamingApp|YourPhone|ScreenSketch|Winget|AAD|BioEnrollment|LockApp|BingWeather|GetHelp|Getstarted))'
$excludedVendorRegex = '(?i)(NVIDIA Corporation|Advanced Micro Devices|AMD|Intel Corporation|Realtek|Microsoft Windows|Microsoft® Windows®|Windows \(R\) Win 7 DDK|Windows Defender|Malwarebytes|Bitdefender|Kaspersky|ESET|Avast|AVG|Norton|CrowdStrike)'

# 4. Scan processes (including user-app background services like Claude CoworkVMService / OpenVPN)
$serviceByPid = @{}
try {
    Get-CimInstance Win32_Service -Filter "State='Running'" -ErrorAction SilentlyContinue | ForEach-Object {
        if ($_.ProcessId -gt 4 -and $_.PathName) {
            $rawPath = $_.PathName.Trim()
            $exeOnly = ''
            if ($rawPath.StartsWith('"')) {
                $endQ = $rawPath.IndexOf('"', 1)
                if ($endQ -gt 1) { $exeOnly = $rawPath.Substring(1, $endQ - 1) }
            } else {
                $exeIdx = $rawPath.ToLower().IndexOf('.exe')
                if ($exeIdx -gt 0) { $exeOnly = $rawPath.Substring(0, $exeIdx + 4) }
                else { $exeOnly = ($rawPath -split ' ')[0] }
            }
            if ($exeOnly) {
                $serviceByPid[[int]$_.ProcessId] = [PSCustomObject]@{
                    ServiceName = [string]$_.Name
                    DisplayName = [string]$_.DisplayName
                    ExePath = $exeOnly
                    StartMode = [string]$_.StartMode
                }
            }
        }
    }
} catch {}

$allProcs = Get-Process | Where-Object { $_.Id -gt 4 -and ($_.Path -or $serviceByPid.ContainsKey($_.Id)) }

# Build set of app group keys that currently HAVE a visible window
function Get-ProcExePath($proc) {
    if ($proc.Path) { return $proc.Path }
    if ($serviceByPid.ContainsKey($proc.Id)) { return $serviceByPid[$proc.Id].ExePath }
    return $null
}

function Get-AppGroupKey($proc) {
    $p = Get-ProcExePath $proc
    if (-not $p) { return $proc.ProcessName.ToLower() }
    # For WindowsApps (MSIX/Store like WhatsApp), group by package folder under WindowsApps
    if ($p -match '(?i)^(.+\\WindowsApps\\[^\\]+)\\') {
        return $Matches[1].ToLower()
    }
    # For Squirrel/Electron apps under AppData\Local\<App>\app-x.y.z\..., group by <App>
    if ($p -match '(?i)^(.+\\AppData\\Local\\[^\\]+)\\') {
        return $Matches[1].ToLower()
    }
    # For Program Files / Program Files (x86), group by top-level app folder (merges bin\64bit + plugins)
    if ($p -match '(?i)^([a-z]:\\Program Files(?: \(x86\))?\\[^\\]+)\\') {
        return $Matches[1].ToLower()
    }
    # Otherwise group by parent folder
    try {
        $dir = [System.IO.Path]::GetDirectoryName($p)
        if ($dir) { return $dir.ToLower() }
    } catch {}
    return $p.ToLower()
}

$visibleGroupKeys = New-Object 'System.Collections.Generic.HashSet[string]'
foreach ($proc in $allProcs) {
    if ($visiblePids.Contains($proc.Id)) {
        $gk = Get-AppGroupKey $proc
        if ($gk) { [void]$visibleGroupKeys.Add($gk) }
    }
}

# Also exclude Wingetix's own folder
$selfDir = (Split-Path -Parent $PSScriptRoot).ToLower()

$groups = @{}

foreach ($proc in $allProcs) {
    $pName = $proc.ProcessName.ToLower()
    $pPath = Get-ProcExePath $proc
    if (-not $pPath) { continue }

    $svcInfo = $null
    if ($serviceByPid.ContainsKey($proc.Id)) { $svcInfo = $serviceByPid[$proc.Id] }

    # Never include Wingetix itself
    if ($pPath.ToLower().StartsWith($selfDir)) { continue }

    # Exclude OS & driver paths
    if ($pPath -match $excludedPathRegex) { continue }
    if ($excludedProcessNames -contains $pName) { continue }
    if ($pPath -match '(?i)\\(NVIDIA Corporation|AMD|Intel|Realtek|Logitech\\LogiOptions|Microsoft\\Edge|Windows Defender)\\') { continue }

    # Only include user-space / installed apps (Program Files, AppData, WindowsApps, or custom app dirs — not C:\Windows)
    $gk = Get-AppGroupKey $proc
    if (-not $gk) { continue }

    # If ANY process in this app group currently has a visible window, it's actively open -> skip!
    if ($visibleGroupKeys.Contains($gk)) { continue }

    $company = ''
    $product = ''
    $fileDesc = ''
    try {
        $vi = $proc.MainModule.FileVersionInfo
        if ($vi) {
            $company = [string]$vi.CompanyName
            $product = [string]$vi.ProductName
            $fileDesc = [string]$vi.FileDescription
        }
    } catch {}
    if (-not $product -and (Test-Path $pPath)) {
        try {
            $vi2 = [System.Diagnostics.FileVersionInfo]::GetVersionInfo($pPath)
            if ($vi2) {
                if (-not $company) { $company = [string]$vi2.CompanyName }
                if (-not $product) { $product = [string]$vi2.ProductName }
                if (-not $fileDesc) { $fileDesc = [string]$vi2.FileDescription }
            }
        } catch {}
    }

    if ($company -and ($company -match $excludedVendorRegex)) { continue }
    if ($product -and ($product -match '(?i)(Windows.*Operating System|GameInput|Windows Subsystem)')) { continue }

    if (-not $groups.ContainsKey($gk)) {
        # Derive clean display name
        $displayName = ''
        if ($svcInfo -and $svcInfo.DisplayName -and $svcInfo.DisplayName.Length -ge 2) {
            $displayName = $svcInfo.DisplayName.Trim()
        }
        if (-not $displayName) { $displayName = $product.Trim() }
        if (-not $displayName -or $displayName -match '(?i)^(electron|host|helper|update|launcher)$') {
            $displayName = $fileDesc.Trim()
        }
        if (-not $displayName) {
            $displayName = $proc.ProcessName
        }
        # Clean common technical suffixes (.Root, CrashHandler, Services)
        $displayName = $displayName -replace '\.Root$', ''
        if ($displayName -match '(?i)^RiotClient') { $displayName = 'Riot Client' }
        if ($displayName -match '(?i)^OpenVPN') { $displayName = 'OpenVPN Connect' }
        # Clean WindowsApps folder name fallback if generic
        if ($pPath -match '(?i)\\WindowsApps\\([^_\\]+)_' -and ($displayName.Length -lt 3)) {
            $displayName = $Matches[1]
        }

        $groups[$gk] = [PSCustomObject]@{
            GroupKey = $gk
            Name = $displayName
            Company = $company.Trim()
            ExePath = $pPath
            Pids = New-Object System.Collections.Generic.List[int]
            ProcessNames = New-Object 'System.Collections.Generic.HashSet[string]'
            ServiceNames = New-Object 'System.Collections.Generic.HashSet[string]'
            AutoServiceNames = New-Object 'System.Collections.Generic.HashSet[string]'
            RamBytes = [int64]0
        }
    }

    $g = $groups[$gk]
    $g.Pids.Add($proc.Id)
    [void]$g.ProcessNames.Add($proc.ProcessName)
    if ($svcInfo -and $svcInfo.ServiceName) {
        [void]$g.ServiceNames.Add($svcInfo.ServiceName)
        # Only mark non-MSIX Win32 services as configurable Auto-Start; WindowsApps packaged services lock SERVICE_CHANGE_CONFIG to TrustedInstaller
        if ($svcInfo.StartMode -eq 'Auto' -and ($pPath -notmatch '(?i)\\WindowsApps\\')) {
            [void]$g.AutoServiceNames.Add($svcInfo.ServiceName)
        }
    }
    $g.RamBytes += [int64]$proc.WorkingSet64

    # Prefer the main exe (largest RAM or matching product name) for icon extraction
    if ($proc.WorkingSet64 -gt 0 -and ($g.ExePath -match '(?i)(helper|crashpad|updater|renderer|gpu)')) {
        if ($pPath -notmatch '(?i)(helper|crashpad|updater|renderer|gpu)') {
            $g.ExePath = $pPath
        }
    }
}

function Convert-BitmapToBase64($bmp) {
    try {
        $resized = New-Object System.Drawing.Bitmap(32, 32)
        $gfx = [System.Drawing.Graphics]::FromImage($resized)
        $gfx.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $gfx.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $gfx.DrawImage($bmp, 0, 0, 32, 32)
        $gfx.Dispose()
        $ms = New-Object System.IO.MemoryStream
        $resized.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $b64 = [Convert]::ToBase64String($ms.ToArray())
        $ms.Dispose()
        $resized.Dispose()
        return "data:image/png;base64,$b64"
    } catch {
        return ''
    }
}

function Get-BestAppIconBase64($exePath, $groupKey) {
    # 1. For MSIX / WindowsApps packages (WhatsApp, Claude, etc.), prefer real PNG logo assets
    if ($exePath -match '(?i)^(.+\\WindowsApps\\[^\\]+)\\') {
        $pkgRoot = $Matches[1]
        if (Test-Path $pkgRoot) {
            try {
                $pngs = Get-ChildItem -Path $pkgRoot -Include '*.png','*.ico' -Recurse -Depth 3 -ErrorAction SilentlyContinue |
                        Where-Object { $_.Length -gt 500 -and $_.Length -lt 512000 -and $_.Name -notmatch '(?i)(splash|wide|tile|badge|contrast|white)' }
                $pick = $pngs | Where-Object { $_.Name -match '(?i)unplated.*targetsize-(48|64|32|256)' } | Select-Object -First 1
                if (-not $pick) { $pick = $pngs | Where-Object { $_.Name -match '(?i)(Square44x44Logo|AppList|StoreLogo).*\.png$' } | Sort-Object Length -Descending | Select-Object -First 1 }
                if (-not $pick) { $pick = $pngs | Where-Object { $_.Extension -eq '.ico' } | Select-Object -First 1 }
                if (-not $pick) { $pick = $pngs | Where-Object { $_.Name -match '(?i)(logo|icon|app)' } | Sort-Object Length -Descending | Select-Object -First 1 }
                if ($pick) {
                    if ($pick.Extension -eq '.ico') {
                        $ico = New-Object System.Drawing.Icon($pick.FullName)
                        $bmp = $ico.ToBitmap()
                        $res = Convert-BitmapToBase64 $bmp
                        $bmp.Dispose(); $ico.Dispose()
                        if ($res) { return $res }
                    } else {
                        $img = [System.Drawing.Image]::FromFile($pick.FullName)
                        $res = Convert-BitmapToBase64 $img
                        $img.Dispose()
                        if ($res) { return $res }
                    }
                }
            } catch {}
        }
    }

    # 2. If the running exe is a headless service/helper/agent/crashhandler, look for the main GUI .exe in the same app folder
    $candidateExe = $exePath
    if ($exePath -match '(?i)(crashhandler|services|service|agent|helper|updater|svc|daemon|tray|browser-page)\.exe$') {
        $searchDir = [System.IO.Path]::GetDirectoryName($exePath)
        if ($groupKey -and (Test-Path $groupKey)) { $searchDir = $groupKey }
        if ($searchDir -and (Test-Path $searchDir)) {
            try {
                $mainExe = Get-ChildItem -Path $searchDir -Filter '*.exe' -Recurse -Depth 2 -ErrorAction SilentlyContinue |
                           Where-Object { $_.Name -notmatch '(?i)(unins|crash|helper|agent|service|updater|svc|setup|install|elevate|node|ffmpeg)' } |
                           Sort-Object Length -Descending | Select-Object -First 1
                if ($mainExe) { $candidateExe = $mainExe.FullName }
            } catch {}
        }
    }

    # 3. Extract icon from candidate .exe
    if (-not $candidateExe -or -not (Test-Path $candidateExe)) { return '' }
    try {
        $ico = [System.Drawing.Icon]::ExtractAssociatedIcon($candidateExe)
        if (-not $ico) { return '' }
        $bmp = $ico.ToBitmap()
        $res = Convert-BitmapToBase64 $bmp
        $bmp.Dispose(); $ico.Dispose()
        return $res
    } catch {
        return ''
    }
}

$results = @()
foreach ($g in $groups.Values) {
    # Ignore sub-1MB transient stubs while keeping suspended/efficiency-mode apps (e.g. Claude at ~4.8 MB)
    if ($g.RamBytes -lt 1048576) { continue }

    # Check if this app matches any user Startup entry
    $hasStartup = $false
    $startupName = ''
    $startupScope = ''
    $exeLeaf = [System.IO.Path]::GetFileNameWithoutExtension($g.ExePath).ToLower()
    foreach ($se in $startupEntries) {
        $valLow = $se.Value.ToLower()
        $nameLow = $se.Name.ToLower()
        if ($exeLeaf.Length -ge 4 -and ($valLow.Contains("$exeLeaf.exe") -or $valLow.Contains("\$exeLeaf") -or $nameLow.Contains($exeLeaf))) {
            $hasStartup = $true
            $startupName = $se.Name
            $startupScope = $se.Scope
            break
        }
    }

    if (-not $hasStartup -and $g.AutoServiceNames.Count -gt 0) {
        $hasStartup = $true
        $startupName = (@($g.AutoServiceNames) -join ',')
        $startupScope = 'windows_service_auto'
    }

    # For ANY MSIX / Store app (Claude, WhatsApp, Spotify, Telegram, etc.), check Windows 11 BackgroundAccessApplications permission
    if (-not $hasStartup -and $g.ExePath -match '(?i)\\WindowsApps\\(.+?)_\d+\.\d+[^\\]*__([^\\]+)\\') {
        $pfn = "$($Matches[1])_$($Matches[2])"
        $bgRegPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications\$pfn"
        $isDisabled = $false
        try {
            if (Test-Path $bgRegPath) {
                $pVal = Get-ItemProperty -Path $bgRegPath -ErrorAction SilentlyContinue
                if ($pVal -and ($pVal.Disabled -eq 1 -or $pVal.DisabledByUser -eq 1)) {
                    $isDisabled = $true
                }
            }
        } catch {}
        if (-not $isDisabled) {
            $hasStartup = $true
            $startupName = $pfn
            $startupScope = 'msix_background'
        }
    }

    $results += [PSCustomObject]@{
        id = $g.GroupKey
        name = $g.Name
        company = $g.Company
        exePath = $g.ExePath
        pids = @($g.Pids)
        processNames = @($g.ProcessNames)
        serviceNames = @($g.ServiceNames)
        processCount = $g.Pids.Count
        ramBytes = $g.RamBytes
        iconBase64 = (Get-BestAppIconBase64 $g.ExePath $g.GroupKey)
        hasStartup = $hasStartup
        startupName = $startupName
        startupScope = $startupScope
    }
}

$sorted = @($results | Sort-Object -Property ramBytes -Descending)
if ($sorted.Count -eq 0) {
    Write-Output "[]"
} else {
    ConvertTo-Json -InputObject $sorted -Depth 4 -Compress
}
