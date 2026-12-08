# 📋 Wingetix — Apuntes y Hoja de Ruta (Próxima Versión v1.3.0+)

Documento activo de planificación con las mejoras evolutivas y correcciones de **`v1.3.0`** (carpeta local de desarrollo `wingetix 1.3.0/`, **sin publicar todavía**).

> 🗂️ **Historial de versiones anteriores completadas (`v1.0.0` -> `v1.2.1`):** Archivado y organizado por versión en [docs/VERSION-HISTORY.md](file:///c:/Scripts/Winget%20Manager%20Versions/docs/VERSION-HISTORY.md) y en [docs/version-history/v1.2.1-apuntes-mejoras.md](file:///c:/Scripts/Winget%20Manager%20Versions/docs/version-history/v1.2.1-apuntes-mejoras.md).

---

## ✅ 0. YA CORREGIDO EN `v1.3.0` (En desarrollo local)
* **Detección automática de GPU en *Graphics & Control* (`renderer.js`):**
  - Corregido el bug por el cual, al entrar en la pestaña **Graphics & Control** después de que el chequeo silencioso en segundo plano (`checkBackgroundGpuDriverStatus`) hubiera cargado los datos de la GPU, `gpuDataLoaded` ya estaba en `true` pero nunca se había renderizado la tarjeta, dejando el spinner de carga bloqueado hasta pulsar manualmente *Refresh Status*.
  - Ahora `switchView('gpu')` renderiza inmediatamente si los datos ya están en memoria, evita escaneos duplicados con `gpuDetectInProgress` y muestra la tarjeta al instante en cuanto termina `getGpuInfo()` (tanto en carga en segundo plano como en carga manual).
* **Limpieza de pestaña *Games* en Updates (`index.html` + `renderer.js`):**
  - Eliminada la pestaña **Games** del apartado **Updates** (ya que WinGet gestiona apps y launchers, no parches DRM de juegos). Los launchers/servicios gaming actualizables vía WinGet pasan limpiamente a **Everyday Apps**, mientras que **Uninstaller → Games** se mantiene intacto para desinstalar juegos.
* **Auto-elevación UAC y soporte `ALLUSERS=1` para instaladores MSI (`main.js`):**
  - Corregido el fallo `1603` / `0x8a150049` al actualizar aplicaciones MSI instaladas para todos los usuarios (como *EffectCraft*, *FilmCraft*, *PhotoCraft* o servicios de sistema como *Epic Online Services*).
  - Wingetix ahora inspecciona el log de diagnóstico de WinGet (UTF-8 / UTF-16LE), detecta si el instalador exige `ALLUSERS=1` o privilegios de administrador y relanza automáticamente `winget upgrade` elevado (con `--custom ALLUSERS=1` cuando corresponde).
* **Protección de *Epic Online Services* en `isSystemPackage` (`renderer.js`):**
  - Añadido `Epic Online Services` (`EpicGames.EpicOnlineServices`) al filtro de servicios/runtimes protegidos en *Updates*, evitando que WinGet descargue el SDK de 720 MB y lance el aviso de desinstalación (ya lo actualiza automáticamente *Epic Games Launcher*).
* **Nueva identidad visual y ventana más amplia (`main.js` + iconos):**
  - Reemplazado el icono por defecto de Electron por el **nuevo logo 100% original de Wingetix** (W simétrica con alas facetadas en azul/cian sobre fondo transparente) en `logo.png`, `icon.png` e `icon.ico` multiresolución (`256` a `16` px).
  - Aumentada la resolución inicial por defecto de la ventana de `1280×800` a `1480×900` (centrada y adaptada al `92%` del área útil de pantalla).
  - Rediseño visual minimalista (estilo Linear / Raycast) en `styles.css`: fondo grafito `#08090a`, bordes `1px`, sin brillos/nebulosas de fondo, botones sobrios (blanco principal + azul eléctrico + secundarios hairline) y tablas/tarjetas limpias unificadas con `wingetix.com`.
* **Panel lateral derecho de Cola de Selección en *Updates* y *Uninstaller* (`index.html` + `styles.css` + `renderer.js`):**
  - Al marcar 1 o más aplicaciones en **Updates** o **Uninstaller**, se abre automáticamente un panel lateral derecho con la cola de aplicaciones marcadas (icono real, versión/tamaño, botón individual `×` para quitar cada app, botón `Clear` / `Limpiar`, tamaño estimado y botón directo para lanzar la actualización o desinstalación). Al desmarcar todo, el panel se oculta automáticamente.

---

## 📦 1. ARQUITECTURA PRINCIPAL `v1.3.0`: Expansión Modular de Fuentes y GitHub Release Watcher (GitHub Issue #3)
* **Estado:** 📝 **ANALIZADO AL 100% — PLANIFICADO PARA `v1.3.0`**
* **Referencia:** GitHub Issue [#3](https://github.com/joselyky/Wingetix/issues/3) abierto por `@Rhygaer`:
  > **Title:** *Feature Request : Expand intallation sources*
  > *"- expand sources for app updates (Winget, Cholotary, Pip, powershell, local, system and drivers, etc).*
  > *- It would also be amazing to track new watched releases from github that are already installed?"*

### ⚖️ Diseño en 3 Fases Modulares (Sin Sacrificar el Arranque de ~2 Segundos)

#### ✅ Fase A — Mejoras Nativas 100% WinGet + Windows (COMPLETADA en `v1.3.0`)
1. **Unificar Apps MSIX / Microsoft Store y Portables WinGet en Desinstalador (`scripts/list-installed.ps1` + `main.js` + `renderer.js`):**
   - ✅ Lectura rápida de `Get-AppxPackage` (filtrando frameworks, paquetes no removibles y componentes internos de sistema) y detección de paquetes portables de WinGet.
   - ✅ Badges minimalistas `MS Store` y `Portable` en cada fila de **Uninstaller**, y desinstalación nativa limpia vía `Remove-AppxPackage` para apps MSIX.
2. **Toggle opcional *"Include Unknown Versions (`--include-unknown`)"* en el menú superior de Wingetix (`index.html` + `main.js` + `renderer.js`):**
   - ✅ Guardado automáticamente en `settings.json` (100% compatible con Modo Portable) y re-escaneo inmediato al activarlo o desactivarlo.

#### ✅ Fase B — *"GitHub Release Watcher"* (COMPLETADA en `v1.3.0`) ⭐ *Diferenciador Único*
- ✅ **Almacenamiento (100% compatible con Modo Portable `.\data\`):** `watched_github.json` en `activeDataDir` con `{ repo, name, installedVersion, latestVersion, assetName, assetUrl, assetSizeMb, releaseUrl, etag }`.
- ✅ **Backend (`main.js` + `preload.js`):** Cliente HTTPS de GitHub API (`releases/latest`) con caché condicional **ETag** (`304 Not Modified`), selección automática del mejor instalador Windows (`.exe`/`.msi`/`.msix`/`.zip`) y descarga directa con progreso en MB/s integrado en la cola lateral derecha de **Updates**.
- ✅ **UI (`Updates` → botón `+ GitHub` + Modal minimalista):** Pega cualquier URL o `owner/repo` de GitHub, gestiona tus repos seguidos y actualiza con un clic junto a los paquetes de WinGet (badge `GitHub`).

#### ✅ Fase C — Proveedores Externos Opt-In para Desarrolladores (*Multi-Engine Providers*) (COMPLETADA en `v1.3.0`)
Solo si el usuario los activa explícitamente desde **Menú superior → Developer Sources** o desde la pestaña **Developer & Tools → Sources** (todos desactivados por defecto para mantener el arranque instantáneo):
1. ✅ **Python `pip`** (`pip list --outdated --format=json` — solo paquetes globales, excluye entornos `.venv`).
2. ✅ **PowerShell Gallery** (`Get-InstalledModule` / `Find-Module` / `Update-Module`).
3. ✅ **Chocolatey (`choco outdated -r`)** y **Scoop (`scoop status`)** con detección automática de disponibilidad en `PATH`.
- ✅ Clave compuesta `${provider}:${id}` integrada en la cola lateral derecha de actualizaciones, en `pinned_packages.json` (Pin/Unpin instantáneo) y en `settings.json` (100% compatible con Modo Portable), con badges `pip`, `PSGallery`, `Choco` y `Scoop`.

---

## 🔐 2. MEDIO PLAZO: Firma Digital Authenticode Open Source (SignPath Foundation)
* Solicitar certificado Authenticode gratuito para proyectos Open Source mediante [**SignPath Foundation**](https://about.signpath.io/product/open-source) conectado al workflow reproducible `.github/workflows/release.yml` (ya incluido desde `v1.2.1`) para eliminar por completo los avisos iniciales de Windows SmartScreen en nuevas versiones.
