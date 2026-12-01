# Wingetix v1.2.1 🚀

> **100% Free Forever & Open Source (GPLv3) — Zero In-App Ads or Telemetry, No Premium Tier.**

La actualización **Wingetix v1.2.1** refuerza la precisión técnica, la seguridad criptográfica y la experiencia internacional de toda la aplicación: estrena **detección y descarga directa oficial de controladores GPU WHQL (NVIDIA / AMD / Intel)**, completa al 100 % la **localización dinámica en tiempo de ejecución EN / ES** (GitHub Issue #1), incorpora **Papelera de Reciclaje segura por defecto** en el desinstalador profundo y **endurece criptográficamente el Auto-Updater con verificación SHA-256 obligatoria**.

---

### 🌟 Novedades Principales en v1.2.1

#### 🎮 1. Detección y Descarga Oficial de Drivers GPU WHQL (NVIDIA / AMD / Intel)
- **Integración Directa con la API Oficial de NVIDIA**: Detecta automáticamente actualizaciones reales de controladores *Game Ready* y *Studio* para series RTX 50, 40, 30, 20 y GTX (Desktop y Laptop) en Windows 10 y 11 sin depender de `winget-pkgs`, extrayendo versión WHQL exacta, tamaño, fecha y notas de versión oficiales.
- **Soporte Multi-GPU para AMD Radeon e Intel Arc / Iris**: Consulta asíncrona del catálogo oficial de controladores certificados WDDM en Windows Update.
- **Descargador Directo con Telemetría `MB/s` y Avisos Globales**: Descarga el instalador oficial `.exe` desde el CDN verificado del fabricante con velocidad en tiempo real, progreso en la barra de tareas de Windows, opción de cancelación e insignias de aviso tanto en el menú lateral como en la pestaña *Updates*.

#### 🌐 2. Localización 100% Dinámica en Tiempo de Ejecución (GitHub Issue #1)
- **Traducción en Vivo de Cola de Descargas y Barra Inferior**: Más de 115 claves dinámicas añadidas en inglés y español para tarjetas de progreso, velocidades, diagnósticos amigables de error de WinGet, diálogos nativos Abrir/Guardar, puntos de restauración y *Software Packs*.
- **Cambio de Idioma Instantáneo sin Reiniciar (`Zero-Flash`)**: Al alternar entre *English* y *Español*, todas las tablas, contadores, insignias y tarjetas activas se actualizan al instante.

#### 🛡️ 3. Seguridad y Portabilidad Auditada (`AreWeCleanYet`)
- **Papelera de Reciclaje por Defecto (`SendToRecycleBin`)**: Al limpiar residuos en `%AppData%` / `%LocalAppData%`, Wingetix envía por defecto las carpetas a la Papelera de Reciclaje nativa de Windows (con opción explícita de borrado permanente) y distingue visualmente coincidencias **`Exact`** frente a **`Heuristic (AppData)`**.
- **Auto-Updater Endurecido con Verificación Criptográfica SHA-256**: Validación estricta de dominio oficial de GitHub Releases, comprobación obligatoria bit a bit de hash SHA-256 antes de ejecutar cualquier actualización y archivo `SHA256SUMS.txt` adjunto.
- **Modo Portable Autocontenido (`.\data\`) sin Fugas**: Los respaldos `.reg` (`.\data\RegistryBackups`) y descargas temporales (`.\data\updates`) permanecen íntegramente dentro de la unidad USB/portable sin escribir en `%LOCALAPPDATA%` del equipo anfitrión.
- **Higiene de Código y Seguridad CodeQL a `0` Alertas**.

---

### 📦 Archivos Disponibles y Verificación Criptográfica (SHA-256)

| Archivo | Tipo | SHA-256 Checksum |
| :--- | :--- | :--- |
| `Wingetix.Setup.1.2.1.exe` / `Wingetix Setup 1.2.1.exe` | Instalador Visual Glassmorphism (Recomendado) | `4D4BEC20A7D0444610266E2545C6418C813A66407E0EF92F7315428CA3D6F8B5` |
| `Wingetix.1.2.1.exe` / `Wingetix 1.2.1.exe` | Portable Autocontenido (`.\data\`) | `D4A8AC4D95A4C4018B17382AAF3C072AF3B1E21A172612BE92125B42178323C6` |
| `SHA256SUMS.txt` | Archivo Oficial de Firmas SHA-256 | Verificable automáticamente por Auto-Updater y `Get-FileHash` |

### 📋 Descripción de Archivos

- **`Wingetix Setup 1.2.1.exe`** *(Recomendado)*: Instalador visual Glassmorphism para Windows 10 y 11 con creación de accesos directos, activación automática de WinGet y soporte completo para Auto-Updater verificado por SHA-256.
- **`Wingetix 1.2.1.exe`**: Ejecutable autónomo con **Modo Portable Autocontenido** (`.\data\settings.json`, sin ensuciar `%APPDATA%`).

---

**Desarrollado con ❤️ por Jose Antonio Baeza Pineda ([@joselyky](https://github.com/joselyky))**
