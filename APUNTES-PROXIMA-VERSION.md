# 📋 Wingetix — Apuntes y Hoja de Ruta (Próxima Versión v1.3.0+)

Documento activo de planificación con las mejoras evolutivas **pendientes para `v1.3.0+`** tras completarse íntegramente el ciclo de correcciones, localización dinámica, drivers GPU oficiales y seguridad de **`v1.2.1`**.

> 🗂️ **Historial de versiones anteriores completadas (`v1.0.0` -> `v1.2.1`):** Archivado y organizado por versión en [docs/VERSION-HISTORY.md](file:///c:/Scripts/Winget%20Manager%20Versions/docs/VERSION-HISTORY.md) y en [docs/version-history/v1.2.1-apuntes-mejoras.md](file:///c:/Scripts/Winget%20Manager%20Versions/docs/version-history/v1.2.1-apuntes-mejoras.md).

---

## 📦 1. ARQUITECTURA PRINCIPAL `v1.3.0`: Expansión Modular de Fuentes y GitHub Release Watcher (GitHub Issue #3)
* **Estado:** 📝 **ANALIZADO AL 100% — PLANIFICADO PARA `v1.3.0`**
* **Referencia:** GitHub Issue [#3](https://github.com/joselyky/Wingetix/issues/3) abierto por `@Rhygaer`:
  > **Title:** *Feature Request : Expand intallation sources*
  > *"- expand sources for app updates (Winget, Cholotary, Pip, powershell, local, system and drivers, etc).*
  > *- It would also be amazing to track new watched releases from github that are already installed?"*

### ⚖️ Diseño en 3 Fases Modulares (Sin Sacrificar el Arranque de ~2 Segundos)

#### Fase A — Mejoras Nativas 100% WinGet + Windows (Impacto inmediato y cero peso extra)
1. **Unificar Apps MSIX / Microsoft Store y Portables WinGet en Desinstalador y Packs (`scripts/list-installed.ps1` + `main.js`):**
   - Añadir lectura rápida de `Get-AppxPackage` (filtrando `IsFramework -eq $false`, `NonRemovable -eq $false` y `SignatureKind -ne 'System'`) y cruce con `winget list` para paquetes portables/ZIP (`ffmpeg`, `yt-dlp`, `ripgrep`, `jq`, `adb`).
   - Mostrar badge de origen limpio en cada fila (`Win32`, `MS Store`, `Portable`) y desinstalar apps MSIX limpiamente con `Remove-AppxPackage` / `winget uninstall`.
2. **Toggle opcional *"Include apps with unknown version (`--include-unknown`)"* en Ajustes / Updates:**
   - Permite descubrir actualizaciones adicionales de WinGet cuya versión aparece como `Unknown` sin ensuciar la vista por defecto.

#### Fase B — *"GitHub Release Watcher"* (Seguimiento de Apps Instaladas desde GitHub Releases) ⭐ *Diferenciador Único*
- **Almacenamiento (100% compatible con Modo Portable `.\data\`):** Archivo `watched_github.json` guardando `{ repo: "owner/repo", installedVersion, assetFilter, installPath, pinned }`.
- **Backend (`main.js`):** Cliente HTTPS de GitHub API (`api.github.com/repos/<owner>/<repo>/releases/latest` con caché ETag para respetar el rate-limit y soporte opcional de token personal).
- **UI (`Updates` / Modal *GitHub Watcher*):**
  - Botón **"+ Track GitHub Repo"** donde el usuario pega una URL de GitHub (ej. *DLSS Swapper, OptiScaler, emuladores, utilidades portables*), elige qué asset `.exe`/`.msi`/`.zip` seguir y recibe avisos en **Updates** con badge `GitHub`, notas de versión y descarga directa verificada.

#### Fase C — Proveedores Externos Opt-In para Desarrolladores (*Multi-Engine Providers*)
Solo si el usuario los activa explícitamente en un panel **Settings → Package Sources (Opt-In)** (desactivados por defecto):
1. **PowerShell Gallery (`PSResourceGet` / `PowerShellGet`)**
2. **Python `pip` (Global / `pipx`)** — nunca entornos `.venv` de proyectos.
3. **Chocolatey (`choco outdated -r`)** y **Scoop (`scoop status`)** si ya existen en `PATH`.
- Requiere clave compuesta `${provider}:${id}` en cola de descargas, `pinned_packages.json` y formato `.wingetix` v2.

---

## 🔐 2. MEDIO PLAZO: Firma Digital Authenticode Open Source (SignPath Foundation)
* Solicitar certificado Authenticode gratuito para proyectos Open Source mediante [**SignPath Foundation**](https://about.signpath.io/product/open-source) conectado al workflow reproducible `.github/workflows/release.yml` (ya incluido desde `v1.2.1`) para eliminar por completo los avisos iniciales de Windows SmartScreen en nuevas versiones.
