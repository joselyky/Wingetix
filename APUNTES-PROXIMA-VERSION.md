# 📋 Wingetix — Apuntes y Hoja de Ruta (Próxima Versión v1.2.1 / v1.3.0)

Documento activo de planificación con las mejoras y correcciones **pendientes de implementar** en la próxima versión de **Wingetix**.

> 🗂️ **Historial de versiones anteriores completadas (`v1.0.0` -> `v1.2.0`):** Archivado y organizado por versión en [docs/VERSION-HISTORY.md](file:///c:/Scripts/Winget%20Manager%20Versions/docs/VERSION-HISTORY.md) y en la carpeta [`docs/version-history/`](file:///c:/Scripts/Winget%20Manager%20Versions/docs/version-history/).

---

## 🌐 1. PRIORIDAD ALTA: Localización 100% Dinámica en Tiempo de Ejecución (GitHub Issue #1 — "Language not complete")
* **Estado:** 📝 **ANALIZADO AL 100% — PENDIENTE DE IMPLEMENTACIÓN**
* **Referencia:** GitHub Issue [#1](https://github.com/joselyky/Wingetix/issues/1) reportado por `@iTzSnicholls` (*22/11/2026*):
  > *"Was keen to test your tool out and as selecting English it all looked promising but as i clicked Update selected i noticed all the Update messages at the bottom were in Spanish not as the selected English. But everything at the top was still in English, currently running latest version at time of raising this 1.1.1"*

---

### 🔍 1.1 Diagnóstico Técnico: ¿Por qué salían textos en español teniendo *English* seleccionado?
En `v1.2.0` se completó la auditoría de las **460 claves estáticas** de `i18n.js` (menús, cabeceras, tarjetas y botones con `data-i18n`), por lo que toda la parte superior de la interfaz se muestra perfectamente en inglés. Sin embargo, el **flujo dinámico en tiempo real** (cajón inferior de la cola de descargas, barra de estado inferior, eventos IPC emitidos desde `main.js`, diálogos nativos y algunos modales dinámicos) todavía interpola cadenas directamente en español o envía textos desde `main.js` sin leer el idioma activo del usuario.

---

### 🗺️ 1.2 Mapa Completo de Archivos y Módulos Afectados en Toda la Aplicación

#### A) Cajón Inferior de Cola de Descargas y Barra de Estado (`renderer.js` — Fallo exacto de la captura del Issue #1)
1. **Inicialización de la Cola (`initQueueUI`, líneas 600–689):**
   - `statusQueueLabel`: `"Cola: 0/${items.length}"` -> usar `i18n.t('queue_status_counter', { done, total })` (`Queue: 0/X`).
   - `queueSummaryText`: `"0 de ${items.length} completados"` -> `0 of X completed`.
   - Versión destino por defecto: `item.available || 'nueva'` -> `'latest' / 'new'`.
   - Badge inicial de cada tarjeta (línea 640): `"En cola"` -> `Queued`.
   - Toasts de acciones rápidas en tarjetas (líneas 674–685): `"Solicitando autorización de Administrador para..."`, `"Cerrando procesos de..."`, `"Reintentando actualización de..."`.
2. **Actualización en Vivo de Tarjetas y Barra Inferior (`updateQueueUI`, líneas 691–860):**
   - Tamaño total calculándose (línea 715): `'Calculando...'` -> `Calculating...`.
   - Estado `starting` (líneas 721–723): `'Conectando...'`, `'Iniciando descarga...'`.
   - Estado `downloading` (líneas 730–740): Badge `'Descargando'` y `setStatusBar('Descargando: ${pName}', '${downloadedMB} MB de ${totalMbText}...')` *(al llevar variables interpoladas, no coincidía con el diccionario estático `statusDict` de `getTranslatedStatusText` y se quedaba en español en la barra inferior)*.
   - Estado `installing` (líneas 746–758): `'Instalando...'`, `'Descarga completada (...) • Ejecutando instalador'`, `'Paso 2/2: Instalando'`, `setStatusBar('Instalando: ...', 'Ejecutando instalador oficial de Windows')`.
   - Estado `completed` (líneas 774–783): `'Completado ✔'`, `'(Descargado)'`, `'Listo'`, `'Completado con éxito'`.
   - Estados de error / cancelación y botones de recuperación (líneas 789–858):
     - Badges: `'Cancelado ⏹'`, `'Requiere Admin 🛡'`, `'App en uso ⚠'`, `'Detenido'`.
     - Botones dinámicos (respetando la **regla estricta de cero emojis en botones**): `'Reintentar'`, `'Instalar como Administrador'`, `'Cerrar app y Reintentar'`, `'Probar como Administrador'`.
3. **Funciones Auxiliares de Progreso y Confirmación Masiva (`renderer.js`, líneas 509–565, 1318–1486, 2380–2543):**
   - `showCancelButton`: `'Cancelar Desinstalación'` / `'Cancelar Actualización'`.
   - `setupProgressTracking` / `updateProgress` / `hideProgress`: `'0 de ${total} paquetes'`, `'Procesando actualizaciones...'`, `'Todas las tareas han finalizado'`.
   - `handleUpgradeAll` (línea 1455): Modal de advertencia al pulsar *Update All* (`"Vas a actualizar todas las aplicaciones y juegos detectados..."`) hardcoded en español.
   - `getTranslatedStatusText` (líneas 2310–2440): Pasar directamente claves `i18n.t(...)` en origen en lugar de depender solo de traducciones por regex a posteriori.

---

#### B) Proceso Principal Backend (`main.js` — Mensajes IPC, Consola, Errores y Diálogos Nativos de Windows)
Crear un helper ligero `tMain(key, params)` en `main.js` sincronizado con `loadAppSettings().language` (actualizado automáticamente cuando el renderer cambia el selector EN/ES):

1. **Motor de Actualizaciones WinGet (`winget:upgrade-packages` & `winget:upgrade-package-elevated`, líneas 2150–2760):**
   - Mensajes `data.message` enviados a las tarjetas de la cola inferior:
     - `'Iniciando descarga...'` (L2241)
     - `'Iniciando instalador oficial de Windows...'`, `'Extrayendo y verificando archivos...'`, `'Aplicando actualización en el sistema...'`, `'Registrando componentes y librerías...'`, `'Finalizando configuración de instalación...'` (L2303–2307)
     - `'Descargando: X MB / Y MB (Z%)'` (L2362, L2391)
     - `'Completado ✔ (Reinicio requerido)'` / `'Completado con éxito'` (L2488)
     - `'Esperando autorización de Administrador (UAC)...'` (L2510, L2699)
     - `'Completado con éxito (como Administrador)'` / `'Permisos de Administrador cancelados por el usuario'` (L2522–2523, L2708–2709)
     - `'Error al iniciar el proceso: ...'` (L2581)
   - Función `getFriendlyErrorMessage(code, output)` (líneas 2600–2635): Traducir todos los diagnósticos amigables de error de WinGet (`'Ya se encuentra en la versión más reciente'`, `'Requiere permisos de Administrador para instalarse'`, `'La aplicación está abierta en Windows. Ciérrala para continuar'`, `'Hay otra instalación de Windows en curso'`, `'Error de conexión al descargar el instalador'`, etc.).
   - Logs en vivo del cajón de consola (`winget:log`): `'▶ Iniciando actualización de X paquete(s)...'`, `'📦 Actualizando: ...'`, `'🛑 Actualización cancelada por el usuario.'`, `'✅ Todas las actualizaciones completadas.'`.
2. **Diálogos Nativos de Abrir/Guardar de Windows (`dialog.showSaveDialog` / `dialog.showOpenDialog`, líneas 1307–1369):**
   - `'Exportar lista de paquetes WinGet'`, `'Importar lista de paquetes WinGet'`, filtro `'Archivo JSON de WinGet'`, y mensaje de error de WinGet ausente (L1245).
3. **Fallback de Editor Desconocido (`attachIconsToPackages`, líneas 1183, 1189):**
   - Sustituir `'Desconocido'` literal en backend por valor neutro formateado en UI con `i18n.t('publisher_unknown')` (`Unknown` / `Desconocido`).
4. **Motor de Desinstalación Segura y Platform Shield (`apps:uninstall-clean`, líneas 3235–3850):**
   - Cabecera y fases de log (`[PHASE 2/3/4]`, `[SHIELD]`, `[RESTORE POINT]`) y avisos interactivos para juegos de Steam y Epic Games.
5. **Logs de Instalación de Suites GPU (`gpu:install-package`, líneas 4021–4092):**
   - Internacionalizar mensajes de inicio, éxito y error en el log de instalación de drivers/suites.
6. **Backend de Puntos de Restauración (`restore:list`, `restore:create`, `restore:delete`, líneas 4125–4500):**
   - Internacionalizar tipos y mensajes de éxito/cancelación UAC devueltos por PowerShell.
7. **Backend del Auto-Updater (`checkAppUpdatesCore` / `downloadUpdateAsset`, líneas 4565–4750):**
   - Internacionalizar errores HTTP, timeouts y texto de notas vacías.

---

#### C) Resto de Vistas en `renderer.js` con Cadenas Hardcoded Residuales (Bidireccional EN <-> ES)
1. **Vista Updates — Pinning / Pausar actualizaciones (líneas 1958–2118):**
   - Badges y tooltips en filas fijadas (`'Pausada'`, `title` de botones fijar/desanclar) y toasts de error.
2. **Vista Uninstaller (líneas 3529–3850):**
   - Mensaje de tabla vacía por categoría (L3530–3531), badge `'Fijada'` (L3562), editor `'Desconocido'` (L3567) y textos de progreso individual/lotes.
3. **Vista Graphics & Control (líneas 3887–4005):**
   - `'Adaptador de pantalla genérico'` cuando no hay GPU detectada (L4003) y textos de comprobación online.
4. **Vista Restore Points (líneas 4768–5200):**
   - Nombre sugerido al crear punto manual (`Wingetix - Manual Restore Point` en EN / `Wingetix - Punto manual` en ES) y toasts de progreso/error.
5. **Modal de Auto-Actualización de Wingetix (`initAppUpdater`, líneas 5265–5465):**
   - Textos dinámicos de fecha de publicación, botones (`Remind me later`, `Cancel download`, `Close window`), diálogo de confirmación al cerrar descarga activa y toasts manuales.
6. **Vista Software Packs — Bidireccionalidad al Español (líneas 6222, 6352–6362, 6501, 6509, 6800–6954):**
   - Traducir al español cuando `currentLang === 'es'` las cadenas dinámicas nuevas escritas en inglés (`Scanning installed applications...`, `X of Y apps selected`, `X Installed on PC`, `Preparing installation of X app(s)...`).

---

#### D) Hidratación Inicial de `index.html` sin Parpadeo (Zero-Flash English Default)
- Pasar a inglés el texto base inicial de los ~30 elementos del panel GPU en `index.html` (líneas 860–1155) y el atributo `title` de `#btn-cancel-operation` (L1552) para evitar cualquier micro-parpadeo en español antes de ejecutarse `i18n.js`.

---

### 🛠️ 1.3 Plan de Ejecución Paso a Paso
1. **`i18n.js`:** Añadir las ~95 claves dinámicas estructuradas (`queue_*`, `status_*`, `err_winget_*`, `restore_progress_*`, `updater_*`, `bundles_live_*`) en `en` y `es` (cero emojis en botones).
2. **`main.js`:** Implementar `MAIN_I18N` + `tMain(key, vars)` sincronizado con el idioma activo para internacionalizar cola WinGet, errores amigables, desinstalador, GPU, restauración, auto-updater y diálogos nativos.
3. **`renderer.js`:** Conectar todas las vistas y re-renderizar en vivo tarjetas/badges activos al cambiar el idioma desde la barra superior.
4. **`index.html`:** Dejar todos los textos fallback iniciales 100% en inglés.
5. **Verificación y GitHub Issue #1:** Validar todos los flujos en `EN` y `ES`, publicar release y responder/cerrar el Issue #1 de `@iTzSnicholls`.

---

## 🎮 2. PRIORIDAD CRÍTICA: Detección y Descarga Real de Actualizaciones de Drivers GPU (NVIDIA / AMD / Intel)
* **Estado:** 🐛 **BUG CONFIRMADO Y DIAGNOSTICADO AL 100% — PENDIENTE DE IMPLEMENTACIÓN**
* **Caso real detectado (28/11/2026):**
  - GPU del equipo: **NVIDIA GeForce RTX 5070 Ti** (con controlador instalado `v617.42` y controlador integrado secundario `AMD Radeon(TM) Graphics`).
  - **NVIDIA App** detecta actualización disponible: **GeForce Game Ready Driver `v621.40`** (*Tue Nov 24, 2026* — `1.04 GB`).
  - **Wingetix v1.2.0** muestra *"Your graphics card has the latest official drivers"* (`#gpu-state-uptodate`) y al pulsar *Check for Updates* responde que está al día, sin activar nunca el banner `#gpu-state-update` ni avisar en la pestaña *Updates*.

### 🔍 2.1 Causa Raíz Exacta del Fallo
1. **Dependencia exclusiva de `winget upgrade` (`allPackages`) en `renderer.js` (líneas 3904–3912 y 4071–4080):**
   - El panel **Graphics & Control** comprobaba si había actualización buscando únicamente dentro del array `allPackages` (salida de `winget upgrade`) cualquier paquete cuyo `id` o `name` contuviera `'nvidia'`, `'geforce'`, `'amd'`, `'radeon'` o `'intel.arc'`.
   - **Microsoft y NVIDIA retiraron los manifiestos de drivers independientes (`Nvidia.GeForceGameReadyDrivers`) del repositorio `winget-pkgs`**, y además los controladores de pantalla WDDM instalados en Windows (`DriverStore` / instalador oficial de NVIDIA) no se registran como paquetes WinGet actualizables. Por eso `winget upgrade` devuelve `0` resultados para el driver de la gráfica.
2. **Riesgo de falsos positivos con apps secundarias de NVIDIA:**
   - Como el filtro actual solo miraba `id.includes('nvidia') || name.includes('geforce')`, si el usuario tenía desactualizado `Nvidia.GeForceNow`, `Nvidia.CUDA` o `Nvidia.FrameView`, Wingetix confundía esa app con una actualización del driver gráfico.
3. **Instalador vinculado solo a `winget install` (`renderer.js` línea 4352):**
   - El botón `#btn-update-driver-now` del banner `#gpu-state-update` llamaba a `gpu:install-package` ejecutando `winget install`, lo cual no sirve para el instalador oficial DCH WHQL de NVIDIA cuando no existe en `winget-pkgs`.

### ✅ 2.2 Solución Técnica Verificada (Probada en Vivo con RTX 5070 Ti)
Se ha verificado en tiempo real en este mismo equipo la API oficial pública de NVIDIA (sin necesidad de cuenta ni API key, respuesta en ~150 ms):
1. **Resolución exacta del modelo GPU (`pfid` y `psid`, Desktop vs. Laptop):**
   - Endpoint XML oficial: `https://www.nvidia.com/Download/API/lookupValueSearch.aspx?TypeID=3`
   - Mapea automáticamente cualquier modelo exacto devuelto por `nvidia-smi` / WMI:
     - `NVIDIA GeForce RTX 5070 Ti` → `pfid=1068`, `psid=131` (Desktop)
     - `NVIDIA GeForce RTX 5070 Ti Laptop GPU` → `pfid=1075`, `psid=133` (Notebook)
     - Soporta series RTX 50, RTX 40, RTX 30, RTX 20, GTX 16, GTX 10 (que congeló rama en `582.xx`), GTX 900 y RTX Workstation/Quadro.
2. **Consulta oficial de versión WHQL, URL directa, tamaño y notas de versión (`AjaxDriverService.php`):**
   - Endpoint JSON oficial:
     `https://gfwsl.geforce.com/services_toolkit/services/com/nvidia/services/AjaxDriverService.php?func=DriverManualLookup&psid=<psid>&pfid=<pfid>&osID=<57|135>&languageCode=1033&isWHQL=1&dch=1&upCRD=<0|1>&numberOfResults=1`
     *(donde `osID=135` = Windows 11, `osID=57` = Windows 10 64-bit; `upCRD=0` = Game Ready Driver, `upCRD=1` = Studio Driver)*.
   - Respuesta real verificada hoy para **RTX 5070 Ti**:
     - `Version`: **`"621.40"`** (comparado semánticamente contra `617.42` de `nvidia-smi` → **¡Actualización detectada!**)
     - `ReleaseDateTime`: `"Tue Nov 24, 2026"`
     - `DownloadURL`: `"https://us.download.nvidia.com/Windows/621.40/621.40-desktop-win10-win11-64bit-international-dch-whql.exe"`
     - `DownloadURLFileSize`: `"1.04 GB"`
     - `ReleaseNotes`: Notas HTML oficiales de NVIDIA (*Warhammer 40,000: Dawn of War IV, Where Winds Meet DLSS 5, Assetto Corsa Rally...*).
3. **Soporte Multi-GPU para AMD Radeon e Intel Arc / Iris (Integrada y Dedicada):**
   - Consultar en segundo plano el catálogo oficial de drivers de Windows Update mediante COM `Microsoft.Update.Session` (`IsInstalled=0 and Type='Driver'`) cruzado por Hardware ID PCI (`VEN_1002` AMD / `VEN_8086` Intel) + comprobación de suites oficiales (`AMD Software: Adrenalin` / `Intel Driver & Support Assistant`).

### 🛠️ 2.3 Arquitectura a Implementar en `main.js`, `preload.js` y `renderer.js`
1. **Nuevo handler IPC `gpu:check-driver-updates` en `main.js`:**
   - Recibe la lista de GPUs detectadas (ej. RTX 5070 Ti + AMD Radeon Graphics) y versión de SO (Win 10 vs Win 11).
   - Para GPUs **NVIDIA**: resuelve `pfid`/`psid` (con caché en memoria y fallback por serie RTX 50/40/30/20/16/10 Desktop vs Laptop), detecta si el usuario usa rama *Game Ready* o *Studio*, consulta `AjaxDriverService.php`, compara `latestVersion > installedVersion` numéricamente y devuelve `{ hasUpdate, currentVersion, latestVersion, releaseDate, downloadUrl, fileSize, detailsUrl, highlights[] }`.
   - Para GPUs **AMD / Intel**: consulta actualizaciones de driver pendientes y estado de la suite oficial.
2. **Activación automática del Banner `#gpu-state-update` y Aviso Global:**
   - Al entrar en **Graphics & Control** o pulsar **Check for Updates** (y también en segundo plano al iniciar la app para mostrar un punto/badge de aviso en el ítem `Graphics & Control` del menú lateral y en `Updates`), si `hasUpdate === true` se activa el banner `#gpu-state-update` mostrando:
     - `v617.42` → **`v621.40 Game Ready (1.04 GB — Nov 24, 2026)`**
     - Las mejoras reales extraídas de `ReleaseNotes` de NVIDIA.
3. **Descarga Directa Oficial con Telemetría `MB/s` e Instalación Asistida o Silenciosa:**
   - Nuevo handler `gpu:download-and-install-driver` en `main.js` que descarga el `.exe` oficial desde `download.nvidia.com` mostrando velocidad en tiempo real (`MB/s`), porcentaje en la barra de tareas de Windows y opción de cancelar, y al terminar lanza el instalador oficial de NVIDIA (permitiendo instalación rápida/personalizada oficial o abrir NVIDIA App si el usuario lo prefiere).
4. **Filtro estricto en `allPackages`:**
   - Eliminar el filtro laxo `id.includes('nvidia')` en `renderer.js` para que apps como *GeForce NOW* nunca se confundan con el driver del kernel gráfico.

---

## 📦 3. PROPUESTA DE ARQUITECTURA (v1.3.0+): Expansión Modular de Fuentes y GitHub Release Watcher (GitHub Issue #3)
* **Estado:** 📝 **ANALIZADO AL 100% — PLANIFICADO PARA EVALUACIÓN / ROADMAP**
* **Referencia:** GitHub Issue [#3](https://github.com/joselyky/Wingetix/issues/3) abierto por `@Rhygaer` (*26/11/2026*):
  > **Title:** *Feature Request : Expand intallation sources*
  > *"_Wingetix_ gets a lot less apps shown for updates compared to _UniGetUI_ (for me, 206 Apps show in UnigetUI : 105 Wingetix).*
  > *Request:*
  > *- expand sources for app updates (Winget, Cholotary, Pip, powershell, local, system and drivers, etc).*
  > *- It would also be amazing to track new watched releases from github that are already installed?*
  > *this would make _Wingetix_ a complete installer/uninstaller. amazing app, using it daily now :)"*

---

### 🔍 3.1 Diagnóstico Técnico: ¿Por qué `@Rhygaer` ve 105 apps en Wingetix frente a 206 en UniGetUI?
Al auditar el código actual de detección en `main.js` y `scripts/list-installed.ps1`, esa diferencia de ~100 paquetes proviene de **cuatro causas concretas**:

1. **`scripts/list-installed.ps1` (líneas 5–11) solo escanea el Registro Win32 tradicional (`HKLM`/`HKCU\...\Uninstall`):**
   - **No incluye aplicaciones UWP / MSIX / Microsoft Store (`Get-AppxPackage`):** En cualquier Windows 11 hay entre **35 y 65 apps de la Store/MSIX** (WhatsApp, Spotify Store, Windows Terminal, PowerToys MSIX, Calculadora, Fotos, Recortes, Xbox, Paint, Bloc de notas, NVIDIA Control Panel, etc.) que no escriben en `Uninstall` del Registro Win32.
   - **No incluye paquetes Portables / ZIP instalados por WinGet (`%LOCALAPPDATA%\Microsoft\WinGet\Packages` / `Links`):** Herramientas CLI como `ffmpeg`, `yt-dlp`, `ripgrep`, `jq`, `adb` o `rclone` instaladas vía WinGet no crean entrada ARP en el Registro, pero `winget list` sí las detecta.
2. **`winget:list-upgrades` (`main.js` línea 1208) no ofrece opción `--include-unknown`:**
   - Paquetes cuya versión en el Registro no coincide en formato o aparece como `Unknown` quedan ocultos en la vista de actualizaciones salvo que se pase `--include-unknown`.
3. **Ausencia de controladores y actualizaciones de sistema:**
   - Directamente ligado al **Punto 2** (drivers GPU NVIDIA/AMD/Intel y drivers WHQL de Windows Update).
4. **Gestores secundarios de desarrollo (Pip, PowerShell Modules, Chocolatey, Scoop, NPM, .NET Tools):**
   - UniGetUI suma en el mismo contador todos los módulos de Python (`pip list`), módulos de PowerShell (`Get-InstalledModule`, que suelen ser 20–40 paquetes por sí solos), Chocolatey y Scoop.

---

### ⚖️ 3.2 Impacto en toda la App y Cómo Implementarlo SIN Romper la Filosofía Ligera de Wingetix
Uno de los mayores puntos fuertes de Wingetix frente a UniGetUI es su **velocidad instantánea, limpieza visual y cero dependencias externas**. Si escaneáramos `pip`, `npm`, `choco` y `Get-InstalledModule` por defecto en cada arranque, el escaneo pasaría de **2 segundos a 25–35 segundos** y llenaría la tabla de un usuario gamer/doméstico con decenas de librerías internas de Python o PowerShell que si desinstala por error pueden romper scripts.

Por ello, la arquitectura óptima se divide en **3 Fases Modulares**:

#### Fase A — Mejoras Nativas 100% WinGet + Windows (Impacto inmediato y cero peso extra)
1. **Unificar Apps MSIX / Microsoft Store y Portables WinGet en Desinstalador y Packs (`scripts/list-installed.ps1` + `main.js`):**
   - Añadir lectura rápida de `Get-AppxPackage` (filtrando `IsFramework -eq $false`, `NonRemovable -eq $false` y `SignatureKind -ne 'System'`) y cruce con `winget list` para paquetes portables/ZIP.
   - Mostrar badge de origen limpio en cada fila (`Win32`, `MS Store`, `Portable`) y desinstalar apps MSIX limpiamente con `Remove-AppxPackage` / `winget uninstall`.
2. **Toggle opcional *"Include apps with unknown version (`--include-unknown`)"* en Ajustes / Updates:**
   - Permite descubrir actualizaciones adicionales de WinGet sin ensuciar la vista por defecto.
3. **Drivers y Sistema (Cubierto en el Punto 2 + Windows Update Drivers opcional):**
   - Detección nativa de drivers NVIDIA (API oficial GeForce), AMD e Intel + consulta opcional de drivers pendientes en Windows Update (`Microsoft.Update.Session`).

#### Fase B — *"GitHub Release Watcher"* (Seguimiento de Apps Instaladas desde GitHub Releases) ⭐ *Diferenciador Único*
Muchísimas herramientas de PC gaming, modding y código abierto se distribuyen directamente en **GitHub Releases** como `.exe` o `.zip` portable y no están en WinGet o tardan días en actualizarse allí (ej. *DLSS Swapper, OptiScaler, emuladores, utilidades de modding, herramientas propias*).
- **Qué involucra en la aplicación:**
  - **Almacenamiento (100% compatible con USB Portable):** Archivo `watched_github.json` en `userData` / `.\data\watched_github.json` guardando `{ repo: "owner/repo", installedVersion, assetFilter, installPath, pinned }`.
  - **Backend (`main.js`):** Reutilizar nuestro cliente HTTPS de GitHub API (`api.github.com/repos/<owner>/<repo>/releases/latest` con caché ETag para no agotar el rate-limit de 60 req/h sin token, y soporte opcional de token personal en Ajustes).
  - **UI (`Updates` / Pestaña o Modal *GitHub Watcher*):**
    - Botón **"+ Track GitHub Repo"** donde el usuario pega una URL de GitHub (ej. `https://github.com/beeradmoore/dlss-swapper`), elige qué archivo `.exe`/`.msi`/`.zip` seguir e indica su versión actual (o la autodetecta del `.exe` local).
    - Cuando sale un nuevo tag en GitHub, aparece automáticamente en **Updates** con el badge `GitHub`, notas de versión reales y descarga directa con barra `MB/s`.

#### Fase C — Proveedores Externos Opt-In para Desarrolladores (*Multi-Engine Providers*)
Solo si el usuario los activa explícitamente en un nuevo panel **Settings → Package Sources (Opt-In)** (desactivados por defecto para mantener arranque ultrarrápido):
- **Proveedores soportados mediante adaptadores aislados (`providers/*.js`):**
  1. **PowerShell Gallery (`PSResourceGet` / `PowerShellGet`):** Detecta y actualiza módulos instalados por el usuario (`Get-InstalledPSResource` / `Update-Module`).
  2. **Python `pip` (Global / `pipx`):** Lista paquetes globales desactualizados (`pip list --outdated --format=json`) — *nunca entornos virtuales `.venv` de proyectos*.
  3. **Chocolatey (`choco outdated -r`)** y **Scoop (`scoop status`)**: Auto-detectados únicamente si `choco.exe` o `scoop` ya existen en el `PATH` del sistema.
- **Módulos de Wingetix que requerirían adaptación si se activa Fase C:**
  - **Modelo de datos de paquetes (`main.js` / `renderer.js`):** Añadir propiedad `provider: 'winget' | 'msstore' | 'github' | 'pip' | 'psgallery' | 'choco' | 'scoop'` en cada objeto de paquete (actualmente el ID se asume único de WinGet; pasaría a clave compuesta `${provider}:${id}`).
  - **Cola de Descargas (`upgradePackages`):** Enrutar el comando de actualización según `pkg.provider` manteniendo la misma interfaz visual de tarjetas inferiores.
  - **Pinning (`pinned_packages.json`) y Software Packs (`.wingetix` v2):** Guardar el campo `provider` para que un pack `.wingetix` pueda restaurar tanto apps de WinGet como repositorios vigilados de GitHub o paquetes de Scoop/Choco.
  - **i18n y Filtros UI:** Píldoras o badges de origen junto al nombre del paquete y filtro rápido por origen.

---

## 🛡️ 4. HIGIENE DE SEGURIDAD SIN RIESGO DE REGRESIÓN (CodeQL a `0` + Limpieza de DevDependencies)
* **Estado:** 📝 **VERIFICADO — RIESGO 0% (SIN TOCAR ELECTRON 28 NI ELECTRON-BUILDER 24)**
* **Criterio de estabilidad:** **Mantener intactos `electron@28.x`, `electron-store@8.x` (CommonJS) y `electron-builder@24.9.x`** para no introducir regresiones en el instalador propio (`original-fs` + `app.asar`), accesos directos `.lnk` en máquinas virtuales limpias ni compatibilidad con Windows 10.

### 🛠️ 4.1 Dejar `Code scanning` (GitHub CodeQL) en `0` alertas (4 ajustes quirúrgicos)
1. **Alertas #3 y #4 (`main.js` líneas 3021 y 3280 — Falso positivo `'battle.net'`):**
   - CodeQL confunde `locLower.includes('battle.net')` con una validación de dominio URL web cuando en realidad comprueba la ruta local de carpeta del launcher *Blizzard Battle.net*.
   - **Solución:** Usar comprobación de segmento de ruta `/[\\/]battle\.net(?:[\\/]|$)/i.test(installLocation)` (más precisa en disco y elimina ambos falsos positivos).
2. **Alerta #2 (`renderer.js` línea 6243 — `trayIcons.innerHTML` en Software Packs):**
   - Aunque `escapeHtml()` ya protege `appId` y `appName` en el chip, `cb.getAttribute('data-name')` entra en `renderAppIcon(app)` antes de asignarse a `innerHTML`.
   - **Solución:** Escapar estrictamente dentro de `renderAppIcon` / construir el chip con nodos DOM limpios.
3. **Alerta #1 (`i18n.js` línea 1211 — `el.innerHTML = val`):**
   - Cuando `t(key)` no encuentra una clave, devuelve `key` (`el.getAttribute('data-i18n')`), por lo que CodeQL detecta flujo potencial de atributo DOM hacia `innerHTML`.
   - **Solución:** Para las 6 claves estáticas con formato HTML (`*_html`), leer exclusivamente del diccionario estático `translations[lang][key]` sin hacer fallback al atributo `key` crudo.

### 🧹 4.2 Limpieza Segura en `package.json` (`devDependencies`)
- Eliminar `@electron/packager` de `devDependencies` (verificado que **no se usa en ningún script ni build** del proyecto, ya que toda la compilación usa `electron-builder`), reduciendo sub-dependencias transitivas innecesarias en `package-lock.json` con **0 impacto** en la app ni en el instalador.

---

## 🔍 5. AUDITORÍA EXTERNA `AreWeCleanYet` (`r/foss`) — Seguridad del Updater, Portabilidad Real y Papelera Segura
* **Estado:** 📝 **AUDITADO EN CÓDIGO — MEJORAS DE ALTA CALIDAD PARA v1.2.1 / v1.3.0**
* **Referencia:** Revisión técnica del código fuente realizada por el catálogo independiente [`arewecleanyet.org/apps/wingetix/`](https://arewecleanyet.org/apps/wingetix/) en `r/foss` (*30/11/2026*).

### 🛡️ 5.1 Deep Uninstaller v2: Papelera de Reciclaje por Defecto (`SendToRecycleBin`)
- **Problema detectado:** Los Puntos de Restauración VSS de Windows protegen binarios del sistema y el Registro, pero **no restauran carpetas de datos borradas en `%APPDATA%` / `%LOCALAPPDATA%`**. Usar `Remove-Item -Recurse -Force` hace que cualquier falso positivo heurístico entre millones de apps sea irreversible.
- **Solución a implementar (`main.js` + UI modal):**
  1. Cambiar la acción por defecto al limpiar carpetas residuales para enviarlas a la **Papelera de Reciclaje nativa de Windows** (`[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($path, 'OnlyErrorDialogs', 'SendToRecycleBin')`), dejando el borrado permanente como una casilla opcional explícita.
  2. Reforzar la heurística separando visualmente en el *Residual Preview* las **coincidencias exactas** (`InstallLocation` / clave `Uninstall\<ID>`) de las **coincidencias heurísticas en `AppData`** para revisión clara del usuario.

### 🔌 5.2 Modo Portátil USB: Corregir 2 Fugas al Host y Terminología Honesta
- **Fugas reales detectadas en `main.js`:**
  1. `main.js` línea 3460: `$backupDir = Join-Path $env:LOCALAPPDATA "Wingetix\RegistryBackups"` escribía respaldos `.reg` en el disco del PC anfitrión incluso en modo Portable → **redirigir a `path.join(PORTABLE_DATA_DIR, 'RegistryBackups')`** cuando `IS_PORTABLE_MODE === true`.
  2. `main.js` línea 4674: `downloadUpdateAsset` descargaba actualizaciones en `path.join(os.tmpdir(), 'WingetixUpdate')` → **redirigir a `path.join(PORTABLE_DATA_DIR, 'updates')`** en modo Portable y limpiar tras aplicar.
- **Precisión terminológica (`README.md` + Web):**
  - Sustituir el término forense *"Zero-Footprint"* (ya que el propio kernel de Windows siempre registra ejecución en `Prefetch`, `ShimCache/AmCache`, `Event Logs` y `USN Journal`) por **"Portable Configuration Mode (`.\data\`)"** / **"Self-Contained Portable Mode (No `%APPDATA%` clutter)"**.

### 🔐 5.3 Endurecimiento Criptográfico del Auto-Updater (`main.js` líneas 4630–4806)
- **Problemas detectados:**
  1. `downloadUpdateAsset` descargaba el `.exe` por HTTPS sin verificar su hash **SHA-256** antes de lanzarlo.
  2. `ipcMain.handle('app:install-update', (_event, filePath) => ...)` recibía `filePath` desde el renderer en lugar de enlazar la ejecución exclusivamente al archivo verificado en memoria del proceso principal.
- **Soluciones a implementar:**
  1. **Validación estricta de origen + Checksum SHA-256 obligatorio:** Permitir descargas únicamente desde `https://github.com/joselyky/Wingetix/releases/download/...`, leer el digest SHA-256 oficial del Release (`asset.digest` de la API de GitHub y/o archivo `SHA256SUMS.txt` adjunto al Release), calcular `crypto.createHash('sha256')` sobre el archivo descargado y **abortar borrando el archivo si no coincide bit a bit**.
  2. **Vinculación interna en `main.js`:** Guardar `lastVerifiedUpdateFile` en el ámbito privado de `main.js` (ignorando rutas arbitrarias enviadas por IPC en `app:install-update`).
  3. **Compilación reproducible en GitHub Actions + Firma Authenticode gratuita (Medio plazo):** Añadir workflow `.github/workflows/release.yml` para compilar los binarios públicamente desde GitHub Actions generando `SHA256SUMS.txt` automático, y solicitar certificado Authenticode Open Source gratuito mediante [**SignPath Foundation**](https://about.signpath.io/product/open-source).

### 🏷️ 5.4 Claridad en Publicidad Web y Pulido de Marca (`TRADEMARK.md` + `wingetix.com`)
1. **"Zero In-App Ads or Telemetry":** Especificar explícitamente *"Zero In-App Ads or Telemetry"* en `README.md` y en la web para distinguir con total transparencia la aplicación de escritorio (100 % libre de anuncios y telemetría) del sitio web informativo `wingetix.com` (que incluye Google AdSense con banner de consentimiento GDPR).
2. **Armonización visual y de tono en `TRADEMARK.md` y Hero de `wingetix.com`:**
   - En `wingetix.com` (`index.html`), unificar el estilo tipográfico del título **`Wingetix`** para que se lea como un nombre propio indivisible en lugar de separar visualmente `Winget` (blanco) + `ix` (verde).
   - En `TRADEMARK.md`, explicitar desde el primer párrafo que *WinGet* es marca de Microsoft Corporation y que el único propósito de proteger el nombre compuesto *"Wingetix"* y el logotipo orbital es **evitar mirrors maliciosos e instaladores falsos con malware/adware** que suplanten las descargas oficiales.




