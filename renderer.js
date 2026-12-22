/**
 * renderer.js — UI Logic & IPC Communication
 * Handles all user interactions, DOM updates, and communication
 * with the main process via the electronAPI context bridge.
 */

'use strict';

// Dynamic i18n helper (falls back to key if i18n not ready)
const T = (key, params) => (window.i18n && typeof window.i18n.t === 'function') ? window.i18n.t(key, params) : key;

// ─── DOM References ────────────────────────────────────────────────────────────
const btnScan            = document.getElementById('btn-scan');
const btnUpdateSelected  = document.getElementById('btn-update-selected');
const btnUpdateAll       = document.getElementById('btn-update-all');
const btnUpdateEverything = document.getElementById('btn-update-everything');
const btnSelectAll       = document.getElementById('btn-select-all');
const btnDeselectAll     = document.getElementById('btn-deselect-all');
const btnClearLog        = document.getElementById('btn-clear-log');
const btnMinimize        = document.getElementById('btn-minimize');
const btnMaximize        = document.getElementById('btn-maximize');
const btnClose           = document.getElementById('btn-close');
const chkAllHeader       = document.getElementById('chk-all-header');
const searchInput        = document.getElementById('search-input');

const stateIdle          = document.getElementById('state-idle');
const stateLoading       = document.getElementById('state-loading');
const stateEmpty         = document.getElementById('state-empty');
const packageTableWrapper= document.getElementById('package-table-wrapper');
const packageTbody       = document.getElementById('package-tbody');

const consoleOutput      = document.getElementById('console-output');
const progressContainer  = document.getElementById('progress-container');
const progressBar        = document.getElementById('progress-bar');
const progressText       = document.getElementById('progress-text');
const progressPct        = document.getElementById('progress-pct');
const statusIndicator    = document.getElementById('status-indicator');
const statusSubtext      = document.getElementById('status-subtext');

const statTotal          = document.getElementById('stat-total');
const statSelected       = document.getElementById('stat-selected');
const toast              = document.getElementById('toast');

// System info elements
const sysHost            = document.getElementById('sys-host');
const sysOs              = document.getElementById('sys-os');
const sysRam             = document.getElementById('sys-ram');

// Tabs elements
const tabEveryday        = document.getElementById('tab-everyday');
const tabGames           = document.getElementById('tab-games');
const tabDeveloper       = document.getElementById('tab-developer');
const tabPinned          = document.getElementById('tab-pinned');
const tabSystem          = document.getElementById('tab-system');
const badgeEveryday      = document.getElementById('badge-everyday');
const badgeGames         = document.getElementById('badge-games');
const badgeDeveloper     = document.getElementById('badge-developer');
const badgePinned        = document.getElementById('badge-pinned');
const badgeSystem        = document.getElementById('badge-system');
const updatesPinnedBanner = document.getElementById('updates-pinned-info-banner');

// Queue UI elements
const queueDrawer             = document.getElementById('queue-drawer');
const queueSummaryText        = document.getElementById('queue-summary-text');
const queueGlobalStat         = document.getElementById('queue-global-stat');
const queueGlobalMb           = document.getElementById('queue-global-mb');
const btnToggleQueueCollapse  = document.getElementById('btn-toggle-queue-collapse');
const btnCloseQueue           = document.getElementById('btn-close-queue');
const queueItemsList          = document.getElementById('queue-items-list');
const btnStatusQueueToggle    = document.getElementById('btn-status-queue-toggle');
const statusQueueLabel        = document.getElementById('status-queue-label');
const btnCancelOperation      = document.getElementById('btn-cancel-operation');
const btnCancelOperationText  = document.getElementById('btn-cancel-operation-text');
const btnCancelQueue          = document.getElementById('btn-cancel-queue');

// ─── State ─────────────────────────────────────────────────────────────────────
let allPackages = [];        // Full list from winget
let filteredPackages = [];   // Subset after search filter
let isUpdating = false;
let currentActiveOperation   = null; // 'upgrade' | 'uninstall' | null
let isBatchUninstallCancelled = false;
let toastTimer = null;
let modalCountdownTimer = null;
let currentTab = 'everyday';
let currentInstalledTab = 'everyday';
let selectedPackageIds = new Set();
let selectedInstalledAppIds = new Set();
let currentQueueItems = [];
let sessionCompletedPkgIds = new Set();
let pinnedPackages = [];
let pinnedPackageIds = new Set();

let allInstalledApps = [];   // List of installed apps
let filteredInstalledApps = []; // Subset after search filter
let currentMainView = 'updates'; // Active view: 'updates' | 'uninstaller' | 'gpu' | 'restore'

let allRestorePoints = [];
let filteredRestorePoints = [];
let restoreDataLoaded = false;

// ─── Init ──────────────────────────────────────────────────────────────────────
async function init() {
  bindWindowControls();
  bindLanguageControls();
  bindActionButtons();
  bindSearch();
  bindTabs();
  bindModal();
  bindNavigation();
  bindUninstallerControls();
  bindGpuControls();
  bindRestoreControls();
  bindCleanerControls();
  bindBundlesControls();
  bindQueueEvents();
  bindKeyboardShortcuts();
  initAppUpdater();
  await loadPinnedPackages();
  await loadSystemInfo();
  setTimeout(() => {
    checkBackgroundGpuDriverStatus().catch(() => {});
  }, 2200);
}

// ─── Language & Internationalization Controls ────────────────────────────────
function bindLanguageControls() {
  const btnAppMenu = document.getElementById('btn-titlebar-app-menu');
  const dropdownMenu = document.getElementById('titlebar-app-dropdown');
  const menuLangEn = document.getElementById('menu-lang-en');
  const menuLangEs = document.getElementById('menu-lang-es');
  const menuCheckUpdates = document.getElementById('menu-check-updates');
  const menuOpenGithub = document.getElementById('menu-open-github');

  const closeDropdown = () => {
    if (dropdownMenu && !dropdownMenu.classList.contains('hidden')) {
      dropdownMenu.classList.add('hidden');
      if (btnAppMenu) {
        btnAppMenu.setAttribute('aria-expanded', 'false');
        btnAppMenu.classList.remove('active');
      }
    }
  };

  if (btnAppMenu && dropdownMenu) {
    btnAppMenu.addEventListener('click', (e) => {
      e.stopPropagation();
      const isHidden = dropdownMenu.classList.toggle('hidden');
      btnAppMenu.setAttribute('aria-expanded', String(!isHidden));
      btnAppMenu.classList.toggle('active', !isHidden);
    });

    // Close when clicking outside
    document.addEventListener('click', (e) => {
      if (!dropdownMenu.contains(e.target) && !btnAppMenu.contains(e.target)) {
        closeDropdown();
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDropdown();
      }
    });
  }

  // Language selectors
  if (menuLangEn) {
    menuLangEn.addEventListener('click', () => {
      if (window.i18n) window.i18n.setLanguage('en', true);
      closeDropdown();
    });
  }

  if (menuLangEs) {
    menuLangEs.addEventListener('click', () => {
      if (window.i18n) window.i18n.setLanguage('es', true);
      closeDropdown();
    });
  }

  // Check for updates action inside menu
  if (menuCheckUpdates) {
    menuCheckUpdates.addEventListener('click', () => {
      closeDropdown();
      handleCheckForAppUpdates(true);
    });
  }

  // Toggle --include-unknown updates option (persisted in settings.json)
  const menuToggleUnknown = document.getElementById('menu-toggle-unknown');
  const switchUnknown = document.getElementById('switch-unknown-versions');
  const menuUnknownLabel = document.getElementById('menu-unknown-label');
  const btnTopbarUnknown = document.getElementById('btn-topbar-include-unknown');
  const btnTopbarUnknownLabel = document.getElementById('btn-topbar-include-unknown-label');
  const btnTopbarUnknownState = document.getElementById('btn-topbar-include-unknown-state');
  let includeUnknownEnabled = false;

  const syncUnknownToggleUI = () => {
    const isEs = window.i18n?.currentLang === 'es';
    const tooltipText = isEs
      ? 'Incluye apps de WinGet cuya versión instalada figura como "Unknown". Útil para descubrir más actualizaciones, aunque alguna app puede ya estar al día.'
      : 'Includes WinGet apps whose installed version is reported as "Unknown". Useful to uncover extra updates, though some apps may already be up to date.';
    if (menuUnknownLabel) {
      menuUnknownLabel.textContent = isEs ? 'Incluir versiones desconocidas' : 'Include Unknown Versions';
    }
    const tooltipUnknown = document.getElementById('tooltip-unknown-versions');
    if (tooltipUnknown) {
      tooltipUnknown.textContent = tooltipText;
    }
    if (menuToggleUnknown) {
      menuToggleUnknown.setAttribute('aria-checked', includeUnknownEnabled ? 'true' : 'false');
    }
    if (switchUnknown) {
      switchUnknown.classList.toggle('on', includeUnknownEnabled);
    }
    if (btnTopbarUnknown) {
      btnTopbarUnknown.classList.toggle('is-active', includeUnknownEnabled);
      btnTopbarUnknown.setAttribute('aria-pressed', includeUnknownEnabled ? 'true' : 'false');
      btnTopbarUnknown.title = tooltipText;
    }
    if (btnTopbarUnknownLabel) {
      btnTopbarUnknownLabel.textContent = isEs ? 'Incluir Desconocidas' : 'Include Unknown';
    }
    if (btnTopbarUnknownState) {
      btnTopbarUnknownState.textContent = includeUnknownEnabled ? 'ON' : 'OFF';
    }
  };

  if (window.electronAPI?.getSettings) {
    window.electronAPI.getSettings().then(res => {
      includeUnknownEnabled = !!(res?.settings?.includeUnknownUpdates);
      syncUnknownToggleUI();
    }).catch(() => {});
  }

  const toggleIncludeUnknownOption = async (fromDropdown = false) => {
    includeUnknownEnabled = !includeUnknownEnabled;
    syncUnknownToggleUI();
    if (window.electronAPI?.saveSettings) {
      await window.electronAPI.saveSettings({ includeUnknownUpdates: includeUnknownEnabled }).catch(() => {});
    }
    const isEs = window.i18n?.currentLang === 'es';
    showToast(
      includeUnknownEnabled
        ? (isEs ? 'Activado --include-unknown. Re-escaneando...' : 'Enabled --include-unknown. Rescanning...')
        : (isEs ? 'Desactivado --include-unknown. Re-escaneando...' : 'Disabled --include-unknown. Rescanning...'),
      'info'
    );
    if (fromDropdown) setTimeout(() => closeDropdown(), 260);
    if (!isUpdating) handleScan(true);
  };

  if (menuToggleUnknown) {
    menuToggleUnknown.addEventListener('click', () => toggleIncludeUnknownOption(true));
  }

  if (btnTopbarUnknown) {
    btnTopbarUnknown.addEventListener('click', () => toggleIncludeUnknownOption(false));
  }

  // ── v1.3.1 (Issue #10): Administrator (UAC) Elevation & Always Run as Admin ──
  const btnTitlebarAdmin = document.getElementById('btn-titlebar-admin');
  const btnTitlebarAdminLabel = document.getElementById('btn-titlebar-admin-label');
  window.__wingetixIsAdmin = false;
  window.__wingetixAlwaysAdmin = false;

  const syncAlwaysAdminUI = () => {
    const isEs = window.i18n?.currentLang === 'es';
    if (btnTitlebarAdmin) {
      btnTitlebarAdmin.classList.toggle('is-admin', !!window.__wingetixIsAdmin);
      if (window.__wingetixIsAdmin) {
        if (btnTitlebarAdminLabel) btnTitlebarAdminLabel.textContent = 'ADMIN';
        btnTitlebarAdmin.title = isEs
          ? 'Ejecutando como Administrador (actualizaciones en lote sin avisos UAC repetidos)'
          : 'Running as Administrator (unattended batch updates without repeated UAC prompts)';
      } else {
        if (btnTitlebarAdminLabel) btnTitlebarAdminLabel.textContent = isEs ? 'Ejecutar como Admin' : 'Run as Admin';
        btnTitlebarAdmin.title = isEs
          ? 'Haz clic para reiniciar Wingetix como Administrador una sola vez (evita avisos UAC repetidos)'
          : 'Click to elevate Wingetix as Administrator once (avoids repeated UAC prompts during batch updates)';
      }
    }
  };

  const runDirectBatchQueue = (packagesToRun) => {
    if (!Array.isArray(packagesToRun) || packagesToRun.length === 0 || isUpdating) return;
    setUIBusy(true, 'update');
    currentActiveOperation = 'upgrade';
    showCancelButton('update');
    clearLog();
    setupProgressTracking(packagesToRun.length);

    window.electronAPI.removeAllListeners('winget:log');
    window.electronAPI.removeAllListeners('winget:done');

    let completed = 0;
    window.electronAPI.onLog((data) => {
      appendLog(data.type, data.text);
      if (data.type === 'success' && data.text.includes('✔')) {
        completed++;
        updateProgress(completed, packagesToRun.length);
      }
    });
    window.electronAPI.onDone((data) => {
      hideCancelButton();
      setUIBusy(false);
      if (data.cancelled) {
        hideProgress('Actualización cancelada', 'La operación fue cancelada por el usuario.');
        setStatusBar(T('status_update_cancelled_title'), T('status_op_cancelled_user_sub'), 100, 'error');
        showToast(T('toast_operation_cancelled'), 'warning');
      } else if (data.success) {
        hideProgress('Actualizaciones completadas', 'Todos los paquetes seleccionados fueron actualizados.');
        showToast(T('toast_updates_completed'), 'success');
        selectedPackageIds.clear();
        setTimeout(handleScan, 1200);
      } else {
        setStatusBar('Actualización finalizada con advertencias', 'Algunas actualizaciones fallaron o fueron canceladas.', 100, 'error');
        showToast(T('toast_updates_failed'), 'error');
      }
      updateStats();
    });
    window.electronAPI.upgradePackages(packagesToRun);
  };

  if (window.electronAPI?.getElevationStatus) {
    window.electronAPI.getElevationStatus().then(async (st) => {
      window.__wingetixIsAdmin = !!st?.isAdmin;
      window.__wingetixAlwaysAdmin = !!st?.alwaysRunAsAdmin;
      syncAlwaysAdminUI();

      // Auto-resume batch update queue after elevated relaunch
      if (window.electronAPI?.consumePendingElevatedQueue) {
        const qRes = await window.electronAPI.consumePendingElevatedQueue().catch(() => null);
        const pendingPkgs = qRes?.packages || [];
        if (pendingPkgs.length > 0) {
          const isEs = window.i18n?.currentLang === 'es';
          showToast(
            isEs
              ? `Ejecutando como Administrador — reanudando actualización (${pendingPkgs.length} apps)...`
              : `Elevated as Administrator — resuming batch update (${pendingPkgs.length} apps)...`,
            'success'
          );
          setTimeout(() => runDirectBatchQueue(pendingPkgs), 600);
        }
      }
    }).catch(() => {});
  }

  if (btnTitlebarAdmin) {
    btnTitlebarAdmin.addEventListener('click', async () => {
      const isEs = window.i18n?.currentLang === 'es';
      if (window.__wingetixIsAdmin) {
        showToast(
          isEs ? 'Wingetix ya se está ejecutando como Administrador.' : 'Wingetix is already running as Administrator.',
          'success'
        );
        return;
      }
      if (!window.electronAPI?.relaunchElevated) return;
      showToast(
        isEs ? 'Solicitando permisos de Administrador (UAC)...' : 'Requesting Administrator privileges (UAC)...',
        'info'
      );
      const r = await window.electronAPI.relaunchElevated({}).catch(() => null);
      if (!r?.success) {
        showToast(
          isEs ? 'Elevación UAC cancelada.' : 'UAC elevation cancelled.',
          'warning'
        );
      }
    });
  }

  window.__maybePromptBatchElevation = (packagesList, proceedFn) => {
    const pkgs = Array.isArray(packagesList) ? packagesList : [];
    // If already Administrator or single-app update, proceed immediately without modal
    if (window.__wingetixIsAdmin || pkgs.length < 2 || !window.electronAPI?.relaunchElevated) {
      proceedFn();
      return;
    }

    const modal = document.getElementById('modal-elevate-batch');
    if (!modal) {
      proceedFn();
      return;
    }

    const isEs = window.i18n?.currentLang === 'es';
    const titleEl = document.getElementById('elevate-modal-title');
    const subEl = document.getElementById('elevate-modal-sub');
    const descEl = document.getElementById('elevate-modal-desc');
    const alwaysLbl = document.getElementById('elevate-always-label');
    const chkAlways = document.getElementById('chk-elevate-always-admin');
    const btnContinue = document.getElementById('btn-elevate-continue');
    const btnConfirm = document.getElementById('btn-elevate-confirm');
    const btnClose = document.getElementById('btn-close-elevate-modal');

    if (titleEl) titleEl.textContent = isEs ? '¿Elevar a Administrador una sola vez?' : 'Elevate to Administrator Once?';
    if (subEl) subEl.textContent = isEs
      ? 'Evita tener que pulsar "Sí" en cada instalador del lote.'
      : 'Avoid clicking "Yes" repeatedly for every installer in your batch queue.';
    if (descEl) descEl.textContent = isEs
      ? `Wingetix se está ejecutando sin permisos de Administrador. Al actualizar ${pkgs.length} aplicaciones en lote, Windows puede pedir UAC para cada instalador. Si elevas una sola vez ahora, la cola se reanudará automáticamente sin interrupciones.`
      : `Wingetix is currently running without Administrator privileges. Updating ${pkgs.length} apps in a batch may trigger repeated Windows UAC prompts. Elevating once now will automatically resume this exact update queue unattended.`;
    if (alwaysLbl) alwaysLbl.textContent = isEs
      ? 'Ejecutar siempre Wingetix como Administrador (editable en el menú superior)'
      : 'Always launch Wingetix as Administrator (can be changed in the top-left menu)';
    if (btnContinue) btnContinue.textContent = isEs ? 'Seguir sin Admin' : 'Continue Without Admin';
    if (btnConfirm) {
      btnConfirm.disabled = false;
      btnConfirm.textContent = isEs ? 'Elevar una vez y Actualizar' : 'Elevate Once & Update';
    }
    if (chkAlways) chkAlways.checked = !!window.__wingetixAlwaysAdmin;

    const closeModal = () => modal.classList.add('hidden');
    if (btnClose) btnClose.onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };

    if (btnContinue) {
      btnContinue.onclick = () => {
        closeModal();
        proceedFn();
      };
    }

    if (btnConfirm) {
      btnConfirm.onclick = async () => {
        btnConfirm.disabled = true;
        btnConfirm.textContent = isEs ? 'Elevando...' : 'Elevating...';
        const saveAlways = !!(chkAlways && chkAlways.checked);
        const normalizedPkgs = pkgs.map(pkg => ({
          id: pkg.id,
          name: pkg.name || pkg.id,
          version: pkg.version || '',
          available: pkg.available || '',
          iconBase64: pkg.iconBase64 || '',
          source: pkg.source || 'winget',
          githubRepo: pkg.githubRepo || '',
          assetName: pkg.assetName || '',
          assetUrl: pkg.assetUrl || '',
          releaseUrl: pkg.releaseUrl || '',
          sizeMb: pkg.sizeMb || 0
        }));
        const res = await window.electronAPI.relaunchElevated({
          pendingPackages: normalizedPkgs,
          alwaysRunAsAdmin: saveAlways
        }).catch(() => null);
        if (!res?.success) {
          btnConfirm.disabled = false;
          btnConfirm.textContent = isEs ? 'Elevar una vez y Actualizar' : 'Elevate Once & Update';
          showToast(
            isEs ? 'Elevación UAC cancelada. Puedes pulsar "Seguir sin Admin".' : 'UAC elevation cancelled. You can click "Continue Without Admin".',
            'warning'
          );
        }
      };
    }

    modal.classList.remove('hidden');
  };

  // GitHub repository link
  if (menuOpenGithub) {
    menuOpenGithub.addEventListener('click', () => {
      closeDropdown();
      if (window.electronAPI && window.electronAPI.openExternalUrl) {
        window.electronAPI.openExternalUrl('https://github.com/joselyky/Wingetix');
      } else {
        window.open('https://github.com/joselyky/Wingetix', '_blank');
      }
    });
  }

  // Ko-fi support link
  const menuOpenKofi = document.getElementById('menu-open-kofi');
  if (menuOpenKofi) {
    menuOpenKofi.addEventListener('click', () => {
      closeDropdown();
      if (window.electronAPI && window.electronAPI.openExternalUrl) {
        window.electronAPI.openExternalUrl('https://ko-fi.com/joselyky');
      } else {
        window.open('https://ko-fi.com/joselyky', '_blank');
      }
    });
  }

  // About Wingetix & FAQ modal
  const menuOpenAbout = document.getElementById('menu-open-about');
  const modalAboutWingetix = document.getElementById('modal-about-wingetix');
  const btnCloseAboutModal = document.getElementById('btn-close-about-modal');
  const btnAboutCloseFooter = document.getElementById('btn-about-close-footer');
  const btnAboutGithub = document.getElementById('btn-about-github');
  const btnAboutWebsite = document.getElementById('btn-about-website');

  if (menuOpenAbout && modalAboutWingetix) {
    menuOpenAbout.addEventListener('click', () => {
      closeDropdown();
      modalAboutWingetix.classList.remove('hidden');
    });
  }
  const closeAboutModal = () => {
    if (modalAboutWingetix) modalAboutWingetix.classList.add('hidden');
  };
  if (btnCloseAboutModal) btnCloseAboutModal.addEventListener('click', closeAboutModal);
  if (btnAboutCloseFooter) btnAboutCloseFooter.addEventListener('click', closeAboutModal);
  if (modalAboutWingetix) {
    modalAboutWingetix.addEventListener('click', (e) => {
      if (e.target === modalAboutWingetix) closeAboutModal();
    });
  }
  if (btnAboutGithub) {
    btnAboutGithub.addEventListener('click', () => {
      if (window.electronAPI && window.electronAPI.openExternalUrl) {
        window.electronAPI.openExternalUrl('https://github.com/joselyky/Wingetix');
      } else {
        window.open('https://github.com/joselyky/Wingetix', '_blank');
      }
    });
  }
  if (btnAboutWebsite) {
    btnAboutWebsite.addEventListener('click', () => {
      if (window.electronAPI && window.electronAPI.openExternalUrl) {
        window.electronAPI.openExternalUrl('https://wingetix.com');
      } else {
        window.open('https://wingetix.com', '_blank');
      }
    });
  }

  // ─── GitHub Release Watcher Submenu Modal (v1.3.0) ────────────────────────
  const btnManageGhRepos = document.getElementById('btn-gh-manage-repos');
  const modalGhWatcher = document.getElementById('modal-github-watcher');
  const btnCloseGhWatcher = document.getElementById('btn-close-gh-watcher');
  const inputGhRepo = document.getElementById('input-gh-repo');
  const inputGhVer = document.getElementById('input-gh-version');
  const btnGhAdd = document.getElementById('btn-gh-add-repo');
  const ghErrorEl = document.getElementById('gh-watcher-error');
  const ghListEl = document.getElementById('gh-watched-list');

  const renderGhWatchedList = (repos = []) => {
    if (!ghListEl) return;
    const isEs = window.i18n?.currentLang === 'es';
    const titleEl = document.getElementById('gh-watcher-modal-title');
    const subEl = document.getElementById('gh-watcher-modal-sub');
    if (titleEl) titleEl.textContent = isEs ? 'Rastreador de GitHub Releases' : 'GitHub Release Watcher';
    if (subEl) subEl.textContent = isEs ? 'Sigue apps instaladas desde GitHub (ej. beeradmoore/dlss-swapper)' : 'Track apps installed from GitHub (e.g. beeradmoore/dlss-swapper)';
    if (btnGhAdd) btnGhAdd.textContent = isEs ? 'Seguir' : 'Track';
    if (inputGhVer) inputGhVer.placeholder = isEs ? 'Ver. actual (opc.)' : 'Current ver (opt.)';

    if (!repos || repos.length === 0) {
      ghListEl.innerHTML = `<div class="gh-watched-empty">${isEs ? 'Aún no sigues ningún repositorio de GitHub. Pega una URL o owner/repo arriba.' : 'No GitHub repositories tracked yet. Paste a GitHub URL or owner/repo above.'}</div>`;
      return;
    }

    ghListEl.innerHTML = '';
    repos.forEach(item => {
      const hasUpd = item.latestVersion && item.latestVersion !== item.installedVersion;
      const row = document.createElement('div');
      row.className = 'gh-watched-row';
      row.innerHTML = `
        <div class="gh-watched-row-info">
          <div class="gh-watched-row-name">
            <span>${sanitize(item.name || item.repo)}</span>
            <span class="selection-queue-status-pill ${hasUpd ? 'is-downloading' : 'is-completed'}">${hasUpd ? `${sanitize(item.installedVersion)} → ${sanitize(item.latestVersion)}` : `v${sanitize(item.latestVersion || item.installedVersion)}`}</span>
          </div>
          <div class="gh-watched-row-repo">${sanitize(item.repo)}${item.assetName ? ` · ${sanitize(item.assetName)}` : ''}</div>
        </div>
        <div class="gh-watched-row-actions">
          <button type="button" class="selection-queue-item-remove gh-open-link" title="${isEs ? 'Abrir Release en GitHub' : 'Open GitHub Release'}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          </button>
          <button type="button" class="selection-queue-item-remove gh-remove-btn" title="${isEs ? 'Dejar de seguir' : 'Stop tracking'}">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      `;
      row.querySelector('.gh-open-link').addEventListener('click', () => {
        if (window.electronAPI?.openExternalUrl && item.releaseUrl) {
          window.electronAPI.openExternalUrl(item.releaseUrl);
        }
      });
      row.querySelector('.gh-remove-btn').addEventListener('click', async () => {
        if (!window.electronAPI?.githubRemoveWatched) return;
        const res = await window.electronAPI.githubRemoveWatched(item.repo);
        if (res?.success) {
          renderGhWatchedList(res.repos);
          if (!isUpdating) handleScan(true);
        }
      });
      ghListEl.appendChild(row);
    });
  };

  if (btnManageGhRepos && modalGhWatcher) {
    btnManageGhRepos.addEventListener('click', async () => {
      if (ghErrorEl) ghErrorEl.classList.add('hidden');
      modalGhWatcher.classList.remove('hidden');
      if (window.electronAPI?.githubListWatched) {
        const res = await window.electronAPI.githubListWatched();
        renderGhWatchedList(res?.repos || []);
      }
    });
  }

  const closeGhModal = () => {
    if (modalGhWatcher) modalGhWatcher.classList.add('hidden');
  };
  if (btnCloseGhWatcher) btnCloseGhWatcher.addEventListener('click', closeGhModal);
  if (modalGhWatcher) {
    modalGhWatcher.addEventListener('click', (e) => {
      if (e.target === modalGhWatcher) closeGhModal();
    });
  }

  const submitGhRepo = async () => {
    if (!inputGhRepo || !btnGhAdd || !window.electronAPI?.githubAddWatched) return;
    const rawRepo = inputGhRepo.value.trim();
    if (!rawRepo) return;
    if (ghErrorEl) ghErrorEl.classList.add('hidden');
    btnGhAdd.disabled = true;
    const isEs = window.i18n?.currentLang === 'es';
    btnGhAdd.textContent = isEs ? 'Buscando...' : 'Checking...';
    try {
      const res = await window.electronAPI.githubAddWatched({
        repo: rawRepo,
        installedVersion: inputGhVer ? inputGhVer.value.trim() : ''
      });
      if (!res?.success) {
        if (ghErrorEl) {
          ghErrorEl.textContent = res?.error || 'Could not fetch GitHub release.';
          ghErrorEl.classList.remove('hidden');
        }
      } else {
        inputGhRepo.value = '';
        if (inputGhVer) inputGhVer.value = '';
        renderGhWatchedList(res.repos || []);
        showToast(isEs ? `Siguiendo ${res.entry.repo} (v${res.entry.latestVersion})` : `Tracking ${res.entry.repo} (v${res.entry.latestVersion})`, 'success');
        if (!isUpdating) handleScan(true);
      }
    } finally {
      btnGhAdd.disabled = false;
      btnGhAdd.textContent = isEs ? 'Seguir' : 'Track';
    }
  };

  if (btnGhAdd) btnGhAdd.addEventListener('click', submitGhRepo);
  if (inputGhRepo) {
    inputGhRepo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitGhRepo();
    });
  }

  // ── Fase C: Opt-In Developer Package Sources (pip, PowerShell, Choco, Scoop) ──
  const menuDevProviders = document.getElementById('menu-dev-providers');
  const btnOpenDevProviders = document.getElementById('btn-open-dev-providers');
  const modalDevProviders = document.getElementById('modal-dev-providers');
  const btnCloseDevProviders = document.getElementById('btn-close-dev-providers');
  const devProvidersListEl = document.getElementById('dev-providers-list');

  let devProvidersState = { powershell: false, pip: false, choco: false, scoop: false };
  let devProvidersDirty = false;
  let currentDevSourceFilter = 'all';

  const getPackageDevSourceKey = (pkg) => {
    const src = String((pkg && pkg.source) || '').toLowerCase();
    const id = String((pkg && pkg.id) || '').toLowerCase();
    if (src === 'pip' || src === 'pipx' || id.startsWith('pip:') || id.startsWith('pipx:')) return 'pip';
    if (src === 'psgallery' || id.startsWith('psgallery:')) return 'powershell';
    if (src === 'choco' || id.startsWith('choco:')) return 'choco';
    if (src === 'scoop' || id.startsWith('scoop:')) return 'scoop';
    return 'winget';
  };
  window.__getPackageDevSourceKey = getPackageDevSourceKey;
  window.__getDevSourceFilter = () => currentDevSourceFilter;

  const DEV_PROVIDER_META = [
    {
      key: 'pip',
      name: 'Python (pip)',
      chip: 'pip',
      chipClass: 'is-pip',
      descEn: 'Global Python packages via pip list --outdated (excludes .venv projects).',
      descEs: 'Paquetes globales de Python vía pip list --outdated (excluye entornos .venv).'
    },
    {
      key: 'powershell',
      name: 'PowerShell Gallery',
      chip: 'PSGallery',
      chipClass: 'is-psgallery',
      descEn: 'User-installed PowerShell modules via Get-InstalledModule / Find-Module.',
      descEs: 'Módulos de PowerShell instalados por el usuario vía Get-InstalledModule.'
    },
    {
      key: 'choco',
      name: 'Chocolatey',
      chip: 'Choco',
      chipClass: 'is-choco',
      descEn: 'Packages managed by Chocolatey via choco outdated -r.',
      descEs: 'Paquetes gestionados por Chocolatey vía choco outdated -r.'
    },
    {
      key: 'scoop',
      name: 'Scoop',
      chip: 'Scoop',
      chipClass: 'is-scoop',
      descEn: 'CLI tools & portable apps managed by Scoop via scoop status.',
      descEs: 'Herramientas CLI y portables gestionadas por Scoop vía scoop status.'
    }
  ];

  const syncDevProvidersSummaryUI = (devPackagesList = null) => {
    const isEs = window.i18n?.currentLang === 'es';
    const activeKeys = DEV_PROVIDER_META.filter(m => devProvidersState[m.key]);
    const activeCount = activeKeys.length;

    // Reset filter to 'all' if the selected provider was turned off
    if (currentDevSourceFilter !== 'all' && currentDevSourceFilter !== 'winget' && !devProvidersState[currentDevSourceFilter]) {
      currentDevSourceFilter = 'all';
    }

    const menuCount = document.getElementById('menu-dev-providers-count');
    const menuLabel = document.getElementById('menu-dev-providers-label');
    const barLabel = document.getElementById('dev-providers-bar-label');
    const btnLabel = document.getElementById('dev-providers-btn-label');
    const btnCount = document.getElementById('dev-providers-btn-count');
    const pillsWrap = document.getElementById('dev-providers-active-pills');

    if (menuCount) menuCount.textContent = String(activeCount);
    if (menuLabel) menuLabel.textContent = isEs ? 'Fuentes de Desarrollador' : 'Developer Sources';
    if (barLabel) barLabel.textContent = isEs ? 'Subapartados:' : 'Sources:';
    if (btnLabel) btnLabel.textContent = isEs ? 'Fuentes' : 'Sources';
    if (btnCount) btnCount.textContent = String(activeCount);

    if (pillsWrap) {
      const devPkgs = Array.isArray(devPackagesList)
        ? devPackagesList
        : (Array.isArray(filteredPackages)
            ? filteredPackages.filter(p => !isPinnedPackage(p) && getUpdateTabCategory(p) === 'developer')
            : []);

      const countByKey = { all: devPkgs.length, winget: 0, pip: 0, powershell: 0, choco: 0, scoop: 0 };
      devPkgs.forEach(p => {
        const k = getPackageDevSourceKey(p);
        countByKey[k] = (countByKey[k] || 0) + 1;
      });

      const subTabs = [
        { key: 'all', label: isEs ? 'Todos' : 'All', cls: 'is-all', count: countByKey.all },
        { key: 'winget', label: 'WinGet', cls: 'is-core', count: countByKey.winget },
        ...activeKeys.map(m => ({ key: m.key, label: m.chip, cls: m.chipClass, count: countByKey[m.key] || 0 }))
      ];

      pillsWrap.innerHTML = '';
      subTabs.forEach(st => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `dev-source-chip is-clickable ${st.cls}${currentDevSourceFilter === st.key ? ' is-selected' : ''}`;
        btn.innerHTML = `<span>${st.label}</span><span class="dev-source-chip-count">${st.count}</span>`;
        btn.addEventListener('click', () => {
          if (currentDevSourceFilter === st.key) return;
          currentDevSourceFilter = st.key;
          renderPackageTable(filteredPackages);
        });
        pillsWrap.appendChild(btn);
      });
    }
  };
  window.__syncDevProvidersSummaryUI = syncDevProvidersSummaryUI;

  // Load initial persisted devProviders from settings.json
  if (window.electronAPI?.getSettings) {
    window.electronAPI.getSettings().then(res => {
      if (res?.settings?.devProviders) {
        devProvidersState = { ...devProvidersState, ...res.settings.devProviders };
      }
      syncDevProvidersSummaryUI();
    }).catch(() => {});
  }

  const openDevProvidersModal = async () => {
    if (!modalDevProviders || !devProvidersListEl) return;
    if (typeof closeBrandMenu === 'function') closeBrandMenu();
    devProvidersDirty = false;
    const isEs = window.i18n?.currentLang === 'es';
    const titleEl = document.getElementById('dev-providers-modal-title');
    const subEl = document.getElementById('dev-providers-modal-sub');
    const footEl = document.getElementById('dev-providers-footer-note');
    if (titleEl) titleEl.textContent = isEs ? 'Fuentes de Desarrollador (Opt-In)' : 'Developer Sources (Opt-In)';
    if (subEl) subEl.textContent = isEs
      ? 'Desactivadas por defecto para mantener el arranque rápido. Activa solo los gestores instalados en tu PC.'
      : 'Disabled by default to keep scans fast. Enable extra developer managers installed on your PC.';
    if (footEl) footEl.textContent = isEs
      ? 'Guardado en settings.json (compatible con Modo Portable). Las actualizaciones aparecen en Developer & Tools.'
      : 'Saved in settings.json (Portable-compatible). Updates appear under Developer & Tools.';

    devProvidersListEl.innerHTML = `<div style="padding:18px;text-align:center;color:#9ca3af;font-size:12px;">${isEs ? 'Detectando gestores instalados...' : 'Detecting installed managers...'}</div>`;
    modalDevProviders.classList.remove('hidden');

    let statusMap = {};
    try {
      if (window.electronAPI?.getDevProvidersStatus) {
        const res = await window.electronAPI.getDevProvidersStatus();
        statusMap = res?.providers || {};
      }
    } catch (_) {}

    devProvidersListEl.innerHTML = '';
    DEV_PROVIDER_META.forEach(meta => {
      const st = statusMap[meta.key] || { available: false, enabled: !!devProvidersState[meta.key] };
      devProvidersState[meta.key] = !!st.enabled;
      const isAvail = !!st.available;
      const isOn = isAvail && !!st.enabled;

      const row = document.createElement('div');
      row.className = `dev-provider-row${isAvail ? '' : ' is-unavailable'}${isOn ? ' is-enabled' : ''}`;
      row.innerHTML = `
        <div class="dev-provider-info">
          <div class="dev-provider-title-row">
            <span class="dev-provider-name">${meta.name}</span>
            <span class="dev-provider-status-pill ${isAvail ? 'is-available' : 'is-missing'}">
              ${isAvail ? (isEs ? 'Instalado' : 'Available') : (isEs ? 'No instalado' : 'Not installed')}
            </span>
          </div>
          <div class="dev-provider-desc">${isEs ? meta.descEs : meta.descEn}</div>
        </div>
        <button type="button" class="dev-provider-toggle-btn" role="switch" aria-checked="${isOn ? 'true' : 'false'}" ${isAvail ? '' : 'disabled'} title="${isAvail ? (isEs ? 'Activar / Desactivar' : 'Enable / Disable') : (isEs ? 'No encontrado en PATH' : 'Not found in PATH')}">
          <span class="menu-toggle-switch${isOn ? ' on' : ''}">
            <span class="menu-toggle-thumb"></span>
          </span>
        </button>
      `;

      const toggleBtn = row.querySelector('.dev-provider-toggle-btn');
      const switchEl = row.querySelector('.menu-toggle-switch');
      if (isAvail) {
        const handleToggle = async () => {
          const nextVal = !devProvidersState[meta.key];
          devProvidersState[meta.key] = nextVal;
          devProvidersDirty = true;
          if (toggleBtn) toggleBtn.setAttribute('aria-checked', nextVal ? 'true' : 'false');
          if (switchEl) switchEl.classList.toggle('on', nextVal);
          row.classList.toggle('is-enabled', nextVal);
          syncDevProvidersSummaryUI();
          if (window.electronAPI?.saveSettings) {
            await window.electronAPI.saveSettings({ devProviders: { ...devProvidersState } }).catch(() => {});
          }
        };
        row.addEventListener('click', handleToggle);
      }
      devProvidersListEl.appendChild(row);
    });
    syncDevProvidersSummaryUI();
  };

  const closeDevProvidersModal = () => {
    if (modalDevProviders) modalDevProviders.classList.add('hidden');
    if (devProvidersDirty) {
      devProvidersDirty = false;
      if (!isUpdating) handleScan(true);
    }
  };

  if (menuDevProviders) menuDevProviders.addEventListener('click', openDevProvidersModal);
  if (btnOpenDevProviders) btnOpenDevProviders.addEventListener('click', openDevProvidersModal);
  if (btnCloseDevProviders) btnCloseDevProviders.addEventListener('click', closeDevProvidersModal);
  if (modalDevProviders) {
    modalDevProviders.addEventListener('click', (e) => {
      if (e.target === modalDevProviders) closeDevProvidersModal();
    });
  }

  // Open Portable / AppData Data Folder (.\data)
  const menuOpenDataFolder = document.getElementById('menu-open-data-folder');
  if (menuOpenDataFolder) {
    menuOpenDataFolder.addEventListener('click', () => {
      closeDropdown();
      if (window.electronAPI && typeof window.electronAPI.openDataFolder === 'function') {
        window.electronAPI.openDataFolder();
      }
    });
  }

  window.addEventListener('languageChanged', (e) => {
    onLanguageChanged(e.detail.lang);
  });

  // Apply default/active language immediately on boot (English 'en' by default)
  if (window.i18n) {
    window.i18n.setLanguage(window.i18n.currentLang || 'en');
  }

  // Load persistent settings from .\data\settings.json (Zero-Footprint USB Portable Mode)
  if (window.electronAPI && typeof window.electronAPI.getSettings === 'function') {
    window.electronAPI.getSettings().then((res) => {
      const cfg = res && res.settings;
      if (!cfg) return;
      if (cfg.userSelectedLanguage && (cfg.language === 'en' || cfg.language === 'es')) {
        try {
          localStorage.setItem('wingetix_lang', cfg.language);
          localStorage.setItem('wingetix_user_selected_lang', 'true');
        } catch (_) {}
        if (window.i18n && window.i18n.currentLang !== cfg.language) {
          window.i18n.setLanguage(cfg.language, false);
        }
      }
    }).catch(() => {});
  }

  // Check if language was chosen during installer execution and apply if user hasn't explicitly customized
  if (window.electronAPI && typeof window.electronAPI.getInstallerLanguage === 'function') {
    window.electronAPI.getInstallerLanguage().then((installerLang) => {
      if (installerLang && (installerLang === 'en' || installerLang === 'es')) {
        const hasManualChoice = localStorage.getItem('wingetix_user_selected_lang');
        if (!hasManualChoice && window.i18n && window.i18n.currentLang !== installerLang) {
          window.i18n.setLanguage(installerLang);
        }
      }
    }).catch(() => {});
  }
}

function onLanguageChanged(lang) {
  // 1. Sync custom dropdown labels
  syncCustomDropdown('dropdown-sort-packages', currentSortPackage);
  syncCustomDropdown('dropdown-sort-installed', currentSortInstalled);

  // 2. Refresh active package table if loaded
  if (allPackages && allPackages.length > 0) {
    renderPackageTable(filteredPackages);
  }

  // 3. Refresh installed apps table if loaded
  if (allInstalledApps && allInstalledApps.length > 0) {
    renderInstalledAppsTable(filteredInstalledApps);
  }

  // 4. Refresh restore points table & protection status if loaded
  if (typeof updateRestoreProtectionUI === 'function' && typeof currentRestoreEnabled === 'boolean') {
    updateRestoreProtectionUI(currentRestoreEnabled);
  }
  if (allRestorePoints && allRestorePoints.length > 0 && typeof renderRestorePointsList === 'function') {
    renderRestorePointsList(filteredRestorePoints);
  }

  // 5. Update status bar if currently idle
  if (!isUpdating) {
    resetStatusBar();
  }

  // 6. Update selection counts and button labels
  if (typeof updateInstalledSelectionStats === 'function') {
    updateInstalledSelectionStats();
  }

  // 7. Refresh GPU dashboard if loaded
  if (currentGpuData && typeof renderGpuInfo === 'function') {
    renderGpuInfo(currentGpuData);
  }

  // 8. Refresh System Mode badge (Portable vs Installed)
  if (window._lastSystemInfo && typeof updateSystemModeBadge === 'function') {
    updateSystemModeBadge(window._lastSystemInfo);
  }
}

// ─── Window Controls ───────────────────────────────────────────────────────────
function bindWindowControls() {
  if (btnMinimize) btnMinimize.addEventListener('click', () => window.electronAPI.minimizeWindow());
  if (btnMaximize) btnMaximize.addEventListener('click', () => window.electronAPI.maximizeWindow());
  if (btnClose)    btnClose.addEventListener('click',    () => window.electronAPI.closeWindow());
}

// ─── Action Buttons ────────────────────────────────────────────────────────────
function bindActionButtons() {
  if (btnScan) btnScan.addEventListener('click', () => handleScan(true));
  if (btnUpdateSelected) btnUpdateSelected.addEventListener('click', handleUpdateSelected);
  if (btnUpdateAll) btnUpdateAll.addEventListener('click', handleUpdateAll);
  if (btnUpdateEverything) {
    btnUpdateEverything.addEventListener('click', handleUpdateEverything);
  }
  if (btnSelectAll) btnSelectAll.addEventListener('click', () => setAllCheckboxes(true));
  if (btnDeselectAll) btnDeselectAll.addEventListener('click', () => setAllCheckboxes(false));
  if (chkAllHeader) chkAllHeader.addEventListener('change', () => setAllCheckboxes(chkAllHeader.checked));

  const btnExport = document.getElementById('btn-export-packages');
  if (btnExport) btnExport.addEventListener('click', handleExportPackages);

  const btnImport = document.getElementById('btn-import-packages');
  if (btnImport) btnImport.addEventListener('click', handleImportPackages);
}

// ─── Export & Import WinGet Packages ───────────────────────────────────────────
async function handleExportPackages() {
  if (isUpdating) return;
  setStatusBar('Exportando software...', 'Generando archivo de paquetes JSON con WinGet...', null, 'busy');
  try {
    const res = await window.electronAPI.exportPackages();
    if (res.canceled) {
      resetStatusBar();
      return;
    }
    if (res.success) {
      const isEs = window.i18n?.currentLang === 'es';
      showToast(isEs ? 'Lista exportada con éxito.' : 'Package list exported successfully.', 'success');
      setStatusBar('Exportación completada', `Archivo guardado en: ${res.filePath}`, 100, 'idle');
    } else {
      const isEs = window.i18n?.currentLang === 'es';
      showToast(isEs ? `Error al exportar: ${res.error || 'Código ' + res.code}` : `Export failed: ${res.error || 'Code ' + res.code}`, 'error');
      setStatusBar('Error al exportar', res.error || 'Fallo de WinGet', 0, 'error');
    }
  } catch (err) {
    const isEs = window.i18n?.currentLang === 'es';
    showToast(isEs ? `Error inesperado: ${err.message}` : `Unexpected error: ${err.message}`, 'error');
  }
}

async function handleImportPackages() {
  if (isUpdating) return;
  try {
    setStatusBar('Importando software...', 'Selecciona un archivo JSON de WinGet para restaurar aplicaciones...', null, 'busy');
    const res = await window.electronAPI.importPackages();
    if (res.canceled) {
      resetStatusBar();
      return;
    }
    const isEs = window.i18n?.currentLang === 'es';
    if (res.success) {
      showToast(isEs ? 'Importación e instalación completada.' : 'Import and installation completed.', 'success');
      setStatusBar('Importación completada', `Paquetes instalados desde: ${res.filePath}`, 100, 'idle');
      handleScan(true);
    } else {
      showToast(isEs ? `Error al importar: ${res.error || 'Código ' + res.code}` : `Import failed: ${res.error || 'Code ' + res.code}`, 'error');
      setStatusBar('Error al importar', res.error || 'Fallo de WinGet', 0, 'error');
    }
  } catch (err) {
    const isEs = window.i18n?.currentLang === 'es';
    showToast(isEs ? `Error inesperado: ${err.message}` : `Unexpected error: ${err.message}`, 'error');
  }
}

// ─── Keyboard Shortcuts ────────────────────────────────────────────────────────
function bindKeyboardShortcuts() {
  window.addEventListener('keydown', (e) => {
    // 1. Ctrl + F -> Enfocar búsqueda según vista activa
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      if (currentMainView === 'updates') {
        const inp = document.getElementById('search-input');
        if (inp) { inp.focus(); inp.select(); }
      } else if (currentMainView === 'uninstaller') {
        const inp = document.getElementById('search-installed-input');
        if (inp) { inp.focus(); inp.select(); }
      } else if (currentMainView === 'restore') {
        const inp = document.getElementById('search-restore-input');
        if (inp) { inp.focus(); inp.select(); }
      }
      return;
    }

    // 2. F5 o Ctrl + R -> Recargar / Re-escanear según la vista
    if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) {
      e.preventDefault();
      if (isUpdating) return;
      if (currentMainView === 'updates') {
        handleScan(true);
      } else if (currentMainView === 'uninstaller') {
        handleScanInstalled();
      } else if (currentMainView === 'gpu') {
        handleDetectGpu();
      } else if (currentMainView === 'restore') {
        handleLoadRestorePoints(false);
      }
      return;
    }

    // 3. Escape -> Cerrar modal de advertencia o limpiar buscador
    if (e.key === 'Escape') {
      const modal = document.getElementById('confirm-modal');
      if (modal && !modal.classList.contains('hidden')) {
        e.preventDefault();
        closeModal();
        return;
      }
      const restoreModal = document.getElementById('modal-create-restore');
      if (restoreModal && !restoreModal.classList.contains('hidden')) {
        e.preventDefault();
        restoreModal.classList.add('hidden');
        return;
      }
      const updateModal = document.getElementById('app-update-modal');
      if (updateModal && !updateModal.classList.contains('hidden')) {
        e.preventDefault();
        closeAppUpdateModal();
        return;
      }
      const aboutModal = document.getElementById('modal-about-wingetix');
      if (aboutModal && !aboutModal.classList.contains('hidden')) {
        e.preventDefault();
        aboutModal.classList.add('hidden');
        return;
      }
      const shieldModal = document.getElementById('modal-platform-shield');
      if (shieldModal && !shieldModal.classList.contains('hidden')) {
        e.preventDefault();
        shieldModal.classList.add('hidden');
        return;
      }
      const activeInput = document.activeElement;
      if (activeInput && (activeInput.id === 'search-input' || activeInput.id === 'search-installed-input' || activeInput.id === 'search-restore-input')) {
        if (activeInput.value) {
          e.preventDefault();
          activeInput.value = '';
          activeInput.dispatchEvent(new Event('input'));
        } else {
          activeInput.blur();
        }
      }
    }
  });
}

// ─── Live Download & Update Queue ─────────────────────────────────────────────
function bindQueueEvents() {
  if (btnToggleQueueCollapse && queueDrawer) {
    btnToggleQueueCollapse.addEventListener('click', () => {
      queueDrawer.classList.toggle('collapsed');
    });
  }
  if (btnCloseQueue && queueDrawer) {
    btnCloseQueue.addEventListener('click', () => {
      queueDrawer.classList.add('hidden');
    });
  }
  if (btnStatusQueueToggle && queueDrawer) {
    btnStatusQueueToggle.addEventListener('click', () => {
      queueDrawer.classList.toggle('hidden');
      queueDrawer.classList.remove('collapsed');
    });
  }

  if (btnCancelOperation) {
    btnCancelOperation.addEventListener('click', () => {
      if (currentActiveOperation === 'upgrade') {
        btnCancelOperation.disabled = true;
        if (btnCancelOperationText) btnCancelOperationText.textContent = (window.i18n && window.i18n.t) ? window.i18n.t('status_cancelling') : 'Cancelando...';
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('status_cancelling') : 'Cancelando actualizaciones...', 'warning');
        setStatusBar(T('status_cancelling_op'), T('status_cancelling_upgrade_sub'), null, 'error');
        if (window.electronAPI && window.electronAPI.cancelUpgrade) {
          window.electronAPI.cancelUpgrade();
        }
      } else if (currentActiveOperation === 'uninstall') {
        isBatchUninstallCancelled = true;
        btnCancelOperation.disabled = true;
        if (btnCancelOperationText) btnCancelOperationText.textContent = (window.i18n && window.i18n.t) ? window.i18n.t('status_cancelling') : 'Cancelando...';
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('status_cancelling') : 'Cancelando desinstalación...', 'warning');
        setStatusBar(T('status_cancelling_op'), T('status_cancelling_uninstall_sub'), null, 'error');
        if (window.electronAPI && window.electronAPI.cancelUninstall) {
          window.electronAPI.cancelUninstall();
        }
      }
    });
  }

  if (btnCancelQueue) {
    btnCancelQueue.addEventListener('click', () => {
      if (currentActiveOperation === 'upgrade') {
        btnCancelQueue.disabled = true;
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('status_cancelling') : 'Cancelando cola de actualizaciones...', 'warning');
        if (window.electronAPI && window.electronAPI.cancelUpgrade) {
          window.electronAPI.cancelUpgrade();
        }
      }
    });
  }

  if (window.electronAPI && window.electronAPI.onQueueInit) {
    window.electronAPI.onQueueInit(data => {
      initQueueUI(data.queue || []);
    });
  }

  if (window.electronAPI && window.electronAPI.onQueueUpdate) {
    window.electronAPI.onQueueUpdate(data => {
      updateQueueUI(data);
      if (data && (data.status === 'completed' || data.status === 'done' || data.status === 'error')) {
        const qItem = (currentQueueItems || []).find(q => q.id === data.pkgId);
        const name = qItem?.name || data.pkgId || 'Package';
        const verTransition = (qItem?.version && qItem?.available)
          ? `${qItem.version} → ${qItem.available}`
          : (qItem?.available || '');
        const isErr = data.status === 'error';
        logActivityEvent({
          action: 'update',
          target: name,
          details: isErr ? (data.message || verTransition || 'Update failed') : (verTransition || data.message || 'Updated'),
          status: isErr ? 'error' : 'success'
        });
      }
    });
  }

  if (window.electronAPI && window.electronAPI.onQueueCancel) {
    window.electronAPI.onQueueCancel(data => {
      cancelAllQueueItems(data?.message || T('queue_msg_cancelled_user'));
    });
  }
}

function showCancelButton(type = 'update') {
  if (!btnCancelOperation) return;
  btnCancelOperation.classList.remove('hidden');
  btnCancelOperation.disabled = false;
  const labelKey = type === 'uninstall' ? 'btn_cancel_uninstall' : 'btn_cancel_update';
  const defaultText = type === 'uninstall' ? 'Cancelar Desinstalación' : 'Cancelar Actualización';
  const text = (window.i18n && window.i18n.t) ? window.i18n.t(labelKey) : defaultText;
  if (btnCancelOperationText) btnCancelOperationText.textContent = text;
  if (type === 'update' && btnCancelQueue) {
    btnCancelQueue.classList.remove('hidden');
    btnCancelQueue.disabled = false;
  }
}

function hideCancelButton() {
  if (btnCancelOperation) {
    btnCancelOperation.classList.add('hidden');
    btnCancelOperation.disabled = false;
  }
  if (btnCancelQueue) {
    btnCancelQueue.classList.add('hidden');
    btnCancelQueue.disabled = false;
  }
  currentActiveOperation = null;
}

function cancelAllQueueItems(msg = T('queue_msg_cancelled_user')) {
  if (!currentQueueItems) return;
  currentQueueItems.forEach(item => {
    if (!sessionCompletedPkgIds.has(item.id)) {
      updateQueueUI({
        pkgId: item.id,
        status: 'cancelled',
        message: msg
      });
    }
  });
}

function escapeQueueId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function initQueueUI(items) {
  currentQueueItems = items || [];
  // Render live progress exclusively inside the right-side Updates Selection Drawer
  initRightDrawerLiveQueue(currentQueueItems);
}

function updateQueueUI(data) {
  if (!data || !data.pkgId) return;

  // If already completed in this session, ignore any lagging downloading/installing events
  if (sessionCompletedPkgIds && sessionCompletedPkgIds.has(data.pkgId) && data.status !== 'completed') {
    return;
  }

  if (data.status === 'completed') {
    sessionCompletedPkgIds.add(data.pkgId);
    // Immediately remove from pending table so the user sees live progress
    allPackages = allPackages.filter(p => p.id !== data.pkgId);
    filteredPackages = filteredPackages.filter(p => p.id !== data.pkgId);
    selectedPackageIds.delete(data.pkgId);
    renderPackageTable(filteredPackages);
    updateStats();
  }

  updateRightDrawerLiveItem(data);
}

// ─── Filter & Sort State ───────────────────────────────────────────────────────
let currentSortPackage = 'name-asc';
let currentSortInstalled = 'name-asc';

function sortPackageList(list, sortKey) {
  switch (sortKey) {
    case 'name-asc':
      list.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
      break;
    case 'name-desc':
      list.sort((a, b) => (b.name || '').localeCompare(a.name || '', undefined, { sensitivity: 'base' }));
      break;
    case 'creator-asc':
      list.sort((a, b) => (a.publisher || a.id || '').localeCompare(b.publisher || b.id || '', undefined, { sensitivity: 'base' }));
      break;
    case 'creator-desc':
      list.sort((a, b) => (b.publisher || b.id || '').localeCompare(a.publisher || a.id || '', undefined, { sensitivity: 'base' }));
      break;
    case 'size-desc':
      list.sort((a, b) => (Number(b.sizeMb) || 0) - (Number(a.sizeMb) || 0));
      break;
    case 'size-asc':
      list.sort((a, b) => (Number(a.sizeMb) || 0) - (Number(b.sizeMb) || 0));
      break;
    case 'id-asc':
      list.sort((a, b) => (a.id || '').localeCompare(b.id || '', undefined, { sensitivity: 'base' }));
      break;
    case 'id-desc':
      list.sort((a, b) => (b.id || '').localeCompare(a.id || '', undefined, { sensitivity: 'base' }));
      break;
    case 'version-asc':
      list.sort((a, b) => (a.version || '').localeCompare(b.version || '', undefined, { numeric: true }));
      break;
    case 'version-desc':
      list.sort((a, b) => (b.version || '').localeCompare(a.version || '', undefined, { numeric: true }));
      break;
    case 'available-asc':
      list.sort((a, b) => (a.available || '').localeCompare(b.available || '', undefined, { numeric: true }));
      break;
    case 'available-desc':
      list.sort((a, b) => (b.available || '').localeCompare(a.available || '', undefined, { numeric: true }));
      break;
    default:
      break;
  }
}

function sortInstalledList(list, sortKey) {
  switch (sortKey) {
    case 'name-asc':
      list.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
      break;
    case 'name-desc':
      list.sort((a, b) => (b.name || '').localeCompare(a.name || '', undefined, { sensitivity: 'base' }));
      break;
    case 'creator-asc':
      list.sort((a, b) => (a.publisher || '').localeCompare(b.publisher || '', undefined, { sensitivity: 'base' }));
      break;
    case 'creator-desc':
      list.sort((a, b) => (b.publisher || '').localeCompare(a.publisher || '', undefined, { sensitivity: 'base' }));
      break;
    case 'size-desc':
      list.sort((a, b) => (Number(b.sizeMb) || 0) - (Number(a.sizeMb) || 0));
      break;
    case 'size-asc':
      list.sort((a, b) => (Number(a.sizeMb) || 0) - (Number(b.sizeMb) || 0));
      break;
    case 'version-asc':
      list.sort((a, b) => (a.version || '').localeCompare(b.version || '', undefined, { numeric: true }));
      break;
    case 'version-desc':
      list.sort((a, b) => (b.version || '').localeCompare(a.version || '', undefined, { numeric: true }));
      break;
    default:
      break;
  }
}

function applyPackageFilters() {
  const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
  const sortSelect = document.getElementById('sort-packages-select');
  if (sortSelect) currentSortPackage = sortSelect.value;

  filteredPackages = allPackages.filter(pkg => {
    return !query ||
      (pkg.name && pkg.name.toLowerCase().includes(query)) ||
      (pkg.id && pkg.id.toLowerCase().includes(query)) ||
      (pkg.publisher && pkg.publisher.toLowerCase().includes(query));
  });

  sortPackageList(filteredPackages, currentSortPackage);
  renderPackageTable(filteredPackages);
  updateStats();
  updateTableSortIndicators();
}

function applyInstalledFilters() {
  const searchInstalledInput = document.getElementById('search-installed-input');
  const query = searchInstalledInput ? searchInstalledInput.value.trim().toLowerCase() : '';
  const sortSelect = document.getElementById('sort-installed-select');
  if (sortSelect) currentSortInstalled = sortSelect.value;

  filteredInstalledApps = allInstalledApps.filter(app => {
    return !query ||
      (app.name && app.name.toLowerCase().includes(query)) ||
      (app.publisher && app.publisher.toLowerCase().includes(query));
  });

  sortInstalledList(filteredInstalledApps, currentSortInstalled);
  renderInstalledAppsTable(filteredInstalledApps);
  updateInstalledTableSortIndicators();
}

function syncCustomDropdown(dropdownId, value) {
  const dropdown = document.getElementById(dropdownId);
  if (!dropdown) return;
  const items = dropdown.querySelectorAll('.custom-dropdown-item');
  const label = dropdown.querySelector('.custom-dropdown-label');

  items.forEach(item => {
    if (item.dataset.value === value) {
      items.forEach(i => i.classList.remove('selected'));
      item.classList.add('selected');
      const textSpan = item.querySelector('.custom-dropdown-item-left span');
      if (label && textSpan) {
        label.textContent = textSpan.textContent.trim();
      }
    }
  });
}

function initCustomDropdowns() {
  const dropdowns = document.querySelectorAll('.custom-dropdown');

  dropdowns.forEach(dropdown => {
    const trigger = dropdown.querySelector('.custom-dropdown-trigger');
    const label = dropdown.querySelector('.custom-dropdown-label');
    const items = dropdown.querySelectorAll('.custom-dropdown-item');
    const hiddenSelect = dropdown.querySelector('select');

    if (!trigger) return;

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = dropdown.classList.contains('open');
      dropdowns.forEach(d => {
        d.classList.remove('open');
        const t = d.querySelector('.custom-dropdown-trigger');
        if (t) t.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        dropdown.classList.add('open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });

    items.forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const val = item.dataset.value;
        const textSpan = item.querySelector('.custom-dropdown-item-left span');
        const text = textSpan ? textSpan.textContent.trim() : item.textContent.trim();

        items.forEach(i => i.classList.remove('selected'));
        item.classList.add('selected');

        if (label) label.textContent = text;
        if (hiddenSelect) {
          hiddenSelect.value = val;
          hiddenSelect.dispatchEvent(new Event('change'));
        }

        dropdown.classList.remove('open');
        trigger.setAttribute('aria-expanded', 'false');
      });
    });
  });

  // Close when clicking outside
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.custom-dropdown')) {
      dropdowns.forEach(d => {
        d.classList.remove('open');
        const t = d.querySelector('.custom-dropdown-trigger');
        if (t) t.setAttribute('aria-expanded', 'false');
      });
    }
  });

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      dropdowns.forEach(d => {
        d.classList.remove('open');
        const t = d.querySelector('.custom-dropdown-trigger');
        if (t) t.setAttribute('aria-expanded', 'false');
      });
    }
  });
}

function updateTableSortIndicators() {
  document.querySelectorAll('#package-table-wrapper th.th-sortable').forEach(th => {
    th.classList.remove('sorted-asc', 'sorted-desc');
    const sortField = th.dataset.sort;
    if (currentSortPackage === `${sortField}-asc`) {
      th.classList.add('sorted-asc');
    } else if (currentSortPackage === `${sortField}-desc`) {
      th.classList.add('sorted-desc');
    }
  });
  syncCustomDropdown('dropdown-sort-packages', currentSortPackage);
}

function updateInstalledTableSortIndicators() {
  document.querySelectorAll('#installed-apps-table-wrapper th.th-sortable').forEach(th => {
    th.classList.remove('sorted-asc', 'sorted-desc');
    const sortField = th.dataset.sortInstalled;
    if (currentSortInstalled === `${sortField}-asc`) {
      th.classList.add('sorted-asc');
    } else if (currentSortInstalled === `${sortField}-desc`) {
      th.classList.add('sorted-desc');
    }
  });
  syncCustomDropdown('dropdown-sort-installed', currentSortInstalled);
}

// ─── Instant Search Debounce Helper (150ms) ──────────────────────────────────
function debounce(fn, delay = 150) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn.apply(this, args);
    }, delay);
  };
}

// ─── Search & Sort Filter Listeners ──────────────────────────────────────────
function bindSearch() {
  initCustomDropdowns();

  const debouncedPackageFilter = debounce(() => {
    applyPackageFilters();
  }, 150);

  if (searchInput) {
    searchInput.addEventListener('input', debouncedPackageFilter);
  }

  const sortSelect = document.getElementById('sort-packages-select');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      currentSortPackage = sortSelect.value;
      applyPackageFilters();
    });
  }

  // Header column click sort for updater
  document.querySelectorAll('#package-table-wrapper th.th-sortable').forEach(th => {
    th.addEventListener('click', () => {
      const sortField = th.dataset.sort;
      if (!sortField) return;
      let newSort = `${sortField}-asc`;
      if (currentSortPackage === `${sortField}-asc`) {
        newSort = `${sortField}-desc`;
      }
      currentSortPackage = newSort;
      if (sortSelect) sortSelect.value = newSort;
      applyPackageFilters();
    });
  });

  const debouncedInstalledFilter = debounce(() => {
    applyInstalledFilters();
  }, 150);

  const searchInstalledInput = document.getElementById('search-installed-input');
  if (searchInstalledInput) {
    searchInstalledInput.addEventListener('input', debouncedInstalledFilter);
  }

  const sortInstalledSelect = document.getElementById('sort-installed-select');
  if (sortInstalledSelect) {
    sortInstalledSelect.addEventListener('change', () => {
      currentSortInstalled = sortInstalledSelect.value;
      applyInstalledFilters();
    });
  }

  // Header column click sort for uninstaller
  document.querySelectorAll('#installed-apps-table-wrapper th.th-sortable').forEach(th => {
    th.addEventListener('click', () => {
      const sortField = th.dataset.sortInstalled;
      if (!sortField) return;
      let newSort = `${sortField}-asc`;
      if (currentSortInstalled === `${sortField}-asc`) {
        newSort = `${sortField}-desc`;
      }
      currentSortInstalled = newSort;
      if (sortInstalledSelect) sortInstalledSelect.value = newSort;
      applyInstalledFilters();
    });
  });
}

// ─── System Info ───────────────────────────────────────────────────────────────
function updateSystemModeBadge(info) {
  const sysMode = document.getElementById('sys-mode');
  if (!sysMode || !info) return;
  const isPortable = !!info.isPortable;
  const t = (window.i18n && window.i18n.t) ? window.i18n.t : (k => k);
  sysMode.textContent = isPortable ? t('sys_mode_portable') : t('sys_mode_installed');
  sysMode.classList.toggle('is-portable', isPortable);
  sysMode.classList.toggle('is-installed', !isPortable);
  const baseTooltip = isPortable ? t('sys_mode_portable_tooltip') : t('sys_mode_installed_tooltip');
  sysMode.title = info.settingsPath ? `${baseTooltip}\n${info.settingsPath}` : baseTooltip;
  if (!sysMode.dataset.boundClick) {
    sysMode.dataset.boundClick = 'true';
    sysMode.addEventListener('click', () => {
      if (window.electronAPI && typeof window.electronAPI.openDataFolder === 'function') {
        window.electronAPI.openDataFolder();
      }
    });
  }
}

async function loadSystemInfo() {
  try {
    const info = await window.electronAPI.getSystemInfo();
    window._lastSystemInfo = info;
    sysHost.textContent = info.hostname ?? '—';
    if (info.osName) {
      sysOs.textContent = info.osName;
    } else if (info.release) {
      const parts = String(info.release).split('.');
      const build = parseInt(parts[2] || '0', 10);
      sysOs.textContent = (parts[0] === '10' && build >= 22000) ? 'Windows 11' : `Windows ${info.release}`;
    } else {
      sysOs.textContent = 'Windows';
    }
    if (sysRam) {
      sysRam.textContent = formatBytes(info.freeMemory) + ' libre';
    }
    updateSystemModeBadge(info);
  } catch (e) {
    sysHost.textContent = '—';
  }
}

// ─── Scan for Upgrades ─────────────────────────────────────────────────────────
async function handleScan(manualTrigger = false) {
  if (isUpdating) return;

  if (manualTrigger) {
    sessionCompletedPkgIds.clear();
  }

  setUIBusy(true, 'scan');
  showState('loading');
  clearLog();
  setStatusBar('Buscando actualizaciones...', 'Consultando repositorio de winget...', null, 'busy');

  try {
    await loadPinnedPackages();
    const result = await window.electronAPI.listUpgrades();

    if (!result.success && !result.packages) {
      if (result.wingetMissing || result.error?.toLowerCase().includes('winget') || result.error?.toLowerCase().includes('not recognized') || result.error?.toLowerCase().includes('no se reconoce')) {
        showWinGetActivationPrompt();
        showToast(window.i18n ? window.i18n.t('winget_missing_title') : 'WinGet Engine Required', 'warning');
        return;
      }
      throw new Error(result.error ?? 'Error desconocido al ejecutar winget.');
    }

    const rawPackages = result.packages ?? [];
    // Exclude system runtimes, drivers, and framework packages to prevent OS corruption
    allPackages = rawPackages.filter(pkg => !sessionCompletedPkgIds.has(pkg.id) && !isSystemPackage(pkg));

    // Ensure all pinned packages are present so they display in the Pinned tab
    pinnedPackages.forEach(pin => {
      if (!allPackages.some(p => p.id === pin.id)) {
        allPackages.push(pin);
      }
    });

    selectedPackageIds.clear();

    if (searchInput) searchInput.value = '';
    applyPackageFilters();

    const actionable = allPackages.filter(p => !isPinnedPackage(p));
    if (actionable.length === 0 && pinnedPackages.length === 0) {
      showState('empty');
      setStatusBar('Sistema al día', 'No se encontraron actualizaciones pendientes', 100, 'idle');
      showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_system_uptodate') : 'Your system is up to date.', 'success');
    } else {
      showState('table');
      setStatusBar('Escaneo finalizado', `${actionable.length} actualización(es) disponible(s)`, 100, 'idle');
      showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_updates_found', { count: actionable.length }) : `${actionable.length} update(s) found.`, 'info');
    }

    updateStats();
    setTimeout(() => resetStatusBar(), 3500);
  } catch (err) {
    showState('idle');
    setStatusBar('Error al escanear', err.message, 0, 'error');
    if (err.message?.toLowerCase().includes('winget') || err.message?.toLowerCase().includes('not recognized') || err.message?.toLowerCase().includes('no se reconoce')) {
      showWinGetActivationPrompt();
    } else {
      showToast('Error al escanear: ' + err.message, 'error');
    }
  } finally {
    setUIBusy(false);
  }
}

// ─── Optional Pre-Update Restore Point Toggle ─────────────────────────────────
(function initUpdateRestorePointToggle() {
  const init = () => {
    const chk = document.getElementById('chk-update-restore-point');
    if (!chk) return;
    chk.checked = localStorage.getItem('wingetix_update_restore_point') === 'true';
    chk.addEventListener('change', () => {
      localStorage.setItem('wingetix_update_restore_point', chk.checked ? 'true' : 'false');
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

async function maybeCreatePreUpdateRestorePoint(packages) {
  const chk = document.getElementById('chk-update-restore-point');
  if (!chk || !chk.checked || !Array.isArray(packages) || packages.length < 2) return;
  const isEs = !!(window.i18n && window.i18n.currentLang === 'es');
  const desc = `Wingetix - Batch Update (${packages.length} apps)`;
  setStatusBar(
    isEs ? 'Creando punto de restauración previo...' : 'Creating pre-update restore point...',
    isEs ? `Protegiendo el sistema antes de actualizar ${packages.length} apps...` : `Creating safety snapshot before updating ${packages.length} apps...`,
    4,
    'busy'
  );
  showToast(
    isEs ? `Creando punto de restauración antes de actualizar ${packages.length} apps...` : `Creating restore point before updating ${packages.length} apps...`,
    'info'
  );
  try {
    const res = await window.electronAPI.createRestorePoint(desc);
    if (res && res.success) {
      showToast(isEs ? 'Punto de restauración creado. Iniciando actualizaciones...' : 'Restore point created. Starting updates...', 'success');
      if (typeof logActivityEvent === 'function') {
        logActivityEvent({ action: 'restore', target: desc, status: 'success' });
      }
    } else {
      showToast(
        isEs ? 'No se pudo crear el punto de restauración (continuando con las actualizaciones)...' : 'Restore point skipped (continuing with updates)...',
        'warning'
      );
    }
  } catch (_) {
    // Non-blocking: always continue with updates
  }
}

// ─── Update Selected Packages ──────────────────────────────────────────────────
function handleUpdateSelected() {
  if (isUpdating) return;

  const selectedPackages = getSelectedPackages().filter(pkg => !isSystemPackage(pkg) && !isPinnedPackage(pkg));
  if (selectedPackages.length === 0) {
    if (currentTab === 'pinned') {
      showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_pinned_protected') : 'Selected applications are pinned and protected against updates.', 'info');
    } else {
      showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_select_at_least_one') : 'Select at least one application.', 'error');
    }
    return;
  }

  const proceedWithUpdateSelected = async () => {
    setUIBusy(true, 'update');
    currentActiveOperation = 'upgrade';
    showCancelButton('update');
    clearLog();
    await maybeCreatePreUpdateRestorePoint(selectedPackages);
    setupProgressTracking(selectedPackages.length, 'Actualizando paquetes');

    // Clean up previous listeners
    window.electronAPI.removeAllListeners('winget:log');
    window.electronAPI.removeAllListeners('winget:done');

    let completed = 0;

    window.electronAPI.onLog((data) => {
      appendLog(data.type, data.text);

      if (data.text.includes('▶ Actualizando:')) {
        const currentPkgName = data.text.replace('▶ Actualizando:', '').trim();
        setStatusBar(`Actualizando: ${currentPkgName}`, `Progreso: ${completed + 1} de ${selectedPackages.length}`, Math.round((completed / selectedPackages.length) * 100), 'busy');
      }

      // Detect package completion to advance progress
      if (data.type === 'success' && data.text.includes('✔')) {
        completed++;
        updateProgress(completed, selectedPackages.length);
      }
    });

    window.electronAPI.onDone((data) => {
      hideCancelButton();
      setUIBusy(false);

      if (data.cancelled) {
        hideProgress('Actualización cancelada', 'La operación fue cancelada por el usuario.');
        setStatusBar(T('status_update_cancelled_title'), T('status_op_cancelled_user_sub'), 100, 'error');
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_operation_cancelled') : 'Update cancelled by user.', 'warning');
      } else if (data.success) {
        hideProgress('Actualizaciones completadas', 'Todos los paquetes seleccionados fueron actualizados.');
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_updates_completed') : 'Updates completed successfully.', 'success');
        selectedPackageIds.clear();
        setTimeout(handleScan, 1200);
      } else {
        setStatusBar('Actualización finalizada con advertencias', 'Algunas actualizaciones fallaron o fueron canceladas.', 100, 'error');
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_updates_failed') : 'Some updates failed.', 'error');
      }

      // Refresh UI stats
      updateStats();
    });

    window.electronAPI.upgradePackages(selectedPackages);
  };

  if (typeof window.__maybePromptBatchElevation === 'function') {
    window.__maybePromptBatchElevation(selectedPackages, proceedWithUpdateSelected);
  } else {
    proceedWithUpdateSelected();
  }
}

// ─── Update All Packages ───────────────────────────────────────────────────────
function handleUpdateAll() {
  if (isUpdating) return;

  if (currentTab === 'pinned') {
    showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_pinned_protected_tab') : 'Applications in this tab are pinned and protected against updates.', 'info');
    return;
  }

  // Filter packages based on active tab (ensuring no system or pinned packages)
  const activePackages = allPackages.filter(pkg => getUpdateTabCategory(pkg) === currentTab && !isSystemPackage(pkg) && !isPinnedPackage(pkg));

  if (activePackages.length === 0) {
    showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_no_apps_tab') : 'No applications to update in this tab.', 'error');
    return;
  }

  const proceedWithUpdateAll = async () => {
    setUIBusy(true, 'update');
    currentActiveOperation = 'upgrade';
    showCancelButton('update');
    clearLog();
    await maybeCreatePreUpdateRestorePoint(activePackages);
    setupProgressTracking(activePackages.length, 'Actualizando pestaña');

    // Clean up previous listeners
    window.electronAPI.removeAllListeners('winget:log');
    window.electronAPI.removeAllListeners('winget:done');

    let completed = 0;

    window.electronAPI.onLog((data) => {
      appendLog(data.type, data.text);

      if (data.text.includes('▶ Actualizando:')) {
        const currentPkgName = data.text.replace('▶ Actualizando:', '').trim();
        setStatusBar(`Actualizando: ${currentPkgName}`, `Progreso: ${completed + 1} de ${activePackages.length}`, Math.round((completed / activePackages.length) * 100), 'busy');
      }

      // Detect package completion to advance progress
      if (data.type === 'success' && data.text.includes('✔')) {
        completed++;
        updateProgress(completed, activePackages.length);
      }
    });

    window.electronAPI.onDone((data) => {
      hideCancelButton();
      setUIBusy(false);

      if (data.cancelled) {
        hideProgress('Actualización cancelada', 'La operación fue cancelada por el usuario.');
        setStatusBar(T('status_update_cancelled_title'), T('status_op_cancelled_user_sub'), 100, 'error');
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_operation_cancelled') : 'Update cancelled by user.', 'warning');
      } else if (data.success) {
        hideProgress('Actualizaciones completadas', 'Todos los paquetes de la pestaña fueron actualizados.');
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_updates_completed') : 'Updates completed successfully.', 'success');
        activePackages.forEach(pkg => selectedPackageIds.delete(pkg.id));
        setTimeout(handleScan, 1200);
      } else {
        setStatusBar('Actualización finalizada con advertencias', 'Algunas actualizaciones fallaron o fueron canceladas.', 100, 'error');
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_updates_failed') : 'Some updates failed.', 'error');
      }

      // Refresh UI stats
      updateStats();
    });

    window.electronAPI.upgradePackages(activePackages.map(pkg => ({
      id: pkg.id,
      name: pkg.name || pkg.id,
      version: pkg.version || '',
      available: pkg.available || '',
      iconBase64: pkg.iconBase64 || '',
      source: pkg.source || 'winget'
    })));
  };

  if (typeof window.__maybePromptBatchElevation === 'function') {
    window.__maybePromptBatchElevation(activePackages, proceedWithUpdateAll);
  } else {
    proceedWithUpdateAll();
  }
}

// ─── Update Everything (Global All) ───────────────────────────────────────────
function handleUpdateEverything() {
  if (isUpdating) return;
  const safePackages = allPackages.filter(pkg => !isSystemPackage(pkg) && !isPinnedPackage(pkg));
  if (safePackages.length === 0) return;

  const warningMsg = T('confirm_update_everything_msg', { count: safePackages.length });

  showConfirmationModal(warningMsg, () => {
    const startAll = async () => {
    setUIBusy(true, 'update');
    currentActiveOperation = 'upgrade';
    showCancelButton('update');
    clearLog();
    await maybeCreatePreUpdateRestorePoint(safePackages);
    setupProgressTracking(safePackages.length);

    // Clean up previous listeners
    window.electronAPI.removeAllListeners('winget:log');
    window.electronAPI.removeAllListeners('winget:done');

    let completed = 0;

    window.electronAPI.onLog((data) => {
      appendLog(data.type, data.text);

      // Detect package completion to advance progress
      if (data.type === 'success' && data.text.includes('✔')) {
        completed++;
        updateProgress(completed, allPackages.length);
      }
    });

    window.electronAPI.onDone((data) => {
      hideCancelButton();
      setUIBusy(false);
      hideProgress();

      if (data.cancelled) {
        setStatusBar(T('status_update_cancelled_title'), T('status_op_cancelled_user_sub'), 100, 'error');
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_operation_cancelled') : 'Update cancelled by user.', 'warning');
      } else if (data.success) {
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_all_updated') : 'All applications updated.', 'success');
        selectedPackageIds.clear();
        setTimeout(handleScan, 1200);
      } else {
        showToast((window.i18n && window.i18n.t) ? window.i18n.t('toast_updates_failed') : 'Some updates failed. Check console.', 'error');
      }

      // Refresh UI stats
      updateStats();
    });

    window.electronAPI.upgradePackages(safePackages.map(pkg => ({
      id: pkg.id,
      name: pkg.name || pkg.id,
      version: pkg.version || '',
      available: pkg.available || '',
      iconBase64: pkg.iconBase64 || '',
      source: pkg.source || 'winget'
    })));
    };
    if (typeof window.__maybePromptBatchElevation === 'function') {
      window.__maybePromptBatchElevation(safePackages, startAll);
    } else {
      startAll();
    }
  });
}

// ─── Table Rendering ───────────────────────────────────────────────────────────
// ─── Tabs Controls ─────────────────────────────────────────────────────────────
function bindTabs() {
  if (tabEveryday) {
    tabEveryday.addEventListener('click', () => {
      if (currentTab === 'everyday') return;
      currentTab = 'everyday';
      tabEveryday.classList.add('active');
      if (tabDeveloper) tabDeveloper.classList.remove('active');
      if (tabPinned) tabPinned.classList.remove('active');
      const tabGithubEl = document.getElementById('tab-github');
      if (tabGithubEl) tabGithubEl.classList.remove('active');
      renderPackageTable(filteredPackages);
    });
  }
  if (tabDeveloper) {
    tabDeveloper.addEventListener('click', () => {
      if (currentTab === 'developer') return;
      currentTab = 'developer';
      tabDeveloper.classList.add('active');
      if (tabEveryday) tabEveryday.classList.remove('active');
      if (tabPinned) tabPinned.classList.remove('active');
      const tabGithubEl = document.getElementById('tab-github');
      if (tabGithubEl) tabGithubEl.classList.remove('active');
      renderPackageTable(filteredPackages);
    });
  }
  if (tabPinned) {
    tabPinned.addEventListener('click', () => {
      if (currentTab === 'pinned') return;
      currentTab = 'pinned';
      tabPinned.classList.add('active');
      if (tabEveryday) tabEveryday.classList.remove('active');
      if (tabDeveloper) tabDeveloper.classList.remove('active');
      const tabGithubEl = document.getElementById('tab-github');
      if (tabGithubEl) tabGithubEl.classList.remove('active');
      renderPackageTable(filteredPackages);
    });
  }
  const tabGithubEl = document.getElementById('tab-github');
  if (tabGithubEl) {
    tabGithubEl.addEventListener('click', () => {
      if (currentTab === 'github') return;
      currentTab = 'github';
      tabGithubEl.classList.add('active');
      if (tabEveryday) tabEveryday.classList.remove('active');
      if (tabDeveloper) tabDeveloper.classList.remove('active');
      if (tabPinned) tabPinned.classList.remove('active');
      renderPackageTable(filteredPackages);
    });
  }

  // Bind inline GitHub tab form
  const inputGhTabRepo = document.getElementById('input-gh-tab-repo');
  const inputGhTabVer = document.getElementById('input-gh-tab-version');
  const btnGhTabAdd = document.getElementById('btn-gh-tab-add');
  const ghTabError = document.getElementById('gh-tab-error');

  const submitGhTabRepo = async () => {
    if (!inputGhTabRepo || !btnGhTabAdd || !window.electronAPI?.githubAddWatched) return;
    const rawRepo = inputGhTabRepo.value.trim();
    if (!rawRepo) return;
    if (ghTabError) ghTabError.classList.add('hidden');
    const isEs = window.i18n?.currentLang === 'es';
    btnGhTabAdd.disabled = true;
    btnGhTabAdd.textContent = isEs ? 'Buscando...' : 'Checking...';
    try {
      const res = await window.electronAPI.githubAddWatched({
        repo: rawRepo,
        installedVersion: inputGhTabVer ? inputGhTabVer.value.trim() : ''
      });
      if (!res?.success) {
        if (ghTabError) {
          ghTabError.textContent = res?.error || 'Could not fetch GitHub release.';
          ghTabError.classList.remove('hidden');
        }
      } else {
        inputGhTabRepo.value = '';
        if (inputGhTabVer) inputGhTabVer.value = '';
        showToast(isEs ? `Siguiendo ${res.entry.repo} (v${res.entry.latestVersion})` : `Tracking ${res.entry.repo} (v${res.entry.latestVersion})`, 'success');
        if (!isUpdating) handleScan(true);
      }
    } finally {
      btnGhTabAdd.disabled = false;
      btnGhTabAdd.textContent = isEs ? '+ Seguir' : '+ Track';
    }
  };
  if (btnGhTabAdd) btnGhTabAdd.addEventListener('click', submitGhTabRepo);
  if (inputGhTabRepo) {
    inputGhTabRepo.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submitGhTabRepo();
    });
  }

  // Uninstaller tabs
  const tabInstEveryday = document.getElementById('tab-installed-everyday');
  const tabInstGames = document.getElementById('tab-installed-games');
  const tabInstDeveloper = document.getElementById('tab-installed-developer');
  const tabInstSystem = document.getElementById('tab-installed-system');
  if (tabInstEveryday) {
    tabInstEveryday.addEventListener('click', () => {
      if (currentInstalledTab === 'everyday') return;
      currentInstalledTab = 'everyday';
      tabInstEveryday.classList.add('active');
      if (tabInstGames) tabInstGames.classList.remove('active');
      if (tabInstDeveloper) tabInstDeveloper.classList.remove('active');
      if (tabInstSystem) tabInstSystem.classList.remove('active');
      renderInstalledAppsTable(filteredInstalledApps);
    });
  }
  if (tabInstGames) {
    tabInstGames.addEventListener('click', () => {
      if (currentInstalledTab === 'games') return;
      currentInstalledTab = 'games';
      tabInstGames.classList.add('active');
      if (tabInstEveryday) tabInstEveryday.classList.remove('active');
      if (tabInstDeveloper) tabInstDeveloper.classList.remove('active');
      if (tabInstSystem) tabInstSystem.classList.remove('active');
      renderInstalledAppsTable(filteredInstalledApps);
    });
  }
  if (tabInstDeveloper) {
    tabInstDeveloper.addEventListener('click', () => {
      if (currentInstalledTab === 'developer') return;
      currentInstalledTab = 'developer';
      tabInstDeveloper.classList.add('active');
      if (tabInstEveryday) tabInstEveryday.classList.remove('active');
      if (tabInstGames) tabInstGames.classList.remove('active');
      if (tabInstSystem) tabInstSystem.classList.remove('active');
      renderInstalledAppsTable(filteredInstalledApps);
    });
  }
  if (tabInstSystem) {
    tabInstSystem.addEventListener('click', () => {
      if (currentInstalledTab === 'system') return;
      const isEs = window.i18n?.currentLang === 'es';
      const warnMsg = isEs
        ? '⚠️ Componentes Críticos del Sistema y Controladores\n\nEste apartado contiene librerías compartidas (Visual C++, .NET, DirectX) y controladores esenciales de Windows. Desinstalarlos puede hacer que aplicaciones, juegos o el propio Windows dejen de funcionar.\n\n¿Seguro que quieres acceder?'
        : '⚠️ Critical System Components & Drivers\n\nThis section contains shared libraries (Visual C++, .NET, DirectX) and essential Windows drivers. Uninstalling them may cause applications, games, or Windows itself to crash or become unstable.\n\nAre you sure you want to continue?';
      const confirmLabel = isEs ? 'Sí, entiendo el riesgo' : 'Yes, I understand';
      showConfirmationModal(warnMsg, () => {
        currentInstalledTab = 'system';
        tabInstSystem.classList.add('active');
        if (tabInstEveryday) tabInstEveryday.classList.remove('active');
        if (tabInstGames) tabInstGames.classList.remove('active');
        if (tabInstDeveloper) tabInstDeveloper.classList.remove('active');
        renderInstalledAppsTable(filteredInstalledApps);
      }, 3, confirmLabel);
    });
  }
}

// ─── System / Risk Package Categorization ──────────────────────────────────────
function isSystemPackage(pkg) {
  if (!pkg) return false;
  const name = (pkg.name || '').toLowerCase();
  const id = (pkg.id || '').toLowerCase();
  const publisher = (pkg.publisher || '').toLowerCase();
  const keywords = [
    'redistributable',
    'microsoft visual c++',
    'c++ redist',
    'vcredist',
    'visual c++',
    'sql server',
    'driver',
    'controlador',
    'framework',
    '.net runtime',
    '.net sdk',
    '.net core',
    'dotnet',
    'developer pack',
    'directx',
    'windows desktop runtime',
    'microsoft.net',
    'microsoft.aspnetcore',
    'microsoft.windowsdesktop',
    'microsoft.windowsappsdk',
    'windows app sdk',
    'windowsappruntime',
    'microsoft.windowsappruntime',
    'microsoft.ui.xaml',
    'microsoft.vclibs',
    'vclibs',
    'microsoft.vc',
    'intel(r)',
    'intel corporation',
    'amd ',
    'advanced micro devices',
    'nvidia',
    'realtek',
    'synaptics',
    'firmware',
    'bios ',
    'wacom',
    'microsoft.windowssdk',
    'microsoft.visualstudio.workload',
    'opencl',
    'vulkan runtime',
    'vulkanrt',
    'windows subsystem',
    'microsoft.edge.webview2',
    'webview2 runtime',
    'microsoft edge webview2',
    'windows sdk',
    'windows software development kit',
    'windows driver',
    'chipset',
    'touchpad',
    'bluetooth driver',
    'epic online services',
    'epiconlineservices',
    'audio driver',
    'wireless driver',
    'ethernet driver',
    'display driver'
  ];
  return keywords.some(k => name.includes(k) || id.includes(k) || publisher.includes(k));
}

// ─── Game Package Categorization ───────────────────────────────────────────────
function isGamePackage(pkg) {
  if (!pkg) return false;
  // If it's a core system runtime, keep it in system components
  if (isSystemPackage(pkg)) return false;

  const id = (pkg.id || '').toLowerCase();
  const name = (pkg.name || '').toLowerCase();
  const publisher = (pkg.publisher || '').toLowerCase();
  const installLoc = (pkg.installLocation || '').toLowerCase();
  const uninstStr = (pkg.uninstallString || '').toLowerCase();

  // 1. Direct registry / protocol markers (100% certainty)
  if (id.startsWith('steam app ')) return true;
  if (uninstStr.includes('steam://uninstall/') || uninstStr.includes('steam.exe')) return true;
  if (uninstStr.includes('com.epicgames.launcher') || uninstStr.includes('battlenet://') || uninstStr.includes('riotclient://')) return true;

  // 2. Typical Game Installation Directories
  if (
    installLoc.includes('steamapps') ||
    installLoc.includes('\\epic games\\') ||
    installLoc.includes('/epic games/') ||
    installLoc.includes('\\riot games\\') ||
    installLoc.includes('/riot games/') ||
    installLoc.includes('\\ubisoft game launcher\\games') ||
    installLoc.includes('/ubisoft game launcher/games') ||
    installLoc.includes('\\gog galaxy\\games') ||
    installLoc.includes('/gog galaxy/games') ||
    installLoc.includes('\\ea games\\') ||
    installLoc.includes('/ea games/') ||
    installLoc.includes('\\origin games\\') ||
    installLoc.includes('/origin games/') ||
    installLoc.includes('\\xboxgames') ||
    installLoc.includes('/xboxgames') ||
    /[\\/]battle\.net[\\/]/i.test(installLoc)
  ) {
    return true;
  }

  // 3. Known Gaming Publishers / Studios
  const gamePublishers = [
    'valve',
    'facepunch studios',
    'robtop games',
    'bohemia interactive',
    'unknown worlds',
    'epic games',
    'electronic arts',
    'ea swiss',
    'ea games',
    'ubisoft',
    'blizzard entertainment',
    'riot games',
    'rockstar games',
    'cd projekt red',
    'bethesda',
    'square enix',
    'capcom',
    'bandai namco',
    'sega',
    'xbox game studios',
    'playstation pc',
    'playstation publishing',
    'sony interactive',
    '2k games',
    'take-two',
    'activision',
    'fromsoftware',
    'krafton',
    'techland',
    'larian studios',
    'mihoyo',
    'cognosphere',
    'roblox corporation',
    'mojang',
    'wargaming',
    'paradox interactive',
    'warner bros. games',
    'wb games',
    'konami',
    'focus entertainment',
    'deep silver',
    'thq nordic',
    'devolver digital',
    'remedy entertainment',
    'bungie',
    'io interactive',
    'pearl abyss',
    'gaijin network',
    'gaijin entertainment',
    'ncsoft',
    'smilegate',
    'nexon',
    'supercell',
    'team cherry',
    're-logic',
    'chucklefish',
    'klei entertainment',
    'fancy games',
    'lemorion_1224',
    'perfuse entertainment',
    'battlestate games',
    'embark studios',
    'grinding gear games'
  ];

  if (gamePublishers.some(pub => publisher === pub || publisher.includes(pub))) {
    return true;
  }

  // 4. Known Gaming Package IDs (WinGet & Stores)
  const gameIdPrefixes = [
    'valve.',
    'epicgames.',
    'electronicarts.',
    'ubisoft.',
    'blizzard.',
    'riotgames.',
    'mojang.',
    'roblox.',
    'gog.',
    'bethesda.',
    'rockstargames.',
    'squareenix.',
    'capcom.',
    'bandainamco.',
    'sega.',
    'playstation.',
    'krafton.',
    'mihoyo.',
    'cognosphere.',
    'techland.',
    'wargaming.',
    'cdprojektred.',
    'paradoxinteractive.',
    'fromsoftware.',
    'larianstudios.',
    'devolverdigital.',
    'teamcherry.',
    'supercell.',
    'heroicgameslauncher.',
    'prismlauncher.',
    'multimc.',
    'lunarclient.',
    'badlionclient.',
    'curseforge.',
    'modrinth.',
    'itchio.',
    'retroarch.',
    'pcsx2.',
    'rpcs3.',
    'dolphinemu.',
    'ppsspp.',
    'citra.',
    'yuzu.',
    'ryujinx.',
    'duckstation.',
    'cemu.'
  ];

  if (gameIdPrefixes.some(prefix => id.startsWith(prefix) || id.includes('.' + prefix))) {
    return true;
  }

  // 5. Exclusions: Peripherals, utilities, and anti-cheat software that are NOT games
  const nonGameKeywords = [
    'logitech', 'razer', 'corsair', 'steelseries', 'afterburner',
    'geforce experience', 'rtx experience', 'nvidia app', 'anti-cheat',
    'vanguard', 'wallpaper engine'
  ];
  if (nonGameKeywords.some(ng => name.includes(ng) || id.includes(ng))) {
    return false;
  }

  // 6. Popular game titles & franchises
  const gameKeywords = [
    'minecraft', 'fortnite', 'roblox', 'steam', 'genshin impact',
    'honkai', 'valorant', 'league of legends', 'counter-strike',
    'cs:go', 'cs2', 'dota 2', 'deadlock', 'dayz', 'rust',
    'subnautica', 'geometry dash', 'rainbow six', 'golf it',
    'cyberpunk', 'grand theft auto', 'gta v', 'gta iv', 'gta 5',
    'red dead', 'witcher', 'apex legends', 'overwatch', 'call of duty',
    'warzone', 'battlefield', 'ea sports fc', 'fifa ', 'nba 2k',
    'rocket league', 'fall guys', 'pubg', 'assassin\'s creed',
    'far cry', 'forza horizon', 'forza motorsport', 'halo infinite',
    'halo master chief', 'elden ring', 'dark souls', 'sekiro',
    'bloodborne', 'armored core', 'baldur\'s gate', 'diablo',
    'world of warcraft', 'warcraft', 'starcraft', 'hearthstone',
    'destiny 2', 'warframe', 'path of exile', 'terraria',
    'stardew valley', 'ark: survival', 'sea of thieves', 'the sims',
    'monster hunter', 'resident evil', 'final fantasy', 'persona ',
    'yakuza', 'like a dragon', 'palworld', 'helldivers',
    'dead by daylight', 'among us', 'lethal company', 'phasmophobia',
    'euro truck simulator', 'american truck simulator', 'cities: skylines',
    'the binding of isaac', 'hades', 'hollow knight', 'celeste',
    'cuphead', 'undertale', 'deltarune', 'slay the spire',
    'civilization vi', 'civilization v', 'crusader kings', 'hearts of iron',
    'stellaris', 'age of empires', 'total war', 'warhammer',
    'hitman', 'tomb raider', 'god of war', 'spider-man',
    'the last of us', 'uncharted', 'horizon zero dawn', 'horizon forbidden west',
    'ghost of tsushima', 'fallout', 'the elder scrolls', 'skyrim',
    'starfield', 'doom eternal', 'wolfenstein', 'dishonored',
    'borderlands', 'bioshock', 'mass effect', 'dragon age',
    'need for speed', 'gran turismo', 'tekken', 'street fighter',
    'mortal kombat', 'guilty gear', 'brawlhalla', 'smite',
    'epic games launcher', 'gog galaxy', 'ea app', 'ubisoft connect',
    'battle.net', 'escape the backrooms'
  ];

  return gameKeywords.some(k => name.includes(k) || id.includes(k));
}

// ─── Developer & Programming Package Categorization ───────────────────────────
function isDeveloperPackage(pkg) {
  if (!pkg) return false;
  if (isGamePackage(pkg)) return false;
  const name = (pkg.name || '').toLowerCase();
  const id = (pkg.id || '').toLowerCase();
  const publisher = (pkg.publisher || '').toLowerCase();

  // Exclude system runtimes/drivers (they belong in system category)
  if (name.includes('redistributable') || name.includes('vcredist') || name.includes('driver') || name.includes('controlador') || name.includes('directx')) {
    return false;
  }

  // Exact ID / prefix checks
  if (id.startsWith('python.') || id.startsWith('git.') || id.startsWith('github.') ||
      id.startsWith('microsoft.visualstudio') || id.startsWith('microsoft.vscode') ||
      id.startsWith('openjs.nodejs') || id.startsWith('docker.') || id.startsWith('oracle.jdk') ||
      id.startsWith('eclipse.temurin') || id.startsWith('rustlang.') || id.startsWith('golang.') ||
      id.startsWith('anthropic.') || id.startsWith('anysphere.') || id.startsWith('jetbrains.') ||
      id.startsWith('cisco.') || id.startsWith('oracle.virtualbox') || id.startsWith('vmware.')) {
    return true;
  }

  // Developer tools, AI coding assistants, networking, VMs, compilers, runtimes & IDEs
  const devKeywords = [
    // AI & coding assistants
    'claude', 'anthropic', 'antigravity', 'windsurf', 'anysphere', 'ollama', 'lm studio',
    // Languages, compilers & runtimes
    'python', 'node.js', 'nodejs', 'deno', 'bun', 'rustup', 'cargo', 'golang',
    'open-jdk', 'openjdk', 'jdk', 'temurin', 'cmake', 'mingw', 'llvm', 'clang',
    'anaconda', 'miniconda', 'flutter', 'gradle', 'maven', 'pnpm', 'nvm', 'arduino', 'platformio',
    // IDEs, editors & terminals
    'visual studio', 'vscode', 'visualstudio', 'android studio', 'jetbrains',
    'intellij', 'pycharm', 'clion', 'webstorm', 'rider', 'datagrip', 'goland', 'phpstorm', 'rubymine',
    'sublime text', 'notepad++', 'neovim', 'windows terminal', 'powershell 7', 'alacritty', 'wezterm', 'cmder',
    // Git & VCS
    'git lfs', 'git bash', 'git gui', 'github desktop', 'github cli', 'gitkraken', 'sourcetree', 'tortoisegit',
    // API, databases & local servers
    'postman', 'insomnia', 'bruno', 'dbeaver', 'heidisql', 'pgadmin', 'mysql', 'postgresql',
    'mongodb compass', 'redis', 'sqlite', 'xampp', 'laragon', 'nginx',
    // Networking, virtualization, containers & DevOps
    'docker', 'packet tracer', 'wireshark', 'nmap', 'putty', 'winscp', 'filezilla', 'mobaxterm',
    'virtualbox', 'vmware', 'vagrant', 'terraform', 'kubectl', 'kubernetes', 'ansible', 'ngrok', 'fiddler',
    // CLI & dev utilities
    'ffmpeg', 'godot', 'unity hub', 'rstudio'
  ];

  if (devKeywords.some(k => name.includes(k) || id.includes(k) || publisher.includes(k))) {
    return true;
  }

  // Exact short names that could otherwise cause false positives
  if (name === 'cursor' || name === 'zed' || name === 'warp' || name === 'wsl') {
    return true;
  }

  // Word boundary check for short words like "git", "java", "rust", "go" avoiding false positives
  if (/\bgit\b/i.test(name) || /\bjava\b/i.test(name) || (/\brust\b/i.test(name) && !publisher.includes('facepunch')) || /\bgo\b/i.test(name)) {
    if (!name.includes('logitech')) {
      return true;
    }
  }

  return false;
}

// ─── Pinned / Paused Packages Handlers ─────────────────────────────────────────
async function loadPinnedPackages() {
  try {
    if (window.electronAPI && window.electronAPI.listPinned) {
      pinnedPackages = await window.electronAPI.listPinned() || [];
      pinnedPackageIds = new Set(pinnedPackages.map(p => p.id));
      if (badgePinned) badgePinned.textContent = pinnedPackages.length;
    }
  } catch (err) {
    console.warn('[loadPinnedPackages] Error:', err);
    pinnedPackages = [];
    pinnedPackageIds = new Set();
  }
}

function isPinnedPackage(pkg) {
  if (!pkg || !pkg.id) return false;
  return pinnedPackageIds.has(pkg.id);
}

async function handlePinPackage(pkg) {
  if (!pkg || !pkg.id) return;
  showToast(T('toast_pinning_pkg', { name: pkg.name || pkg.id }), 'info');
  try {
    const res = await window.electronAPI.pinPackage({
      id: pkg.id,
      name: pkg.name || pkg.id,
      version: pkg.version || '—',
      available: pkg.available || '',
      publisher: pkg.publisher || '',
      iconBase64: pkg.iconBase64 || '',
      sizeMb: pkg.sizeMb || 0,
      source: pkg.source || 'winget'
    });
    if (res && res.success) {
      pinnedPackageIds.add(pkg.id);
      if (!pinnedPackages.some(p => p.id === pkg.id)) {
        pinnedPackages.push({
          id: pkg.id,
          name: pkg.name || pkg.id,
          version: pkg.version || '—',
          available: pkg.available || '',
          publisher: pkg.publisher || '',
          iconBase64: pkg.iconBase64 || '',
          sizeMb: pkg.sizeMb || 0,
          source: pkg.source || 'winget',
          pinType: 'Blocking'
        });
      }
      selectedPackageIds.delete(pkg.id);
      updateStats();
      renderPackageTable(filteredPackages);
      showToast(`📌 ${T('toast_pinned_success', { name: pkg.name || pkg.id })}`, 'success');
    } else {
      showToast(T('toast_pin_failed', { name: pkg.name || pkg.id, error: res?.error || 'Error' }), 'error');
    }
  } catch (err) {
    showToast(T('toast_pin_failed', { name: pkg.name || pkg.id, error: err.message }), 'error');
  }
}

async function handleUnpinPackage(id, name) {
  if (!id) return;
  showToast(T('toast_unpinning_pkg', { name: name || id }), 'info');
  try {
    const res = await window.electronAPI.unpinPackage(id);
    if (res && res.success) {
      pinnedPackageIds.delete(id);
      pinnedPackages = pinnedPackages.filter(p => p.id !== id);
      selectedPackageIds.delete(id);
      updateStats();
      renderPackageTable(filteredPackages);
      showToast(`🔓 ${T('toast_unpinned_success', { name: name || id })}`, 'success');
    } else {
      showToast(T('toast_unpin_failed', { name: name || id, error: res?.error || 'Error' }), 'error');
    }
  } catch (err) {
    showToast(T('toast_unpin_failed', { name: name || id, error: err.message }), 'error');
  }
}

// ─── Unified Package Categorizer ───────────────────────────────────────────────
function getPackageCategory(pkg) {
  if (isSystemPackage(pkg)) return 'system';
  if (isGamePackage(pkg)) return 'games';
  if (isDeveloperPackage(pkg)) return 'developer';
  return 'everyday';
}

// Updates view has no Games tab (WinGet manages launchers/apps, not DRM game patches);
// gaming launchers/services appear under Everyday Apps while Uninstaller keeps its Games tab.
function getUpdateTabCategory(pkg) {
  if (pkg && (pkg.source === 'github' || String(pkg.id || '').startsWith('GitHub:'))) return 'github';
  if (pkg && (['pip', 'pipx', 'psgallery', 'choco', 'scoop'].includes(String(pkg.source || '').toLowerCase()) || /^(Pip|Pipx|PSGallery|Choco|Scoop):/i.test(String(pkg.id || '')))) {
    return 'developer';
  }
  const cat = getPackageCategory(pkg);
  return cat === 'games' ? 'everyday' : cat;
}

function updateBadges(packages) {
  const unpinned = packages.filter(pkg => !isPinnedPackage(pkg));
  const everydayCount  = unpinned.filter(pkg => getUpdateTabCategory(pkg) === 'everyday').length;
  const developerCount = unpinned.filter(pkg => getUpdateTabCategory(pkg) === 'developer').length;
  const githubCount    = unpinned.filter(pkg => getUpdateTabCategory(pkg) === 'github').length;
  const pinnedCount    = pinnedPackages.length;

  if (badgeEveryday)  badgeEveryday.textContent = everydayCount;
  if (badgeDeveloper) badgeDeveloper.textContent = developerCount;
  const badgeGithub = document.getElementById('badge-github');
  if (badgeGithub)    badgeGithub.textContent = githubCount;
  if (badgePinned)    badgePinned.textContent = pinnedCount;
  if (badgeSystem)    badgeSystem.textContent = '0';
}

async function renderGithubTabTrackedChips() {
  const countEl = document.getElementById('gh-manage-repos-count');
  const labelEl = document.getElementById('gh-manage-repos-label');
  if (!window.electronAPI?.githubListWatched) return;
  const res = await window.electronAPI.githubListWatched().catch(() => null);
  const repos = res?.repos || [];
  const isEs = window.i18n?.currentLang === 'es';
  if (labelEl) labelEl.textContent = isEs ? 'Repositorios' : 'Repos';
  if (countEl) countEl.textContent = String(repos.length);
}

function renderPackageTable(packages) {
  updateBadges(packages);

  if (currentTab === 'system' || currentTab === 'games') currentTab = 'everyday';

  // Toggle Banners in Updates view
  const updatesDevBanner = document.getElementById('updates-dev-warning-banner');
  if (updatesDevBanner) {
    if (currentTab === 'developer') {
      updatesDevBanner.classList.remove('hidden');
    } else {
      updatesDevBanner.classList.add('hidden');
    }
  }

  if (updatesPinnedBanner) {
    if (currentTab === 'pinned') {
      updatesPinnedBanner.classList.remove('hidden');
    } else {
      updatesPinnedBanner.classList.add('hidden');
    }
  }

  const updatesGithubBar = document.getElementById('updates-github-bar');
  if (updatesGithubBar) {
    if (currentTab === 'github') {
      updatesGithubBar.classList.remove('hidden');
      const isEs = window.i18n?.currentLang === 'es';
      const btnAdd = document.getElementById('btn-gh-tab-add');
      const verIn = document.getElementById('input-gh-tab-version');
      if (btnAdd && !btnAdd.disabled) btnAdd.textContent = isEs ? '+ Seguir' : '+ Track';
      if (verIn) verIn.placeholder = isEs ? 'Ver. actual (opc.)' : 'Current ver (opt.)';
      renderGithubTabTrackedChips();
    } else {
      updatesGithubBar.classList.add('hidden');
    }
  }

  const updatesDevProvidersBar = document.getElementById('updates-dev-providers-bar');
  const allDevTabPackages = packages.filter(pkg => !isPinnedPackage(pkg) && getUpdateTabCategory(pkg) === 'developer');
  if (updatesDevProvidersBar) {
    if (currentTab === 'developer') {
      updatesDevProvidersBar.classList.remove('hidden');
      if (typeof window.__syncDevProvidersSummaryUI === 'function') window.__syncDevProvidersSummaryUI(allDevTabPackages);
    } else {
      updatesDevProvidersBar.classList.add('hidden');
    }
  }

  // Active packages for current tab
  let activePackages = [];
  const devFilter = (typeof window.__getDevSourceFilter === 'function') ? window.__getDevSourceFilter() : 'all';
  const getDevKey = (typeof window.__getPackageDevSourceKey === 'function') ? window.__getPackageDevSourceKey : () => 'winget';
  if (currentTab === 'pinned') {
    activePackages = pinnedPackages;
  } else if (currentTab === 'developer') {
    activePackages = devFilter === 'all'
      ? allDevTabPackages
      : allDevTabPackages.filter(pkg => getDevKey(pkg) === devFilter);
  } else {
    activePackages = packages.filter(pkg => !isPinnedPackage(pkg) && getUpdateTabCategory(pkg) === currentTab);
  }

  packageTbody.innerHTML = '';

  if (activePackages.length === 0) {
    let emptyMsg = '';
    if (currentTab === 'pinned') {
      emptyMsg = T('empty_updates_pinned');
    } else if (currentTab === 'github') {
      const isEs = window.i18n?.currentLang === 'es';
      emptyMsg = isEs
        ? 'No hay actualizaciones pendientes en tus repositorios de GitHub. Añade uno arriba con owner/repo.'
        : 'No pending updates in your tracked GitHub repositories. Add one above using owner/repo.';
    } else if (currentTab === 'developer') {
      emptyMsg = T('empty_updates_developer');
    } else {
      emptyMsg = T('empty_updates_everyday');
    }
    packageTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 32px; color: var(--color-text-secondary);">${emptyMsg}</td></tr>`;
    syncHeaderCheckbox();
    return;
  }

  // In Developer & Tools "All" view, group rows cleanly by provider sub-section
  const DEV_GROUP_ORDER = ['winget', 'pip', 'powershell', 'choco', 'scoop'];
  const DEV_GROUP_LABELS = {
    winget:     { label: 'WinGet',             cls: 'is-core' },
    pip:        { label: 'Python (pip)',       cls: 'is-pip' },
    powershell: { label: 'PowerShell Gallery', cls: 'is-psgallery' },
    choco:      { label: 'Chocolatey',         cls: 'is-choco' },
    scoop:      { label: 'Scoop',              cls: 'is-scoop' }
  };
  let orderedActivePackages = activePackages;
  const shouldGroupDev = currentTab === 'developer' && devFilter === 'all';
  const groupCounts = {};
  if (shouldGroupDev) {
    orderedActivePackages = [...activePackages].sort((a, b) => {
      const ia = DEV_GROUP_ORDER.indexOf(getDevKey(a));
      const ib = DEV_GROUP_ORDER.indexOf(getDevKey(b));
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    orderedActivePackages.forEach(p => {
      const k = getDevKey(p);
      groupCounts[k] = (groupCounts[k] || 0) + 1;
    });
  }

  let lastDevGroupKey = null;
  orderedActivePackages.forEach((pkg, index) => {
    if (shouldGroupDev) {
      const gKey = getDevKey(pkg);
      if (gKey !== lastDevGroupKey) {
        lastDevGroupKey = gKey;
        const gMeta = DEV_GROUP_LABELS[gKey] || { label: gKey, cls: 'is-core' };
        const hdrTr = document.createElement('tr');
        hdrTr.className = 'pkg-group-header-row';
        hdrTr.innerHTML = `
          <td colspan="6">
            <div class="pkg-group-header-inner">
              <span class="pkg-group-dot ${gMeta.cls}"></span>
              <span class="pkg-group-title">${gMeta.label}</span>
              <span class="pkg-group-count">${groupCounts[gKey] || 0}</span>
            </div>
          </td>
        `;
        packageTbody.appendChild(hdrTr);
      }
    }
    const tr = document.createElement('tr');
    tr.dataset.id = pkg.id;
    tr.style.animationDelay = `${index * 0.02}s`;
    
    const isSelected = selectedPackageIds.has(pkg.id);
    if (isSelected) {
      tr.classList.add('selected');
    }

    const iconHtml = renderAppIcon(pkg);
    const pkgSrcLower = (pkg.source || '').toLowerCase();
    const sourceBadgeMap = {
      msstore:   { cls: 'source-origin-msstore',   label: '<svg width="9" height="9" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1 1h6.5v6.5H1V1zm7.5 0H15v6.5H8.5V1zM1 8.5h6.5V15H1V8.5zm7.5 0H15V15H8.5V8.5z"/></svg>Store',  title: 'Microsoft Store' },
      github:    { cls: 'source-origin-github',    label: 'GitHub',    title: 'GitHub Releases' },
      pip:       { cls: 'source-origin-pip',       label: 'pip',       title: 'Python PyPI (pip)' },
      pipx:      { cls: 'source-origin-pip',       label: 'pipx',      title: 'Python pipx' },
      psgallery: { cls: 'source-origin-psgallery', label: 'PSGallery', title: 'PowerShell Gallery' },
      choco:     { cls: 'source-origin-choco',     label: 'Choco',     title: 'Chocolatey' },
      scoop:     { cls: 'source-origin-scoop',     label: 'Scoop',     title: 'Scoop' }
    };
    const badgeMeta = sourceBadgeMap[pkgSrcLower];
    const updateSourceBadge = badgeMeta
      ? `<span class="source-origin-badge ${badgeMeta.cls}" title="${badgeMeta.title}">${badgeMeta.label}</span>`
      : '';

    const metaParts = [];
    if (pkg.publisher && pkg.publisher !== 'Desconocido' && pkg.publisher !== 'Unknown') {
      metaParts.push(`<span class="app-meta-publisher" title="${T('publisher_tooltip')}"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> ${sanitize(pkg.publisher)}</span>`);
    }

    const sizeBadgeHtml = formatSizeBadge(pkg.sizeMb);

    const availableHtml = currentTab === 'pinned'
      ? `<span class="version-badge badge-pinned-status" title="${T('badge_paused_pin_tooltip')}">${T('badge_paused_pin')}</span>`
      : `<span class="version-badge badge-available">${sanitize(pkg.available || '—')}</span>`;

    const pinButtonHtml = currentTab === 'pinned'
      ? `<button class="btn-unpin-package" data-id="${sanitize(pkg.id)}" title="${T('btn_unpin_tooltip')}">
           <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6L6 18M6 6l12 12"/></svg>
           <span>${T('btn_unpin_label')}</span>
         </button>`
      : `<button class="btn-pin-package" data-id="${sanitize(pkg.id)}" title="${T('btn_pin_tooltip')}">
           <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
             <line x1="12" y1="17" x2="12" y2="22"></line>
             <path d="M5 17h14v-2l-2-2V5a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v8l-2 2v2z"></path>
           </svg>
         </button>`;

    tr.innerHTML = `
      <td class="col-check">
        <input type="checkbox" class="custom-checkbox pkg-checkbox"
               id="chk-${sanitize(pkg.id)}"
               data-id="${sanitize(pkg.id)}"
               data-source="${sanitize(pkg.source || 'winget')}"
               aria-label="Seleccionar ${sanitize(pkg.name)}"
               ${isSelected ? 'checked' : ''} />
      </td>
      <td class="col-name">
        <div class="app-info-cell">
          ${iconHtml}
          <div class="app-name-details">
            <div class="app-name" title="${sanitize(pkg.id)}">${sanitize(pkg.name)}${updateSourceBadge}</div>
            ${metaParts.length > 0 ? `<div class="app-sub-meta">${metaParts.join('')}</div>` : ''}
          </div>
        </div>
      </td>
      <td class="col-version">
        <span class="version-badge badge-version">${sanitize(pkg.version || '—')}</span>
      </td>
      <td class="col-available">
        ${availableHtml}
      </td>
      <td class="col-size">
        ${sizeBadgeHtml}
      </td>
      <td class="col-pin" style="text-align: center;">
        ${pinButtonHtml}
      </td>
    `;

    // Checkbox change → update stats and row highlight
    const chk = tr.querySelector('.pkg-checkbox');
    chk.addEventListener('change', () => {
      if (chk.checked) {
        selectedPackageIds.add(pkg.id);
        tr.classList.add('selected');
      } else {
        selectedPackageIds.delete(pkg.id);
        tr.classList.remove('selected');
      }
      updateStats();
      syncHeaderCheckbox();
    });

    // Pin / Unpin click listeners
    const btnPin = tr.querySelector('.btn-pin-package');
    if (btnPin) {
      btnPin.addEventListener('click', (e) => {
        e.stopPropagation();
        handlePinPackage(pkg);
      });
    }

    const btnUnpin = tr.querySelector('.btn-unpin-package');
    if (btnUnpin) {
      btnUnpin.addEventListener('click', (e) => {
        e.stopPropagation();
        handleUnpinPackage(pkg.id, pkg.name);
      });
    }

    // Row click to toggle (except clicking the checkbox or pin button itself)
    tr.addEventListener('click', (e) => {
      if (e.target.type === 'checkbox') return;
      if (e.target.closest('.btn-pin-package, .btn-unpin-package')) return;
      chk.checked = !chk.checked;
      chk.dispatchEvent(new Event('change'));
    });

    packageTbody.appendChild(tr);
  });

  syncHeaderCheckbox();
}

// ─── Checkbox Helpers ──────────────────────────────────────────────────────────
function setAllCheckboxes(checked) {
  const devFilter = (typeof window.__getDevSourceFilter === 'function') ? window.__getDevSourceFilter() : 'all';
  const getDevKey = (typeof window.__getPackageDevSourceKey === 'function') ? window.__getPackageDevSourceKey : () => 'winget';
  const activePackages = currentTab === 'pinned'
    ? pinnedPackages
    : filteredPackages.filter(pkg => {
        if (isPinnedPackage(pkg) || getUpdateTabCategory(pkg) !== currentTab) return false;
        if (currentTab === 'developer' && devFilter !== 'all') return getDevKey(pkg) === devFilter;
        return true;
      });

  activePackages.forEach(pkg => {
    if (checked) {
      selectedPackageIds.add(pkg.id);
    } else {
      selectedPackageIds.delete(pkg.id);
    }
  });

  document.querySelectorAll('.pkg-checkbox').forEach(chk => {
    chk.checked = checked;
    chk.closest('tr').classList.toggle('selected', checked);
  });
  if (chkAllHeader) chkAllHeader.checked = checked;
  updateStats();
}

function getSelectedPackages() {
  return allPackages
    .filter(pkg => selectedPackageIds.has(pkg.id))
    .map(pkg => ({
      id: pkg.id,
      name: pkg.name || pkg.id,
      version: pkg.version || '',
      available: pkg.available || '',
      iconBase64: pkg.iconBase64 || '',
      source: pkg.source || 'winget'
    }));
}

function syncHeaderCheckbox() {
  const all   = document.querySelectorAll('.pkg-checkbox');
  const checked = document.querySelectorAll('.pkg-checkbox:checked');
  if (chkAllHeader) {
    chkAllHeader.checked       = all.length > 0 && checked.length === all.length;
    chkAllHeader.indeterminate = checked.length > 0 && checked.length < all.length;
  }
}

// ─── Stats ─────────────────────────────────────────────────────────────────────
function updateStats() {
  const selectedCount = selectedPackageIds.size;
  const actionablePackages = filteredPackages.filter(pkg => !isPinnedPackage(pkg));
  statTotal.textContent    = actionablePackages.length;
  statSelected.textContent = selectedCount;

  if (currentTab === 'pinned') {
    btnUpdateSelected.disabled = true;
    btnUpdateAll.disabled = true;
  } else {
    btnUpdateSelected.disabled = selectedCount === 0 || isUpdating;
    btnUpdateAll.disabled = actionablePackages.length === 0 || isUpdating;
  }
  if (btnUpdateEverything) {
    btnUpdateEverything.disabled = actionablePackages.length === 0 || isUpdating;
  }
  renderUpdatesSelectionDrawer();
}

let updatesDrawerMode = 'selection'; // 'selection' | 'live'
let updatesDrawerLiveState = [];

function initRightDrawerLiveQueue(items) {
  updatesDrawerMode = 'live';
  updatesDrawerLiveState = (items || []).map(item => ({
    id: item.id,
    name: item.name || item.id,
    version: item.version || '',
    available: item.available || '',
    iconBase64: item.iconBase64 || '',
    status: 'pending',
    percent: 0,
    downloadedMB: '0.0',
    totalMB: '—',
    speedMBs: '0.0',
    message: window.i18n?.currentLang === 'es' ? 'En cola' : 'Queued'
  }));
  renderUpdatesSelectionDrawer();
}

function updateRightDrawerLiveItem(data) {
  if (!data || !data.pkgId || updatesDrawerMode !== 'live') return;
  const entry = updatesDrawerLiveState.find(i => i.id === data.pkgId);
  if (!entry) return;

  if (data.status) entry.status = data.status;
  if (typeof data.percent === 'number' && !isNaN(data.percent)) entry.percent = data.percent;
  if (data.downloadedMB !== undefined) entry.downloadedMB = data.downloadedMB;
  if (data.totalMB !== undefined) entry.totalMB = data.totalMB;
  if (data.speedMBs !== undefined) entry.speedMBs = data.speedMBs;
  if (data.message !== undefined) entry.message = data.message;

  renderUpdatesSelectionDrawer();
}

function renderUpdatesSelectionDrawer() {
  const drawer = document.getElementById('updates-selection-drawer');
  const listEl = document.getElementById('updates-selection-list');
  if (!drawer || !listEl) return;

  // If update finished and user starts selecting new apps, return to selection mode
  if (updatesDrawerMode === 'live' && !isUpdating && selectedPackageIds.size > 0) {
    updatesDrawerMode = 'selection';
    updatesDrawerLiveState = [];
  }

  const isEs = window.i18n?.currentLang === 'es';
  const titleEl = document.getElementById('updates-drawer-title');
  const countEl = document.getElementById('updates-drawer-count');
  const clearBtn = document.getElementById('btn-clear-updates-queue');
  const sizeLabelEl = document.getElementById('updates-drawer-size-label');
  const totalSizeEl = document.getElementById('updates-drawer-total-size');
  const ctaBtn = document.getElementById('btn-drawer-update-selected');
  const ctaLabel = document.getElementById('updates-drawer-cta-label');

  // LIVE PROGRESS MODE: Keep right-side drawer open with real-time progress bars
  if (updatesDrawerMode === 'live' && updatesDrawerLiveState.length > 0) {
    const doneCount = updatesDrawerLiveState.filter(i => i.status === 'completed').length;
    const totalCount = updatesDrawerLiveState.length;
    const settledStatuses = new Set(['completed', 'error', 'cancelled', 'admin-needed', 'in-use']);
    const allSettled = updatesDrawerLiveState.every(i => settledStatuses.has(i.status));
    const isQueueActive = isUpdating && !allSettled;

    if (titleEl) {
      titleEl.textContent = isQueueActive
        ? (isEs ? 'Actualizando cola' : 'Updating Queue')
        : (isEs ? 'Actualización completada' : 'Updates Completed');
    }
    if (countEl) countEl.textContent = `${doneCount}/${totalCount}`;
    if (clearBtn) {
      clearBtn.textContent = isQueueActive ? (isEs ? 'En curso' : 'Running') : (isEs ? 'Cerrar' : 'Close');
      clearBtn.disabled = isQueueActive;
      clearBtn.onclick = () => {
        if (isQueueActive) return;
        updatesDrawerMode = 'selection';
        updatesDrawerLiveState = [];
        renderUpdatesSelectionDrawer();
      };
    }

    listEl.innerHTML = '';
    updatesDrawerLiveState.forEach(entry => {
      const st = entry.status || 'pending';
      let pillClass = '';
      let fillClass = '';
      let pillText = isEs ? 'En cola' : 'Queued';
      let leftMeta = entry.message || '';
      let rightMeta = '';

      if (st === 'starting' || st === 'downloading') {
        pillClass = 'is-downloading';
        pillText = `${Math.round(entry.percent || 0)}%`;
        leftMeta = (entry.totalMB && entry.totalMB !== '—')
          ? `${entry.downloadedMB || '0.0'} / ${entry.totalMB} MB`
          : (entry.message || (isEs ? 'Descargando...' : 'Downloading...'));
        rightMeta = (entry.speedMBs && entry.speedMBs !== '0.0' && entry.speedMBs !== '—') ? `${entry.speedMBs} MB/s` : '';
      } else if (st === 'installing') {
        pillClass = 'is-installing';
        fillClass = 'is-installing';
        pillText = isEs ? 'Instalando' : 'Installing';
        leftMeta = entry.message || (isEs ? 'Aplicando paquete...' : 'Installing package...');
      } else if (st === 'completed') {
        pillClass = 'is-completed';
        fillClass = 'is-completed';
        pillText = isEs ? '✔ Listo' : '✔ Done';
        leftMeta = entry.message || (isEs ? 'Actualizado' : 'Updated');
        rightMeta = '100%';
      } else if (st === 'error' || st === 'cancelled' || st === 'admin-needed' || st === 'in-use') {
        pillClass = 'is-error';
        fillClass = 'is-error';
        pillText = st === 'cancelled' ? (isEs ? 'Cancelado' : 'Cancelled') : 'Error';
        leftMeta = entry.message || (isEs ? 'Error en instalación' : 'Install failed');
      }

      const item = document.createElement('div');
      item.className = 'selection-queue-item has-progress';
      const pctWidth = st === 'completed' ? 100 : Math.max(0, Math.min(100, Number(entry.percent) || 0));
      item.innerHTML = `
        <div class="selection-queue-item-top">
          <div class="selection-queue-item-icon">${renderAppIcon(entry)}</div>
          <div class="selection-queue-item-info">
            <div class="selection-queue-item-name" title="${sanitize(entry.name)}">${sanitize(entry.name)}</div>
            <div class="selection-queue-item-meta">${sanitize(entry.version ? `${entry.version} → ${entry.available || ''}` : (entry.id || ''))}</div>
          </div>
          <span class="selection-queue-status-pill ${pillClass}">${sanitize(pillText)}</span>
        </div>
        <div class="selection-queue-progress-wrap">
          <div class="selection-queue-progress-track">
            <div class="selection-queue-progress-fill ${fillClass}" style="width: ${pctWidth}%;"></div>
          </div>
          <div class="selection-queue-progress-meta">
            <span class="selection-queue-progress-msg" title="${sanitize(leftMeta)}">${sanitize(leftMeta)}</span>
            <span>${sanitize(rightMeta)}</span>
          </div>
        </div>
      `;
      listEl.appendChild(item);
    });

    const liveSummary = document.getElementById('updates-drawer-live-summary');
    const liveDot = document.getElementById('updates-drawer-live-dot');
    const liveTitle = document.getElementById('updates-drawer-live-title');
    const livePct = document.getElementById('updates-drawer-live-pct');
    const liveSub = document.getElementById('updates-drawer-live-sub');
    const overallFill = document.getElementById('updates-drawer-overall-fill');

    const activeEntry = updatesDrawerLiveState.find(i => i.status === 'downloading' || i.status === 'installing' || i.status === 'starting');
    const errorCount = updatesDrawerLiveState.filter(i => i.status === 'error' || i.status === 'cancelled' || i.status === 'admin-needed' || i.status === 'in-use').length;
    const settledCount = updatesDrawerLiveState.filter(i => settledStatuses.has(i.status)).length;
    const overallPct = totalCount > 0 ? Math.round(((settledCount + (activeEntry ? (Number(activeEntry.percent) || 0) / 100 : 0)) / totalCount) * 100) : 0;

    if (liveSummary) {
      liveSummary.classList.remove('hidden');
      if (liveDot) {
        liveDot.className = 'selection-drawer-live-dot' + (!isQueueActive ? (errorCount > 0 ? ' is-error' : ' is-done') : '');
      }
      if (liveTitle && liveSub) {
        if (activeEntry) {
          if (activeEntry.status === 'installing') {
            liveTitle.textContent = isEs ? `Instalando: ${activeEntry.name}` : `Installing: ${activeEntry.name}`;
            liveSub.textContent = activeEntry.message || (isEs ? 'Aplicando paquete...' : 'Applying package...');
          } else {
            liveTitle.textContent = isEs ? `Descargando: ${activeEntry.name}` : `Downloading: ${activeEntry.name}`;
            const totStr = (activeEntry.totalMB && activeEntry.totalMB !== '—') ? `${activeEntry.totalMB} MB` : '—';
            const spdStr = (activeEntry.speedMBs && activeEntry.speedMBs !== '0.0' && activeEntry.speedMBs !== '—') ? ` • ${activeEntry.speedMBs} MB/s` : '';
            liveSub.textContent = `${activeEntry.downloadedMB || '0.0'} MB / ${totStr} (${Math.round(activeEntry.percent || 0)}%)${spdStr}`;
          }
        } else if (isQueueActive) {
          liveTitle.textContent = isEs ? 'Preparando siguiente paquete...' : 'Preparing next package...';
          liveSub.textContent = `${doneCount} / ${totalCount}`;
        } else {
          liveTitle.textContent = errorCount > 0
            ? (isEs ? `Finalizado (${errorCount} con error)` : `Finished (${errorCount} failed)`)
            : (isEs ? 'Actualizaciones completadas' : 'Updates completed');
          liveSub.textContent = isEs ? `${doneCount} de ${totalCount} actualizadas` : `${doneCount} of ${totalCount} updated`;
        }
      }
      if (livePct) livePct.textContent = `${overallPct}%`;
      if (overallFill) {
        overallFill.style.width = `${overallPct}%`;
        overallFill.className = 'selection-drawer-overall-fill' + (!isQueueActive ? (errorCount > 0 ? ' is-error' : ' is-done') : '');
      }
    }

    if (sizeLabelEl) sizeLabelEl.textContent = isEs ? 'Progreso total' : 'Overall progress';
    if (totalSizeEl) totalSizeEl.textContent = `${doneCount} / ${totalCount}`;
    if (ctaBtn && ctaLabel) {
      const ctaSvg = ctaBtn.querySelector('svg');
      if (isQueueActive) {
        ctaBtn.disabled = false;
        ctaBtn.className = 'btn selection-drawer-cta selection-drawer-cta-danger';
        if (ctaSvg) ctaSvg.style.display = 'none';
        ctaLabel.textContent = isEs ? 'Cancelar actualización' : 'Cancel Update';
        ctaBtn.onclick = () => {
          if (window.electronAPI?.cancelUpgrade) window.electronAPI.cancelUpgrade();
        };
      } else {
        ctaBtn.disabled = false;
        ctaBtn.className = 'btn btn-secondary selection-drawer-cta';
        if (ctaSvg) ctaSvg.style.display = 'none';
        ctaLabel.textContent = isEs ? 'Cerrar cola' : 'Close Queue';
        ctaBtn.onclick = () => {
          updatesDrawerMode = 'selection';
          updatesDrawerLiveState = [];
          renderUpdatesSelectionDrawer();
        };
      }
    }

    drawer.classList.remove('hidden');
    return;
  }

  // SELECTION MODE
  const liveSummary = document.getElementById('updates-drawer-live-summary');
  if (liveSummary) liveSummary.classList.add('hidden');
  const selected = allPackages.filter(pkg => selectedPackageIds.has(pkg.id) && !isPinnedPackage(pkg) && !isSystemPackage(pkg));
  if (selected.length === 0 || currentTab === 'pinned') {
    drawer.classList.add('hidden');
    return;
  }

  if (titleEl) titleEl.textContent = isEs ? 'Cola de actualización' : 'Update Queue';
  if (countEl) countEl.textContent = String(selected.length);
  if (clearBtn) {
    clearBtn.disabled = false;
    clearBtn.textContent = isEs ? 'Limpiar' : 'Clear';
    clearBtn.onclick = () => {
      selectedPackageIds.clear();
      document.querySelectorAll('.pkg-checkbox').forEach(chk => {
        chk.checked = false;
        const row = chk.closest('tr');
        if (row) row.classList.remove('selected');
      });
      syncHeaderCheckbox();
      updateStats();
    };
  }

  let totalMb = 0;
  let hasAnySize = false;
  listEl.innerHTML = '';

  selected.forEach(pkg => {
    const mb = parseFloat(pkg.sizeMb);
    if (!isNaN(mb) && mb > 0) {
      totalMb += mb;
      hasAnySize = true;
    }

    const item = document.createElement('div');
    item.className = 'selection-queue-item';
    const metaText = pkg.available
      ? `${pkg.version || '—'} → ${pkg.available}${(!isNaN(mb) && mb > 0) ? ` · ${mb >= 1024 ? (mb / 1024).toFixed(2) + ' GB' : mb.toFixed(1) + ' MB'}` : ''}`
      : (pkg.id || '');

    item.innerHTML = `
      <div class="selection-queue-item-icon">${renderAppIcon(pkg)}</div>
      <div class="selection-queue-item-info">
        <div class="selection-queue-item-name" title="${sanitize(pkg.name)}">${sanitize(pkg.name)}</div>
        <div class="selection-queue-item-meta">${sanitize(metaText)}</div>
      </div>
      <button type="button" class="selection-queue-item-remove" title="${isEs ? 'Quitar de la cola' : 'Remove from queue'}" aria-label="Remove">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    `;

    item.querySelector('.selection-queue-item-remove').addEventListener('click', () => {
      selectedPackageIds.delete(pkg.id);
      const rowChk = document.querySelector(`.pkg-checkbox[data-id="${CSS.escape(pkg.id)}"]`);
      if (rowChk) {
        rowChk.checked = false;
        const row = rowChk.closest('tr');
        if (row) row.classList.remove('selected');
      }
      syncHeaderCheckbox();
      updateStats();
    });

    listEl.appendChild(item);
  });

  if (sizeLabelEl) sizeLabelEl.textContent = isEs ? 'Tamaño estimado' : 'Estimated size';
  if (totalSizeEl) {
    totalSizeEl.textContent = hasAnySize
      ? (totalMb >= 1024 ? `${(totalMb / 1024).toFixed(2)} GB` : `${totalMb.toFixed(1)} MB`)
      : `${selected.length} apps`;
  }
  if (ctaLabel) ctaLabel.textContent = isEs ? `Actualizar (${selected.length})` : `Update Selected (${selected.length})`;
  if (ctaBtn) {
    const ctaSvg = ctaBtn.querySelector('svg');
    if (ctaSvg) ctaSvg.style.display = '';
    ctaBtn.className = 'btn btn-accent selection-drawer-cta';
    ctaBtn.disabled = isUpdating;
    ctaBtn.onclick = () => handleUpdateSelected();
  }

  drawer.classList.remove('hidden');
}

// ─── UI State Helpers ──────────────────────────────────────────────────────────
function showState(state) {
  stateIdle.classList.add('hidden');
  stateLoading.classList.add('hidden');
  stateEmpty.classList.add('hidden');
  packageTableWrapper.classList.add('hidden');

  switch (state) {
    case 'idle':    stateIdle.classList.remove('hidden'); break;
    case 'loading': stateLoading.classList.remove('hidden'); break;
    case 'empty':   stateEmpty.classList.remove('hidden'); break;
    case 'table':   packageTableWrapper.classList.remove('hidden'); break;
  }
}

function setUIBusy(busy, mode = 'update') {
  isUpdating = busy;

  btnScan.disabled          = busy;
  btnUpdateSelected.disabled = busy;
  btnUpdateAll.disabled     = busy || allPackages.length === 0;
  if (btnUpdateEverything) {
    btnUpdateEverything.disabled = busy || allPackages.length === 0;
  }

  if (mode === 'scan') {
    btnScan.classList.toggle('scanning', busy);
  } else if (!busy) {
    // Always stop scanning when busy is false
    btnScan.classList.remove('scanning');
  }
}

// ─── Status & Progress Bar ───────────────────────────────────────────────────
function getTranslatedStatusText(text) {
  if (!text || typeof text !== 'string') return text;
  if (!window.i18n || !window.i18n.t) return text;
  
  const directVal = window.i18n.t(text);
  if (directVal && directVal !== text) return directVal;
  
  const currentLang = window.i18n.currentLang || 'en';
  
  const statusDict = {
    // Updates
    'Buscando actualizaciones...': { en: 'Checking for updates...', es: 'Buscando actualizaciones...' },
    'Consultando repositorio de winget...': { en: 'Querying winget repository...', es: 'Consultando repositorio de winget...' },
    'Sistema al día': { en: 'System up to date', es: 'Sistema al día' },
    'No se encontraron actualizaciones pendientes': { en: 'No pending updates found', es: 'No se encontraron actualizaciones pendientes' },
    'Escaneo finalizado': { en: 'Scan completed', es: 'Escaneo finalizado' },
    'Error al escanear': { en: 'Error scanning', es: 'Error al escanear' },
    'Exportando software...': { en: 'Exporting software...', es: 'Exportando software...' },
    'Generando archivo de paquetes JSON con WinGet...': { en: 'Generating JSON package file with WinGet...', es: 'Generando archivo de paquetes JSON con WinGet...' },
    'Exportación completada': { en: 'Export completed', es: 'Exportación completada' },
    'Error al exportar': { en: 'Error exporting', es: 'Error al exportar' },
    'Importando software...': { en: 'Importing software...', es: 'Importando software...' },
    'Selecciona un archivo JSON de WinGet para restaurar aplicaciones...': { en: 'Select a WinGet JSON file to restore applications...', es: 'Selecciona un archivo JSON de WinGet para restaurar aplicaciones...' },
    'Importación completada': { en: 'Import completed', es: 'Importación completada' },
    'Error al importar': { en: 'Error importing', es: 'Error al importar' },
    
    // Uninstaller
    'Escaneando equipo...': { en: 'Scanning system...', es: 'Escaneando equipo...' },
    'Analizando aplicaciones instaladas, iconos y almacenamiento...': { en: 'Analyzing installed applications, icons, and storage...', es: 'Analizando aplicaciones instaladas, iconos y almacenamiento...' },
    'Escaneo completo': { en: 'Scan complete', es: 'Escaneo completo' },
    'No se encontraron aplicaciones instaladas': { en: 'No installed applications found', es: 'No se encontraron aplicaciones instaladas' },
    'Error al escanear aplicaciones': { en: 'Error scanning applications', es: 'Error al escanear aplicaciones' },
    'Ejecutando desinstalador oficial...': { en: 'Running official uninstaller...', es: 'Ejecutando desinstalador oficial...' },
    'Confirma en la ventana del lanzador si aparece...': { en: 'Confirm in the prompt window if prompted...', es: 'Confirma en la ventana del lanzador si aparece...' },
    'Procediendo con escaneo seguro de residuos...': { en: 'Proceeding with secure leftover scan...', es: 'Procediendo con escaneo seguro de residuos...' },
    'Buscando y eliminando datos residuales de forma segura...': { en: 'Searching and safely removing leftover data...', es: 'Buscando y eliminando datos residuales de forma segura...' },
    'Eliminando residuos de forma segura...': { en: 'Safely removing leftovers...', es: 'Eliminando residuos de forma segura...' },
    'Desinstalación completada': { en: 'Uninstallation completed', es: 'Desinstalación completada' },
    'Desinstalación finalizada': { en: 'Uninstallation finished', es: 'Desinstalación finalizada' },
    'Desinstalación no completada': { en: 'Uninstallation not completed', es: 'Desinstalación no completada' },
    'El desinstalador fue cancelado o falló.': { en: 'Uninstaller was canceled or failed.', es: 'El desinstalador fue cancelado o falló.' },
    'Preparando siguiente aplicación...': { en: 'Preparing next application...', es: 'Preparando siguiente aplicación...' },

    // GPU
    'Comprobando GPU...': { en: 'Checking GPU...', es: 'Comprobando GPU...' },
    'Consultando telemetría de hardware y versiones de controladores...': { en: 'Querying hardware telemetry and driver versions...', es: 'Consultando telemetría de hardware y versiones de controladores...' },
    'GPU analizada con éxito': { en: 'GPU analyzed successfully', es: 'GPU analizada con éxito' },
    'Telemetría y estado de controladores actualizados': { en: 'Telemetry and driver status updated', es: 'Telemetría y estado de controladores actualizados' },
    'Error al detectar GPU': { en: 'Error detecting GPU', es: 'Error al detectar GPU' },
    'Comprobando actualizaciones...': { en: 'Checking for updates...', es: 'Comprobando actualizaciones...' },
    'Consultando repositorios oficiales para tu GPU...': { en: 'Querying official repositories for your GPU...', es: 'Consultando repositorios oficiales para tu GPU...' },
    'Descargando e instalando paquete oficial...': { en: 'Downloading and installing official package...', es: 'Descargando e instalando paquete oficial...' },
    'Descargando paquete oficial...': { en: 'Downloading official package...', es: 'Descargando paquete oficial...' },
    'Ejecutando instalador silencioso...': { en: 'Running silent installer...', es: 'Ejecutando instalador silencioso...' },
    'Instalación con error': { en: 'Installation error', es: 'Instalación con error' },

    // Restore
    'Consultando puntos de restauración...': { en: 'Querying restore points...', es: 'Consultando puntos de restauración...' },
    'Leyendo instantáneas del sistema...': { en: 'Reading system snapshots...', es: 'Leyendo instantáneas del sistema...' },
    'Creando punto de restauración...': { en: 'Creating restore point...', es: 'Creando punto de restauración...' },
    'Iniciando servicio de instantáneas de Windows (VSS)...': { en: 'Starting Windows Volume Shadow Copy service (VSS)...', es: 'Iniciando servicio de instantáneas de Windows (VSS)...' },
    'Verificando volumen de protección del sistema...': { en: 'Checking system protection volume...', es: 'Verificando volumen de protección del sistema...' },
    'Escribiendo catálogo y registrando estado del sistema...': { en: 'Writing catalog and recording system state...', es: 'Escribiendo catálogo y registrando estado del sistema...' },
    'Finalizando registro de punto de restauración...': { en: 'Finalizing restore point registration...', es: 'Finalizando registro de punto de restauración...' },
    'Punto de restauración creado': { en: 'Restore point created', es: 'Punto de restauración creado' },
    'Error al crear punto': { en: 'Error creating restore point', es: 'Error al crear punto' },
    'Eliminando punto de restauración...': { en: 'Deleting restore point...', es: 'Eliminando punto de restauración...' },
    'Punto de restauración eliminado': { en: 'Restore point deleted', es: 'Punto de restauración eliminado' },
    'Purgando puntos de restauración...': { en: 'Purging restore points...', es: 'Purgando puntos de restauración...' },
    'Eliminando todas las instantáneas de Windows...': { en: 'Deleting all Windows snapshots...', es: 'Eliminando todas las instantáneas de Windows...' },
    'Liberando espacio en disco de instantáneas VSS...': { en: 'Freeing disk space from VSS snapshots...', es: 'Liberando espacio en disco de instantáneas VSS...' },
    'Puntos eliminados': { en: 'Points deleted', es: 'Puntos eliminados' },
    'Todas las instantáneas han sido eliminadas': { en: 'All snapshots have been deleted', es: 'Todas las instantáneas han sido eliminadas' },

    // Bundles & Software Packs
    'Installing Software Pack...': { en: 'Installing Software Pack...', es: 'Instalando paquete de software...' },
    'Pack installation completed': { en: 'Pack installation completed', es: 'Instalación de paquete completada' },
    'Installation cancelled': { en: 'Installation cancelled', es: 'Instalación cancelada' },
    'Installation finished with errors': { en: 'Installation finished with errors', es: 'Instalación finalizada con errores' },
    'Cancelling installation...': { en: 'Cancelling installation...', es: 'Cancelando instalación...' },

    // Default / idle
    'Listo': { en: 'Ready', es: 'Listo' },
    'Sistema preparado': { en: 'System ready', es: 'Sistema preparado' },
    'Operación completada': { en: 'Operation completed', es: 'Operación completada' }
  };

  if (statusDict[text] && statusDict[text][currentLang]) {
    return statusDict[text][currentLang];
  }

  // Dynamic regex replacements for counters
  const detectedMatch = text.match(/^Se detectaron (\d+) aplicaciones instaladas$/);
  if (detectedMatch) {
    return currentLang === 'en' ? `Detected ${detectedMatch[1]} installed applications` : text;
  }
  const updatesAvailMatch = text.match(/^(\d+) actualización\(es\) disponible\(s\)$/);
  if (updatesAvailMatch) {
    return currentLang === 'en' ? `${updatesAvailMatch[1]} update(s) available` : text;
  }
  const uninstMatch = text.match(/^Desinstalando \((\d+\/\d+)\): (.+)$/);
  if (uninstMatch) {
    return currentLang === 'en' ? `Uninstalling (${uninstMatch[1]}): ${uninstMatch[2]}` : text;
  }
  const cleanMatch = text.match(/^Limpiando \((\d+\/\d+)\): (.+)$/);
  if (cleanMatch) {
    return currentLang === 'en' ? `Cleaning (${cleanMatch[1]}): ${cleanMatch[2]}` : text;
  }
  const compMatch = text.match(/^Completado \((\d+\/\d+)\): (.+)$/);
  if (compMatch) {
    return currentLang === 'en' ? `Completed (${compMatch[1]}): ${compMatch[2]}` : text;
  }
  const uninstSingleMatch = text.match(/^Desinstalando (.+)\.\.\.$/);
  if (uninstSingleMatch) {
    return currentLang === 'en' ? `Uninstalling ${uninstSingleMatch[1]}...` : text;
  }
  const cleanSingleMatch = text.match(/^Limpiando residuos de (.+)\.\.\.$/);
  if (cleanSingleMatch) {
    return currentLang === 'en' ? `Cleaning leftovers for ${cleanSingleMatch[1]}...` : text;
  }
  const instMatch = text.match(/^Instalando:? (.+)\.\.\.$/);
  if (instMatch) {
    return currentLang === 'en' ? `Installing ${instMatch[1]}...` : text;
  }
  const updatedMatch = text.match(/^Actualizado: (.+)$/);
  if (updatedMatch) {
    return currentLang === 'en' ? `Updated: ${updatedMatch[1]}` : text;
  }
  const procMatch = text.match(/^Se procesaron las (\d+) aplicaciones seleccionadas\.$/);
  if (procMatch) {
    return currentLang === 'en' ? `Processed all ${procMatch[1]} selected applications.` : text;
  }
  const snapMatch = text.match(/^Instantánea creada: (.+)$/);
  if (snapMatch) {
    return currentLang === 'en' ? `Snapshot created: ${snapMatch[1]}` : text;
  }
  const delSnapMatch = text.match(/^Instantánea #(\d+) eliminada con éxito$/);
  if (delSnapMatch) {
    return currentLang === 'en' ? `Snapshot #${delSnapMatch[1]} deleted successfully` : text;
  }

  return text;
}

function setStatusBar(title, subtitle = '', pct = null, status = 'idle') {
  const hasPct = (pct !== null && pct !== undefined && pct !== '');
  if (window.electronAPI && typeof window.electronAPI.setTaskbarProgress === 'function') {
    if (hasPct) {
      const numPct = Math.min(100, Math.max(0, Number(pct)));
      if (status === 'idle' && numPct >= 100) {
        window.electronAPI.setTaskbarProgress(-1);
      } else {
        window.electronAPI.setTaskbarProgress(numPct / 100, status === 'error' ? 'error' : 'normal');
      }
    } else if (status === 'busy') {
      window.electronAPI.setTaskbarProgress(2, 'indeterminate');
    } else {
      window.electronAPI.setTaskbarProgress(-1);
    }
  }
}

function resetStatusBar(message, sub) {
  if (isUpdating) return;
  const readyText = window.i18n ? window.i18n.t('status_ready') : 'Ready';
  const prepText = window.i18n ? window.i18n.t('status_prepared') : 'System prepared';
  setStatusBar(message || readyText, sub || prepText, null, 'idle');
  if (window.electronAPI && typeof window.electronAPI.setTaskbarProgress === 'function') {
    window.electronAPI.setTaskbarProgress(-1);
  }
  if (progressBar) {
    progressBar.classList.remove('indeterminate');
    progressBar.style.transition = 'none';
    progressBar.style.width = '0%';
    void progressBar.offsetWidth;
  }
  if (btnStatusQueueToggle) {
    btnStatusQueueToggle.classList.add('hidden');
  }
  if (statusQueueLabel) {
    const queueWord = window.i18n ? window.i18n.t('queue_word') : 'Queue';
    statusQueueLabel.textContent = `${queueWord} (0)`;
  }
  if (queueDrawer) {
    queueDrawer.classList.add('hidden');
  }
}

function setupProgressTracking(total, actionName) {
  setStatusBar(actionName ? `${actionName}...` : T('progress_action_updating'), T('progress_zero_of_total', { total }), 0, 'busy');
}

function showProgress(text, subtext = T('progress_processing_op')) {
  setStatusBar(text, subtext, null, 'busy');
}

function updateProgress(done, total, currentItemName = '') {
  const pct = Math.round((done / total) * 100);
  const sub = currentItemName ? T('progress_done_of_total_item', { done, total, name: currentItemName }) : T('progress_done_of_total_pkgs', { done, total });
  setStatusBar(T('progress_processing_updates'), sub, pct, 'busy');
}

function hideProgress(successMsg = T('progress_op_completed'), subMsg = T('progress_all_tasks_finished')) {
  setStatusBar(successMsg, subMsg, 100, 'idle');
  setTimeout(() => {
    resetStatusBar();
  }, 2500);
}

// ─── Console / Log (Safe Fallbacks) ──────────────────────────────────────────
function clearLog() {
  if (consoleOutput) consoleOutput.innerHTML = '';
}

function appendLog(type, text) {
  if (!consoleOutput) return;
  const placeholder = consoleOutput.querySelector('.console-placeholder');
  if (placeholder) placeholder.remove();

  const span = document.createElement('span');
  span.className = `log-${type}`;
  span.textContent = text;
  consoleOutput.appendChild(span);
  consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

// ─── Toast Notifications ───────────────────────────────────────────────────────
function getTranslatedToastText(text) {
  if (!text || typeof text !== 'string') return text;
  if (!window.i18n || !window.i18n.t) return text;

  const directVal = window.i18n.t(text);
  if (directVal && directVal !== text) return directVal;

  const currentLang = window.i18n.currentLang || 'en';

  const toastDict = {
    // Updates
    'Tu sistema está al día.': { en: 'Your system is up to date.', es: 'Tu sistema está al día.' },
    'Your system is up to date.': { en: 'Your system is up to date.', es: 'Tu sistema está al día.' },
    'Actualizaciones completadas.': { en: 'Updates completed successfully.', es: 'Actualizaciones completadas.' },
    'Updates completed successfully.': { en: 'Updates completed successfully.', es: 'Actualizaciones completadas.' },
    'Algunas actualizaciones fallaron.': { en: 'Some updates failed.', es: 'Algunas actualizaciones fallaron.' },
    'Some updates failed.': { en: 'Some updates failed.', es: 'Algunas actualizaciones fallaron.' },
    'Algunas actualizaciones fallaron. Revisa la consola.': { en: 'Some updates failed. Check console.', es: 'Algunas actualizaciones fallaron. Revisa la consola.' },
    'Some updates failed. Check console.': { en: 'Some updates failed. Check console.', es: 'Algunas actualizaciones fallaron. Revisa la consola.' },
    'Todas las aplicaciones actualizadas.': { en: 'All applications updated.', es: 'Todas las aplicaciones actualizadas.' },
    'All applications updated.': { en: 'All applications updated.', es: 'Todas las aplicaciones actualizadas.' },
    'Actualización cancelada por el usuario.': { en: 'Update cancelled by user.', es: 'Actualización cancelada por el usuario.' },
    'Update cancelled by user.': { en: 'Update cancelled by user.', es: 'Actualización cancelada por el usuario.' },
    'Desinstalación cancelada por el usuario.': { en: 'Uninstallation cancelled by user.', es: 'Desinstalación cancelada por el usuario.' },
    'Desinstalación cancelada.': { en: 'Uninstallation cancelled.', es: 'Desinstalación cancelada.' },
    'Uninstallation cancelled by user.': { en: 'Uninstallation cancelled by user.', es: 'Desinstalación cancelada por el usuario.' },
    'Uninstallation cancelled.': { en: 'Uninstallation cancelled.', es: 'Desinstalación cancelada.' },
    'Selecciona al menos una aplicación.': { en: 'Select at least one application.', es: 'Selecciona al menos una aplicación.' },
    'Select at least one application.': { en: 'Select at least one application.', es: 'Selecciona al menos una aplicación.' },
    'Selecciona al menos una aplicación para desinstalar.': { en: 'Select at least one application to uninstall.', es: 'Selecciona al menos una aplicación para desinstalar.' },
    'Select at least one application to uninstall.': { en: 'Select at least one application to uninstall.', es: 'Selecciona al menos una aplicación para desinstalar.' },
    'Las aplicaciones seleccionadas están fijadas y protegidas contra actualizaciones.': { en: 'Selected applications are pinned and protected against updates.', es: 'Las aplicaciones seleccionadas están fijadas y protegidas contra actualizaciones.' },
    'Las aplicaciones en esta pestaña están fijadas y protegidas contra actualizaciones.': { en: 'Applications in this tab are pinned and protected against updates.', es: 'Las aplicaciones en esta pestaña están fijadas y protegidas contra actualizaciones.' },
    'No hay aplicaciones para actualizar en esta pestaña.': { en: 'No applications to update in this tab.', es: 'No hay aplicaciones para actualizar en esta pestaña.' },
    'Lista exportada con éxito.': { en: 'List exported successfully.', es: 'Lista exportada con éxito.' },
    'List exported successfully.': { en: 'List exported successfully.', es: 'Lista exportada con éxito.' },
    'Importación e instalación completada.': { en: 'Import and installation completed.', es: 'Importación e instalación completada.' },
    'Import and installation completed.': { en: 'Import and installation completed.', es: 'Importación e instalación completada.' },
    'Error al listar aplicaciones.': { en: 'Error listing applications.', es: 'Error al listar aplicaciones.' },
    'La desinstalación falló o fue cancelada.': { en: 'Uninstallation failed or was cancelled.', es: 'La desinstalación falló o fue cancelada.' },
    'Uninstallation failed or was cancelled.': { en: 'Uninstallation failed or was cancelled.', es: 'La desinstalación falló o fue cancelada.' },
    'Tu controlador gráfico está completamente al día.': { en: 'Your graphics driver is completely up to date.', es: 'Tu controlador gráfico está completamente al día.' },
    'Your graphics driver is completely up to date.': { en: 'Your graphics driver is completely up to date.', es: 'Tu controlador gráfico está completamente al día.' },
    'No se pudo verificar el estado en línea.': { en: 'Could not verify online status.', es: 'No se pudo verificar el estado en línea.' },
    'Error al detectar la tarjeta gráfica.': { en: 'Error detecting graphics card.', es: 'Error al detectar la tarjeta gráfica.' },
    'Comprobando actualizaciones en tu repositorio de GitHub...': { en: 'Checking for updates on GitHub repository...', es: 'Comprobando actualizaciones en tu repositorio de GitHub...' },
    'No se encontró un archivo ejecutable válido en la versión para descargar.': { en: 'No valid executable file found in release.', es: 'No se encontró un archivo ejecutable válido en la versión para descargar.' },
    'No se encontró el instalador descargado.': { en: 'Downloaded installer not found.', es: 'No se encontró el instalador descargado.' },
    'Iniciando instalador oficial y cerrando Wingetix...': { en: 'Launching official installer and closing Wingetix...', es: 'Iniciando instalador oficial y cerrando Wingetix...' },
    'Load API unavailable.': { en: 'Load API unavailable.', es: 'API de carga no disponible.' },
    'Pack API unavailable.': { en: 'Pack API unavailable.', es: 'API de paquetes no disponible.' },
    'Installation API unavailable.': { en: 'Installation API unavailable.', es: 'API de instalación no disponible.' },
    'Batch installation cancelled.': { en: 'Batch installation cancelled.', es: 'Instalación por lotes cancelada.' },
    'Installation cancelled.': { en: 'Installation cancelled.', es: 'Instalación cancelada.' },
    'Software pack cleared.': { en: 'Software pack cleared.', es: 'Pack de software vaciado.' },
    'Software pack created and saved successfully!': { en: 'Software pack created and saved successfully!', es: '¡Paquete de software creado y guardado con éxito!' },
    'No applications selected. Please check at least one application to install.': { en: 'No applications selected. Please check at least one application to install.', es: 'No hay aplicaciones seleccionadas. Marca al menos una aplicación para instalar.' },
    'No applications selected to install.': { en: 'No applications selected to install.', es: 'No hay aplicaciones seleccionadas para instalar.' },
    'Your software pack is empty.': { en: 'Your software pack is empty.', es: 'Tu paquete de software está vacío.' },
    'Your software pack is empty. Please add applications before continuing.': { en: 'Your software pack is empty. Please add applications before continuing.', es: 'Tu paquete de software está vacío. Añade aplicaciones antes de continuar.' },
    'Your software pack is empty. Please add applications using "Add from Installed Apps".': { en: 'Your software pack is empty. Please add applications before continuing.', es: 'Tu paquete de software está vacío. Añade aplicaciones usando "Añadir de Apps Instaladas".' }
  };

  if (toastDict[text] && toastDict[text][currentLang]) {
    return toastDict[text][currentLang];
  }

  // Dynamic regex replacements:
  // Updates found
  const mUpdatesEs = text.match(/^(\d+)\s+actualizaciones?\s+encontradas?\.?$/i);
  if (mUpdatesEs) {
    return currentLang === 'en' ? `${mUpdatesEs[1]} update(s) found.` : `${mUpdatesEs[1]} actualizaciones encontradas.`;
  }
  const mUpdatesEn = text.match(/^(\d+)\s+update\(s\)\s+found\.?$/i);
  if (mUpdatesEn) {
    return currentLang === 'es' ? `${mUpdatesEn[1]} actualizaciones encontradas.` : `${mUpdatesEn[1]} update(s) found.`;
  }

  // Batch uninstalled
  const mUninstBatch = text.match(/^Se han desinstalado (\d+) aplicación\(es\) limpiamente\.?$/i);
  if (mUninstBatch) {
    return currentLang === 'en' ? `${mUninstBatch[1]} application(s) cleanly uninstalled.` : text;
  }

  // Single uninstalled
  const mUninstSingle = text.match(/^Se desinstaló (.+) correctamente\.?$/i);
  if (mUninstSingle) {
    return currentLang === 'en' ? `"${mUninstSingle[1]}" was uninstalled successfully.` : text;
  }

  // Pin / unpin
  const mPin = text.match(/^(?:📌\s*)?(.+) fijada\. Sus actualizaciones se han pausado\./i);
  if (mPin) {
    return currentLang === 'en' ? `${mPin[1]} pinned. Updates paused.` : text;
  }
  const mUnpin = text.match(/^(?:🔓\s*)?Se ha quitado el anclaje de (.+)\. Volverá a recibir actualizaciones\./i);
  if (mUnpin) {
    return currentLang === 'en' ? `Unpinned ${mUnpin[1]}. Updates resumed.` : text;
  }
  const mPinning = text.match(/^Fijando versión de (.+)\.\.\.$/i);
  if (mPinning) {
    return currentLang === 'en' ? `Pinning version of ${mPinning[1]}...` : text;
  }
  const mUnpinning = text.match(/^Quitando anclaje de (.+)\.\.\.$/i);
  if (mUnpinning) {
    return currentLang === 'en' ? `Unpinning ${mUnpinning[1]}...` : text;
  }

  // Pack dynamic toasts
  const mPackLoaded = text.match(/^Software pack loaded with (\d+) apps?\.?$/i);
  if (mPackLoaded) {
    return currentLang === 'es' ? `Pack de software cargado con ${mPackLoaded[1]} aplicaciones.` : text;
  }
  const mPackAddedSingle = text.match(/^Added (.+) to the pack\.?$/i);
  if (mPackAddedSingle) {
    return currentLang === 'es' ? `Añadida ${mPackAddedSingle[1]} al pack.` : text;
  }
  const mPackAddedMulti = text.match(/^Added (\d+) applications to the pack\.?$/i);
  if (mPackAddedMulti) {
    return currentLang === 'es' ? `Se añadieron ${mPackAddedMulti[1]} aplicaciones al pack.` : text;
  }
  const mPackAlready = text.match(/^Package (.+) is already in the pack\.?$/i);
  if (mPackAlready) {
    return currentLang === 'es' ? `El paquete ${mPackAlready[1]} ya está en el pack.` : text;
  }
  const mPackStarting = text.match(/^Starting installation of (\d+) selected apps?\.\.\.$/i);
  if (mPackStarting) {
    return currentLang === 'es' ? `Iniciando instalación por lotes de ${mPackStarting[1]} aplicaciones...` : text;
  }
  const mPackErrors = text.match(/^Installation finished with errors:\s*(.+)$/i);
  if (mPackErrors) {
    return currentLang === 'es' ? `Instalación finalizada con errores: ${mPackErrors[1]}` : text;
  }

  // Generic errors
  const mErrScan = text.match(/^Error al escanear:\s*(.+)$/i);
  if (mErrScan) {
    return currentLang === 'en' ? `Error scanning: ${mErrScan[1]}` : text;
  }
  const mErrExp = text.match(/^Error al exportar:\s*(.+)$/i);
  if (mErrExp) {
    return currentLang === 'en' ? `Error exporting: ${mErrExp[1]}` : text;
  }
  const mErrImp = text.match(/^Error al importar:\s*(.+)$/i);
  if (mErrImp) {
    return currentLang === 'en' ? `Error importing: ${mErrImp[1]}` : text;
  }
  const mErrUnexp = text.match(/^Error inesperado:\s*(.+)$/i);
  if (mErrUnexp) {
    return currentLang === 'en' ? `Unexpected error: ${mErrUnexp[1]}` : text;
  }

  return text;
}

function triggerNativeOsNotificationIfNeeded(displayMessage, type = 'info') {
  if (!window.electronAPI || typeof window.electronAPI.sendNativeNotification !== 'function') return;
  if (type !== 'success' && type !== 'error') return;

  const lower = String(displayMessage || '').toLowerCase();
  const isMajorOperationEvent =
    lower.includes('completad') ||
    lower.includes('completed') ||
    lower.includes('desinstal') ||
    lower.includes('uninstalled') ||
    lower.includes('actualizad') ||
    lower.includes('updated') ||
    lower.includes('liberado') ||
    lower.includes('reclaimed') ||
    lower.includes('cleaned') ||
    lower.includes('restauración creado') ||
    lower.includes('restore point created') ||
    lower.includes('instaladas') ||
    lower.includes('installed') ||
    !document.hasFocus();

  if (isMajorOperationEvent) {
    const lang = (window.i18n && window.i18n.currentLang) || 'en';
    const title = type === 'error'
      ? (lang === 'es' ? 'Wingetix — Aviso de Operación' : 'Wingetix — Operation Alert')
      : (lang === 'es' ? 'Wingetix — Operación Completada' : 'Wingetix — Operation Completed');
    window.electronAPI.sendNativeNotification(title, displayMessage, false);
  }
}

function showToast(message, type = 'info') {
  if (toastTimer) clearTimeout(toastTimer);

  const displayMessage = getTranslatedToastText(message);
  toast.textContent = displayMessage;
  toast.className = `toast toast-${type}`;
  toast.classList.remove('hidden');

  triggerNativeOsNotificationIfNeeded(displayMessage, type);

  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 3500);
}

// ─── Sanitize HTML ────────────────────────────────────────────────────────────
function sanitize(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Formatting Helpers ────────────────────────────────────────────────────────
function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function formatSizeBadge(sizeMb) {
  const mb = Number(sizeMb) || 0;
  if (mb <= 0) {
    return `<span class="app-size size-empty"><span class="size-val">—</span></span>`;
  }
  if (mb >= 1024) {
    return `<span class="app-size"><span class="size-val">${(mb / 1024).toFixed(2)}</span><span class="size-unit">GB</span></span>`;
  }
  const formattedMb = mb >= 1 ? mb.toFixed(1) : mb.toFixed(2);
  return `<span class="app-size"><span class="size-val">${formattedMb}</span><span class="size-unit">MB</span></span>`;
}

// ─── App Icon Rendering & Fallbacks ──────────────────────────────────────────
function getAppInitials(name) {
  if (!name) return 'AP';
  const cleaned = String(name)
    .replace(/\(.*?\)/g, '')
    .replace(/\[.*?\]/g, '')
    .replace(/[\d\.]+/g, '')
    .trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2 && parts[0] && parts[1]) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (cleaned.substring(0, 2) || String(name).substring(0, 2)).toUpperCase() || 'AP';
}

function getAppAvatarGradient(name) {
  const gradients = [
    'linear-gradient(135deg, #3b82f6, #1d4ed8)',
    'linear-gradient(135deg, #8b5cf6, #6d28d9)',
    'linear-gradient(135deg, #ec4899, #be185d)',
    'linear-gradient(135deg, #06b6d4, #0e7490)',
    'linear-gradient(135deg, #10b981, #047857)',
    'linear-gradient(135deg, #f59e0b, #b45309)',
    'linear-gradient(135deg, #6366f1, #4338ca)',
    'linear-gradient(135deg, #14b8a6, #0f766e)'
  ];
  let hash = 0;
  const str = String(name || '');
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  const idx = Math.abs(hash) % gradients.length;
  return gradients[idx];
}

function renderAppIcon(item) {
  const name = String((item && (item.name || item.id)) || '').toLowerCase();
  const pub = String((item && item.publisher) || '').toLowerCase();
  const id = String((item && item.id) || '').toLowerCase();

  // Wingetix / WinGet Manager brand icon (always use official high-res logo)
  if (name.includes('winget manager') || name.includes('wingetix') || id.includes('wingetix') || id.includes('winget manager')) {
    return `<img class="app-icon-img" src="logo.png" alt="Wingetix" loading="lazy" />`;
  }

  if (item && item.iconBase64 && item.iconBase64.length > 50) {
    const cleanIcon = item.iconBase64.replace(/\s+/g, '');
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(cleanIcon)) {
      return `<img class="app-icon-img" src="${cleanIcon}" alt="" loading="lazy" />`;
    }
    if (/^[A-Za-z0-9+/=]+$/.test(cleanIcon)) {
      return `<img class="app-icon-img" src="data:image/png;base64,${cleanIcon}" alt="" loading="lazy" />`;
    }
  }

  // Ecosystem brand icons for Developer Providers & GitHub Releases (when no EXE icon exists)
  const srcLower = String((item && item.source) || '').toLowerCase();
  if (srcLower === 'pip' || srcLower === 'pipx' || id.startsWith('pip:') || id.startsWith('pipx:')) {
    return `<div class="app-icon-badge badge-provider-pip" title="${sanitize(item ? (item.name || item.id) : 'Python pip')}">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path d="M11.9 2C7.4 2 7.7 3.9 7.7 3.9v2h4.4v.6H5.9S3 6.2 3 10.6c0 4.4 2.5 4.2 2.5 4.2H7v-2s-.1-2.5 2.5-2.5h4.3s2.4.1 2.4-2.3V4.3S16.5 2 11.9 2zm-2.3 1.4a.8.8 0 1 1 0 1.6.8.8 0 0 1 0-1.6z" fill="#38bdf8"/>
        <path d="M12.1 22c4.5 0 4.2-1.9 4.2-1.9v-2h-4.4v-.6h6.2s2.9.3 2.9-4.1c0-4.4-2.5-4.2-2.5-4.2H17v2s.1 2.5-2.5 2.5h-4.3S7.8 13.6 7.8 16v3.7S7.5 22 12.1 22zm2.3-1.4a.8.8 0 1 1 0-1.6.8.8 0 0 1 0 1.6z" fill="#fbbf24"/>
      </svg>
    </div>`;
  }
  if (srcLower === 'psgallery' || id.startsWith('psgallery:')) {
    return `<div class="app-icon-badge badge-provider-ps" title="${sanitize(item ? (item.name || item.id) : 'PowerShell Gallery')}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="5 8 11 12 5 16"></polyline>
        <line x1="12" y1="16" x2="19" y2="16"></line>
      </svg>
    </div>`;
  }
  if (srcLower === 'choco' || id.startsWith('choco:')) {
    return `<div class="app-icon-badge badge-provider-choco" title="${sanitize(item ? (item.name || item.id) : 'Chocolatey')}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
        <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
        <line x1="12" y1="22.08" x2="12" y2="12"/>
      </svg>
    </div>`;
  }
  if (srcLower === 'scoop' || id.startsWith('scoop:')) {
    return `<div class="app-icon-badge badge-provider-scoop" title="${sanitize(item ? (item.name || item.id) : 'Scoop')}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 10h14l-1.5 9a2 2 0 0 1-2 1.7h-7a2 2 0 0 1-2-1.7L5 10z"/>
        <path d="M7 10a5 5 0 0 1 10 0"/>
      </svg>
    </div>`;
  }
  if (srcLower === 'github' || id.startsWith('github:')) {
    return `<div class="app-icon-badge badge-provider-github" title="${sanitize(item ? (item.name || item.id) : 'GitHub Releases')}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
        <path fill-rule="evenodd" clip-rule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"/>
      </svg>
    </div>`;
  }

  // Microsoft / Windows runtime / C++
  if (name.includes('visual c++') || name.includes('redistributable') || name.includes('gameinput') ||
      name.includes('.net') || name.includes('directx') || pub.includes('microsoft') || id.startsWith('microsoft.')) {
    return `<div class="app-icon-badge badge-ms" title="${sanitize(item ? (item.name || item.id) : 'Microsoft')}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
        <path d="M1 1h10v10H1zM13 1h10v10H13zM1 13h10v10H1zM13 13h10v10H13z"/>
      </svg>
    </div>`;
  }

  // NVIDIA
  if (name.includes('nvidia') || pub.includes('nvidia')) {
    return `<div class="app-icon-badge badge-nvidia" title="${sanitize(item ? (item.name || item.id) : 'NVIDIA')}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M12 3a9 9 0 0 0-9 9c0 3.3 1.8 6.2 4.5 7.7l1.5-2.6A6 6 0 0 1 6 12a6 6 0 0 1 6-6c2.5 0 4.6 1.5 5.5 3.7l2.8-1.4A9 9 0 0 0 12 3z"/>
      </svg>
    </div>`;
  }

  // Developer / CLI / Tools
  if (name.includes('ffmpeg') || name.includes('git') || name.includes('node') || name.includes('python') || name.includes('cli')) {
    return `<div class="app-icon-badge badge-dev" title="${sanitize(item ? (item.name || item.id) : 'CLI Tool')}">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="4 17 10 11 4 5"></polyline>
        <line x1="12" y1="19" x2="20" y2="19"></line>
      </svg>
    </div>`;
  }

  // Sleek Initials Avatar fallback (never ugly '?')
  const rawName = item ? (item.name || item.id || '') : '';
  const initials = sanitize(getAppInitials(rawName));
  const grad = getAppAvatarGradient(rawName);
  return `<div class="app-icon-avatar" style="--avatar-gradient: ${grad};" title="${sanitize(rawName)}">
    <span>${initials}</span>
  </div>`;
}

// ─── Confirmation Modal Bindings ───────────────────────────────────────────────
let onConfirmCallback = null;

function bindModal() {
  const btnCancel = document.getElementById('btn-modal-cancel');
  const btnConfirm = document.getElementById('btn-modal-confirm');
  const modal = document.getElementById('confirm-modal');

  if (btnCancel && modal) {
    btnCancel.addEventListener('click', () => {
      if (modalCountdownTimer) {
        clearInterval(modalCountdownTimer);
        modalCountdownTimer = null;
      }
      modal.classList.add('hidden');
      onConfirmCallback = null;
    });
  }

  if (btnConfirm && modal) {
    btnConfirm.addEventListener('click', () => {
      if (btnConfirm.disabled) return;
      if (modalCountdownTimer) {
        clearInterval(modalCountdownTimer);
        modalCountdownTimer = null;
      }
      modal.classList.add('hidden');
      if (onConfirmCallback) {
        onConfirmCallback();
        onConfirmCallback = null;
      }
    });
  }
}

function showConfirmationModal(message, onConfirm, countdownSeconds = 0, confirmBtnText = 'Confirmar') {
  const modal = document.getElementById('confirm-modal');
  const modalText = document.getElementById('confirm-modal-text');
  const btnConfirm = document.getElementById('btn-modal-confirm');
  const residualsBox = document.getElementById('uninstall-residuals-preview-box');
  if (residualsBox) {
    residualsBox.classList.add('hidden');
  }
  
  if (modalCountdownTimer) {
    clearInterval(modalCountdownTimer);
    modalCountdownTimer = null;
  }

  if (modal && modalText) {
    modalText.innerText = message;
    onConfirmCallback = onConfirm;
    modal.classList.remove('hidden');

    if (btnConfirm) {
      if (countdownSeconds > 0) {
        let remaining = countdownSeconds;
        btnConfirm.disabled = true;
        btnConfirm.textContent = `${confirmBtnText} (${remaining}s)`;
        btnConfirm.style.opacity = '0.55';
        btnConfirm.style.cursor = 'not-allowed';

        modalCountdownTimer = setInterval(() => {
          remaining--;
          if (remaining > 0) {
            btnConfirm.textContent = `${confirmBtnText} (${remaining}s)`;
          } else {
            clearInterval(modalCountdownTimer);
            modalCountdownTimer = null;
            btnConfirm.disabled = false;
            btnConfirm.textContent = confirmBtnText;
            btnConfirm.style.opacity = '1';
            btnConfirm.style.cursor = 'pointer';
          }
        }, 1000);
      } else {
        btnConfirm.disabled = false;
        btnConfirm.textContent = confirmBtnText;
        btnConfirm.style.opacity = '1';
        btnConfirm.style.cursor = 'pointer';
      }
    }
  } else {
    if (confirm(message)) {
      onConfirm();
    }
  }
}

let gpuDataLoaded = false;
let gpuDetectInProgress = false;
let currentGpuData = null;
let currentSelectedGpuIndex = -1;

// ─── Navigation Bindings ───────────────────────────────────────────────────────
function bindNavigation() {
  const navUpdates = document.getElementById('nav-updates');
  const navUninstaller = document.getElementById('nav-uninstaller');
  const navGpu = document.getElementById('nav-gpu');
  const navTweaks = document.getElementById('nav-tweaks');
  const navRestore = document.getElementById('nav-restore');
  const navCleaner = document.getElementById('nav-cleaner');
  const navBundles = document.getElementById('nav-bundles');

  const sidebarUpdatesControls = document.getElementById('sidebar-updates-controls');
  const sidebarUninstallerControls = document.getElementById('sidebar-uninstaller-controls');
  const sidebarGpuControls = document.getElementById('sidebar-gpu-controls');
  const sidebarTweaksControls = document.getElementById('sidebar-tweaks-controls');
  const sidebarRestoreControls = document.getElementById('sidebar-restore-controls');
  const sidebarCleanerControls = document.getElementById('sidebar-cleaner-controls');
  const sidebarBundlesControls = document.getElementById('sidebar-bundles-controls');

  const mainUpdatesView = document.getElementById('main-updates-view');
  const mainUninstallerView = document.getElementById('main-uninstaller-view');
  const mainGpuView = document.getElementById('main-gpu-view');
  const mainTweaksView = document.getElementById('main-tweaks-view');
  const mainRestoreView = document.getElementById('main-restore-view');
  const mainCleanerView = document.getElementById('main-cleaner-view');
  const mainBundlesView = document.getElementById('main-bundles-view');

  const switchView = (target) => {
    currentMainView = target;
    if (navUpdates) navUpdates.classList.toggle('active', target === 'updates');
    if (navUninstaller) navUninstaller.classList.toggle('active', target === 'uninstaller');
    if (navGpu) navGpu.classList.toggle('active', target === 'gpu');
    if (navTweaks) navTweaks.classList.toggle('active', target === 'tweaks');
    if (navRestore) navRestore.classList.toggle('active', target === 'restore');
    if (navCleaner) navCleaner.classList.toggle('active', target === 'cleaner');
    if (navBundles) navBundles.classList.toggle('active', target === 'bundles');

    if (sidebarUpdatesControls) sidebarUpdatesControls.classList.toggle('hidden', target !== 'updates');
    if (sidebarUninstallerControls) sidebarUninstallerControls.classList.toggle('hidden', target !== 'uninstaller');
    if (sidebarGpuControls) sidebarGpuControls.classList.toggle('hidden', target !== 'gpu');
    if (sidebarTweaksControls) sidebarTweaksControls.classList.toggle('hidden', target !== 'tweaks');
    if (sidebarRestoreControls) sidebarRestoreControls.classList.toggle('hidden', target !== 'restore');
    if (sidebarCleanerControls) sidebarCleanerControls.classList.toggle('hidden', target !== 'cleaner');
    if (sidebarBundlesControls) sidebarBundlesControls.classList.toggle('hidden', target !== 'bundles');

    if (mainUpdatesView) mainUpdatesView.classList.toggle('hidden', target !== 'updates');
    if (mainUninstallerView) mainUninstallerView.classList.toggle('hidden', target !== 'uninstaller');
    if (mainGpuView) mainGpuView.classList.toggle('hidden', target !== 'gpu');
    if (mainTweaksView) mainTweaksView.classList.toggle('hidden', target !== 'tweaks');
    if (mainRestoreView) mainRestoreView.classList.toggle('hidden', target !== 'restore');
    if (mainCleanerView) mainCleanerView.classList.toggle('hidden', target !== 'cleaner');
    if (mainBundlesView) mainBundlesView.classList.toggle('hidden', target !== 'bundles');

    if (target === 'tweaks' && typeof window.__loadPcTweaks === 'function') {
      window.__loadPcTweaks();
    }

    if (target === 'uninstaller' && allInstalledApps.length === 0) {
      handleScanInstalled();
    }
    if (target === 'gpu') {
      if (gpuDataLoaded && currentGpuData) {
        renderGpuInfo(currentGpuData);
      } else if (!gpuDetectInProgress) {
        handleDetectGpu();
      }
    }
    if (target === 'restore' && !restoreDataLoaded) {
      handleLoadRestorePoints(false);
    }
    if (target === 'cleaner' && !cleanerDataLoaded) {
      handleScanCleaner();
    }
    if (target === 'bundles') {
      if (!allInstalledApps || allInstalledApps.length === 0) {
        handleScanInstalled().then(() => {
          if (currentMainView === 'bundles') renderBundlesTable();
        });
      }
      if (exportedWingetIds.size === 0 && window.electronAPI?.exportInstalledToPack) {
        window.electronAPI.exportInstalledToPack().then(res => {
          if (res && res.success && Array.isArray(res.packages)) {
            exportedWingetIds = new Set(res.packages.map(p => String(p.id || '').trim().toLowerCase()).filter(Boolean));
            if (currentMainView === 'bundles') renderBundlesTable();
          }
        }).catch(() => {});
      }
      renderBundlesTable();
    }
  };

  if (navUpdates) navUpdates.addEventListener('click', () => switchView('updates'));
  if (navUninstaller) navUninstaller.addEventListener('click', () => switchView('uninstaller'));
  if (navGpu) navGpu.addEventListener('click', () => switchView('gpu'));
  if (navTweaks) navTweaks.addEventListener('click', () => switchView('tweaks'));
  if (navRestore) navRestore.addEventListener('click', () => switchView('restore'));
  if (navCleaner) navCleaner.addEventListener('click', () => switchView('cleaner'));
  if (navBundles) navBundles.addEventListener('click', () => switchView('bundles'));
}

function bindUninstallerControls() {
  const btnScanInstalled = document.getElementById('btn-scan-installed');
  const btnUninstallSelected = document.getElementById('btn-uninstall-selected');
  const btnSelectAllInst = document.getElementById('btn-select-all-installed');
  const btnDeselectAllInst = document.getElementById('btn-deselect-all-installed');
  const chkAllInstHeader = document.getElementById('chk-all-installed-header');
  const searchInstalledInput = document.getElementById('search-installed-input');

  if (btnScanInstalled) {
    btnScanInstalled.addEventListener('click', handleScanInstalled);
  }

  if (btnUninstallSelected) {
    btnUninstallSelected.addEventListener('click', handleUninstallSelected);
  }

  const btnUninstallSelectedTop = document.getElementById('btn-uninstall-selected-top');
  if (btnUninstallSelectedTop) {
    btnUninstallSelectedTop.addEventListener('click', handleUninstallSelected);
  }

  if (btnSelectAllInst) {
    btnSelectAllInst.addEventListener('click', () => setAllInstalledCheckboxes(true));
  }

  if (btnDeselectAllInst) {
    btnDeselectAllInst.addEventListener('click', () => setAllInstalledCheckboxes(false));
  }

  if (chkAllInstHeader) {
    chkAllInstHeader.addEventListener('change', () => setAllInstalledCheckboxes(chkAllInstHeader.checked));
  }

  const chkRestorePoint = document.getElementById('chk-create-restore-point');
  if (chkRestorePoint) {
    chkRestorePoint.checked = localStorage.getItem('winget_create_restore_point') === 'true';
    chkRestorePoint.addEventListener('change', () => {
      localStorage.setItem('winget_create_restore_point', chkRestorePoint.checked ? 'true' : 'false');
    });
  }

  bindPlatformShieldControls();
}

// ─── Deep Uninstaller v2: Platform Shield Whitelist & Residual Preview ─────────
let currentShieldWhitelist = [];

function bindPlatformShieldControls() {
  const btnOpenShield = document.getElementById('btn-open-platform-shield');
  const modalShield = document.getElementById('modal-platform-shield');
  const btnCloseShield = document.getElementById('btn-close-shield-modal');
  const btnCloseShieldFooter = document.getElementById('btn-close-shield-footer');
  const inputShield = document.getElementById('input-shield-whitelist');
  const btnBrowseShield = document.getElementById('btn-shield-browse-folder');
  const btnAddShield = document.getElementById('btn-shield-add-entry');
  const btnToggleResiduals = document.getElementById('btn-toggle-residuals-preview');
  const residualsDrawer = document.getElementById('residuals-preview-drawer');

  if (btnToggleResiduals && residualsDrawer) {
    btnToggleResiduals.addEventListener('click', () => {
      const isHidden = residualsDrawer.classList.toggle('hidden');
      btnToggleResiduals.setAttribute('aria-expanded', String(!isHidden));
    });
  }

  const closeShieldModal = () => {
    if (modalShield) modalShield.classList.add('hidden');
  };

  if (btnOpenShield && modalShield) {
    btnOpenShield.addEventListener('click', () => {
      loadPlatformShieldWhitelist();
      modalShield.classList.remove('hidden');
    });
  }
  if (btnCloseShield) btnCloseShield.addEventListener('click', closeShieldModal);
  if (btnCloseShieldFooter) btnCloseShieldFooter.addEventListener('click', closeShieldModal);
  if (modalShield) {
    modalShield.addEventListener('click', (e) => {
      if (e.target === modalShield) closeShieldModal();
    });
  }

  const addShieldItem = async (rawVal) => {
    const val = String(rawVal || '').trim();
    if (!val) return;
    if (!currentShieldWhitelist.some(x => x.toLowerCase() === val.toLowerCase())) {
      currentShieldWhitelist.push(val);
      if (window.electronAPI && typeof window.electronAPI.savePlatformShieldWhitelist === 'function') {
        const res = await window.electronAPI.savePlatformShieldWhitelist(currentShieldWhitelist);
        if (res && Array.isArray(res.whitelist)) {
          currentShieldWhitelist = res.whitelist;
        }
      }
      renderPlatformShieldWhitelist();
      const msg = (window.i18n && window.i18n.t)
        ? window.i18n.t('toast_shield_added', { item: val })
        : `Added '${val}' to Platform Shield Whitelist.`;
      showToast(msg, 'success');
    }
    if (inputShield) inputShield.value = '';
  };

  if (btnAddShield && inputShield) {
    btnAddShield.addEventListener('click', () => addShieldItem(inputShield.value));
    inputShield.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addShieldItem(inputShield.value);
      }
    });
  }

  if (btnBrowseShield) {
    btnBrowseShield.addEventListener('click', async () => {
      if (window.electronAPI && typeof window.electronAPI.pickShieldFolder === 'function') {
        const res = await window.electronAPI.pickShieldFolder();
        if (res && !res.canceled && res.folderPath) {
          await addShieldItem(res.folderPath);
        }
      }
    });
  }

  loadPlatformShieldWhitelist();
}

async function loadPlatformShieldWhitelist() {
  try {
    if (window.electronAPI && typeof window.electronAPI.getPlatformShieldWhitelist === 'function') {
      const res = await window.electronAPI.getPlatformShieldWhitelist();
      if (res && Array.isArray(res.whitelist)) {
        currentShieldWhitelist = res.whitelist;
      }
    }
  } catch (_) {}
  renderPlatformShieldWhitelist();
}

function renderPlatformShieldWhitelist() {
  const badgeSidebar = document.getElementById('shield-whitelist-count-badge');
  const badgeModal = document.getElementById('shield-modal-count');
  const listEl = document.getElementById('shield-custom-whitelist-list');

  if (badgeSidebar) badgeSidebar.textContent = currentShieldWhitelist.length;
  if (badgeModal) badgeModal.textContent = currentShieldWhitelist.length;
  if (!listEl) return;

  listEl.innerHTML = '';
  if (currentShieldWhitelist.length === 0) {
    const emptyText = (window.i18n && window.i18n.t)
      ? window.i18n.t('shield_empty_custom')
      : 'No custom whitelist entries added yet.';
    listEl.innerHTML = `<div class="residual-empty-msg">${sanitize(emptyText)}</div>`;
    return;
  }

  const removeText = (window.i18n && window.i18n.t) ? window.i18n.t('btn_shield_remove') : 'Remove';
  currentShieldWhitelist.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'shield-custom-item';
    row.innerHTML = `
      <span>${sanitize(item)}</span>
      <button type="button" class="shield-remove-btn" data-idx="${idx}">${sanitize(removeText)}</button>
    `;
    const btnRem = row.querySelector('.shield-remove-btn');
    if (btnRem) {
      btnRem.addEventListener('click', async () => {
        const removed = currentShieldWhitelist[idx];
        currentShieldWhitelist.splice(idx, 1);
        if (window.electronAPI && typeof window.electronAPI.savePlatformShieldWhitelist === 'function') {
          const res = await window.electronAPI.savePlatformShieldWhitelist(currentShieldWhitelist);
          if (res && Array.isArray(res.whitelist)) {
            currentShieldWhitelist = res.whitelist;
          }
        }
        renderPlatformShieldWhitelist();
        const msg = (window.i18n && window.i18n.t)
          ? window.i18n.t('toast_shield_removed', { item: removed })
          : `Removed '${removed}' from Platform Shield Whitelist.`;
        showToast(msg, 'info');
      });
    }
    listEl.appendChild(row);
  });
}

async function populateUninstallResidualsPreview(apps) {
  const box = document.getElementById('uninstall-residuals-preview-box');
  const btnToggle = document.getElementById('btn-toggle-residuals-preview');
  const drawer = document.getElementById('residuals-preview-drawer');
  const loadingRow = document.getElementById('residuals-preview-loading');
  const contentBox = document.getElementById('residuals-preview-content');
  const countBadge = document.getElementById('residuals-preview-count-badge');
  const foldersCount = document.getElementById('residuals-folders-count');
  const foldersList = document.getElementById('residuals-folders-list');
  const regCount = document.getElementById('residuals-reg-count');
  const regList = document.getElementById('residuals-reg-list');
  const shieldedSection = document.getElementById('residuals-shielded-section');
  const shieldedList = document.getElementById('residuals-shielded-list');

  const chkPerm = document.getElementById('chk-permanent-delete-residuals');
  if (chkPerm) chkPerm.checked = false;

  if (!box || !window.electronAPI || typeof window.electronAPI.previewUninstallResiduals !== 'function') return;

  box.classList.remove('hidden');
  if (drawer) drawer.classList.add('hidden');
  if (btnToggle) btnToggle.setAttribute('aria-expanded', 'false');
  if (loadingRow) loadingRow.classList.remove('hidden');
  if (contentBox) contentBox.classList.add('hidden');
  if (countBadge) countBadge.textContent = '...';

  try {
    const res = await window.electronAPI.previewUninstallResiduals(apps);
    const folders = ((res && Array.isArray(res.folders)) ? res.folders : []).slice().sort((a, b) => (a.matchType === 'exact' ? -1 : 1) - (b.matchType === 'exact' ? -1 : 1));
    const regKeys = ((res && Array.isArray(res.registryKeys)) ? res.registryKeys : []).slice().sort((a, b) => (a.matchType === 'exact' ? -1 : 1) - (b.matchType === 'exact' ? -1 : 1));
    const shielded = (res && Array.isArray(res.shieldedItems)) ? res.shieldedItems : [];

    if (loadingRow) loadingRow.classList.add('hidden');
    if (contentBox) contentBox.classList.remove('hidden');

    const totalPurgeable = folders.length + regKeys.length;
    if (countBadge) countBadge.textContent = String(totalPurgeable);
    if (foldersCount) foldersCount.textContent = String(folders.length);
    if (regCount) regCount.textContent = String(regKeys.length);

    const isEs = window.i18n?.currentLang === 'es';
    const exactLabel = window.i18n ? window.i18n.t('residual_badge_exact') : (isEs ? 'Exacta' : 'Exact');
    const heurFolderLabel = window.i18n ? window.i18n.t('residual_badge_heuristic_appdata') : (isEs ? 'Heurística (AppData)' : 'Heuristic (AppData)');
    const heurRegLabel = window.i18n ? window.i18n.t('residual_badge_heuristic') : (isEs ? 'Heurística' : 'Heuristic');

    const noneMsg = (window.i18n && window.i18n.t)
      ? window.i18n.t('residuals_none_found')
      : 'No orphan directories or registry keys detected.';

    if (foldersList) {
      foldersList.innerHTML = '';
      if (folders.length === 0) {
        foldersList.innerHTML = `<div class="residual-empty-msg">${sanitize(noneMsg)}</div>`;
      } else {
        folders.forEach((f) => {
          const isExact = f.matchType === 'exact';
          const pillClass = isExact ? 'match-exact' : 'match-heuristic';
          const pillText = isExact ? exactLabel : heurFolderLabel;
          const row = document.createElement('label');
          row.className = 'residual-item-row';
          row.innerHTML = `
            <input type="checkbox" class="custom-checkbox residual-purge-chk" data-path="${sanitize(f.path)}" checked />
            <span>${sanitize(f.path)}</span>
            <span class="residual-match-pill ${pillClass}">${sanitize(pillText)}</span>
          `;
          foldersList.appendChild(row);
        });
      }
    }

    if (regList) {
      regList.innerHTML = '';
      if (regKeys.length === 0) {
        regList.innerHTML = `<div class="residual-empty-msg">${sanitize(noneMsg)}</div>`;
      } else {
        regKeys.forEach((rk) => {
          const isExact = rk.matchType === 'exact';
          const pillClass = isExact ? 'match-exact' : 'match-heuristic';
          const pillText = isExact ? exactLabel : heurRegLabel;
          const row = document.createElement('label');
          row.className = 'residual-item-row';
          row.innerHTML = `
            <input type="checkbox" class="custom-checkbox residual-purge-chk" data-path="${sanitize(rk.path)}" checked />
            <span>${sanitize(rk.path)}</span>
            <span class="residual-match-pill ${pillClass}">${sanitize(pillText)}</span>
          `;
          regList.appendChild(row);
        });
      }
    }

    if (shieldedSection && shieldedList) {
      shieldedList.innerHTML = '';
      if (shielded.length === 0) {
        shieldedSection.classList.add('hidden');
      } else {
        shieldedSection.classList.remove('hidden');
        shielded.forEach((sh) => {
          const row = document.createElement('div');
          row.className = 'residual-item-row is-shielded';
          row.innerHTML = `<span>${sanitize(sh.path)}</span>`;
          shieldedList.appendChild(row);
        });
      }
    }
  } catch (_) {
    if (loadingRow) loadingRow.classList.add('hidden');
    if (countBadge) countBadge.textContent = '0';
  }
}

function getExcludedResidualPaths() {
  const excluded = [];
  document.querySelectorAll('#uninstall-residuals-preview-box .residual-purge-chk').forEach((chk) => {
    if (!chk.checked && chk.dataset.path) {
      excluded.push(chk.dataset.path);
    }
  });
  return excluded;
}

function shouldCreateRestorePoint() {
  const chk = document.getElementById('chk-create-restore-point');
  return chk ? chk.checked : false;
}

function shouldPermanentDeleteResiduals() {
  const chk = document.getElementById('chk-permanent-delete-residuals');
  return chk ? chk.checked : false;
}

function getSelectedInstalledApps() {
  return allInstalledApps.filter(app => selectedInstalledAppIds.has(app.id));
}

function updateInstalledSelectionStats() {
  const count = selectedInstalledAppIds.size;
  const countEl = document.getElementById('installed-selected-count');
  if (countEl) countEl.textContent = count;
  const countTopEl = document.getElementById('installed-selected-count-top');
  if (countTopEl) countTopEl.textContent = count;

  const btnUninstallSelected = document.getElementById('btn-uninstall-selected');
  if (btnUninstallSelected) {
    btnUninstallSelected.disabled = count === 0 || isUpdating;
  }
  const btnUninstallSelectedTop = document.getElementById('btn-uninstall-selected-top');
  if (btnUninstallSelectedTop) {
    btnUninstallSelectedTop.disabled = count === 0 || isUpdating;
  }

  const uninstSpan = document.getElementById('uninstall-selected-span');
  if (uninstSpan && window.i18n) {
    const rawLabel = window.i18n.t('btn_uninstall_selected_label', { count: '__COUNT__' });
    uninstSpan.innerHTML = rawLabel.replace('__COUNT__', `<span id="installed-selected-count">${count}</span>`);
  }

  if (btnUninstallSelectedTop && window.i18n) {
    const span = btnUninstallSelectedTop.querySelector('span');
    if (span) {
      const topWord = window.i18n.t('btn_uninstall_top')
        .replace(/\s*\(\s*\{count\}\s*\)/g, '')
        .replace(/\s*\{count\}/g, '')
        .trim();
      span.innerHTML = `${topWord} (<span id="installed-selected-count-top">${count}</span>)`;
    }
  }

  const chkAllInstalledHeader = document.getElementById('chk-all-installed-header');
  if (chkAllInstalledHeader) {
    const activeApps = allInstalledApps.filter(app => getPackageCategory(app) === currentInstalledTab);
    if (activeApps.length === 0) {
      chkAllInstalledHeader.checked = false;
      chkAllInstalledHeader.indeterminate = false;
    } else {
      const selectedActive = activeApps.filter(a => selectedInstalledAppIds.has(a.id)).length;
      chkAllInstalledHeader.checked = selectedActive === activeApps.length;
      chkAllInstalledHeader.indeterminate = selectedActive > 0 && selectedActive < activeApps.length;
    }
  }
  renderUninstallerSelectionDrawer();
}

function renderUninstallerSelectionDrawer() {
  const drawer = document.getElementById('uninstaller-selection-drawer');
  const listEl = document.getElementById('uninstaller-selection-list');
  if (!drawer || !listEl) return;

  const selected = getSelectedInstalledApps();
  if (selected.length === 0) {
    drawer.classList.add('hidden');
    return;
  }

  const isEs = window.i18n?.currentLang === 'es';
  const titleEl = document.getElementById('uninstaller-drawer-title');
  const countEl = document.getElementById('uninstaller-drawer-count');
  const clearBtn = document.getElementById('btn-clear-uninstaller-queue');
  const sizeLabelEl = document.getElementById('uninstaller-drawer-size-label');
  const totalSizeEl = document.getElementById('uninstaller-drawer-total-size');
  const ctaBtn = document.getElementById('btn-drawer-uninstall-selected');
  const ctaLabel = document.getElementById('uninstaller-drawer-cta-label');

  if (titleEl) titleEl.textContent = isEs ? 'Cola de desinstalación' : 'Uninstall Queue';
  if (countEl) countEl.textContent = String(selected.length);
  if (clearBtn) {
    clearBtn.textContent = isEs ? 'Limpiar' : 'Clear';
    clearBtn.onclick = () => {
      selectedInstalledAppIds.clear();
      document.querySelectorAll('.installed-pkg-checkbox').forEach(chk => {
        chk.checked = false;
        const row = chk.closest('tr');
        if (row) row.classList.remove('selected');
      });
      updateInstalledSelectionStats();
    };
  }

  let totalKb = 0;
  let hasSize = false;
  listEl.innerHTML = '';

  selected.forEach(app => {
    const kb = Number(app.sizeKb || app.estimatedSizeKb || 0);
    if (kb > 0) {
      totalKb += kb;
      hasSize = true;
    }

    const item = document.createElement('div');
    item.className = 'selection-queue-item';
    const metaParts = [];
    if (app.version) metaParts.push(app.version);
    if (kb > 0) {
      const mb = kb / 1024;
      metaParts.push(mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toFixed(1)} MB`);
    } else if (app.publisher) {
      metaParts.push(app.publisher);
    }

    item.innerHTML = `
      <div class="selection-queue-item-icon">${renderAppIcon(app)}</div>
      <div class="selection-queue-item-info">
        <div class="selection-queue-item-name" title="${sanitize(app.name)}">${sanitize(app.name)}</div>
        <div class="selection-queue-item-meta">${sanitize(metaParts.join(' · ') || '—')}</div>
      </div>
      <button type="button" class="selection-queue-item-remove" title="${isEs ? 'Quitar de la cola' : 'Remove from queue'}" aria-label="Remove">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
      </button>
    `;

    item.querySelector('.selection-queue-item-remove').addEventListener('click', () => {
      selectedInstalledAppIds.delete(app.id);
      const rowChk = document.querySelector(`.installed-pkg-checkbox[data-id="${CSS.escape(app.id)}"]`);
      if (rowChk) {
        rowChk.checked = false;
        const row = rowChk.closest('tr');
        if (row) row.classList.remove('selected');
      }
      updateInstalledSelectionStats();
    });

    listEl.appendChild(item);
  });

  if (sizeLabelEl) sizeLabelEl.textContent = hasSize ? (isEs ? 'Espacio a liberar' : 'Space to free') : (isEs ? 'Apps marcadas' : 'Selected apps');
  if (totalSizeEl) {
    if (hasSize) {
      const totalMb = totalKb / 1024;
      totalSizeEl.textContent = totalMb >= 1024 ? `${(totalMb / 1024).toFixed(2)} GB` : `${totalMb.toFixed(1)} MB`;
    } else {
      totalSizeEl.textContent = String(selected.length);
    }
  }
  if (ctaLabel) ctaLabel.textContent = isEs ? `Desinstalar (${selected.length})` : `Uninstall Selected (${selected.length})`;
  if (ctaBtn) {
    ctaBtn.disabled = isUpdating;
    ctaBtn.onclick = () => handleUninstallSelected();
  }

  drawer.classList.remove('hidden');
}

function setAllInstalledCheckboxes(checked) {
  const activeApps = allInstalledApps.filter(app => getPackageCategory(app) === currentInstalledTab);

  activeApps.forEach(app => {
    if (checked) {
      selectedInstalledAppIds.add(app.id);
    } else {
      selectedInstalledAppIds.delete(app.id);
    }
  });

  renderInstalledAppsTable(filteredInstalledApps);
  updateInstalledSelectionStats();
}

// ─── Scan Installed Apps ──────────────────────────────────────────────────────
async function handleScanInstalled() {
  if (isUpdating) return;

  const btnScanInstalled = document.getElementById('btn-scan-installed');
  const stateInstalledIdle = document.getElementById('state-installed-idle');
  const stateInstalledLoading = document.getElementById('state-installed-loading');
  const stateInstalledEmpty = document.getElementById('state-installed-empty');
  const installedAppsTableWrapper = document.getElementById('installed-apps-table-wrapper');

  if (btnScanInstalled) btnScanInstalled.disabled = true;
  if (stateInstalledIdle) stateInstalledIdle.classList.add('hidden');
  if (stateInstalledLoading) stateInstalledLoading.classList.remove('hidden');
  if (stateInstalledEmpty) stateInstalledEmpty.classList.add('hidden');
  if (installedAppsTableWrapper) installedAppsTableWrapper.classList.add('hidden');

  clearLog();
  setStatusBar('Escaneando equipo...', 'Analizando aplicaciones instaladas, iconos y almacenamiento...', null, 'busy');

  try {
    const apps = await window.electronAPI.listInstalledApps();
    
    allInstalledApps = (apps || []).sort((a, b) => (b.sizeMb || 0) - (a.sizeMb || 0));
    selectedInstalledAppIds.clear();

    const searchInstalledInput = document.getElementById('search-installed-input');
    if (searchInstalledInput) searchInstalledInput.value = '';

    applyInstalledFilters();

    if (stateInstalledLoading) stateInstalledLoading.classList.add('hidden');

    if (allInstalledApps.length === 0) {
      if (stateInstalledEmpty) stateInstalledEmpty.classList.remove('hidden');
      setStatusBar('Escaneo finalizado', 'No se encontraron aplicaciones instaladas', 100, 'idle');
    } else {
      if (installedAppsTableWrapper) {
        installedAppsTableWrapper.classList.remove('hidden');
      }
      
      const totalCount = allInstalledApps.length;
      let totalSize = 0;
      allInstalledApps.forEach(a => totalSize += (a.sizeMb || 0));
      
      const statInstalledTotal = document.getElementById('stat-installed-total');
      const statInstalledSize = document.getElementById('stat-installed-size');
      
      if (statInstalledTotal) statInstalledTotal.textContent = totalCount;
      if (statInstalledSize) {
        if (totalSize > 1024) {
          statInstalledSize.textContent = `${(totalSize / 1024).toFixed(1)} GB`;
        } else {
          statInstalledSize.textContent = `${totalSize.toFixed(0)} MB`;
        }
      }
      
      setStatusBar('Escaneo completo', `Se detectaron ${totalCount} aplicaciones instaladas`, 100, 'idle');
      updateInstalledSelectionStats();
      if (typeof renderBundlesTable === 'function') {
        renderBundlesTable();
      }
      setTimeout(() => resetStatusBar(), 3500);
    }
  } catch (err) {
    if (stateInstalledLoading) stateInstalledLoading.classList.add('hidden');
    if (stateInstalledIdle) stateInstalledIdle.classList.remove('hidden');
    setStatusBar('Error al escanear aplicaciones', err.message, 0, 'error');
    showToast('Error al listar aplicaciones.', 'error');
  } finally {
    if (btnScanInstalled) btnScanInstalled.disabled = false;
  }
}

// ─── Render Installed Apps Table ──────────────────────────────────────────────
function renderInstalledAppsTable(apps) {
  const installedAppsTbody = document.getElementById('installed-apps-tbody');
  if (!installedAppsTbody) return;

  const systemWarningBanner = document.getElementById('installed-system-warning-banner');
  const devWarningBanner = document.getElementById('installed-dev-warning-banner');
  if (systemWarningBanner) {
    if (currentInstalledTab === 'system') {
      systemWarningBanner.classList.remove('hidden');
    } else {
      systemWarningBanner.classList.add('hidden');
    }
  }
  if (devWarningBanner) {
    if (currentInstalledTab === 'developer') {
      devWarningBanner.classList.remove('hidden');
    } else {
      devWarningBanner.classList.add('hidden');
    }
  }

  // Calculate counts for badges
  const everydayCount  = apps.filter(app => getPackageCategory(app) === 'everyday').length;
  const gamesCount     = apps.filter(app => getPackageCategory(app) === 'games').length;
  const developerCount = apps.filter(app => getPackageCategory(app) === 'developer').length;
  const systemCount    = apps.filter(app => getPackageCategory(app) === 'system').length;

  const badgeEveryday  = document.getElementById('badge-installed-everyday');
  const badgeGames     = document.getElementById('badge-installed-games');
  const badgeDeveloper = document.getElementById('badge-installed-developer');
  const badgeSystem    = document.getElementById('badge-installed-system');
  if (badgeEveryday)  badgeEveryday.textContent = everydayCount;
  if (badgeGames)     badgeGames.textContent = gamesCount;
  if (badgeDeveloper) badgeDeveloper.textContent = developerCount;
  if (badgeSystem)    badgeSystem.textContent = systemCount;

  // Filter for current tab
  const appsToRender = apps.filter(app => getPackageCategory(app) === currentInstalledTab);

  installedAppsTbody.innerHTML = '';

  if (appsToRender.length === 0) {
    const emptyKey = currentInstalledTab === 'games' ? 'empty_installed_games' : (currentInstalledTab === 'system' ? 'empty_installed_system' : (currentInstalledTab === 'developer' ? 'empty_installed_developer' : 'empty_installed_everyday'));
    installedAppsTbody.innerHTML = `<tr><td colspan="5" style="text-align: center; padding: 32px; color: var(--color-text-secondary);">${T(emptyKey)}</td></tr>`;
    updateInstalledSelectionStats();
    return;
  }

  appsToRender.forEach((app, index) => {
    const tr = document.createElement('tr');
    tr.dataset.id = app.id;
    tr.style.animationDelay = `${index * 0.015}s`;

    const isSelected = selectedInstalledAppIds.has(app.id);
    if (isSelected) {
      tr.classList.add('selected');
    }

    const sizeBadgeHtml = formatSizeBadge(app.sizeMb);

    const iconHtml = renderAppIcon(app);
    const sourceBadgeHtml = app.sourceType === 'msstore'
      ? `<span class="source-origin-badge source-origin-msstore" title="Microsoft Store / MSIX"><svg width="9" height="9" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1 1h6.5v6.5H1V1zm7.5 0H15v6.5H8.5V1zM1 8.5h6.5V15H1V8.5zm7.5 0H15V15H8.5V8.5z"/></svg>Store</span>`
      : (app.sourceType === 'portable'
          ? `<span class="source-origin-badge source-origin-portable" title="WinGet Portable">Portable</span>`
          : '');

    tr.innerHTML = `
      <td class="col-check">
        <input type="checkbox" class="custom-checkbox installed-pkg-checkbox"
               id="chk-inst-${sanitize(app.id)}"
               data-id="${sanitize(app.id)}"
               aria-label="${sanitize(T('aria_select_app', { name: app.name }))}"
               ${isSelected ? 'checked' : ''} />
      </td>
      <td class="col-name">
        <div class="app-info-cell">
          ${iconHtml}
          <div class="app-name-details">
            <div class="app-name">${sanitize(app.name)}${sourceBadgeHtml}${isPinnedPackage(app) ? `<span class="badge-pinned-tag" title="${T('badge_pinned_installed_tooltip')}">${T('badge_pinned_installed')}</span>` : ''}</div>
          </div>
        </div>
      </td>
      <td class="col-publisher">
        <div class="app-publisher">${sanitize((app.publisher && app.publisher !== 'Desconocido') ? app.publisher : T('publisher_unknown'))}</div>
      </td>
      <td class="col-version">
        <span class="version-badge badge-version">${sanitize(app.version || '—')}</span>
      </td>
      <td class="col-size">
        ${sizeBadgeHtml}
      </td>
    `;

    // Checkbox change listener
    const chk = tr.querySelector('.installed-pkg-checkbox');
    if (chk) {
      chk.addEventListener('change', () => {
        if (chk.checked) {
          selectedInstalledAppIds.add(app.id);
          tr.classList.add('selected');
        } else {
          selectedInstalledAppIds.delete(app.id);
          tr.classList.remove('selected');
        }
        updateInstalledSelectionStats();
      });
    }

    // Row click to toggle selection (except checkbox input)
    tr.addEventListener('click', (e) => {
      if (e.target.closest('.custom-checkbox')) return;
      if (selectedInstalledAppIds.has(app.id)) {
        selectedInstalledAppIds.delete(app.id);
        tr.classList.remove('selected');
        if (chk) chk.checked = false;
      } else {
        selectedInstalledAppIds.add(app.id);
        tr.classList.add('selected');
        if (chk) chk.checked = true;
      }
      updateInstalledSelectionStats();
    });

    installedAppsTbody.appendChild(tr);
  });

  updateInstalledSelectionStats();
}

// ─── Single Clean Uninstall Action ───────────────────────────────────────────
function handleUninstallClean(app) {
  if (isUpdating) return;

  const isSys = isSystemPackage(app);
  const uninstStr = (app.uninstallString || '').toLowerCase();
  const installLoc = (app.installLocation || '').toLowerCase();
  const isEpic = uninstStr.includes('com.epicgames.launcher') || installLoc.includes('\\epic games\\') || (app.id && app.id.toLowerCase().startsWith('epicgames.'));
  const isSteam = uninstStr.includes('steam://') || uninstStr.includes('steam.exe') || (app.id && app.id.toLowerCase().startsWith('steam app '));

  let warningMsg = window.i18n ? window.i18n.t('confirm_uninstall_single_msg', { name: app.name }) : `⚠️ SECURITY WARNING\n\nAre you sure you want to cleanly uninstall "${app.name}"?`;
  let countdownSec = 5;
  let confirmBtnText = window.i18n ? window.i18n.t('confirm_uninstall_btn') : 'Confirm Uninstall';

  if (isSys) {
    warningMsg = window.i18n ? window.i18n.t('confirm_uninstall_single_sys_msg', { name: app.name }) : warningMsg;
    countdownSec = 7;
    confirmBtnText = window.i18n ? window.i18n.t('confirm_uninstall_sys_btn') : 'Uninstall Component';
  } else if (isEpic) {
    warningMsg = window.i18n ? window.i18n.t('confirm_uninstall_single_epic_msg', { name: app.name }) : warningMsg;
  } else if (isSteam) {
    warningMsg = window.i18n ? window.i18n.t('confirm_uninstall_single_steam_msg', { name: app.name }) : warningMsg;
  }

  showConfirmationModal(warningMsg, () => {
    isUpdating = true;
    currentActiveOperation = 'uninstall';
    isBatchUninstallCancelled = false;
    showCancelButton('uninstall');
    
    const btnScanInstalled = document.getElementById('btn-scan-installed');
    const btnUninstallSelected = document.getElementById('btn-uninstall-selected');
    const btnForceClean = document.getElementById('btn-force-clean');

    if (btnScanInstalled) btnScanInstalled.disabled = true;
    if (btnUninstallSelected) btnUninstallSelected.disabled = true;
    if (btnForceClean) {
      btnForceClean.classList.remove('hidden');
      btnForceClean.onclick = () => {
        btnForceClean.classList.add('hidden');
        setStatusBar(`Limpiando residuos de ${app.name}...`, 'Procediendo con escaneo seguro de residuos...', 75, 'busy');
        if (window.electronAPI.forceProceedCleanup) {
          window.electronAPI.forceProceedCleanup();
        }
      };
    }

    clearLog();
    setStatusBar(`Desinstalando ${app.name}...`, 'Ejecutando desinstalador oficial...', 30, 'busy');

    window.electronAPI.removeAllListeners('apps:uninstall-log');
    window.electronAPI.removeAllListeners('apps:uninstall-done');

    window.electronAPI.onUninstallLog((data) => {
      appendLog(data.type, data.text);
      if (data.text.includes('Detectado juego de Epic Games') || data.text.includes('Detectado juego de Steam')) {
        setStatusBar(`Desinstalando ${app.name}...`, 'Confirma en la ventana del lanzador si aparece...', 50, 'busy');
      } else if (data.text.includes('FASE 3') || data.text.includes('Inspeccionando almacenamiento')) {
        if (btnForceClean) btnForceClean.classList.add('hidden');
        setStatusBar(`Limpiando residuos de ${app.name}...`, 'Buscando y eliminando datos residuales de forma segura...', 75, 'busy');
      } else if (data.text.includes('Eliminando residuo') || data.text.includes('Purgando clave')) {
        const pathPart = data.text.replace(/Eliminando residuo seguro en disco:|Purgando clave residual del juego en .*?:|Purgando clave de registro residual:/g, '').trim();
        setStatusBar(`Limpiando: ${app.name}`, pathPart, 88, 'busy');
      }
    });

    let isHandled = false;
    const markAppUninstalled = (success, cancelled = false) => {
      if (isHandled) return;
      isHandled = true;
      isUpdating = false;
      hideCancelButton();
      if (btnScanInstalled) btnScanInstalled.disabled = false;
      if (btnUninstallSelected) btnUninstallSelected.disabled = false;
      if (btnForceClean) btnForceClean.classList.add('hidden');

      if (cancelled) {
        setStatusBar('Desinstalación cancelada', `La desinstalación de ${app.name} fue cancelada.`, 100, 'error');
        showToast(window.i18n ? (window.i18n.t('toast_operation_cancelled') || 'Desinstalación cancelada.') : 'Desinstalación cancelada por el usuario.', 'warning');
        return;
      }

      if (success) {
        allInstalledApps = allInstalledApps.filter(a => a.id !== app.id);
        filteredInstalledApps = filteredInstalledApps.filter(a => a.id !== app.id);
        selectedInstalledAppIds.delete(app.id);
        
        renderInstalledAppsTable(filteredInstalledApps);
        updateInstalledSelectionStats();

        setStatusBar('Desinstalación completada', `Se retiró ${app.name} y sus residuos de forma segura.`, 100, 'idle');
        showToast(window.i18n ? window.i18n.t('toast_uninstall_success', { name: app.name }) : `Se desinstaló ${app.name} correctamente.`, 'success');
      } else {
        setStatusBar('Desinstalación no completada', 'El desinstalador fue cancelado o falló.', 0, 'error');
        showToast(window.i18n ? window.i18n.t('toast_uninstall_failed') : 'La desinstalación falló o fue cancelada.', 'error');
      }
    };

    window.electronAPI.onUninstallDone((data) => {
      markAppUninstalled(data ? data.success : false, data ? data.cancelled : false);
    });

    const excludedResiduals = getExcludedResidualPaths();
    const permanentDeleteResiduals = shouldPermanentDeleteResiduals();
    window.electronAPI.uninstallAppClean({
      ...app,
      createRestorePoint: shouldCreateRestorePoint(),
      excludedResiduals,
      permanentDeleteResiduals
    });
  }, countdownSec, confirmBtnText);
  populateUninstallResidualsPreview([app]);
}

// ─── Batch Clean Uninstall Action ────────────────────────────────────────────
function handleUninstallSelected() {
  if (isUpdating) return;

  const selectedApps = getSelectedInstalledApps();
  if (selectedApps.length === 0) {
    showToast(window.i18n ? window.i18n.t('toast_select_at_least_one') : 'Selecciona al menos una aplicación para desinstalar.', 'error');
    return;
  }

  const count = selectedApps.length;
  const appListStr = selectedApps.map(a => `• ${a.name} (${a.sizeMb >= 1024 ? (a.sizeMb / 1024).toFixed(1) + ' GB' : a.sizeMb + ' MB'})`).slice(0, 10).join('\n');
  const moreCountStr = selectedApps.length > 10 ? (window.i18n ? window.i18n.t('confirm_uninstall_more_count', { count: selectedApps.length - 10 }) : `\n... y ${selectedApps.length - 10} aplicaciones más`) : '';
  const hasSystem = selectedApps.some(a => isSystemPackage(a));

  let warningMsg = count === 1
    ? (window.i18n ? window.i18n.t('confirm_uninstall_batch_single_msg', { name: selectedApps[0].name }) : '')
    : (window.i18n ? window.i18n.t('confirm_uninstall_batch_multi_msg', { count: selectedApps.length, list: appListStr, more: moreCountStr }) : '');

  let countdown = 5;
  let confirmBtnText = window.i18n ? window.i18n.t('confirm_uninstall_btn') : 'Confirmar Desinstalación';

  if (hasSystem) {
    warningMsg = window.i18n ? window.i18n.t('confirm_uninstall_batch_sys_msg', { list: appListStr, more: moreCountStr }) : warningMsg;
    countdown = 7;
    confirmBtnText = window.i18n ? window.i18n.t('confirm_uninstall_batch_sys_btn') : 'Desinstalar Componentes del Sistema';
  }

  showConfirmationModal(warningMsg, async () => {
    const excludedResiduals = getExcludedResidualPaths();
    const permanentDeleteResiduals = shouldPermanentDeleteResiduals();
    isUpdating = true;
    currentActiveOperation = 'uninstall';
    isBatchUninstallCancelled = false;
    showCancelButton('uninstall');
    
    const btnScanInstalled = document.getElementById('btn-scan-installed');
    const btnUninstallSelected = document.getElementById('btn-uninstall-selected');
    const btnUninstallSelectedTop = document.getElementById('btn-uninstall-selected-top');
    const btnForceClean = document.getElementById('btn-force-clean');

    if (btnScanInstalled) btnScanInstalled.disabled = true;
    if (btnUninstallSelected) btnUninstallSelected.disabled = true;
    if (btnUninstallSelectedTop) btnUninstallSelectedTop.disabled = true;

    clearLog();
    const total = selectedApps.length;

    for (let i = 0; i < total; i++) {
      if (isBatchUninstallCancelled) {
        appendLog('warning', `\n🛑 Desinstalación en lote cancelada por el usuario. Omitiendo las ${total - i} aplicaciones restantes.\n`);
        break;
      }

      const currentApp = selectedApps[i];
      const startPct = Math.round((i / total) * 100);
      setStatusBar(`Desinstalando (${i + 1}/${total}): ${currentApp.name}`, 'Ejecutando desinstalador oficial...', startPct, 'busy');

      if (btnForceClean) {
        btnForceClean.classList.remove('hidden');
        btnForceClean.onclick = () => {
          btnForceClean.classList.add('hidden');
          if (window.electronAPI.forceProceedCleanup) {
            window.electronAPI.forceProceedCleanup();
          }
        };
      }

      await new Promise((resolveNext) => {
        let isBatchAppHandled = false;
        const markBatchAppDone = (cancelled = false) => {
          if (isBatchAppHandled) return;
          isBatchAppHandled = true;
          if (btnForceClean) btnForceClean.classList.add('hidden');

          if (!cancelled) {
            allInstalledApps = allInstalledApps.filter(a => a.id !== currentApp.id);
            filteredInstalledApps = filteredInstalledApps.filter(a => a.id !== currentApp.id);
            selectedInstalledAppIds.delete(currentApp.id);
            renderInstalledAppsTable(filteredInstalledApps);
            updateInstalledSelectionStats();

            const endPct = Math.round(((i + 1) / total) * 100);
            setStatusBar(`Completado (${i + 1}/${total}): ${currentApp.name}`, 'Preparando siguiente aplicación...', endPct, 'busy');
          }
          setTimeout(resolveNext, 300);
        };

        window.electronAPI.removeAllListeners('apps:uninstall-log');
        window.electronAPI.removeAllListeners('apps:uninstall-done');

        window.electronAPI.onUninstallLog((data) => {
          appendLog(data.type, data.text);
          if (data.text.includes('Detectado juego de Epic Games') || data.text.includes('Detectado juego de Steam')) {
            setStatusBar(`Desinstalando (${i + 1}/${total}): ${currentApp.name}`, 'Confirma en la ventana del lanzador si aparece...', Math.min(95, startPct + 30), 'busy');
          } else if (data.text.includes('FASE 3') || data.text.includes('Inspeccionando almacenamiento')) {
            if (btnForceClean) btnForceClean.classList.add('hidden');
            setStatusBar(`Limpiando (${i + 1}/${total}): ${currentApp.name}`, 'Eliminando residuos de forma segura...', Math.min(95, startPct + Math.round(50 / total)), 'busy');
          }
        });

        window.electronAPI.onUninstallDone((data) => {
          markBatchAppDone(data ? data.cancelled : false);
        });

        window.electronAPI.uninstallAppClean({
          ...currentApp,
          createRestorePoint: shouldCreateRestorePoint(),
          excludedResiduals,
          permanentDeleteResiduals
        });
      });
    }

    isUpdating = false;
    hideCancelButton();
    if (btnScanInstalled) btnScanInstalled.disabled = false;
    if (btnForceClean) btnForceClean.classList.add('hidden');
    updateInstalledSelectionStats();
    if (isBatchUninstallCancelled) {
      setStatusBar(T('status_uninstall_cancelled_title'), T('status_op_cancelled_user_sub'), 100, 'error');
      showToast(window.i18n ? (window.i18n.t('toast_operation_cancelled') || 'Desinstalación cancelada.') : 'Desinstalación cancelada por el usuario.', 'warning');
    } else {
      setStatusBar('Desinstalación finalizada', `Se procesaron las ${total} aplicaciones seleccionadas.`, 100, 'idle');
      showToast(T('toast_batch_uninstalled_done', { count: total }), 'success');
    }
  }, countdown, confirmBtnText);
  populateUninstallResidualsPreview(selectedApps);
}

// ─── GPU & Graphics Control Panel Logic ──────────────────────────────────────
let gpuDriverUpdatesByGpu = {};
let isDownloadingGpuDriver = false;

function bindGpuControls() {
  const btnRefresh = document.getElementById('btn-refresh-gpu');
  const btnCheckUpdates = document.getElementById('btn-check-updates-hero');
  const btnToggleAdvanced = document.getElementById('btn-toggle-advanced-suites');
  const btnViewDetailsAnyway = document.getElementById('btn-view-gpu-details-anyway');
  const btnUpdatesGotoGpu = document.getElementById('btn-updates-goto-gpu');
  const btnCancelDriverDl = document.getElementById('btn-cancel-gpu-driver-dl');

  if (btnRefresh) btnRefresh.addEventListener('click', handleDetectGpu);
  if (btnCheckUpdates) btnCheckUpdates.addEventListener('click', handleCheckGpuUpdatesOnline);

  if (btnUpdatesGotoGpu) {
    btnUpdatesGotoGpu.addEventListener('click', () => {
      const navGpu = document.getElementById('nav-gpu');
      if (navGpu) navGpu.click();
    });
  }

  if (btnCancelDriverDl) {
    btnCancelDriverDl.addEventListener('click', () => {
      window.electronAPI?.cancelGpuDriverDownload?.();
    });
  }

  if (window.electronAPI?.onGpuDriverDownloadProgress) {
    window.electronAPI.onGpuDriverDownloadProgress((prog) => {
      const dlBox = document.getElementById('gpu-driver-download-box');
      const dlStatus = document.getElementById('gpu-driver-dl-status');
      const dlTelemetry = document.getElementById('gpu-driver-dl-telemetry');
      const dlFill = document.getElementById('gpu-driver-dl-fill');
      const isEs = window.i18n?.currentLang === 'es';

      if (dlBox) dlBox.classList.remove('hidden');
      if (prog.phase === 'launching') {
        if (dlStatus) dlStatus.textContent = isEs ? 'Iniciando instalador oficial certificado...' : 'Launching official certified installer...';
        if (dlTelemetry) dlTelemetry.textContent = '100%';
        if (dlFill) dlFill.style.width = '100%';
      } else {
        const pct = prog.percent || 0;
        const sizeStr = prog.totalMB ? `${prog.downloadedMB} MB / ${prog.totalMB} MB` : `${prog.downloadedMB} MB`;
        if (dlStatus) {
          dlStatus.textContent = isEs
            ? `Descargando controlador oficial v${prog.latestVersion || ''}...`
            : `Downloading official driver v${prog.latestVersion || ''}...`;
        }
        if (dlTelemetry) dlTelemetry.textContent = `${sizeStr} • ${prog.speedMBps || '0.0'} MB/s (${pct}%)`;
        if (dlFill) dlFill.style.width = `${pct}%`;
        setStatusBar(
          isEs ? `Descargando driver GPU: v${prog.latestVersion || ''}` : `Downloading GPU driver: v${prog.latestVersion || ''}`,
          `${sizeStr} (${prog.speedMBps || '0.0'} MB/s)`,
          pct,
          'busy'
        );
      }
    });
  }

  if (btnToggleAdvanced) {
    btnToggleAdvanced.addEventListener('click', () => {
      const container = document.getElementById('gpu-optional-suites-container');
      if (container) {
        const isNowHidden = container.classList.toggle('hidden');
        btnToggleAdvanced.setAttribute('aria-expanded', !isNowHidden);
      }
    });
  }

  if (btnViewDetailsAnyway) {
    btnViewDetailsAnyway.addEventListener('click', () => {
      const stateUpdate = document.getElementById('gpu-state-update');
      const stateUptodate = document.getElementById('gpu-state-uptodate');
      if (stateUpdate) stateUpdate.classList.add('hidden');
      if (stateUptodate) stateUptodate.classList.remove('hidden');
    });
  }
}

function updateGlobalGpuDriverAlert() {
  const activeUpdates = Object.values(gpuDriverUpdatesByGpu || {}).filter(u => u && u.hasUpdate);
  const navBadge = document.getElementById('nav-gpu-badge');
  const updatesBanner = document.getElementById('updates-gpu-driver-banner');
  const updatesText = document.getElementById('updates-gpu-driver-text');
  const isEs = window.i18n?.currentLang === 'es';

  if (activeUpdates.length > 0) {
    if (navBadge) {
      navBadge.textContent = String(activeUpdates.length);
      navBadge.classList.remove('hidden');
      navBadge.title = isEs ? 'Actualización de driver GPU disponible' : 'GPU Driver Update Available';
    }
    if (updatesBanner && updatesText) {
      const primary = activeUpdates[0];
      const sizeMeta = primary.fileSize ? ` (${primary.fileSize})` : '';
      updatesText.textContent = isEs
        ? `Nuevo controlador oficial disponible para ${primary.gpuName}: v${primary.latestVersion} ${primary.branchLabel || ''}${sizeMeta}`
        : `New official driver available for ${primary.gpuName}: v${primary.latestVersion} ${primary.branchLabel || ''}${sizeMeta}`;
      updatesBanner.classList.remove('hidden');
    }
  } else {
    if (navBadge) navBadge.classList.add('hidden');
    if (updatesBanner) updatesBanner.classList.add('hidden');
  }
}

async function checkBackgroundGpuDriverStatus() {
  if (!window.electronAPI?.getGpuInfo || !window.electronAPI?.checkGpuDriverUpdates) return;
  if (gpuDetectInProgress) return;
  try {
    if (!currentGpuData) {
      gpuDetectInProgress = true;
      try {
        const gpuRes = await window.electronAPI.getGpuInfo();
        if (gpuRes?.success && gpuRes.data) {
          currentGpuData = gpuRes.data;
          gpuDataLoaded = true;
          if (currentMainView === 'gpu') {
            renderGpuInfo(currentGpuData);
          }
        }
      } finally {
        gpuDetectInProgress = false;
      }
    } else if (currentMainView === 'gpu') {
      renderGpuInfo(currentGpuData);
    }
    if (currentGpuData?.GPUs?.length) {
      const drvRes = await window.electronAPI.checkGpuDriverUpdates({
        gpus: currentGpuData.GPUs,
        includeWindowsUpdate: false
      });
      if (drvRes?.success && drvRes.updatesByGpu) {
        gpuDriverUpdatesByGpu = { ...gpuDriverUpdatesByGpu, ...drvRes.updatesByGpu };
        updateGlobalGpuDriverAlert();
        if (currentMainView === 'gpu') {
          renderGpuInfo(currentGpuData);
        }
      }
    }
  } catch (_) {}
}

async function handleCheckGpuUpdatesOnline() {
  if (isUpdating || isDownloadingGpuDriver) return;
  const btn = document.getElementById('btn-check-updates-hero');
  if (btn) btn.disabled = true;
  const isEs = window.i18n?.currentLang === 'es';
  setStatusBar(
    isEs ? 'Comprobando controladores oficiales...' : 'Checking official GPU drivers...',
    isEs ? 'Consultando servidores oficiales de NVIDIA / Windows Update...' : 'Querying official NVIDIA / Windows Update driver repositories...',
    null,
    'busy'
  );

  try {
    await handleDetectGpu({ forceOnlineDriverCheck: true });

    const activeUpdates = Object.values(gpuDriverUpdatesByGpu || {}).filter(u => u && u.hasUpdate);
    if (activeUpdates.length > 0) {
      const first = activeUpdates[0];
      showToast(
        isEs
          ? `Nueva versión oficial disponible: v${first.latestVersion} (${first.branchLabel || 'WHQL'})`
          : `New official driver available: v${first.latestVersion} (${first.branchLabel || 'WHQL'})`,
        'warning'
      );
    } else {
      showToast(
        isEs ? 'Tu controlador gráfico está completamente al día.' : 'Your graphics driver is completely up to date.',
        'success'
      );
    }
  } catch (_) {
    showToast(
      isEs ? 'No se pudo verificar el estado en línea.' : 'Could not check online driver status.',
      'error'
    );
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleDetectGpu(opts = {}) {
  if (isUpdating || isDownloadingGpuDriver || gpuDetectInProgress) return;
  gpuDetectInProgress = true;

  const btnRefresh = document.getElementById('btn-refresh-gpu');
  if (btnRefresh) btnRefresh.disabled = true;

  const stateLoading = document.getElementById('gpu-state-loading');
  if (stateLoading && !gpuDataLoaded) stateLoading.classList.remove('hidden');

  const isEs = window.i18n?.currentLang === 'es';
  setStatusBar(
    isEs ? 'Comprobando GPU...' : 'Checking GPU...',
    isEs ? 'Consultando telemetría de hardware y versiones oficiales...' : 'Querying hardware telemetry and official driver versions...',
    null,
    'busy'
  );

  try {
    const res = await window.electronAPI.getGpuInfo();
    if (!res || !res.success || !res.data) {
      throw new Error(res?.error || (isEs ? 'No se pudo obtener información de la GPU.' : 'Could not retrieve GPU telemetry.'));
    }

    gpuDataLoaded = true;
    currentGpuData = res.data;
    renderGpuInfo(currentGpuData);

    if (window.electronAPI?.checkGpuDriverUpdates && Array.isArray(currentGpuData.GPUs)) {
      const drvRes = await window.electronAPI.checkGpuDriverUpdates({
        gpus: currentGpuData.GPUs,
        includeWindowsUpdate: !!opts.forceOnlineDriverCheck
      });
      if (drvRes?.success && drvRes.updatesByGpu) {
        gpuDriverUpdatesByGpu = { ...gpuDriverUpdatesByGpu, ...drvRes.updatesByGpu };
        updateGlobalGpuDriverAlert();
        renderGpuInfo(currentGpuData);
      }
    }

    setStatusBar(
      isEs ? 'GPU analizada con éxito' : 'GPU analyzed successfully',
      isEs ? 'Telemetría y estado de controladores actualizados' : 'Hardware telemetry and driver status updated',
      100,
      'idle'
    );
    setTimeout(() => resetStatusBar(), 3500);
  } catch (err) {
    if (stateLoading) stateLoading.classList.add('hidden');
    setStatusBar(isEs ? 'Error al detectar GPU' : 'GPU detection error', err.message, 0, 'error');
    showToast(isEs ? 'Error al detectar la tarjeta gráfica.' : 'Failed to detect graphics adapter.', 'error');
  } finally {
    gpuDetectInProgress = false;
    if (btnRefresh) btnRefresh.disabled = false;
  }
}

// ─── Vendor Brand Logos (Vectores Oficiales de las Compañías) ───────────────
const NVIDIA_LOGO_SVG = `<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-label="NVIDIA">
  <path d="M8.948 8.798v-1.43a6.7 6.7 0 0 1 .424-.018c3.922-.124 6.493 3.374 6.493 3.374s-2.774 3.851-5.75 3.851c-.398 0-.787-.062-1.158-.185v-4.346c1.528.185 1.837.857 2.747 2.385l2.04-1.714s-1.492-1.952-4-1.952a6.016 6.016 0 0 0-.796.035m0-4.735v2.138l.424-.027c5.45-.185 9.01 4.47 9.01 4.47s-4.08 4.964-8.33 4.964c-.37 0-.733-.035-1.095-.097v1.325c.3.035.61.062.91.062 3.957 0 6.82-2.023 9.593-4.408.459.371 2.34 1.263 2.73 1.652-2.633 2.208-8.772 3.984-12.253 3.984-.335 0-.653-.018-.971-.053v1.864H24V4.063zm0 10.326v1.131c-3.657-.654-4.673-4.46-4.673-4.46s1.758-1.944 4.673-2.262v1.237H8.94c-1.528-.186-2.73 1.245-2.73 1.245s.68 2.412 2.739 3.11M2.456 10.9s2.164-3.197 6.5-3.533V6.201C4.153 6.59 0 10.653 0 10.653s2.35 6.802 8.948 7.42v-1.237c-4.84-.6-6.492-5.936-6.492-5.936z"/>
</svg>`;

const AMD_LOGO_SVG = `<svg width="32" height="32" viewBox="608 0 193 193" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-label="AMD">
  <path d="M754.27 39.205L610.797 0H800v189.21l-51.972-51.975V51.981zm-.061 10.416L609.2 115.903v74.899h74.889l53.505-53.506h-74.886z"/>
</svg>`;

const INTEL_LOGO_SVG = `<svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-label="Intel">
  <path d="M20.42 7.345v9.18h1.651v-9.18zM0 7.475v1.737h1.737V7.474zm9.78.352v6.053c0 .513.044.945.13 1.292.087.34.235.618.44.828.203.21.475.359.803.451.334.093.754.136 1.255.136h.216v-1.533c-.24 0-.445-.012-.593-.037a.672.672 0 0 1-.39-.173.693.693 0 0 1-.173-.377 4.002 4.002 0 0 1-.037-.606v-2.182h1.193v-1.416h-1.193V7.827zm-3.505 2.312c-.396 0-.76.08-1.082.241-.327.161-.6.384-.822.668l-.087.117v-.902H2.658v6.256h1.639v-3.214c.018-.588.16-1.02.433-1.299.29-.297.642-.445 1.044-.445.476 0 .841.149 1.082.433.235.284.359.686.359 1.2v3.324h1.663V12.97c.006-.89-.229-1.595-.686-2.09-.458-.495-1.1-.742-1.917-.742zm10.065.006a3.252 3.252 0 0 0-2.306.946c-.29.29-.525.637-.692 1.033a3.145 3.145 0 0 0-.254 1.273c0 .452.08.878.241 1.274.161.395.39.742.674 1.032.284.29.637.526 1.045.693.408.173.86.26 1.342.26 1.397 0 2.262-.637 2.782-1.23l-1.187-.904c-.248.297-.841.699-1.583.699-.464 0-.847-.105-1.138-.321a1.588 1.588 0 0 1-.593-.872l-.019-.056h4.915v-.587c0-.451-.08-.872-.235-1.267a3.393 3.393 0 0 0-.661-1.033 3.013 3.013 0 0 0-1.02-.692 3.345 3.345 0 0 0-1.311-.248zm-16.297.118v6.256h1.651v-6.256zm16.278 1.286c1.132 0 1.664.797 1.664 1.255l-3.32.006c0-.458.525-1.255 1.656-1.261z"/>
</svg>`;

const GENERIC_GPU_SVG = `<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
  <rect x="2" y="4" width="20" height="13" rx="2.5"/>
  <circle cx="7.5" cy="10.5" r="3.2"/>
  <circle cx="7.5" cy="10.5" r="0.8" fill="currentColor"/>
  <circle cx="16.5" cy="10.5" r="3.2"/>
  <circle cx="16.5" cy="10.5" r="0.8" fill="currentColor"/>
  <path d="M5 17v3M7.5 17v3M10 17v3M14 17v3M16.5 17v3M19 17v3"/>
</svg>`;

function isDedicatedGpu(gpu) {
  if (!gpu) return false;
  const name = (gpu.Name || '').toLowerCase();
  const ram = gpu.AdapterRAM || 0;
  if (name.includes('nvidia') || name.includes('geforce') || name.includes('rtx') || name.includes('gtx') || name.includes('quadro')) return true;
  if (name.includes('arc') || name.includes('intel arc')) return true;
  if ((name.includes('radeon') || name.includes('amd')) && ram > 1073741824) return true;
  return false;
}

function renderGpuInfo(data) {
  const rawGpus = data.GPUs || [];
  const gpus = [];
  const seen = new Set();
  for (const g of rawGpus) {
    if (!g || !g.Name) continue;
    const clean = g.Name.trim();
    if (seen.has(clean)) continue;
    seen.add(clean);
    gpus.push(g);
  }

  if (gpus.length === 0) {
    gpus.push({ Name: T('gpu_generic_adapter'), DriverVersion: '—', AdapterRAM: 0 });
  }

  // Prioritize dedicated GPU by default if not manually chosen
  if (currentSelectedGpuIndex < 0 || currentSelectedGpuIndex >= gpus.length) {
    const dedicatedIdx = gpus.findIndex(g => isDedicatedGpu(g));
    currentSelectedGpuIndex = dedicatedIdx !== -1 ? dedicatedIdx : 0;
  }

  // Multi-GPU Selector Container
  const selectorContainer = document.getElementById('gpu-selector-container');
  const selectorPills = document.getElementById('gpu-selector-pills');
  if (selectorContainer && selectorPills) {
    if (gpus.length > 1) {
      selectorContainer.classList.remove('hidden');
      selectorPills.innerHTML = '';

      const isEs = window.i18n && window.i18n.currentLang === 'es';
      const dedicatedBadgeText = window.i18n ? window.i18n.t('gpu_badge_dedicated') : (isEs ? 'Dedicada' : 'Dedicated');
      const integratedBadgeText = window.i18n ? window.i18n.t('gpu_badge_integrated') : (isEs ? 'Integrada' : 'Integrated');

      gpus.forEach((gpu, idx) => {
        const isDed = isDedicatedGpu(gpu);
        const isNvidia = (gpu.Name || '').toLowerCase().includes('nvidia');
        const isAmd = (gpu.Name || '').toLowerCase().includes('amd') || (gpu.Name || '').toLowerCase().includes('radeon');
        const isIntel = (gpu.Name || '').toLowerCase().includes('intel');
        const themeClass = isNvidia ? 'theme-nvidia' : (isAmd ? 'theme-amd' : (isIntel ? 'theme-intel' : ''));
        const badgeClass = isDed ? 'dedicated' : 'integrated';
        const badgeLabel = isDed ? dedicatedBadgeText : integratedBadgeText;

        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = `gpu-pill ${themeClass} ${idx === currentSelectedGpuIndex ? 'active' : ''}`;
        pill.innerHTML = `
          <span class="gpu-pill-name">${sanitize(gpu.Name)}</span>
          <span class="gpu-pill-badge ${badgeClass}">${badgeLabel}</span>
        `;
        pill.addEventListener('click', () => {
          currentSelectedGpuIndex = idx;
          const allPills = selectorPills.querySelectorAll('.gpu-pill');
          allPills.forEach((p, i) => p.classList.toggle('active', i === idx));
          renderSelectedGpuDashboard(data, gpus, currentSelectedGpuIndex);
        });
        selectorPills.appendChild(pill);
      });
    } else {
      selectorContainer.classList.add('hidden');
    }
  }

  renderSelectedGpuDashboard(data, gpus, currentSelectedGpuIndex);
}

function renderSelectedGpuDashboard(data, gpus, gpuIndex) {
  const primaryGpu = gpus[gpuIndex] || gpus[0];
  const status = data.InstalledStatus || {};

  const isNvidia = (primaryGpu.Name || '').toLowerCase().includes('nvidia');
  const isAmd = (primaryGpu.Name || '').toLowerCase().includes('amd') || (primaryGpu.Name || '').toLowerCase().includes('radeon');
  const isIntel = (primaryGpu.Name || '').toLowerCase().includes('intel');

  // Check if official driver is installed
  const isGeneric = (primaryGpu.Name || '').toLowerCase().includes('basic display') ||
                    (primaryGpu.Name || '').toLowerCase().includes('básico de microsoft') ||
                    (primaryGpu.Name || '').toLowerCase().includes('vga compatible');
  const hasDriver = !isGeneric && !!primaryGpu.DriverVersion && primaryGpu.DriverVersion !== '—';

  // Check official driver update map (strictly decoupled from secondary WinGet apps like GeForce NOW / CUDA)
  const gpuKey = (primaryGpu.Name || '').trim();
  const gpuDriverUpdate = (gpuDriverUpdatesByGpu && gpuDriverUpdatesByGpu[gpuKey]) || null;
  const hasUpdate = !!(gpuDriverUpdate && gpuDriverUpdate.hasUpdate);
  const gpuUpdatePackage = hasUpdate ? {
    ...gpuDriverUpdate,
    availableVersion: gpuDriverUpdate.latestVersion
  } : null;

  // Update topbar model
  const topbarModel = document.getElementById('gpu-topbar-model');
  if (topbarModel) {
    topbarModel.textContent = primaryGpu.Name;
  }

  // Update navbar stats
  const statGpuVendor = document.getElementById('stat-gpu-vendor');
  const statGpuVram = document.getElementById('stat-gpu-vram');
  if (statGpuVendor) {
    statGpuVendor.textContent = isNvidia ? 'NVIDIA' : (isAmd ? 'AMD' : (isIntel ? 'Intel' : 'GPU'));
  }
  if (statGpuVram) {
    const vramBytes = primaryGpu.AdapterRAM || 0;
    if (vramBytes >= 1073741824) {
      statGpuVram.textContent = `${(vramBytes / (1024 * 1024 * 1024)).toFixed(0)} GB`;
    } else if (vramBytes > 0) {
      statGpuVram.textContent = `${Math.round(vramBytes / (1024 * 1024))} MB`;
    } else {
      statGpuVram.textContent = 'Shared';
    }
  }

  // State containers
  const stateLoading = document.getElementById('gpu-state-loading');
  const stateUptodate = document.getElementById('gpu-state-uptodate');
  const stateUpdate = document.getElementById('gpu-state-update');
  const stateNoDriver = document.getElementById('gpu-state-no-driver');

  if (stateLoading) stateLoading.classList.add('hidden');

  if (!hasDriver) {
    // ─── STATE 3: No driver installed ──────────────────────────────────────────
    if (stateUptodate) stateUptodate.classList.add('hidden');
    if (stateUpdate) stateUpdate.classList.add('hidden');
    if (stateNoDriver) stateNoDriver.classList.remove('hidden');

    renderNoDriverInstallSuites(isNvidia, isAmd, isIntel, status);
  } else if (hasUpdate) {
    // ─── STATE 2: Driver installed, UPDATE AVAILABLE ───────────────────────────
    if (stateUptodate) stateUptodate.classList.add('hidden');
    if (stateNoDriver) stateNoDriver.classList.add('hidden');
    if (stateUpdate) stateUpdate.classList.remove('hidden');

    renderGpuUpdateBanner(primaryGpu, gpuUpdatePackage);
    renderGpuDetailsDashboard(primaryGpu, isNvidia, isAmd, isIntel, status, gpuUpdatePackage);
  } else {
    // ─── STATE 1: Driver installed, UP TO DATE ─────────────────────────────────
    if (stateUpdate) stateUpdate.classList.add('hidden');
    if (stateNoDriver) stateNoDriver.classList.add('hidden');
    if (stateUptodate) stateUptodate.classList.remove('hidden');

    renderGpuDetailsDashboard(primaryGpu, isNvidia, isAmd, isIntel, status, null);
  }
}

// ─── RENDER STATE 1: DETAILS & LIVE METRICS DASHBOARD ─────────────────────────
function renderGpuDetailsDashboard(primaryGpu, isNvidia, isAmd, isIntel, status, gpuUpdatePackage) {
  const heroCard = document.querySelector('.gpu-dashboard-hero');
  if (heroCard) {
    heroCard.className = 'gpu-dashboard-hero glass ' + (isAmd ? 'theme-amd' : (isIntel ? 'theme-intel' : 'theme-nvidia'));
  }

  const detailIcon = document.getElementById('gpu-detail-icon');
  if (detailIcon) {
    detailIcon.className = 'gpu-icon-circle ' + (isAmd ? 'icon-amd' : (isIntel ? 'icon-intel' : 'icon-nvidia'));
    detailIcon.innerHTML = isNvidia ? NVIDIA_LOGO_SVG : (isAmd ? AMD_LOGO_SVG : (isIntel ? INTEL_LOGO_SVG : GENERIC_GPU_SVG));
  }

  const vendorTag = document.getElementById('gpu-detail-vendor-tag');
  if (vendorTag) {
    vendorTag.textContent = isNvidia ? 'NVIDIA GeForce RTX' : (isAmd ? 'AMD Radeon' : (isIntel ? 'Intel Arc / Iris' : 'GPU'));
  }

  const isEs = window.i18n && window.i18n.currentLang === 'es';

  const mainName = document.getElementById('gpu-detail-name');
  if (mainName) mainName.textContent = primaryGpu.Name;

  const archLabel = document.getElementById('gpu-detail-arch');
  if (archLabel) {
    archLabel.textContent = `${primaryGpu.VideoProcessor || primaryGpu.Name} • ${isEs ? 'Controladores Oficiales Activos' : 'Active Official Drivers'}`;
  }

  // Driver Version string
  const rawDriver = primaryGpu.RawDriverVersion || primaryGpu.DriverVersion || '';
  const smi = primaryGpu.NvidiaSmi;
  const driverDisplay = smi?.DriverVersion ? `v${smi.DriverVersion} Game Ready (WHQL)` : `v${rawDriver} (${isEs ? 'Certificado' : 'Certified'})`;

  const driverBadge = document.getElementById('gpu-driver-ver-badge');
  if (driverBadge) {
    if (gpuUpdatePackage) {
      driverBadge.className = 'gpu-driver-ver-badge badge-update';
      driverBadge.textContent = `${driverDisplay} (${isEs ? `Actualización v${gpuUpdatePackage.availableVersion || ''} lista` : `Update v${gpuUpdatePackage.availableVersion || ''} ready`})`;
    } else {
      driverBadge.className = 'gpu-driver-ver-badge';
      driverBadge.textContent = driverDisplay;
    }
  }

  const driverDate = document.getElementById('gpu-driver-date');
  if (driverDate) {
    let dText = primaryGpu.DriverDate ? `${isEs ? 'Fecha' : 'Date'}: ${primaryGpu.DriverDate.split(' ')[0]}` : (isEs ? 'Al día' : 'Up to date');
    driverDate.textContent = dText;
  }

  const driverSubtext = document.getElementById('gpu-driver-status-subtext');
  if (driverSubtext) {
    if (gpuUpdatePackage) {
      driverSubtext.innerHTML = `⚠️ <strong>${isEs ? 'Hay una nueva versión oficial disponible para tu tarjeta gráfica.' : 'A new official driver update is available for your GPU.'}</strong> <a href="#" id="link-back-to-update" style="color: var(--color-accent); text-decoration: underline; margin-left: 8px; cursor: pointer; font-weight: 600;">${isEs ? 'Ver instalador de actualización →' : 'View update installer →'}</a>`;
      const linkBack = document.getElementById('link-back-to-update');
      if (linkBack) {
        linkBack.onclick = (e) => {
          e.preventDefault();
          const stateUpdate = document.getElementById('gpu-state-update');
          const stateUptodate = document.getElementById('gpu-state-uptodate');
          if (stateUptodate) stateUptodate.classList.add('hidden');
          if (stateUpdate) stateUpdate.classList.remove('hidden');
        };
      }
    } else {
      driverSubtext.textContent = isEs ? 'Tu tarjeta gráfica dispone de los controladores oficiales más recientes y compatibles con aceleración de trazado de rayos, DLSS/FSR y DirectX 12 Ultimate.' : 'Your graphics card has the latest official drivers compatible with Ray Tracing acceleration, DLSS/FSR, and DirectX 12 Ultimate.';
    }
  }

  // Active Control Panel detection
  let cplName = isEs ? 'Panel de Control de Pantalla' : 'Display Control Panel';
  let cplSub = isEs ? 'Configuración de Windows' : 'Windows Settings';
  let cplAppId = 'ms-settings:display';

  if (isNvidia) {
    if (status.NvidiaControlPanel) {
      cplName = 'NVIDIA Control Panel';
      cplSub = `v${status.NvidiaControlPanelVersion || '8.1.969.0'} (${isEs ? 'Oficial DCH' : 'Official DCH'})`;
      cplAppId = status.NvidiaControlPanelAppId || 'NVIDIACorp.NVIDIAControlPanel_56jybvy8sckqj!NVIDIACorp.NVIDIAControlPanel';
    } else if (status.NvidiaApp) {
      cplName = 'NVIDIA App';
      cplSub = `v${status.NvidiaAppVersion || '1.0'} (${isEs ? 'Moderna' : 'Modern'})`;
      cplAppId = status.NvidiaAppAppId;
    } else if (status.GeForceExperience) {
      cplName = 'GeForce Experience';
      cplSub = isEs ? 'Suite de Juegos' : 'Gaming Suite';
      cplAppId = 'C:\\Program Files\\NVIDIA Corporation\\NVIDIA GeForce Experience\\NVIDIA GeForce Experience.exe';
    }
  } else if (isAmd && status.AmdRadeonSoftware) {
    cplName = 'AMD Software: Adrenalin';
    cplSub = isEs ? 'Suite Oficial AMD' : 'Official AMD Suite';
    cplAppId = 'AMD:RadeonSoftware';
  } else if (isIntel && status.IntelArcControl) {
    cplName = 'Intel Arc Control';
    cplSub = isEs ? 'Suite Oficial Intel' : 'Official Intel Suite';
    cplAppId = 'Intel:ArcControl';
  }

  // Wire Hero CPL button
  const btnLaunchHero = document.getElementById('btn-launch-cpl-hero');
  const btnLaunchText = document.getElementById('btn-launch-cpl-text');
  if (btnLaunchHero && btnLaunchText) {
    btnLaunchText.textContent = `${isEs ? 'Abrir' : 'Open'} ${cplName}`;
    btnLaunchHero.onclick = () => handleLaunchGpuApp(cplAppId, cplName);
  }

  // Metric 1: VRAM
  const vramTotalMb = smi?.MemoryTotalMb || (primaryGpu.AdapterRAM ? Math.round(primaryGpu.AdapterRAM / (1024 * 1024)) : 0);
  const vramUsedMb = smi?.MemoryUsedMb || 0;
  const isDedicated = isDedicatedGpu(primaryGpu);
  const vramTotalFormatted = vramTotalMb >= 1024 ? `${(vramTotalMb / 1024).toFixed(1)} GB` : (vramTotalMb > 0 ? `${vramTotalMb} MB` : 'Shared');
  const vramUsedFormatted = vramUsedMb > 0 ? `${(vramUsedMb / 1024).toFixed(1)} GB ${isEs ? 'en uso' : 'in use'}` : (isDedicated ? (isEs ? 'Memoria dedicada activa' : 'Active dedicated memory') : (isEs ? 'Memoria dinámica compartida' : 'Dynamic shared memory'));
  const vramPct = vramTotalMb > 0 ? Math.min(100, Math.round((vramUsedMb / vramTotalMb) * 100)) : 10;

  const metricVramTotal = document.getElementById('metric-vram-total');
  const metricVramUsed = document.getElementById('metric-vram-used');
  const metricVramBar = document.getElementById('metric-vram-bar');
  if (metricVramTotal) metricVramTotal.textContent = vramTotalFormatted;
  if (metricVramUsed) metricVramUsed.textContent = vramUsedFormatted;
  if (metricVramBar) metricVramBar.style.width = `${Math.max(8, vramPct)}%`;

  // Metric 2: Temperature
  const hasTempSensor = smi && typeof smi.TemperatureC === 'number' && smi.TemperatureC > 0;
  const tempVal = hasTempSensor ? `${smi.TemperatureC} °C` : '—';
  const tempNum = hasTempSensor ? smi.TemperatureC : 0;
  const metricTempVal = document.getElementById('metric-temp-val');
  const metricTempBar = document.getElementById('metric-temp-bar');
  const metricTempPill = document.getElementById('metric-temp-pill');
  if (metricTempVal) metricTempVal.textContent = tempVal;
  if (metricTempBar) metricTempBar.style.width = hasTempSensor ? `${Math.min(100, Math.round((tempNum / 90) * 100))}%` : '0%';
  if (metricTempPill) {
    if (!hasTempSensor) {
      if (!isDedicated) {
        metricTempPill.className = 'metric-status-pill pill-cool';
        metricTempPill.textContent = isEs ? 'Integrada' : 'Integrated';
      } else {
        metricTempPill.className = 'metric-status-pill';
        metricTempPill.textContent = isEs ? 'Sensor N/D' : 'No sensor';
      }
    } else if (tempNum < 55) {
      metricTempPill.className = 'metric-status-pill pill-cool';
      metricTempPill.textContent = isEs ? 'Fresca' : 'Cool';
    } else if (tempNum < 75) {
      metricTempPill.className = 'metric-status-pill pill-good';
      metricTempPill.textContent = isEs ? 'Óptima' : 'Optimal';
    } else {
      metricTempPill.className = 'metric-status-pill badge-update';
      metricTempPill.textContent = isEs ? 'Cálida' : 'Warm';
    }
  }

  // Metric 3: Power
  const hasPowerSensor = smi && typeof smi.PowerDrawW === 'number' && smi.PowerDrawW > 0;
  const powerVal = hasPowerSensor ? `${Math.round(smi.PowerDrawW)} W` : '—';
  const powerLimit = smi?.PowerLimitW ? `/ ${Math.round(smi.PowerLimitW)} W TGP` : (hasPowerSensor ? (isEs ? 'TGP Dinámico' : 'Dynamic TGP') : '—');
  const powerPct = hasPowerSensor && smi?.PowerLimitW ? Math.round((smi.PowerDrawW / smi.PowerLimitW) * 100) : (hasPowerSensor ? 10 : 0);
  const metricPowerVal = document.getElementById('metric-power-val');
  const metricPowerLimit = document.getElementById('metric-power-limit');
  const metricPowerBar = document.getElementById('metric-power-bar');
  if (metricPowerVal) metricPowerVal.textContent = powerVal;
  if (metricPowerLimit) metricPowerLimit.textContent = powerLimit;
  if (metricPowerBar) metricPowerBar.style.width = `${Math.max(0, powerPct)}%`;

  // Metric 4: Utilization
  const hasUtilSensor = smi && smi.GpuUtilPct !== undefined && smi.GpuUtilPct !== null;
  const utilPct = hasUtilSensor ? smi.GpuUtilPct : null;
  const metricUtilVal = document.getElementById('metric-util-val');
  const metricUtilBar = document.getElementById('metric-util-bar');
  if (metricUtilVal) metricUtilVal.textContent = hasUtilSensor ? `${utilPct} %` : (isEs ? 'Activo' : 'Active');
  if (metricUtilBar) metricUtilBar.style.width = hasUtilSensor ? `${Math.max(4, utilPct)}%` : '15%';

  // Metric 5: Display
  const resX = primaryGpu.ResolutionX || window.screen.width;
  const resY = primaryGpu.ResolutionY || window.screen.height;
  const hz = primaryGpu.RefreshRate ? `@ ${primaryGpu.RefreshRate} Hz` : (isEs ? 'Frecuencia estándar' : 'Standard refresh rate');
  const metricDisplayRes = document.getElementById('metric-display-res');
  const metricDisplayHz = document.getElementById('metric-display-hz');
  if (metricDisplayRes) metricDisplayRes.textContent = `${resX} × ${resY}`;
  if (metricDisplayHz) metricDisplayHz.textContent = hz;

  // Metric 6: Quick Control Panel button
  const metricCplName = document.getElementById('metric-cpl-name');
  const metricCplSub = document.getElementById('metric-cpl-sub');
  const btnQuickOpenCpl = document.getElementById('btn-quick-open-cpl');
  const btnQuickOpenCplLabel = document.getElementById('btn-quick-open-cpl-label');
  if (metricCplName) metricCplName.textContent = cplName;
  if (metricCplSub) metricCplSub.textContent = cplSub;
  if (btnQuickOpenCpl) {
    if (btnQuickOpenCplLabel) {
      btnQuickOpenCplLabel.textContent = isEs ? `Abrir ${cplName}` : `Open ${cplName}`;
    } else {
      btnQuickOpenCpl.textContent = isEs ? `Abrir ${cplName}` : `Open ${cplName}`;
    }
    btnQuickOpenCpl.onclick = () => handleLaunchGpuApp(cplAppId, cplName);
  }

  // Populate optional suites in collapsible section (only extra tools, e.g. NVCleanstall, Profile Inspector)
  const optionalGrid = document.getElementById('gpu-optional-suites-grid');
  if (optionalGrid) {
    const allSuites = buildGpuSuites(isNvidia, isAmd, isIntel, status);
    renderSuiteCardsToGrid(optionalGrid, allSuites);
  }
}

// ─── RENDER STATE 2: UPDATE AVAILABLE BANNER ──────────────────────────────────
function renderGpuUpdateBanner(primaryGpu, updatePkg) {
  const isEs = window.i18n && window.i18n.currentLang === 'es';
  const updateGpuName = document.getElementById('update-banner-gpu-name');
  if (updateGpuName) updateGpuName.textContent = primaryGpu.Name;

  const metaEl = document.getElementById('update-banner-meta');
  if (metaEl) {
    const metaParts = [];
    if (updatePkg?.releaseDate) metaParts.push(updatePkg.releaseDate);
    if (updatePkg?.fileSize) metaParts.push(updatePkg.fileSize);
    metaParts.push(isEs ? 'Certificado Oficial WHQL (DCH)' : 'Official WHQL Certified (DCH)');
    metaEl.textContent = metaParts.join(' • ');
  }

  const curVer = document.getElementById('update-current-ver');
  const newVer = document.getElementById('update-new-ver');
  const rawDriver = updatePkg?.currentVersion || primaryGpu.NvidiaSmi?.DriverVersion || primaryGpu.RawDriverVersion || primaryGpu.DriverVersion || '—';
  const branchText = updatePkg?.branchLabel ? ` ${updatePkg.branchLabel}` : '';

  if (curVer) curVer.textContent = rawDriver.startsWith('v') ? rawDriver : `v${rawDriver}`;
  if (newVer) newVer.textContent = `v${updatePkg?.latestVersion || updatePkg?.availableVersion || ''}${branchText}`;

  const notesList = document.getElementById('update-notes-list');
  if (notesList && Array.isArray(updatePkg?.highlights) && updatePkg.highlights.length > 0) {
    notesList.textContent = '';
    updatePkg.highlights.forEach(line => {
      const li = document.createElement('li');
      li.textContent = line;
      notesList.appendChild(li);
    });
  }

  const btnNotes = document.getElementById('btn-open-driver-notes');
  if (btnNotes) {
    if (updatePkg?.detailsUrl) {
      btnNotes.classList.remove('hidden');
      btnNotes.onclick = () => {
        window.electronAPI?.openExternalUrl?.(updatePkg.detailsUrl);
      };
    } else {
      btnNotes.classList.add('hidden');
    }
  }

  const btnUpdateNow = document.getElementById('btn-update-driver-now');
  const btnUpdateNowText = document.getElementById('btn-update-driver-now-text');
  const btnCancelDl = document.getElementById('btn-cancel-gpu-driver-dl');
  const dlBox = document.getElementById('gpu-driver-download-box');

  if (btnUpdateNow) {
    if (btnUpdateNowText) {
      if (updatePkg?.useWindowsUpdateSettings) {
        btnUpdateNowText.textContent = isEs ? 'Abrir Windows Update para Instalar' : 'Open Windows Update to Install';
      } else {
        btnUpdateNowText.textContent = window.i18n ? window.i18n.t('btn_update_driver_now') : 'Download & Install Official Update';
      }
    }

    btnUpdateNow.onclick = async () => {
      if (isDownloadingGpuDriver || isUpdating) return;

      if (updatePkg?.useWindowsUpdateSettings || !updatePkg?.downloadUrl) {
        window.electronAPI?.openExternalUrl?.(updatePkg?.useWindowsUpdateSettings ? 'ms-settings:windowsupdate' : (updatePkg?.detailsUrl || 'https://www.nvidia.com/Download/index.aspx'));
        return;
      }

      isDownloadingGpuDriver = true;
      btnUpdateNow.disabled = true;
      if (btnCancelDl) btnCancelDl.classList.remove('hidden');
      if (dlBox) dlBox.classList.remove('hidden');

      const dlStatus = document.getElementById('gpu-driver-dl-status');
      const dlTelemetry = document.getElementById('gpu-driver-dl-telemetry');
      const dlFill = document.getElementById('gpu-driver-dl-fill');
      if (dlStatus) dlStatus.textContent = isEs ? 'Conectando con el servidor oficial de descargas...' : 'Connecting to official download server...';
      if (dlTelemetry) dlTelemetry.textContent = updatePkg.fileSize || '0%';
      if (dlFill) dlFill.style.width = '2%';

      try {
        const res = await window.electronAPI.downloadAndInstallGpuDriver({
          downloadUrl: updatePkg.downloadUrl,
          latestVersion: updatePkg.latestVersion,
          gpuName: primaryGpu.Name
        });

        if (res?.success) {
          showToast(
            isEs
              ? `Descarga completada. Se ha iniciado el instalador oficial v${updatePkg.latestVersion}.`
              : `Download complete. Official installer v${updatePkg.latestVersion} has been launched.`,
            'success'
          );
          setStatusBar(
            isEs ? 'Instalador oficial iniciado' : 'Official installer launched',
            isEs ? 'Completa los pasos en el asistente oficial del fabricante' : 'Complete the steps in the official vendor setup wizard',
            100,
            'idle'
          );
        } else if (res?.cancelled) {
          if (dlBox) dlBox.classList.add('hidden');
          showToast(isEs ? 'Descarga del controlador cancelada.' : 'Driver download cancelled.', 'info');
          resetStatusBar();
        } else {
          showToast(
            isEs ? `Error al descargar controlador: ${res?.error || ''}` : `Driver download failed: ${res?.error || ''}`,
            'error'
          );
          resetStatusBar();
        }
      } catch (err) {
        showToast(err.message, 'error');
        resetStatusBar();
      } finally {
        isDownloadingGpuDriver = false;
        btnUpdateNow.disabled = false;
        if (btnCancelDl) btnCancelDl.classList.add('hidden');
      }
    };
  }
}

// ─── RENDER STATE 3: NO DRIVER INSTALLED (OPTIONS ONLY) ────────────────────────
function renderNoDriverInstallSuites(isNvidia, isAmd, isIntel, status) {
  const grid = document.getElementById('gpu-install-suites-grid');
  if (!grid) return;

  const suites = buildGpuSuites(isNvidia, isAmd, isIntel, status);
  const primarySuites = suites.filter(s => s.id === 'nvidia-app' || s.id === 'nvidia-control-panel' || s.id === 'amd-adrenalin' || s.id === 'intel-arc-control');
  renderSuiteCardsToGrid(grid, primarySuites.length > 0 ? primarySuites : suites);
}

// ─── BUILD SUITES MODEL ──────────────────────────────────────────────────────
function buildGpuSuites(isNvidia, isAmd, isIntel, status) {
  const isEs = window.i18n && window.i18n.currentLang === 'es';
  const suites = [];

  if (isNvidia) {
    suites.push({
      id: 'nvidia-app',
      name: 'NVIDIA App',
      subtitle: isEs ? 'Suite Moderna Todo-en-Uno (Recomendada)' : 'Modern All-in-One Suite (Recommended)',
      pkgId: 'XP8CLZL93F5Z4P',
      source: 'msstore',
      isInstalled: !!status.NvidiaApp,
      version: status.NvidiaAppVersion || '',
      appId: status.NvidiaAppAppId,
      recommended: true,
      badgeText: isEs ? 'Recomendado' : 'Recommended',
      iconSvg: NVIDIA_LOGO_SVG,
      desc: isEs ? 'El centro unificado oficial de NVIDIA. Integra el Panel de Control, optimización de juegos, overlay moderno de telemetría y drivers Game Ready certificados.' : 'NVIDIA official unified center. Integrates Control Panel, game optimization, modern telemetry overlay, and certified Game Ready drivers.',
      features: isEs ? [
        'Centro de control moderno y optimizado',
        'Drivers Game Ready con instalación asistida',
        'Overlay de telemetría de FPS, latencia y GPU',
        'Filtros RTX HDR y optimización automática'
      ] : [
        'Modern, optimized control center',
        'Game Ready drivers with assisted installation',
        'FPS, latency, and GPU telemetry overlay',
        'RTX HDR filters and automatic game tuning'
      ]
    });

    suites.push({
      id: 'nvidia-control-panel',
      name: 'NVIDIA Control Panel',
      subtitle: isEs ? 'Panel de Control Clásico (DCH)' : 'Classic Control Panel (DCH)',
      pkgId: '9NF8H0H7WMLT',
      source: 'msstore',
      isInstalled: !!status.NvidiaControlPanel,
      version: status.NvidiaControlPanelVersion || '',
      appId: status.NvidiaControlPanelAppId || 'NVIDIACorp.NVIDIAControlPanel_56jybvy8sckqj!NVIDIACorp.NVIDIAControlPanel',
      recommended: false,
      badgeText: isEs ? 'Oficial DCH' : 'Official DCH',
      iconSvg: NVIDIA_LOGO_SVG,
      desc: isEs ? 'Panel de control tradicional de bajo consumo. Diseñado para ajustes precisos de resolución, frecuencias de refresco, G-Sync, modo de latencia ultra baja y perfiles 3D.' : 'Traditional lightweight control panel. Designed for precise adjustments of resolution, refresh rates, G-Sync, ultra-low latency mode, and 3D profiles.',
      features: isEs ? [
        'Ajustes 3D globales y gestión de energía',
        'G-Sync, resoluciones nativas y personalizadas',
        'Control de profundidad de color y rango dinámico',
        'Cero consumo de recursos en segundo plano'
      ] : [
        'Global 3D settings and power management',
        'G-Sync, native and custom resolutions',
        'Color depth and dynamic range controls',
        'Zero background resource overhead'
      ]
    });

    suites.push({
      id: 'nvcleanstall',
      name: 'NVCleanstall',
      subtitle: isEs ? 'Instalador de Drivers Limpios (TechPowerUp)' : 'Clean Driver Installer (TechPowerUp)',
      pkgId: 'TechPowerUp.NVCleanstall',
      source: 'winget',
      isInstalled: !!status.NVCleanstall,
      version: '',
      appId: status.NVCleanstallPath || '',
      recommended: false,
      badgeText: isEs ? 'Sin Telemetría' : 'No Telemetry',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>',
      desc: isEs ? 'Herramienta que permite personalizar la instalación de drivers NVIDIA eliminando toda la telemetría y componentes redundantes para máxima estabilidad.' : 'Customizes NVIDIA driver installation by stripping out all telemetry and redundant components for maximum stability.',
      features: isEs ? [
        'Elimina telemetría y servicios innecesarios',
        'Instalación ligera orientada al gaming competitivo',
        'Control total de componentes a incluir'
      ] : [
        'Strips telemetry and unnecessary services',
        'Lightweight installation optimized for competitive gaming',
        'Full control over package components to include'
      ]
    });

    suites.push({
      id: 'profile-inspector',
      name: 'NVIDIA Profile Inspector',
      subtitle: isEs ? 'Ajustes Ocultos y Modding de Drivers' : 'Hidden Driver Settings & Modding',
      pkgId: 'Orbmu2k.nvidiaProfileInspector',
      source: 'winget',
      isInstalled: !!status.ProfileInspector,
      version: '',
      appId: '',
      recommended: false,
      badgeText: isEs ? 'Avanzado' : 'Advanced',
      iconSvg: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>',
      desc: isEs ? 'Herramienta para entusiastas que permite acceder y modificar variables ocultas del driver, forzado de ReBAR y límites de FPS globales.' : 'Enthusiast tool granting access to hidden driver variables, Resizable BAR forcing, and global frame limiters.',
      features: isEs ? [
        'Perfiles internos y variables ocultas de NVIDIA',
        'Forzado de Resizable BAR en cualquier juego',
        'Sincronización vertical profunda y límites de FPS'
      ] : [
        'Internal NVIDIA driver profiles and hidden flags',
        'Force Resizable BAR across any game',
        'Deep vertical sync settings and frame rate caps'
      ]
    });
  } else if (isAmd) {
    suites.push({
      id: 'amd-adrenalin',
      name: 'AMD Software: Adrenalin Edition',
      subtitle: isEs ? 'Suite Oficial de Control y Rendimiento' : 'Official Performance & Control Suite',
      pkgId: 'AMD.RadeonSoftware',
      source: 'winget',
      isInstalled: !!status.AmdRadeonSoftware,
      version: '',
      appId: '',
      recommended: true,
      badgeText: isEs ? 'Recomendado' : 'Recommended',
      iconSvg: AMD_LOGO_SVG,
      desc: isEs ? 'Centro de control oficial de AMD con soporte para Radeon Super Resolution (RSR), Anti-Lag, control de ventiladores y overclocking de GPU.' : 'AMD official control center with support for Radeon Super Resolution (RSR), Anti-Lag, fan curves, and GPU tuning.',
      features: isEs ? [
        'Radeon Super Resolution y Radeon Boost',
        'Monitor de telemetría y rendimiento en tiempo real',
        'Ajuste de perfiles por juego y perfiles de ventilación'
      ] : [
        'Radeon Super Resolution & Radeon Boost',
        'Real-time telemetry and hardware monitoring',
        'Per-game tuning and custom fan profiles'
      ]
    });
  } else if (isIntel) {
    suites.push({
      id: 'intel-arc-control',
      name: 'Intel Arc Control',
      subtitle: isEs ? 'Panel de Control y Drivers Intel' : 'Intel Drivers & Control Panel',
      pkgId: 'Intel.ArcControl',
      source: 'winget',
      isInstalled: !!status.IntelArcControl,
      version: '',
      appId: '',
      recommended: true,
      badgeText: isEs ? 'Recomendado' : 'Recommended',
      iconSvg: INTEL_LOGO_SVG,
      desc: isEs ? 'Suite oficial de Intel para tarjetas gráficas Intel Arc e Iris Xe con monitorización en vivo y optimización.' : 'Official Intel suite for Intel Arc and Iris Xe graphics cards with live monitoring and driver updates.',
      features: isEs ? [
        'Actualizaciones automáticas de controladores Intel',
        'Overlay de rendimiento y telemetría',
        'Captura y transmisión de partidas'
      ] : [
        'Automatic Intel driver updates',
        'Performance overlay and telemetry',
        'Live gameplay capture and streaming'
      ]
    });
  }

  return suites;
}

// ─── RENDER SUITE CARDS TO GRID ───────────────────────────────────────────────
function renderSuiteCardsToGrid(grid, suites) {
  if (!grid) return;
  grid.innerHTML = '';

  const openPanelText = window.i18n ? window.i18n.t('suite_open_panel') : 'Open Panel';
  const reinstallText = window.i18n ? window.i18n.t('suite_reinstall') : 'Reinstall';
  const installText = window.i18n ? window.i18n.t('suite_install') : 'Install';
  const installedBadgeText = window.i18n ? window.i18n.t('suite_installed_badge') : 'Installed';
  const notInstalledBadgeText = window.i18n ? window.i18n.t('suite_not_installed_badge') : 'Not installed';

  suites.forEach((suite) => {
    const card = document.createElement('div');
    const isNvidiaSuite = (suite.id || '').includes('nvidia') || (suite.name || '').toLowerCase().includes('nvidia');
    const isAmdSuite = (suite.id || '').includes('amd') || (suite.name || '').toLowerCase().includes('amd') || (suite.name || '').toLowerCase().includes('radeon');
    const isIntelSuite = (suite.id || '').includes('intel') || (suite.name || '').toLowerCase().includes('intel');
    const vendorClass = isNvidiaSuite ? 'suite-nvidia' : (isAmdSuite ? 'suite-amd' : (isIntelSuite ? 'suite-intel' : ''));
    card.className = `gpu-card ${vendorClass} ${suite.recommended ? 'recommended' : ''} ${suite.isInstalled ? 'installed' : ''}`;

    const featuresHtml = (suite.features || []).map(f => `
      <li>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>
        <span>${sanitize(f)}</span>
      </li>
    `).join('');

    let actionButtonsHtml = '';
    if (suite.isInstalled) {
      actionButtonsHtml = `
        ${suite.appId ? `<button class="btn btn-accent btn-launch-gpu" data-appid="${sanitize(suite.appId)}" data-name="${sanitize(suite.name)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          <span>${openPanelText}</span>
        </button>` : ''}
        <button class="btn btn-ghost btn-install-gpu" data-id="${sanitize(suite.id)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/></svg>
          <span>${reinstallText}</span>
        </button>
      `;
    } else {
      actionButtonsHtml = `
        <button class="btn btn-primary btn-install-gpu" data-id="${sanitize(suite.id)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>
          <span>${installText} ${sanitize(suite.name)}</span>
        </button>
      `;
    }

    let statusBadgeHtml = '';
    if (suite.isInstalled) {
      statusBadgeHtml = `<span class="card-status-badge badge-inst">✓ ${installedBadgeText} ${suite.version ? `(v${sanitize(suite.version)})` : ''}</span>`;
    } else {
      statusBadgeHtml = `<span class="card-status-badge badge-not-inst">${notInstalledBadgeText}</span>`;
    }

    card.innerHTML = `
      <div class="gpu-card-header">
        <div class="gpu-card-title-group">
          <div class="gpu-card-title-row">
            <span class="gpu-suite-icon">${suite.iconSvg || ''}</span>
            <h4 class="gpu-card-title">${sanitize(suite.name)}</h4>
          </div>
          <span class="gpu-card-subtitle">${sanitize(suite.subtitle)}</span>
        </div>
        <div class="gpu-card-badges">
          ${suite.recommended && !suite.isInstalled ? `<span class="card-status-badge badge-rec">${suite.badgeText}</span>` : ''}
          ${statusBadgeHtml}
        </div>
      </div>
      <p class="gpu-card-desc">${sanitize(suite.desc)}</p>
      <ul class="gpu-card-features">
        ${featuresHtml}
      </ul>
      <div class="gpu-card-footer">
        ${actionButtonsHtml}
      </div>
    `;

    const btnLaunch = card.querySelector('.btn-launch-gpu');
    if (btnLaunch) {
      btnLaunch.addEventListener('click', () => {
        handleLaunchGpuApp(suite.appId, suite.name);
      });
    }

    const btnInstall = card.querySelector('.btn-install-gpu');
    if (btnInstall) {
      btnInstall.addEventListener('click', () => {
        handleInstallGpuSuite(suite);
      });
    }

    grid.appendChild(card);
  });
}

function handleLaunchGpuApp(appId, name) {
  if (!appId) return;
  showToast(T('toast_opening_app', { name }), 'info');
  window.electronAPI.launchGpuApp(appId);
}

function handleInstallGpuSuite(suite) {
  if (isUpdating) return;

  const warningMsg = T('confirm_gpu_suite_install', { name: suite.name, id: suite.pkgId });

  showConfirmationModal(warningMsg, () => {
    isUpdating = true;
    setUIBusy(true);

    clearLog();
    setStatusBar(`Instalando ${suite.name}...`, 'Descargando e instalando paquete oficial...', null, 'busy');

    window.electronAPI.removeAllListeners('gpu:install-log');
    window.electronAPI.removeAllListeners('gpu:install-done');

    window.electronAPI.onGpuLog((data) => {
      appendLog(data.type, data.text);
      if (data.text.includes('Descargando') || data.text.includes('Downloading')) {
        setStatusBar(`Instalando: ${suite.name}`, 'Descargando paquete oficial...', 50, 'busy');
      } else if (data.text.includes('Instalando') || data.text.includes('Installing')) {
        setStatusBar(`Instalando: ${suite.name}`, 'Ejecutando instalador silencioso...', 80, 'busy');
      }
    });

    window.electronAPI.onGpuDone((data) => {
      isUpdating = false;
      setUIBusy(false);

      if (data.success) {
        if (data.alreadyUpToDate) {
          hideProgress(`${suite.name} al día`, 'Ya cuentas con la versión más reciente.');
          showToast(`${suite.name} ya está en su versión más reciente.`, 'info');
        } else {
          hideProgress(`Instalación de ${suite.name} completada`, 'El software ya está listo para usarse.');
          showToast(`${suite.name} se instaló correctamente.`, 'success');
        }
        setTimeout(handleDetectGpu, 1500);
      } else {
        setStatusBar('Instalación con error', `No se pudo instalar ${suite.name} (Código: ${data.code || 'fallo'}).`, 0, 'error');
        showToast(`Error al instalar ${suite.name}.`, 'error');
      }
    });

    window.electronAPI.installGpuPackage({
      pkgId: suite.pkgId,
      source: suite.source,
      name: suite.name
    });
  }, 5, T('confirm_gpu_suite_btn'));
}

// ═══════════════════════════════════════════════════════════════════════════════
// HTML ESCAPING & UTILITIES
// ═══════════════════════════════════════════════════════════════════════════════

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ═══════════════════════════════════════════════════════════════════════════════
// SYSTEM RESTORE POINTS LOGIC
// ═══════════════════════════════════════════════════════════════════════════════

let currentRestoreEnabled = null;

function updateRestoreProtectionUI(isEnabled) {
  const statStatus = document.getElementById('stat-restore-status');
  const heroBadge = document.getElementById('restore-hero-badge');
  const activeText = window.i18n ? window.i18n.t('restore_badge_active') : 'Active';
  const inactiveText = window.i18n ? window.i18n.t('restore_badge_inactive') : 'Disabled';

  if (statStatus) {
    statStatus.textContent = isEnabled ? activeText : inactiveText;
    statStatus.style.color = isEnabled ? '#10b981' : '#ef4444';
  }
  if (heroBadge) {
    heroBadge.textContent = isEnabled ? activeText : inactiveText;
    heroBadge.className = `badge-status-pill ${isEnabled ? 'badge-active' : 'badge-inactive'}`;
  }
}

function getTranslatedRestoreTypeName(typeName) {
  if (!typeName) return window.i18n ? window.i18n.t('restore_type_system') : 'System Point';
  const lower = typeName.toLowerCase();
  if (lower.includes('check') || lower.includes('comprobaci') || lower.includes('sistema') || lower.includes('system')) {
    return window.i18n ? window.i18n.t('restore_type_checkpoint') : typeName;
  }
  if (lower.includes('instalación') || lower.includes('install')) {
    return window.i18n ? window.i18n.t('restore_type_install') : typeName;
  }
  if (lower.includes('desinstalación') || lower.includes('uninstall')) {
    return window.i18n ? window.i18n.t('restore_type_uninstall') : typeName;
  }
  if (lower.includes('driver') || lower.includes('controlador')) {
    return window.i18n ? window.i18n.t('restore_type_driver') : typeName;
  }
  return typeName;
}

function bindRestoreControls() {
  const btnScanRestore = document.getElementById('btn-scan-restore');
  const btnCreateSidebar = document.getElementById('btn-create-restore-sidebar');
  const btnCreateTopbar = document.getElementById('btn-create-restore-topbar');
  const btnOpenRstrui = document.getElementById('btn-open-rstrui');
  const btnOpenRstruiTopbar = document.getElementById('btn-open-rstrui-topbar');
  const btnOpenSettings = document.getElementById('btn-open-protection-settings');
  const btnRequestAdmin = document.getElementById('btn-request-admin-restore');
  const searchRestoreInput = document.getElementById('search-restore-input');

  const modalCreate = document.getElementById('modal-create-restore');
  const inputDesc = document.getElementById('input-restore-desc');
  const btnModalCancel = document.getElementById('btn-modal-restore-cancel');
  const btnModalConfirm = document.getElementById('btn-modal-restore-confirm');

  if (btnScanRestore) {
    btnScanRestore.addEventListener('click', () => {
      const statStatus = document.getElementById('stat-restore-status');
      const stateAdmin = document.getElementById('state-restore-admin');
      const needsAdmin = (statStatus && statStatus.textContent === 'Admin req.') ||
                         (stateAdmin && !stateAdmin.classList.contains('hidden')) ||
                         allRestorePoints.length === 0;
      handleLoadRestorePoints(needsAdmin);
    });
  }

  const openCreateModal = () => {
    if (isUpdating) return;
    if (modalCreate) {
      if (inputDesc) {
        const now = new Date();
        const dateStr = `${now.getDate().toString().padStart(2, '0')}/${(now.getMonth() + 1).toString().padStart(2, '0')}/${now.getFullYear()}`;
        inputDesc.value = T('restore_default_manual_name', { date: dateStr });
      }
      modalCreate.classList.remove('hidden');
      if (inputDesc) {
        setTimeout(() => {
          inputDesc.focus();
          inputDesc.select();
        }, 50);
      }
    }
  };

  const closeCreateModal = () => {
    if (modalCreate) modalCreate.classList.add('hidden');
  };

  if (btnCreateSidebar) btnCreateSidebar.addEventListener('click', openCreateModal);
  if (btnCreateTopbar) btnCreateTopbar.addEventListener('click', openCreateModal);
  if (btnModalCancel) btnModalCancel.addEventListener('click', closeCreateModal);

  if (btnModalConfirm) {
    btnModalConfirm.addEventListener('click', () => {
      const desc = inputDesc?.value?.trim() || T('restore_default_manual_short');
      closeCreateModal();
      handleCreateRestorePoint(desc);
    });
  }

  if (inputDesc) {
    inputDesc.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const desc = inputDesc.value.trim() || T('restore_default_manual_short');
        closeCreateModal();
        handleCreateRestorePoint(desc);
      }
    });
  }

  if (modalCreate) {
    modalCreate.addEventListener('click', (e) => {
      if (e.target === modalCreate) closeCreateModal();
    });
  }

  if (btnOpenRstrui) {
    btnOpenRstrui.addEventListener('click', () => {
      window.electronAPI.openSystemRestoreWizard();
      showToast(window.i18n ? window.i18n.t('toast_opening_rstrui') : 'Opening System Restore...', 'info');
    });
  }

  if (btnOpenRstruiTopbar) {
    btnOpenRstruiTopbar.addEventListener('click', () => {
      window.electronAPI.openSystemRestoreWizard();
      showToast(window.i18n ? window.i18n.t('toast_opening_rstrui') : 'Opening System Restore...', 'info');
    });
  }

  if (btnOpenSettings) {
    btnOpenSettings.addEventListener('click', () => {
      window.electronAPI.openSystemRestoreSettings();
      showToast(window.i18n ? window.i18n.t('toast_opening_protection_settings') : 'Opening System Protection settings...', 'info');
    });
  }

  const btnDeleteSelected = document.getElementById('btn-delete-selected-restore');
  if (btnDeleteSelected) {
    btnDeleteSelected.addEventListener('click', () => {
      const ids = Array.from(selectedRestoreIds);
      if (ids.length === 0) return;
      const isEs = !!(window.i18n && window.i18n.currentLang === 'es');
      const msg = isEs
        ? `¿Seguro que quieres eliminar los ${ids.length} puntos de restauración seleccionados?\n\nEsta acción se ejecutará en un solo paso (un único aviso de Administrador si es necesario) y no se puede deshacer.`
        : `Are you sure you want to delete the ${ids.length} selected restore points?\n\nThis will run in a single batch (one Administrator prompt if needed) and cannot be undone.`;
      const btnTxt = isEs ? `Eliminar (${ids.length})` : `Delete (${ids.length})`;
      showConfirmationModal(
        msg,
        () => {
          handleDeleteSelectedRestorePoints(ids);
        },
        0,
        btnTxt
      );
    });
  }

  const chkAllRestoreHeader = document.getElementById('chk-all-restore-header');
  if (chkAllRestoreHeader) {
    chkAllRestoreHeader.addEventListener('change', (e) => {
      const checked = !!e.target.checked;
      const visible = filteredRestorePoints || [];
      visible.forEach(p => {
        const seq = Number(p.sequenceNumber);
        if (!Number.isNaN(seq)) {
          if (checked) selectedRestoreIds.add(seq);
          else selectedRestoreIds.delete(seq);
        }
      });
      renderRestorePointsList(filteredRestorePoints);
    });
  }

  const btnDeleteAll = document.getElementById('btn-delete-all-restore');
  if (btnDeleteAll) {
    btnDeleteAll.addEventListener('click', () => {
      if (!allRestorePoints || allRestorePoints.length === 0) {
        showToast(window.i18n ? window.i18n.t('toast_no_restore_points') : 'No restore points to delete.', 'info');
        return;
      }
      const msg = window.i18n ? window.i18n.t('confirm_delete_restore_all_msg', { count: allRestorePoints.length }) : `Delete all ${allRestorePoints.length} points?`;
      const btnTxt = window.i18n ? window.i18n.t('confirm_delete_restore_all_btn') : 'Delete All';
      showConfirmationModal(
        msg,
        () => {
          handleDeleteAllRestorePoints();
        },
        2,
        btnTxt
      );
    });
  }

  if (btnRequestAdmin) {
    btnRequestAdmin.addEventListener('click', () => {
      handleLoadRestorePoints(true);
    });
  }

  if (searchRestoreInput) {
    searchRestoreInput.addEventListener('input', debounce(() => {
      applyRestoreFilters();
    }, 150));
  }
}

async function handleLoadRestorePoints(elevate = false, keepStatus = false) {
  const stateIdle = document.getElementById('state-restore-idle');
  const stateLoading = document.getElementById('state-restore-loading');
  const stateAdmin = document.getElementById('state-restore-admin');
  const stateEmpty = document.getElementById('state-restore-empty');
  const tableWrapper = document.getElementById('restore-table-wrapper');
  const statTotal = document.getElementById('stat-restore-total');
  const statStatus = document.getElementById('stat-restore-status');
  const heroBadge = document.getElementById('restore-hero-badge');

  if (stateIdle) stateIdle.classList.add('hidden');
  if (stateAdmin) stateAdmin.classList.add('hidden');
  if (stateEmpty) stateEmpty.classList.add('hidden');
  if (tableWrapper) tableWrapper.classList.add('hidden');
  if (stateLoading) stateLoading.classList.remove('hidden');

  if (!keepStatus) {
    setStatusBar('Consultando puntos de restauración...', 'Leyendo instantáneas del sistema...', null, 'busy');
  }

  try {
    const res = await window.electronAPI.listRestorePoints({ elevate });
    restoreDataLoaded = true;
    if (stateLoading) stateLoading.classList.add('hidden');

    if (res.requiresAdmin && !res.success) {
      if (stateAdmin) stateAdmin.classList.remove('hidden');
      if (statStatus) {
        statStatus.textContent = 'Admin req.';
        statStatus.style.color = '#f59e0b';
      }
      if (!keepStatus) resetStatusBar();
      return;
    }

    if (!res.success) {
      const isEs = !!(window.i18n && window.i18n.currentLang === 'es');
      showToast(isEs ? `Error al obtener puntos: ${res.error || 'Desconocido'}` : `Failed to load restore points: ${res.error || 'Unknown'}`, 'error');
      if (stateEmpty) stateEmpty.classList.remove('hidden');
      if (!keepStatus) resetStatusBar();
      return;
    }

    // Protection status
    const isEnabled = res.enabled !== false;
    currentRestoreEnabled = isEnabled;
    updateRestoreProtectionUI(isEnabled);

    allRestorePoints = Array.isArray(res.points) ? res.points : (res.points ? [res.points] : []);
    if (statTotal) statTotal.textContent = allRestorePoints.length;

    if (!keepStatus) {
      setStatusBar(
        'Puntos de restauración cargados',
        `${allRestorePoints.length} punto(s) de restauración encontrado(s)`,
        100,
        'idle'
      );
    }

    applyRestoreFilters();
  } catch (err) {
    if (stateLoading) stateLoading.classList.add('hidden');
    if (stateEmpty) stateEmpty.classList.remove('hidden');
    showToast(`Error: ${err.message}`, 'error');
    if (!keepStatus) resetStatusBar();
  }
}

function applyRestoreFilters() {
  const searchInput = document.getElementById('search-restore-input');
  const query = (searchInput?.value || '').toLowerCase().trim();

  if (!query) {
    filteredRestorePoints = [...allRestorePoints];
  } else {
    filteredRestorePoints = allRestorePoints.filter(p => {
      const desc = (p.description || '').toLowerCase();
      const type = (p.typeName || '').toLowerCase();
      const date = (p.creationTime || '').toLowerCase();
      const seq = String(p.sequenceNumber || '');
      return desc.includes(query) || type.includes(query) || date.includes(query) || seq.includes(query);
    });
  }

  renderRestorePointsList(filteredRestorePoints);
}

function formatRestoreDate(rawDate) {
  if (!rawDate) return '—';
  if (typeof rawDate === 'string' && /^\d{14}/.test(rawDate)) {
    const y = rawDate.slice(0, 4);
    const m = rawDate.slice(4, 6);
    const d = rawDate.slice(6, 8);
    const hh = rawDate.slice(8, 10);
    const mm = rawDate.slice(10, 12);
    const ss = rawDate.slice(12, 14);
    return `${d}/${m}/${y} ${hh}:${mm}:${ss}`;
  }
  if (typeof rawDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
    const parts = rawDate.split(/[- :T]/);
    if (parts.length >= 6) {
      return `${parts[2]}/${parts[1]}/${parts[0]} ${parts[3]}:${parts[4]}:${parts[5]}`;
    }
  }
  return rawDate;
}

const selectedRestoreIds = new Set();

function syncRestoreSelectionUI() {
  const btnDeleteSelected = document.getElementById('btn-delete-selected-restore');
  const btnDeleteSelectedLabel = document.getElementById('btn-delete-selected-restore-label');
  const chkAllHeader = document.getElementById('chk-all-restore-header');

  const count = selectedRestoreIds.size;
  const isEs = !!(window.i18n && window.i18n.currentLang === 'es');

  if (btnDeleteSelected) {
    btnDeleteSelected.classList.toggle('hidden', count === 0);
  }
  if (btnDeleteSelectedLabel) {
    btnDeleteSelectedLabel.textContent = isEs
      ? `Eliminar Seleccionados (${count})`
      : `Delete Selected (${count})`;
  }

  if (chkAllHeader) {
    const visible = filteredRestorePoints || [];
    if (visible.length === 0) {
      chkAllHeader.checked = false;
      chkAllHeader.indeterminate = false;
    } else {
      const selectedVisible = visible.filter(p => selectedRestoreIds.has(Number(p.sequenceNumber))).length;
      chkAllHeader.checked = selectedVisible > 0 && selectedVisible === visible.length;
      chkAllHeader.indeterminate = selectedVisible > 0 && selectedVisible < visible.length;
    }
  }
}

function renderRestorePointsList(points) {
  const tbody = document.getElementById('restore-tbody');
  const tableWrapper = document.getElementById('restore-table-wrapper');
  const stateEmpty = document.getElementById('state-restore-empty');

  if (!tbody || !tableWrapper) return;

  // Prune any selected IDs that no longer exist in allRestorePoints
  const validIds = new Set((allRestorePoints || []).map(p => Number(p.sequenceNumber)));
  for (const id of Array.from(selectedRestoreIds)) {
    if (!validIds.has(id)) selectedRestoreIds.delete(id);
  }

  if (!points || points.length === 0) {
    tableWrapper.classList.add('hidden');
    if (stateEmpty) stateEmpty.classList.remove('hidden');
    syncRestoreSelectionUI();
    return;
  }

  if (stateEmpty) stateEmpty.classList.add('hidden');
  tableWrapper.classList.remove('hidden');

  tbody.innerHTML = '';

  // Sort descending by sequenceNumber (newest points on top)
  const sorted = [...points].sort((a, b) => (b.sequenceNumber || 0) - (a.sequenceNumber || 0));

  sorted.forEach(p => {
    const seqNum = Number(p.sequenceNumber);
    const isSelected = selectedRestoreIds.has(seqNum);
    const tr = document.createElement('tr');
    tr.className = isSelected ? 'package-row selected' : 'package-row';

    // Type pill class & translated display text
    let typeClass = 'type-checkpoint';
    const typeLower = (p.typeName || '').toLowerCase();
    if (typeLower.includes('instalación') || typeLower.includes('install')) {
      typeClass = 'type-install';
    } else if (typeLower.includes('desinstalación') || typeLower.includes('uninstall')) {
      typeClass = 'type-uninstall';
    }

    const typeDisplay = getTranslatedRestoreTypeName(p.typeName);
    const restoreActionText = window.i18n ? window.i18n.t('btn_restore_point_action') : 'Restore';
    const restoreTooltipText = window.i18n ? window.i18n.t('btn_restore_point_tooltip') : 'Open official Windows System Restore wizard at this point';
    const deleteActionText = window.i18n ? window.i18n.t('btn_delete_point_action') : 'Delete';
    const deleteTooltipText = window.i18n ? window.i18n.t('btn_delete_point_tooltip') : 'Delete this restore point to free up disk space';

    tr.innerHTML = `
      <td class="col-check">
        <input type="checkbox" class="custom-checkbox restore-checkbox" data-seq="${p.sequenceNumber}" ${isSelected ? 'checked' : ''} aria-label="Select restore point #${p.sequenceNumber}" />
      </td>
      <td class="col-restore-num">
        <span class="restore-num-pill">#${p.sequenceNumber}</span>
      </td>
      <td class="col-name">
        <div class="package-name" title="${escapeHtml(p.description)}">${escapeHtml(p.description)}</div>
      </td>
      <td class="col-restore-date">
        <span>${escapeHtml(formatRestoreDate(p.creationTime))}</span>
      </td>
      <td class="col-restore-type">
        <span class="restore-type-pill ${typeClass}">${escapeHtml(typeDisplay)}</span>
      </td>
      <td class="col-restore-action">
        <div class="restore-action-buttons">
          <button class="btn btn-ghost btn-xs btn-restore-item" title="${escapeHtml(restoreTooltipText)}" aria-label="${escapeHtml(restoreActionText)}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
            <span>${escapeHtml(restoreActionText)}</span>
          </button>
          <button class="btn btn-ghost btn-xs btn-delete-restore-item" title="${escapeHtml(deleteTooltipText)}" aria-label="${escapeHtml(deleteActionText)}">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
            <span>${escapeHtml(deleteActionText)}</span>
          </button>
        </div>
      </td>
    `;

    const chk = tr.querySelector('.restore-checkbox');
    const toggleRowSelection = (checked) => {
      if (checked) selectedRestoreIds.add(seqNum);
      else selectedRestoreIds.delete(seqNum);
      tr.classList.toggle('selected', checked);
      if (chk) chk.checked = checked;
      syncRestoreSelectionUI();
    };

    if (chk) {
      chk.addEventListener('change', (e) => {
        e.stopPropagation();
        toggleRowSelection(!!e.target.checked);
      });
    }

    tr.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('input')) return;
      toggleRowSelection(!selectedRestoreIds.has(seqNum));
    });

    const btnRestoreItem = tr.querySelector('.btn-restore-item');
    if (btnRestoreItem) {
      btnRestoreItem.addEventListener('click', () => {
        window.electronAPI.openSystemRestoreWizard();
        showToast(window.i18n ? window.i18n.t('toast_opening_rstrui_item', { seq: p.sequenceNumber }) : `Opening wizard for point #${p.sequenceNumber}...`, 'info');
      });
    }

    const btnDeleteItem = tr.querySelector('.btn-delete-restore-item');
    if (btnDeleteItem) {
      btnDeleteItem.addEventListener('click', () => {
        const msg = window.i18n ? window.i18n.t('confirm_delete_restore_single_msg', {
          seq: p.sequenceNumber,
          desc: p.description,
          date: formatRestoreDate(p.creationTime)
        }) : `Delete restore point #${p.sequenceNumber}?`;
        const btnTxt = window.i18n ? window.i18n.t('confirm_delete_restore_single_btn') : 'Delete Point';
        showConfirmationModal(
          msg,
          () => {
            handleDeleteRestorePoint(p.sequenceNumber, p.description);
          },
          0,
          btnTxt
        );
      });
    }

    tbody.appendChild(tr);
  });

  syncRestoreSelectionUI();
}

async function handleCreateRestorePoint(description) {
  if (isUpdating) return;
  const isEs = !!(window.i18n && window.i18n.currentLang === 'es');
  const desc = (description || (isEs ? 'Wingetix - Punto manual' : 'Wingetix - Manual Restore Point')).trim();

  isUpdating = true;
  setUIBusy(true);

  // Progressive forward progression: always moving forward from 6% to 94%
  let currentPct = 6;
  setStatusBar('Creando punto de restauración...', 'Iniciando servicio de instantáneas de Windows (VSS)...', currentPct, 'busy');
  showToast(
    isEs
      ? 'Iniciando creación del punto de restauración (confirma el aviso de Windows si aparece)...'
      : 'Creating restore point (accept the Windows Administrator prompt if shown)...',
    'info'
  );

  const progressTimer = setInterval(() => {
    if (currentPct < 26) {
      currentPct += 4;
      setStatusBar('Creando punto de restauración...', 'Verificando volumen de protección del sistema...', currentPct, 'busy');
    } else if (currentPct < 65) {
      currentPct += 3;
      setStatusBar('Creando punto de restauración...', isEs ? `Creando instantánea: "${desc}"` : `Creating snapshot: "${desc}"`, currentPct, 'busy');
    } else if (currentPct < 85) {
      currentPct += 2;
      setStatusBar('Creando punto de restauración...', 'Escribiendo catálogo y registrando estado del sistema...', currentPct, 'busy');
    } else if (currentPct < 94) {
      currentPct += 1;
      setStatusBar('Creando punto de restauración...', 'Finalizando registro de punto de restauración...', currentPct, 'busy');
    }
  }, 400);

  try {
    const res = await window.electronAPI.createRestorePoint(desc);
    clearInterval(progressTimer);

    if (res.success) {
      setStatusBar('Punto de restauración creado', isEs ? `Instantánea creada: "${desc}"` : `Snapshot created: "${desc}"`, 100, 'idle');
      showToast(isEs ? 'Punto de restauración creado con éxito.' : 'Restore point created successfully.', 'success');
      logActivityEvent({ action: 'restore', target: desc, details: 'Manual restore point created', status: 'success' });
      // Give the user a moment to see the 100% completion before refreshing points list silently
      await new Promise(r => setTimeout(r, 650));
      await handleLoadRestorePoints(true, true);
    } else {
      showToast(
        isEs
          ? `No se pudo crear el punto: ${res.error || 'Error desconocido'}`
          : `Could not create restore point: ${res.error || 'Unknown error'}`,
        'error'
      );
      setStatusBar(isEs ? 'Error al crear punto' : 'Failed to create restore point', res.error || (isEs ? 'Fallo del sistema' : 'System error'), 0, 'error');
    }
  } catch (err) {
    clearInterval(progressTimer);
    showToast(isEs ? `Error inesperado: ${err.message}` : `Unexpected error: ${err.message}`, 'error');
    resetStatusBar();
  } finally {
    isUpdating = false;
    setUIBusy(false);
  }
}

async function handleDeleteRestorePoint(sequenceNumber, description) {
  if (isUpdating) return;
  const seq = parseInt(sequenceNumber, 10);
  if (isNaN(seq) || seq <= 0) return;

  const isEs = !!(window.i18n && window.i18n.currentLang === 'es');
  isUpdating = true;
  setUIBusy(true);

  let delPct = 12;
  setStatusBar('Eliminando punto de restauración...', isEs ? `Localizando instantánea #${seq}...` : `Locating snapshot #${seq}...`, delPct, 'busy');
  showToast(
    isEs
      ? `Eliminando punto de restauración #${seq}... (Acepta el diálogo de Administrador si aparece)`
      : `Deleting restore point #${seq}... (Accept the Administrator prompt if shown)`,
    'info'
  );

  const delTimer = setInterval(() => {
    if (delPct < 85) {
      delPct += 14;
      setStatusBar('Eliminando punto de restauración...', isEs ? `Purgando instantánea #${seq}: ${description || ''}` : `Purging snapshot #${seq}: ${description || ''}`, delPct, 'busy');
    }
  }, 350);

  try {
    const res = await window.electronAPI.deleteRestorePoint(seq);
    clearInterval(delTimer);

    if (res.success) {
      setStatusBar('Punto de restauración eliminado', isEs ? `Instantánea #${seq} eliminada con éxito` : `Snapshot #${seq} deleted successfully`, 100, 'idle');
      showToast(
        isEs ? `Punto de restauración #${seq} eliminado con éxito.` : `Restore point #${seq} deleted successfully.`,
        'success'
      );
      await new Promise(r => setTimeout(r, 500));
      await handleLoadRestorePoints(true, true);
    } else {
      showToast(
        isEs
          ? `No se pudo eliminar el punto: ${res.error || 'Operación cancelada'}`
          : `Could not delete restore point: ${res.error || 'Operation cancelled'}`,
        'error'
      );
      resetStatusBar();
    }
  } catch (err) {
    clearInterval(delTimer);
    showToast(isEs ? `Error inesperado: ${err.message}` : `Unexpected error: ${err.message}`, 'error');
    resetStatusBar();
  } finally {
    isUpdating = false;
    setUIBusy(false);
  }
}

async function handleDeleteSelectedRestorePoints(sequenceNumbers) {
  if (isUpdating || !Array.isArray(sequenceNumbers) || sequenceNumbers.length === 0) return;
  isUpdating = true;
  setUIBusy(true);

  const total = sequenceNumbers.length;
  const isEs = !!(window.i18n && window.i18n.currentLang === 'es');
  let delPct = 12;

  setStatusBar(
    isEs ? `Eliminando ${total} puntos de restauración...` : `Deleting ${total} restore points...`,
    isEs ? 'Ejecutando borrado en lote con un solo paso...' : 'Running single-batch deletion...',
    delPct,
    'busy'
  );
  showToast(
    isEs
      ? `Eliminando ${total} puntos de restauración en lote... (Acepta el aviso de Administrador si aparece)`
      : `Deleting ${total} restore points in batch... (Accept the Administrator prompt if shown)`,
    'info'
  );

  const delTimer = setInterval(() => {
    if (delPct < 88) {
      delPct += 12;
      setStatusBar(
        isEs ? `Eliminando ${total} puntos de restauración...` : `Deleting ${total} restore points...`,
        isEs ? 'Purgando instantáneas VSS seleccionadas...' : 'Purging selected VSS snapshots...',
        delPct,
        'busy'
      );
    }
  }, 380);

  try {
    const res = await window.electronAPI.deleteRestorePointsBatch(sequenceNumbers);
    clearInterval(delTimer);

    if (res.success) {
      selectedRestoreIds.clear();
      syncRestoreSelectionUI();
      const deletedCount = res.deleted ?? total;
      const failedCount = res.failed ?? 0;
      const msg = isEs
        ? (failedCount > 0
            ? `${deletedCount} de ${total} puntos eliminados (${failedCount} no se pudieron borrar).`
            : `${deletedCount} puntos de restauración eliminados con éxito.`)
        : (failedCount > 0
            ? `Deleted ${deletedCount} of ${total} restore points (${failedCount} failed).`
            : `Successfully deleted ${deletedCount} restore points.`);
      setStatusBar(
        isEs ? 'Puntos eliminados' : 'Restore points deleted',
        msg,
        100,
        'idle'
      );
      showToast(msg, failedCount > 0 ? 'warning' : 'success');
      logActivityEvent({
        action: 'restore',
        target: `Batch delete (${deletedCount}/${total} points)`,
        details: `IDs: #${sequenceNumbers.join(', #')}`,
        status: failedCount > 0 ? 'warning' : 'success'
      });
      await new Promise(r => setTimeout(r, 500));
      await handleLoadRestorePoints(true, true);
    } else {
      showToast(
        isEs
          ? `No se pudieron eliminar los puntos: ${res.error || 'Operación cancelada'}`
          : `Could not delete restore points: ${res.error || 'Operation cancelled'}`,
        'error'
      );
      resetStatusBar();
    }
  } catch (err) {
    clearInterval(delTimer);
    showToast(`Error: ${err.message}`, 'error');
    resetStatusBar();
  } finally {
    isUpdating = false;
    setUIBusy(false);
  }
}

async function handleDeleteAllRestorePoints() {
  if (isUpdating) return;
  const isEs = !!(window.i18n && window.i18n.currentLang === 'es');
  isUpdating = true;
  setUIBusy(true);

  let allPct = 10;
  setStatusBar('Purgando puntos de restauración...', 'Eliminando todas las instantáneas de Windows...', allPct, 'busy');
  showToast(
    isEs
      ? 'Purgando todos los puntos de restauración... (Acepta el diálogo de Administrador si aparece)'
      : 'Purging all restore points... (Accept the Administrator prompt if shown)',
    'info'
  );

  const allTimer = setInterval(() => {
    if (allPct < 90) {
      allPct += 10;
      setStatusBar('Purgando puntos de restauración...', 'Liberando espacio en disco de instantáneas VSS...', allPct, 'busy');
    }
  }, 400);

  try {
    const res = await window.electronAPI.deleteAllRestorePoints();
    clearInterval(allTimer);

    if (res.success) {
      setStatusBar('Puntos eliminados', 'Todas las instantáneas han sido eliminadas', 100, 'idle');
      showToast(
        isEs
          ? 'Se han eliminado todos los puntos de restauración con éxito.'
          : 'All restore points have been deleted successfully.',
        'success'
      );
      await new Promise(r => setTimeout(r, 500));
      await handleLoadRestorePoints(true, true);
    } else {
      showToast(
        isEs
          ? `No se pudieron eliminar los puntos: ${res.error || 'Operación cancelada'}`
          : `Could not delete restore points: ${res.error || 'Operation cancelled'}`,
        'error'
      );
      resetStatusBar();
    }
  } catch (err) {
    clearInterval(allTimer);
    showToast(isEs ? `Error inesperado: ${err.message}` : `Unexpected error: ${err.message}`, 'error');
    resetStatusBar();
  } finally {
    isUpdating = false;
    setUIBusy(false);
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// APP SELF-UPDATER (UI & LOGIC)
// ═══════════════════════════════════════════════════════════════════════════════
let currentAppUpdateInfo = null;
let downloadedInstallerPath = null;
let isDownloadingAppUpdate = false;

function initAppUpdater() {
  const btnTitlebarVer = document.getElementById('titlebar-app-version');
  const btnCheckSidebar = document.getElementById('btn-check-app-update');
  const btnCloseModal = document.getElementById('btn-close-update-modal');
  const btnCancel = document.getElementById('btn-update-cancel');
  const btnStart = document.getElementById('btn-update-start');
  const btnInstall = document.getElementById('btn-update-install-now');

  if (btnTitlebarVer) {
    btnTitlebarVer.addEventListener('click', () => handleCheckForAppUpdates(true));
  }

  if (btnCheckSidebar) {
    btnCheckSidebar.addEventListener('click', () => handleCheckForAppUpdates(true));
  }

  if (btnCloseModal) {
    btnCloseModal.addEventListener('click', closeAppUpdateModal);
  }

  if (btnCancel) {
    btnCancel.addEventListener('click', closeAppUpdateModal);
  }

  if (btnStart) {
    btnStart.addEventListener('click', handleStartDownloadAppUpdate);
  }

  if (btnInstall) {
    btnInstall.addEventListener('click', handleInstallAppUpdateNow);
  }

  // Listener for update detection event pushed from main process
  if (window.electronAPI && window.electronAPI.onAppUpdateAvailable) {
    window.electronAPI.onAppUpdateAvailable((updateInfo) => {
      showAppUpdateModal(updateInfo);
    });
  }

  // Listener for download progress
  if (window.electronAPI && window.electronAPI.onAppUpdateDownloadProgress) {
    window.electronAPI.onAppUpdateDownloadProgress((progress) => {
      updateAppDownloadProgress(progress);
    });
  }
}

async function handleCheckForAppUpdates(manual = false) {
  const btnCheckSidebar = document.getElementById('btn-check-app-update');
  if (btnCheckSidebar) {
    btnCheckSidebar.classList.add('checking');
  }

  const isEs = !!(window.i18n && window.i18n.currentLang === 'es');
  if (manual) {
    showToast(isEs ? 'Comprobando actualizaciones en GitHub...' : 'Checking GitHub for updates...', 'info');
  }

  try {
    const res = await window.electronAPI.checkForAppUpdates({ manual });

    if (btnCheckSidebar) {
      btnCheckSidebar.classList.remove('checking');
    }

    if (res.error) {
      if (manual) {
        showToast(isEs ? `Error al consultar actualizaciones: ${res.error}` : `Failed to check for updates: ${res.error}`, 'error');
      }
      return;
    }

    if (res.updateAvailable) {
      showAppUpdateModal(res);
    } else {
      if (manual) {
        showToast(
          isEs
            ? `¡Wingetix ya está actualizado a la versión más reciente (v${res.currentVersion || '1.3.2'})!`
            : `Wingetix is already up to date (v${res.currentVersion || '1.3.2'})!`,
          'success'
        );
      }
    }
  } catch (err) {
    if (btnCheckSidebar) btnCheckSidebar.classList.remove('checking');
    if (manual) showToast(isEs ? `Fallo de conexión: ${err.message}` : `Connection failed: ${err.message}`, 'error');
  }
}

function showAppUpdateModal(info) {
  currentAppUpdateInfo = info;
  downloadedInstallerPath = null;
  isDownloadingAppUpdate = false;

  const modal = document.getElementById('app-update-modal');
  const viewPrompt = document.getElementById('app-update-view-prompt');
  const viewProgress = document.getElementById('app-update-view-progress');
  const viewReady = document.getElementById('app-update-view-ready');

  const curVer = document.getElementById('app-update-cur-ver');
  const newVer = document.getElementById('app-update-new-ver');
  const dateEl = document.getElementById('app-update-date');
  const notesEl = document.getElementById('app-update-notes');

  const btnStart = document.getElementById('btn-update-start');
  const btnInstall = document.getElementById('btn-update-install-now');
  const btnCancel = document.getElementById('btn-update-cancel');

  if (curVer) curVer.textContent = `v${info.currentVersion || '1.1.0'}`;
  if (newVer) newVer.textContent = `v${info.latestVersion || info.releaseTag || ''}`;

  if (dateEl) {
    if (info.publishedAt) {
      const d = new Date(info.publishedAt);
      dateEl.textContent = `Publicada: ${d.toLocaleDateString()} (${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;
    } else {
      dateEl.textContent = 'Disponible en GitHub Releases';
    }
  }

  if (notesEl) {
    notesEl.textContent = info.releaseNotes || 'Mejoras de rendimiento, correcciones y nuevas funcionalidades.';
  }

  // Switch to Prompt view
  if (viewPrompt) viewPrompt.classList.remove('hidden');
  if (viewProgress) viewProgress.classList.add('hidden');
  if (viewReady) viewReady.classList.add('hidden');

  if (btnStart) {
    btnStart.classList.remove('hidden');
    btnStart.disabled = false;
  }
  if (btnInstall) btnInstall.classList.add('hidden');
  if (btnCancel) {
    btnCancel.classList.remove('hidden');
    btnCancel.textContent = T('updater_btn_remind_later');
  }

  if (modal) {
    modal.classList.remove('hidden');
  }
}

function closeAppUpdateModal() {
  if (isDownloadingAppUpdate) {
    const ok = confirm(T('updater_confirm_close_active'));
    if (!ok) return;
  }
  const modal = document.getElementById('app-update-modal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

async function handleStartDownloadAppUpdate() {
  if (!currentAppUpdateInfo || !currentAppUpdateInfo.downloadUrl) {
    showToast(T('updater_toast_no_asset'), 'warning');
    return;
  }

  isDownloadingAppUpdate = true;

  const viewPrompt = document.getElementById('app-update-view-prompt');
  const viewProgress = document.getElementById('app-update-view-progress');
  const viewReady = document.getElementById('app-update-view-ready');

  const btnStart = document.getElementById('btn-update-start');
  const btnCancel = document.getElementById('btn-update-cancel');
  const assetNameEl = document.getElementById('download-asset-name');

  if (assetNameEl) {
    assetNameEl.textContent = currentAppUpdateInfo.assetName || 'Wingetix-Setup.exe';
  }

  if (viewPrompt) viewPrompt.classList.add('hidden');
  if (viewProgress) viewProgress.classList.remove('hidden');
  if (viewReady) viewReady.classList.add('hidden');

  if (btnStart) btnStart.classList.add('hidden');
  if (btnCancel) btnCancel.textContent = T('updater_btn_cancel_download');

  try {
    const res = await window.electronAPI.downloadAppUpdate({
      downloadUrl: currentAppUpdateInfo.downloadUrl,
      assetName: currentAppUpdateInfo.assetName
    });

    isDownloadingAppUpdate = false;

    if (res.success && res.filePath) {
      downloadedInstallerPath = res.filePath;
      showAppUpdateReady(res.filePath);
    } else {
      showToast(T('updater_toast_download_error', { error: res.error || 'Unknown' }), 'error');
      closeAppUpdateModal();
    }
  } catch (err) {
    isDownloadingAppUpdate = false;
    showToast(T('updater_toast_download_error', { error: err.message }), 'error');
    closeAppUpdateModal();
  }
}

function updateAppDownloadProgress(progress) {
  const fill = document.getElementById('download-progress-fill');
  const pctText = document.getElementById('download-pct-text');
  const mbText = document.getElementById('download-mb-text');
  const speedText = document.getElementById('download-speed-text');

  const pct = progress.percent !== null ? progress.percent : 50;
  if (fill) fill.style.width = `${pct}%`;
  if (pctText) pctText.textContent = `${pct}%`;

  const transMB = (progress.transferred / (1024 * 1024)).toFixed(1);
  const totalMB = progress.total > 0 ? (progress.total / (1024 * 1024)).toFixed(1) : '?';
  if (mbText) mbText.textContent = `${transMB} MB / ${totalMB} MB`;

  const speedMB = (progress.speed / (1024 * 1024)).toFixed(1);
  if (speedText) speedText.textContent = `${speedMB} MB/s`;
}

function showAppUpdateReady(filePath) {
  const viewPrompt = document.getElementById('app-update-view-prompt');
  const viewProgress = document.getElementById('app-update-view-progress');
  const viewReady = document.getElementById('app-update-view-ready');

  const btnStart = document.getElementById('btn-update-start');
  const btnInstall = document.getElementById('btn-update-install-now');
  const btnCancel = document.getElementById('btn-update-cancel');

  if (viewPrompt) viewPrompt.classList.add('hidden');
  if (viewProgress) viewProgress.classList.add('hidden');
  if (viewReady) viewReady.classList.remove('hidden');

  if (btnStart) btnStart.classList.add('hidden');
  if (btnInstall) btnInstall.classList.remove('hidden');
  if (btnCancel) {
    btnCancel.classList.remove('hidden');
    btnCancel.textContent = T('updater_btn_close_window');
  }
}

async function handleInstallAppUpdateNow() {
  if (!downloadedInstallerPath) {
    showToast(T('updater_toast_no_installer'), 'error');
    return;
  }

  showToast(T('updater_toast_launching'), 'info');

  try {
    const res = await window.electronAPI.installAppUpdate();
    if (!res.success) {
      showToast(T('updater_toast_launch_error', { error: res.error }), 'error');
    }
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
}

// ─── Storage Cleaner Module ───────────────────────────────────────────────────
let cleanerScanData = null;
let cleanerDataLoaded = false;
let isCleanerScanning = false;
let isCleanerCleaning = false;
let selectedCleanerCategoryIds = new Set();

function bindCleanerControls() {
  const btnScanCleaner = document.getElementById('btn-scan-cleaner');
  const btnCleanStorage = document.getElementById('btn-clean-storage');
  const btnCleanerSelectAll = document.getElementById('btn-cleaner-select-all');
  const btnCleanerDeselectAll = document.getElementById('btn-cleaner-deselect-all');
  const btnScanCleanerTopbar = document.getElementById('btn-cleaner-scan-topbar');
  const btnCleanStorageTopbar = document.getElementById('btn-cleaner-clean-topbar');
  const btnHeroScan = document.getElementById('btn-cleaner-hero-scan');

  if (btnScanCleaner) btnScanCleaner.addEventListener('click', () => handleScanCleaner());
  if (btnScanCleanerTopbar) btnScanCleanerTopbar.addEventListener('click', () => handleScanCleaner());
  if (btnHeroScan) btnHeroScan.addEventListener('click', () => handleScanCleaner());

  if (btnCleanStorage) btnCleanStorage.addEventListener('click', () => handleCleanStorageConfirm());
  if (btnCleanStorageTopbar) btnCleanStorageTopbar.addEventListener('click', () => handleCleanStorageConfirm());

  if (btnCleanerSelectAll) {
    btnCleanerSelectAll.addEventListener('click', () => {
      if (cleanerScanData && cleanerScanData.categories) {
        cleanerScanData.categories.forEach(c => selectedCleanerCategoryIds.add(c.id));
        updateCleanerCategoryCardsSelection();
        updateCleanerStatsUI();
      }
    });
  }

  if (btnCleanerDeselectAll) {
    btnCleanerDeselectAll.addEventListener('click', () => {
      selectedCleanerCategoryIds.clear();
      updateCleanerCategoryCardsSelection();
      updateCleanerStatsUI();
    });
  }

  // Listen to cleaner progress updates from main process
  if (window.electronAPI && window.electronAPI.onCleanerProgress) {
    window.electronAPI.onCleanerProgress((data) => {
      updateCleanerProgressUI(data);
    });
  }

  window.addEventListener('languageChanged', () => {
    if (cleanerScanData && cleanerScanData.categories) {
      renderCleanerCards(cleanerScanData.categories);
      updateCleanerStatsUI();
    }
  });
}

async function handleScanCleaner() {
  if (isCleanerScanning || isCleanerCleaning) return;
  isCleanerScanning = true;
  setCleanerScanningUI(true);

  try {
    const res = await window.electronAPI.scanCleaner();
    if (res && res.success && res.data) {
      cleanerScanData = res.data;
      cleanerDataLoaded = true;

      // Select only User Temporary & Setup Files by default (user opts into shader/package/WU caches)
      selectedCleanerCategoryIds.clear();
      cleanerScanData.categories.forEach(c => {
        if (c.id === 'user-temp' && c.count > 0) {
          selectedCleanerCategoryIds.add(c.id);
        }
      });

      renderCleanerCards(cleanerScanData.categories);
      updateCleanerStatsUI();

      const badge = document.getElementById('cleaner-status-badge');
      if (badge) {
        badge.className = 'cleaner-pill-badge ready';
        badge.textContent = window.i18n ? window.i18n.t('cleaner_badge_ready') : 'Ready to Scan';
      }
    } else {
      showToast(window.i18n ? window.i18n.t('toast_cleaner_error', { err: res.error || 'Scan error' }) : 'Scan failed', 'error');
    }
  } catch (err) {
    showToast(`Error scanning storage: ${err.message}`, 'error');
  } finally {
    isCleanerScanning = false;
    setCleanerScanningUI(false);
  }
}

function setCleanerScanningUI(scanning) {
  const btnScanCleaner = document.getElementById('btn-scan-cleaner');
  const btnScanCleanerTopbar = document.getElementById('btn-cleaner-scan-topbar');
  const btnHeroScan = document.getElementById('btn-cleaner-hero-scan');
  const heroSize = document.getElementById('cleaner-hero-size');
  const statusBadge = document.getElementById('cleaner-status-badge');

  if (btnScanCleaner) btnScanCleaner.disabled = scanning;
  if (btnScanCleanerTopbar) btnScanCleanerTopbar.disabled = scanning;
  if (btnHeroScan) btnHeroScan.disabled = scanning;

  if (scanning) {
    if (heroSize) heroSize.textContent = '...';
    if (statusBadge) {
      statusBadge.className = 'cleaner-pill-badge analyzing';
      statusBadge.textContent = window.i18n ? window.i18n.t('cleaner_badge_analyzing') : 'Analyzing...';
    }
  }
}

const ESSENTIAL_CLEANER_IDS = new Set(['winget-cache', 'user-temp', 'crash-dumps', 'system-temp']);

function createCleanerCardElement(cat) {
  const card = document.createElement('div');
  const isChecked = selectedCleanerCategoryIds.has(cat.id);
  card.className = `cleaner-card glass ${isChecked ? 'selected' : ''}`;
  card.id = `cleaner-card-${cat.id}`;

  const title = window.i18n ? window.i18n.t(cat.nameKey) : cat.nameKey;
  const desc = window.i18n ? window.i18n.t(cat.descKey) : cat.descKey;
  const openFolderTxt = window.i18n ? window.i18n.t('cleaner_card_open_folder') : 'Open Folder';
  const filesCountTxt = window.i18n ? window.i18n.t('cleaner_files_count', { count: cat.count }) : `${cat.count} files`;

  card.innerHTML = `
    <div class="cleaner-card-header">
      <input type="checkbox" id="chk-cleaner-${cat.id}" class="cleaner-checkbox" ${isChecked ? 'checked' : ''} aria-label="${title}">
      <div class="cleaner-card-header-titles">
        <h4 class="cleaner-card-title">${title}</h4>
        <p class="cleaner-card-desc">${desc}</p>
      </div>
    </div>
    <div class="cleaner-card-path" title="${cat.primaryPath}">
      ${cat.primaryPath || '—'}
    </div>
    <div class="cleaner-card-footer">
      <div class="cleaner-card-stats">
        <span class="cleaner-size-badge">${cat.sizeFormatted}</span>
        <span class="cleaner-count-badge">${filesCountTxt}</span>
      </div>
      ${cat.primaryPath ? `
        <button class="cleaner-card-open-btn" data-folder="${encodeURIComponent(cat.primaryPath)}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
          <span>${openFolderTxt}</span>
        </button>
      ` : ''}
    </div>
  `;

  const chk = card.querySelector(`#chk-cleaner-${cat.id}`);
  if (chk) {
    chk.addEventListener('change', (e) => {
      if (e.target.checked) {
        selectedCleanerCategoryIds.add(cat.id);
        card.classList.add('selected');
      } else {
        selectedCleanerCategoryIds.delete(cat.id);
        card.classList.remove('selected');
      }
      updateCleanerStatsUI();
    });
  }

  card.addEventListener('click', (e) => {
    if (e.target.closest('.cleaner-card-open-btn') || e.target === chk) return;
    if (chk) {
      chk.checked = !chk.checked;
      chk.dispatchEvent(new Event('change'));
    }
  });

  const openBtn = card.querySelector('.cleaner-card-open-btn');
  if (openBtn) {
    openBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const fPath = decodeURIComponent(openBtn.getAttribute('data-folder'));
      if (window.electronAPI && window.electronAPI.openCleanerFolder) {
        window.electronAPI.openCleanerFolder(fPath);
      }
    });
  }

  return card;
}

function renderCleanerCards(categories) {
  const container = document.getElementById('cleaner-cards-grid');
  const advWrapper = document.getElementById('cleaner-advanced-wrapper');
  const advGrid = document.getElementById('cleaner-advanced-cards-grid');
  const advLabel = document.getElementById('cleaner-advanced-toggle-label');
  const completedBanner = document.getElementById('cleaner-completed-banner');
  if (!container) return;

  container.innerHTML = '';
  if (advGrid) advGrid.innerHTML = '';

  if (!categories || categories.length === 0) {
    if (advWrapper) advWrapper.classList.add('hidden');
    if (completedBanner) completedBanner.classList.remove('hidden');
    return;
  }

  const totalItems = categories.reduce((sum, c) => sum + c.count, 0);
  if (totalItems === 0 && cleanerDataLoaded) {
    if (completedBanner) completedBanner.classList.remove('hidden');
  } else {
    if (completedBanner) completedBanner.classList.add('hidden');
  }

  const essentialCats = categories.filter(c => ESSENTIAL_CLEANER_IDS.has(c.id));
  const advancedCats = categories.filter(c => !ESSENTIAL_CLEANER_IDS.has(c.id));

  essentialCats.forEach(cat => container.appendChild(createCleanerCardElement(cat)));

  if (advWrapper && advGrid) {
    if (advancedCats.length > 0) {
      advWrapper.classList.remove('hidden');
      advancedCats.forEach(cat => advGrid.appendChild(createCleanerCardElement(cat)));
      const advTotalBytes = advancedCats.reduce((sum, c) => sum + (c.size || 0), 0);
      if (advLabel) {
        const isEs = window.i18n?.currentLang === 'es';
        const baseTxt = isEs ? 'Cachés opcionales y avanzadas del sistema' : 'Optional & advanced system caches';
        advLabel.textContent = advTotalBytes > 0 ? `${baseTxt} (${formatBytesFromRenderer(advTotalBytes)})` : baseTxt;
      }
    } else {
      advWrapper.classList.add('hidden');
    }
  }
}

(function bindCleanerAdvancedToggle() {
  const bind = () => {
    const btnToggle = document.getElementById('btn-toggle-advanced-cleaner');
    const container = document.getElementById('cleaner-advanced-container');
    if (btnToggle && container && !btnToggle.dataset.bound) {
      btnToggle.dataset.bound = 'true';
      btnToggle.addEventListener('click', () => {
        const expanded = btnToggle.getAttribute('aria-expanded') === 'true';
        btnToggle.setAttribute('aria-expanded', String(!expanded));
        container.classList.toggle('hidden', expanded);
      });
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();

function updateCleanerCategoryCardsSelection() {
  if (!cleanerScanData || !cleanerScanData.categories) return;
  cleanerScanData.categories.forEach(cat => {
    const card = document.getElementById(`cleaner-card-${cat.id}`);
    const chk = document.getElementById(`chk-cleaner-${cat.id}`);
    const isChecked = selectedCleanerCategoryIds.has(cat.id);
    if (card) card.classList.toggle('selected', isChecked);
    if (chk) chk.checked = isChecked;
  });
}

function updateCleanerStatsUI() {
  const statReclaimable = document.getElementById('stat-cleaner-reclaimable');
  const statSelected = document.getElementById('stat-cleaner-selected');
  const heroSize = document.getElementById('cleaner-hero-size');
  const btnCleanStorage = document.getElementById('btn-clean-storage');
  const btnCleanStorageTopbar = document.getElementById('btn-cleaner-clean-topbar');

  if (!cleanerScanData) {
    if (statReclaimable) statReclaimable.textContent = '—';
    if (statSelected) statSelected.textContent = '—';
    if (heroSize) heroSize.textContent = '—';
    const heroSelMetric = document.getElementById('cleaner-hero-selected-metric');
    const heroDivider = document.getElementById('cleaner-hero-metric-divider');
    if (heroSelMetric) heroSelMetric.classList.add('hidden');
    if (heroDivider) heroDivider.classList.add('hidden');
    if (btnCleanStorage) btnCleanStorage.disabled = true;
    if (btnCleanStorageTopbar) btnCleanStorageTopbar.disabled = true;
    return;
  }

  if (statReclaimable) statReclaimable.textContent = cleanerScanData.totalSizeFormatted;
  if (heroSize) heroSize.textContent = cleanerScanData.totalSizeFormatted;

  let selectedSize = 0;
  let selectedCount = 0;
  cleanerScanData.categories.forEach(cat => {
    if (selectedCleanerCategoryIds.has(cat.id)) {
      selectedSize += cat.size;
      selectedCount += cat.count;
    }
  });

  const selectedSizeFormatted = formatBytesFromRenderer(selectedSize);
  if (statSelected) statSelected.textContent = selectedSizeFormatted;
  const heroSelMetric = document.getElementById('cleaner-hero-selected-metric');
  const heroSelVal = document.getElementById('cleaner-hero-selected-val');
  const heroDivider = document.getElementById('cleaner-hero-metric-divider');
  if (heroSelMetric && heroSelVal) {
    heroSelVal.textContent = selectedSizeFormatted;
    heroSelVal.classList.toggle('is-empty', selectedSize === 0);
    heroSelMetric.classList.remove('hidden');
    if (heroDivider) heroDivider.classList.remove('hidden');
  }

  const hasSelection = selectedCleanerCategoryIds.size > 0 && selectedCount > 0;
  if (btnCleanStorage) btnCleanStorage.disabled = !hasSelection || isCleanerCleaning;
  if (btnCleanStorageTopbar) btnCleanStorageTopbar.disabled = !hasSelection || isCleanerCleaning;
}

function formatBytesFromRenderer(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
}

function handleCleanStorageConfirm() {
  if (isCleanerCleaning || !cleanerScanData || selectedCleanerCategoryIds.size === 0) return;

  let selectedSize = 0;
  let selectedCount = 0;
  cleanerScanData.categories.forEach(cat => {
    if (selectedCleanerCategoryIds.has(cat.id)) {
      selectedSize += cat.size;
      selectedCount += cat.count;
    }
  });

  if (selectedCount === 0 || selectedSize === 0) {
    showToast(window.i18n ? window.i18n.t('toast_cleaner_nothing') : 'Nothing to clean (0 B).', 'info');
    return;
  }

  const msg = window.i18n 
    ? window.i18n.t('confirm_clean_storage_msg', { count: selectedCount, size: formatBytesFromRenderer(selectedSize) })
    : `Clean ${selectedCount} temporary files (${formatBytesFromRenderer(selectedSize)})?`;
  const confirmBtnTxt = window.i18n ? window.i18n.t('confirm_clean_storage_btn') : 'Clean Selected Now';

  showConfirmationModal(msg, () => {
    executeCleanStorage();
  }, 0, confirmBtnTxt);
}

async function executeCleanStorage() {
  if (isCleanerCleaning) return;
  isCleanerCleaning = true;

  const progressCard = document.getElementById('cleaner-progress-card');
  const progressBarFill = document.getElementById('cleaner-progress-bar-fill');
  const progressPercent = document.getElementById('cleaner-progress-percent');
  const progressFile = document.getElementById('cleaner-progress-current-file');
  const progressStats = document.getElementById('cleaner-progress-stats-text');
  const statusBadge = document.getElementById('cleaner-status-badge');

  if (progressCard) progressCard.classList.remove('hidden');
  if (progressBarFill) progressBarFill.style.width = '0%';
  if (progressPercent) progressPercent.textContent = '0%';
  if (progressFile) progressFile.textContent = 'Starting cleanup...';
  if (progressStats) progressStats.textContent = '';

  if (statusBadge) {
    statusBadge.className = 'cleaner-pill-badge cleaning';
    statusBadge.textContent = window.i18n ? window.i18n.t('cleaner_badge_cleaning') : 'Cleaning...';
  }

  showToast(window.i18n ? window.i18n.t('toast_cleaner_started') : 'Cleaning started...', 'info');
  updateCleanerStatsUI();

  try {
    const categoryIdsArray = Array.from(selectedCleanerCategoryIds);
    const result = await window.electronAPI.cleanStorage(categoryIdsArray);

    if (result && result.success) {
      if (progressBarFill) progressBarFill.style.width = '100%';
      if (progressPercent) progressPercent.textContent = '100%';
      if (statusBadge) {
        statusBadge.className = 'cleaner-pill-badge cleaned';
        statusBadge.textContent = window.i18n ? window.i18n.t('cleaner_badge_cleaned') : 'Cleaned!';
      }

      showToast(window.i18n ? window.i18n.t('toast_cleaner_success', { amount: result.freedFormatted }) : `Cleaned ${result.freedFormatted}!`, 'success');

      setTimeout(async () => {
        if (progressCard) progressCard.classList.add('hidden');
        await handleScanCleaner();
      }, 1200);
    } else {
      showToast(window.i18n ? window.i18n.t('toast_cleaner_error', { err: result.error || 'Failed' }) : 'Clean failed', 'error');
      if (progressCard) progressCard.classList.add('hidden');
    }
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
    if (progressCard) progressCard.classList.add('hidden');
  } finally {
    isCleanerCleaning = false;
    updateCleanerStatsUI();
  }
}

function updateCleanerProgressUI(data) {
  if (!data) return;
  const progressBarFill = document.getElementById('cleaner-progress-bar-fill');
  const progressPercent = document.getElementById('cleaner-progress-percent');
  const progressFile = document.getElementById('cleaner-progress-current-file');
  const progressStats = document.getElementById('cleaner-progress-stats-text');

  if (progressBarFill) progressBarFill.style.width = `${data.percent}%`;
  if (progressPercent) progressPercent.textContent = `${data.percent}%`;
  if (progressFile && data.currentFile) progressFile.textContent = data.currentFile;
  if (progressStats) {
    progressStats.textContent = window.i18n
      ? window.i18n.t('cleaner_progress_stats', { freed: data.freedFormatted, deleted: data.deletedCount, skipped: data.skippedCount })
      : `${data.freedFormatted} freed • ${data.deletedCount} deleted, ${data.skippedCount} skipped`;
  }
}

// ─── WinGet Engine Activation Modal & Handler ─────────────────────────────────
function showWinGetActivationPrompt() {
  const modal = document.getElementById('modal-winget-activation');
  if (modal) modal.classList.remove('hidden');
}

function hideWinGetActivationPrompt() {
  const modal = document.getElementById('modal-winget-activation');
  if (modal) modal.classList.add('hidden');
  const statusBox = document.getElementById('winget-activation-status');
  if (statusBox) statusBox.classList.add('hidden');
  const btnRun = document.getElementById('btn-run-winget-activation');
  if (btnRun) btnRun.disabled = false;
}

function setupWinGetActivationListeners() {
  const btnClose = document.getElementById('btn-close-winget-activation');
  if (btnClose) btnClose.addEventListener('click', hideWinGetActivationPrompt);

  const btnCancel = document.getElementById('btn-cancel-winget-activation');
  if (btnCancel) btnCancel.addEventListener('click', hideWinGetActivationPrompt);

  const btnRun = document.getElementById('btn-run-winget-activation');
  if (btnRun) {
    btnRun.addEventListener('click', async () => {
      btnRun.disabled = true;
      const statusBox = document.getElementById('winget-activation-status');
      const statusMsg = document.getElementById('winget-activation-msg');
      if (statusBox) statusBox.classList.remove('hidden');
      if (statusMsg) {
        statusMsg.textContent = window.i18n ? window.i18n.t('winget_activating_wait') : 'Activating WinGet in Windows... Please wait.';
      }

      try {
        const res = await window.electronAPI.enableWinGetInTerminal();
        if (res && res.success) {
          const okMsg = window.i18n ? window.i18n.t('winget_activated_success') : 'WinGet engine activated successfully! Refreshing...';
          if (statusMsg) statusMsg.textContent = okMsg;
          showToast(okMsg, 'success');
          setTimeout(() => {
            hideWinGetActivationPrompt();
            fetchPackages();
          }, 1500);
        } else {
          const errMsg = res?.error || 'Execution failed';
          if (statusMsg) statusMsg.textContent = `Error: ${errMsg}`;
          showToast(`Error: ${errMsg}`, 'error');
          btnRun.disabled = false;
        }
      } catch (err) {
        if (statusMsg) statusMsg.textContent = `Error: ${err.message}`;
        showToast(`Error: ${err.message}`, 'error');
        btnRun.disabled = false;
      }
    });
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// Software Packs / Bundle Studio Logic
// ══════════════════════════════════════════════════════════════════════════════
let currentBundlePack = {
  name: "My Software Pack",
  description: "Custom software pack created with Wingetix",
  packages: []
};
let bundleInstallInProgress = false;
let bundleSearchQuery = "";

function bindBundlesControls() {
  const btnBundlesInstallAll = document.getElementById('btn-bundles-install-all');
  const btnBundlesLoad = document.getElementById('btn-bundles-load');
  const btnBundlesSave = document.getElementById('btn-bundles-save');
  const btnBundlesExportInstalled = document.getElementById('btn-bundles-export-installed');
  const btnHeroExportInstalled = document.getElementById('btn-hero-export-installed');
  const btnBundleAddCustom = document.getElementById('btn-bundle-add-custom');
  const btnBundlePickInstalled = document.getElementById('btn-bundle-pick-installed');
  const btnBundleClear = document.getElementById('btn-bundle-clear');
  const btnBundleCancelInstall = document.getElementById('btn-bundle-cancel-install');
  const packNameInput = document.getElementById('bundle-pack-name');
  const searchBundlesInput = document.getElementById('search-bundles-input');

  // Empty state direct action buttons
  const btnEmptyPick = document.getElementById('btn-empty-pick-installed');
  const btnEmptyAdd = document.getElementById('btn-empty-add-pkg');
  const btnEmptyLoad = document.getElementById('btn-empty-load');

  // Modals elements: Add Package by ID
  const modalAddPkg = document.getElementById('modal-bundle-add-pkg');
  const btnCloseModalAdd = document.getElementById('btn-close-modal-add-pkg');
  const btnCancelModalAdd = document.getElementById('btn-cancel-modal-add-pkg');
  const btnSubmitModalAdd = document.getElementById('btn-submit-modal-add-pkg');
  const inputModalPkgId = document.getElementById('input-modal-pkg-id');
  const inputModalPkgName = document.getElementById('input-modal-pkg-name');

  // Modals elements: Pick Installed Apps
  const modalPickApps = document.getElementById('modal-bundle-pick-apps');
  const btnCloseModalPick = document.getElementById('btn-close-modal-pick-apps');
  const btnCancelModalPick = document.getElementById('btn-cancel-modal-pick-apps');
  const btnSubmitModalPick = document.getElementById('btn-submit-modal-pick-apps');
  const inputModalPickSearch = document.getElementById('input-modal-pick-search');
  const btnModalPickAll = document.getElementById('btn-modal-pick-all');
  const btnModalPickNone = document.getElementById('btn-modal-pick-none');

  if (packNameInput) {
    packNameInput.addEventListener('input', (e) => {
      currentBundlePack.name = e.target.value.trim() || 'My Software Pack';
    });
  }

  if (searchBundlesInput) {
    searchBundlesInput.addEventListener('input', debounce((e) => {
      bundleSearchQuery = (e.target.value || '').trim().toLowerCase();
      renderBundlesTable();
    }, 150));
  }

  if (btnBundlesInstallAll) {
    btnBundlesInstallAll.addEventListener('click', handleBundlesInstallAll);
  }
  const btnHeroInstallPack = document.getElementById('btn-hero-install-pack');
  if (btnHeroInstallPack) {
    btnHeroInstallPack.addEventListener('click', handleBundlesInstallAll);
  }

  if (btnBundlesLoad) {
    btnBundlesLoad.addEventListener('click', handleBundlesLoadPack);
  }
  if (btnEmptyLoad) {
    btnEmptyLoad.addEventListener('click', handleBundlesLoadPack);
  }

  if (btnBundlesSave) {
    btnBundlesSave.addEventListener('click', handleBundlesSavePack);
  }

  if (btnBundlesExportInstalled) {
    btnBundlesExportInstalled.addEventListener('click', handleBundlesSavePack);
  }
  if (btnHeroExportInstalled) {
    btnHeroExportInstalled.addEventListener('click', handleBundlesSavePack);
  }

  const openAddPkgModal = () => {
    if (inputModalPkgId) inputModalPkgId.value = '';
    if (inputModalPkgName) inputModalPkgName.value = '';
    if (modalAddPkg) modalAddPkg.classList.remove('hidden');
    if (inputModalPkgId) inputModalPkgId.focus();
  };

  const closeModalAdd = () => {
    if (modalAddPkg) modalAddPkg.classList.add('hidden');
  };

  if (btnBundleAddCustom) btnBundleAddCustom.addEventListener('click', openAddPkgModal);
  if (btnEmptyAdd) btnEmptyAdd.addEventListener('click', openAddPkgModal);
  if (btnCloseModalAdd) btnCloseModalAdd.addEventListener('click', closeModalAdd);
  if (btnCancelModalAdd) btnCancelModalAdd.addEventListener('click', closeModalAdd);
  if (modalAddPkg) {
    modalAddPkg.addEventListener('click', (e) => {
      if (e.target === modalAddPkg) closeModalAdd();
    });
  }

  if (btnSubmitModalAdd) {
    btnSubmitModalAdd.addEventListener('click', () => {
      const pkgId = (inputModalPkgId ? inputModalPkgId.value : '').trim();
      const pkgName = (inputModalPkgName ? inputModalPkgName.value : '').trim();
      if (!pkgId) {
        if (inputModalPkgId) inputModalPkgId.focus();
        return;
      }
      const existing = currentBundlePack.packages.find(p => p.id && p.id.toLowerCase() === pkgId.toLowerCase());
      if (existing) {
        showToast(window.i18n ? window.i18n.t('toast_bundle_already_exists', { id: pkgId }) : `Package ${pkgId} is already in the pack.`, 'warning');
        return;
      }
      const matchedApp = allInstalledApps && allInstalledApps.find(a =>
        (a.id && a.id.toLowerCase() === pkgId.toLowerCase()) ||
        (a.name && a.name.toLowerCase() === (pkgName || pkgId).toLowerCase())
      );
      currentBundlePack.packages.push({
        id: pkgId,
        name: pkgName || pkgId,
        version: '',
        source: 'winget',
        iconBase64: matchedApp?.iconBase64 || ''
      });
      closeModalAdd();
      renderBundlesTable();
      showToast(window.i18n ? window.i18n.t('toast_bundle_added', { name: pkgName || pkgId }) : `Added ${pkgName || pkgId} to the pack.`, 'success');
    });
  }

  const closeModalPick = () => {
    if (modalPickApps) modalPickApps.classList.add('hidden');
  };

  if (btnBundlePickInstalled) btnBundlePickInstalled.addEventListener('click', openPickInstalledModal);
  if (btnEmptyPick) btnEmptyPick.addEventListener('click', openPickInstalledModal);
  if (btnCloseModalPick) btnCloseModalPick.addEventListener('click', closeModalPick);
  if (btnCancelModalPick) btnCancelModalPick.addEventListener('click', closeModalPick);
  if (modalPickApps) {
    modalPickApps.addEventListener('click', (e) => {
      if (e.target === modalPickApps) closeModalPick();
    });
  }

  // Keyboard shortcut: Escape closes active modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModalAdd();
      closeModalPick();
    }
  });

  if (btnSubmitModalPick) {
    btnSubmitModalPick.addEventListener('click', () => {
      const checkedBoxes = document.querySelectorAll('.pick-app-checkbox:checked:not(:disabled)');
      let addedCount = 0;
      const pendingApps = [];

      checkedBoxes.forEach(cb => {
        const appId = cb.getAttribute('data-id');
        const appName = cb.getAttribute('data-name');
        const appVersion = cb.getAttribute('data-version') || '';
        if (appId) {
          const fullApp = (allInstalledApps && allInstalledApps.find(a => a.id === appId)) || {};
          pendingApps.push({
            id: appId,
            name: appName || appId,
            version: appVersion,
            source: 'winget',
            iconBase64: fullApp.iconBase64 || ''
          });
        }
      });

      // Check for required dependencies (e.g. Steam games require Steam)
      pendingApps.slice().forEach(pkg => {
        const deps = getAppDependencies(pkg);
        deps.forEach(dep => {
          const alreadyInPack = currentBundlePack.packages.some(p => p.id && (p.id.toLowerCase() === dep.id.toLowerCase() || (p.name && p.name.toLowerCase() === dep.name.toLowerCase())));
          const alreadyInPending = pendingApps.some(p => p.id && (p.id.toLowerCase() === dep.id.toLowerCase() || (p.name && p.name.toLowerCase() === dep.name.toLowerCase())));
          if (!alreadyInPack && !alreadyInPending) {
            const depApp = (allInstalledApps && allInstalledApps.find(a => a.id && a.id.toLowerCase() === dep.id.toLowerCase())) || {};
            pendingApps.push({
              id: dep.id,
              name: dep.name,
              version: '',
              source: 'winget',
              iconBase64: depApp.iconBase64 || ''
            });
            showToast(window.i18n ? window.i18n.t('toast_bundle_dep_added', { dep: dep.name, app: pkg.name || pkg.id }) : `Added required dependency: ${dep.name}`, 'info');
          }
        });
      });

      pendingApps.forEach(pkg => {
        if (!currentBundlePack.packages.some(p => p.id && p.id.toLowerCase() === pkg.id.toLowerCase())) {
          currentBundlePack.packages.push(pkg);
          addedCount++;
        }
      });

      closeModalPick();
      renderBundlesTable();
      if (addedCount > 0) {
        showToast(window.i18n ? window.i18n.t('toast_bundle_added_multiple', { count: addedCount }) : `Added ${addedCount} applications to the pack.`, 'success');
      }
    });
  }

  if (inputModalPickSearch) {
    inputModalPickSearch.addEventListener('input', debounce((e) => {
      const q = (e.target.value || '').trim().toLowerCase();
      document.querySelectorAll('#modal-pick-apps-tbody tr.pick-app-row').forEach(row => {
        const text = (row.textContent || '').toLowerCase();
        const rowId = (row.getAttribute('data-id') || '').toLowerCase();
        row.style.display = (text.includes(q) || rowId.includes(q)) ? '' : 'none';
      });
      updatePickModalCount();
    }, 150));
  }

  const chkModalPickHeader = document.getElementById('chk-modal-pick-header');
  if (chkModalPickHeader) {
    chkModalPickHeader.addEventListener('change', () => {
      const isChecked = chkModalPickHeader.checked;
      document.querySelectorAll('.pick-app-checkbox:not(:disabled)').forEach(cb => {
        const tr = cb.closest('tr');
        if (tr && tr.style.display !== 'none') {
          cb.checked = isChecked;
          tr.classList.toggle('is-selected', isChecked);
        }
      });
      updatePickModalCount();
    });
  }

  if (btnModalPickAll) {
    btnModalPickAll.addEventListener('click', () => {
      document.querySelectorAll('.pick-app-checkbox:not(:disabled)').forEach(cb => {
        const tr = cb.closest('tr');
        if (tr && tr.style.display !== 'none') {
          cb.checked = true;
          tr.classList.add('is-selected');
        }
      });
      updatePickModalCount();
    });
  }

  if (btnModalPickNone) {
    btnModalPickNone.addEventListener('click', () => {
      document.querySelectorAll('.pick-app-checkbox:not(:disabled)').forEach(cb => {
        cb.checked = false;
        const tr = cb.closest('tr');
        if (tr) tr.classList.remove('is-selected');
      });
      updatePickModalCount();
    });
  }

  const btnClearTray = document.getElementById('btn-modal-pick-clear-tray');
  if (btnClearTray) {
    btnClearTray.addEventListener('click', () => {
      document.querySelectorAll('.pick-app-checkbox:not(:disabled)').forEach(cb => {
        cb.checked = false;
        const tr = cb.closest('tr');
        if (tr) tr.classList.remove('is-selected');
      });
      updatePickModalCount();
    });
  }

  if (btnBundleClear) {
    btnBundleClear.addEventListener('click', () => {
      if (currentBundlePack.packages.length === 0) return;
      currentBundlePack.packages = [];
      renderBundlesTable();
      showToast(window.i18n ? window.i18n.t('toast_bundle_cleared') : 'Software pack cleared.', 'info');
    });
  }

  const bundleApi = window.electronAPI || window.wingetAPI;

  if (btnBundleCancelInstall) {
    btnBundleCancelInstall.addEventListener('click', () => {
      if (bundleApi?.bundlesCancelInstall) {
        bundleApi.bundlesCancelInstall();
        setStatusBar('Cancelling installation...', 'Stopping process and cancelling pending packages...', null, 'busy');
        showToast(window.i18n ? window.i18n.t('toast_bundle_install_cancelled') : 'Batch installation cancelled.', 'warning');
      }
    });
  }

  // Setup IPC bundle install progress listeners
  if (bundleApi?.onBundleInstallProgress) {
    bundleApi.onBundleInstallProgress((data) => {
      handleBundleInstallProgress(data);
    });
  }

  if (bundleApi?.onBundleInstallDone) {
    bundleApi.onBundleInstallDone((result) => {
      handleBundleInstallDone(result);
    });
  }
}

function updatePickModalCount() {
  const countEl = document.getElementById('modal-pick-count-text');
  const checkedBoxes = Array.from(document.querySelectorAll('.pick-app-checkbox:checked:not(:disabled)'));
  const allEnabledBoxes = document.querySelectorAll('.pick-app-checkbox:not(:disabled)');
  const chkHeader = document.getElementById('chk-modal-pick-header');
  const total = document.querySelectorAll('.pick-app-checkbox').length;
  if (countEl) {
    countEl.textContent = T('bundles_pick_count_selected', { checked: checkedBoxes.length, total });
  }
  if (chkHeader && allEnabledBoxes.length > 0) {
    chkHeader.checked = (checkedBoxes.length === allEnabledBoxes.length);
    chkHeader.indeterminate = (checkedBoxes.length > 0 && checkedBoxes.length < allEnabledBoxes.length);
  }

  // Update live preview tray of selected apps
  const tray = document.getElementById('modal-pick-selected-tray');
  const trayIcons = document.getElementById('modal-pick-selected-icons');
  const trayBadge = document.getElementById('modal-pick-tray-badge');

  if (tray && trayIcons) {
    if (checkedBoxes.length === 0) {
      tray.classList.add('hidden');
      trayIcons.innerHTML = '';
      if (trayBadge) trayBadge.textContent = '0';
    } else {
      tray.classList.remove('hidden');
      if (trayBadge) trayBadge.textContent = String(checkedBoxes.length);

      trayIcons.textContent = '';
      const fragment = document.createDocumentFragment();
      checkedBoxes.forEach(cb => {
        const appId = cb.getAttribute('data-id') || '';
        const appName = cb.getAttribute('data-name') || appId;
        const matchedApp = allInstalledApps && allInstalledApps.find(a => a.id === appId);

        const chip = document.createElement('div');
        chip.className = 'selected-app-chip';
        chip.setAttribute('data-id', appId);
        chip.title = appName;

        const iconWrap = document.createElement('div');
        iconWrap.className = 'selected-app-chip-icon';
        if (matchedApp) {
          iconWrap.innerHTML = renderAppIcon(matchedApp);
        } else {
          const avatar = document.createElement('div');
          avatar.className = 'app-icon-avatar';
          avatar.style.setProperty('--avatar-gradient', getAppAvatarGradient(appName));
          const span = document.createElement('span');
          span.textContent = getAppInitials(appName);
          avatar.appendChild(span);
          iconWrap.appendChild(avatar);
        }

        const nameSpan = document.createElement('span');
        nameSpan.className = 'selected-app-chip-name';
        nameSpan.textContent = appName;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'selected-app-chip-remove';
        removeBtn.setAttribute('data-id', appId);
        const rmLabel = (typeof window.i18n?.t === 'function') ? window.i18n.t('btn_shield_remove') : 'Remove';
        removeBtn.title = rmLabel;
        removeBtn.setAttribute('aria-label', rmLabel);
        removeBtn.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';

        chip.appendChild(iconWrap);
        chip.appendChild(nameSpan);
        chip.appendChild(removeBtn);

        chip.addEventListener('click', (e) => {
          e.stopPropagation();
          const targetCb = Array.from(document.querySelectorAll('.pick-app-checkbox')).find(el => el.getAttribute('data-id') === appId);
          if (targetCb && !targetCb.disabled) {
            targetCb.checked = false;
            const tr = targetCb.closest('tr');
            if (tr) tr.classList.remove('is-selected');
            updatePickModalCount();
          }
        });

        fragment.appendChild(chip);
      });
      trayIcons.appendChild(fragment);
    }
  }
}

function getAppDependencies(app) {
  const deps = [];
  if (!app) return deps;
  const id = String(app.id || '').toLowerCase();
  const name = String(app.name || '').toLowerCase();
  const uninst = String(app.uninstallString || '').toLowerCase();
  const loc = String(app.installLocation || '').toLowerCase();

  // Steam Games & Steam Apps (e.g. Counter-Strike 2, Wallpaper Engine, Dota 2, etc.)
  const isSteamApp = id.startsWith('steam app ') || 
                     id.includes('steamapp') ||
                     uninst.includes('steam://') || 
                     uninst.includes('steam.exe') || 
                     loc.includes('steamapps') ||
                     (id !== 'valve.steam' && name.includes('(steam)'));
  if (isSteamApp && id !== 'valve.steam' && !name.startsWith('steam') && name !== 'valve steam') {
    deps.push({
      id: 'Valve.Steam',
      name: 'Steam'
    });
  }

  // Ubisoft Games & Apps (e.g. Rainbow Six Siege, Far Cry, Ubisoft Anti-Cheat)
  const isUbisoftApp = (name.includes('ubisoft') || loc.includes('ubisoft') || uninst.includes('uplay')) && 
                       id !== 'ubisoft.connect' && !name.includes('ubisoft connect');
  if (isUbisoftApp) {
    deps.push({
      id: 'Ubisoft.Connect',
      name: 'Ubisoft Connect'
    });
  }

  // Epic Games
  const isEpicApp = (uninst.includes('com.epicgames.launcher') || loc.includes('epic games') || id.startsWith('epicgames.')) &&
                    id !== 'epicgames.epicgameslauncher' && !name.includes('epic games launcher');
  if (isEpicApp) {
    deps.push({
      id: 'EpicGames.EpicGamesLauncher',
      name: 'Epic Games Launcher'
    });
  }

  // Riot Games (e.g. VALORANT, League of Legends)
  const isRiotApp = (name === 'valorant' || name.includes('league of legends') || uninst.includes('riotclient://')) &&
                    !name.includes('riot client');
  if (isRiotApp) {
    deps.push({
      id: 'RiotGames.RiotClient',
      name: 'Riot Client'
    });
  }

  return deps;
}

function openPickInstalledModal() {
  const modal = document.getElementById('modal-bundle-pick-apps');
  const tbody = document.getElementById('modal-pick-apps-tbody');
  const searchInput = document.getElementById('input-modal-pick-search');
  const chkHeader = document.getElementById('chk-modal-pick-header');
  if (searchInput) searchInput.value = '';
  if (chkHeader) {
    chkHeader.checked = false;
    chkHeader.indeterminate = false;
  }

  if (!modal || !tbody) return;

  if (!allInstalledApps || allInstalledApps.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="3" style="text-align: center; padding: 40px 20px;">
          <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px;">
            <div class="spinner"></div>
            <div style="font-size: 14px; font-weight: 600; color: #ffffff;">${T('bundles_scanning_installed_title')}</div>
            <div style="font-size: 12px; color: var(--color-text-secondary); max-width: 360px; line-height: 1.5;">${T('bundles_scanning_installed_desc')}</div>
          </div>
        </td>
      </tr>
    `;
    modal.classList.remove('hidden');
    handleScanInstalled().then(() => {
      openPickInstalledModal();
    }).catch(err => {
      tbody.innerHTML = `<tr><td colspan="3" style="text-align: center; padding: 30px; color: #f87171; font-size: 13px;">Error scanning apps: ${escapeHtml(err.message)}</td></tr>`;
    });
    return;
  }

  // Sort apps alphabetically by name
  const sortedApps = [...allInstalledApps].sort((a, b) => (a.name || a.id || '').localeCompare(b.name || b.id || ''));

  // Generate table rows without Package ID or Status columns
  const rowsHtml = sortedApps.map(app => {
    const isAlreadyInPack = currentBundlePack.packages.some(p => p.id && p.id.toLowerCase() === (app.id || '').toLowerCase());
    const iconHtml = renderAppIcon(app);
    const deps = getAppDependencies(app);
    const depBadges = deps.map(d => `<span class="app-dep-badge" title="${window.i18n ? window.i18n.t('tag_requires_dep', { dep: d.name }) : `Requires ${d.name}`}"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>${window.i18n ? window.i18n.t('tag_requires_dep', { dep: d.name }) : `Requires ${d.name}`}</span>`).join('');
    const inPackBadge = isAlreadyInPack ? `<span class="already-in-pack-badge">${window.i18n ? window.i18n.t('tag_already_in_pack') : 'Already in Pack'}</span>` : '';

    return `
      <tr class="pick-app-row ${isAlreadyInPack ? 'is-already-in-pack' : ''}" data-id="${escapeHtml(app.id || '')}">
        <td class="col-check" style="width: 44px; text-align: center;">
          <input type="checkbox" class="custom-checkbox pick-app-checkbox"
                 data-id="${escapeHtml(app.id || '')}"
                 data-name="${escapeHtml(app.name || '')}"
                 data-version="${escapeHtml(app.version || '')}"
                 ${isAlreadyInPack ? 'checked disabled' : ''}>
        </td>
        <td class="col-name" style="text-align: left;">
          <div class="app-info-cell" style="display: flex; align-items: center; gap: 12px;">
            ${iconHtml}
            <div class="app-name-details" style="min-width: 0; overflow: hidden; display: flex; align-items: center; flex-wrap: wrap; gap: 4px;">
              <span class="app-name" style="font-weight: 600; color: #fff; font-size: 13.5px;" title="${escapeHtml(app.name || app.id)}">
                ${escapeHtml(app.name || app.id)}
              </span>
              ${depBadges}
              ${inPackBadge}
            </div>
          </div>
        </td>
        <td class="col-version" style="width: 130px; text-align: center;">
          <span class="version-badge badge-version" style="font-size: 11px;">
            ${escapeHtml(app.version || '—')}
          </span>
        </td>
      </tr>
    `;
  }).join('');

  tbody.innerHTML = rowsHtml;
  modal.classList.remove('hidden');
  updatePickModalCount();

  // Attach row click listeners for easy selection and dependency resolution
  tbody.querySelectorAll('tr.pick-app-row').forEach(tr => {
    tr.addEventListener('click', (e) => {
      const cb = tr.querySelector('.pick-app-checkbox');
      if (!cb || cb.disabled) return;
      if (e.target !== cb) {
        cb.checked = !cb.checked;
      }
      tr.classList.toggle('is-selected', cb.checked);

      // If user checked this app, automatically select required dependencies (e.g. Steam)
      if (cb.checked) {
        const appId = cb.getAttribute('data-id');
        const matchedApp = allInstalledApps.find(a => a.id === appId);
        if (matchedApp) {
          const deps = getAppDependencies(matchedApp);
          deps.forEach(dep => {
            const inPack = currentBundlePack.packages.some(p => p.id && (p.id.toLowerCase() === dep.id.toLowerCase() || (p.name && p.name.toLowerCase() === dep.name.toLowerCase())));
            if (inPack) return;

            // Find checkbox for dependency in table
            const depRow = Array.from(tbody.querySelectorAll('tr.pick-app-row')).find(r => {
              const rId = (r.getAttribute('data-id') || '').toLowerCase();
              const rName = (r.querySelector('.app-name')?.textContent || '').trim().toLowerCase();
              return rId === dep.id.toLowerCase() || rName === dep.name.toLowerCase() || rName.startsWith(dep.name.toLowerCase());
            });

            if (depRow) {
              const depCb = depRow.querySelector('.pick-app-checkbox');
              if (depCb && !depCb.checked && !depCb.disabled) {
                depCb.checked = true;
                depRow.classList.add('is-selected');
                showToast(window.i18n ? window.i18n.t('toast_bundle_dep_added', { dep: dep.name, app: matchedApp.name || matchedApp.id }) : `Automatically selected ${dep.name} (required by ${matchedApp.name || matchedApp.id}).`, 'info');
              }
            }
          });
        }
      }

      updatePickModalCount();
    });
  });
}

let exportedWingetIds = new Set();

function normPackToken(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/\.(exe|msi|msix)$/i, '')
    .replace(/\b(x64|x86|64-bit|32-bit|user|system)\b/gi, '')
    .replace(/[^a-z0-9]/g, '');
}

function findInstalledApp(pkg) {
  if (!pkg) return null;
  const pId = String(pkg.id || '').trim().toLowerCase();
  const pName = String(pkg.name || '').trim().toLowerCase();

  const pNormId = normPackToken(pId);
  const pNormName = normPackToken(pName);
  const pSegments = pId.split('.').map(x => normPackToken(x)).filter(x => x.length >= 3 && x !== 'exe' && x !== 'msi');
  const pLast = pSegments.length ? pSegments[pSegments.length - 1] : '';
  const pVendorApp = pSegments.length >= 2 ? `${pSegments[0]}${pSegments[pSegments.length - 1]}` : '';

  if (allInstalledApps && allInstalledApps.length > 0) {
    const found = allInstalledApps.find(a => {
      const aId = String(a.id || '').trim().toLowerCase();
      const aName = String(a.name || '').trim().toLowerCase();
      if (pId && aId && aId === pId) return true;
      if (pName && aName && aName === pName && pName.length >= 3) return true;

      const aNormName = normPackToken(aName);
      const aNormId = normPackToken(aId);
      if (pNormName && pNormName.length >= 4 && (aNormName === pNormName || aNormName.includes(pNormName) || pNormName.includes(aNormName))) return true;
      if (pVendorApp && pVendorApp.length >= 6 && (aNormName === pVendorApp || aNormName.includes(pVendorApp))) return true;
      if (pLast && pLast.length >= 4 && (aNormName === pLast || aNormId === pLast || aNormName.startsWith(pLast))) return true;
      if (pNormId && pNormId.length >= 5 && aNormId === pNormId) return true;
      return false;
    });
    if (found) return found;
  }

  if (pId && exportedWingetIds.has(pId)) {
    return { id: pkg.id, name: pkg.name || pkg.id, installedViaWinget: true };
  }
  return null;
}

function renderBundlesTable() {
  const tbody = document.getElementById('bundles-tbody');
  const tableWrapper = document.getElementById('bundles-table-wrapper');
  const emptyState = document.getElementById('bundles-empty-state');
  const statCount = document.getElementById('stat-bundle-count');
  const statInstalled = document.getElementById('stat-bundle-installed');
  const heroCount = document.getElementById('bundle-hero-count');
  const heroInstalled = document.getElementById('bundle-hero-installed');
  const btnInstallAll = document.getElementById('btn-bundles-install-all');
  const btnHeroInstall = document.getElementById('btn-hero-install-pack');
  const btnSave = document.getElementById('btn-bundles-save');

  if (!tbody) return;

  const totalApps = currentBundlePack.packages.length;
  if (statCount) statCount.textContent = totalApps;
  if (heroCount) heroCount.textContent = T('bundles_hero_apps_count', { count: totalApps });

  // Calculate installed count using robust matcher
  let installedCount = 0;
  currentBundlePack.packages.forEach(pkg => {
    if (findInstalledApp(pkg) || pkg.installed) installedCount++;
  });
  if (statInstalled) statInstalled.textContent = installedCount;
  if (heroInstalled) heroInstalled.textContent = T('bundles_hero_installed_count', { count: installedCount });

  const chkHeader = document.getElementById('chk-bundle-header');

  const btnHeroExport = document.getElementById('btn-hero-export-installed');
  if (btnHeroExport) {
    btnHeroExport.disabled = (totalApps === 0);
  }
  if (btnSave) {
    btnSave.disabled = (totalApps === 0);
  }

  const filtered = currentBundlePack.packages.filter(pkg => {
    if (!bundleSearchQuery) return true;
    const nameMatch = (pkg.name || '').toLowerCase().includes(bundleSearchQuery);
    const idMatch = (pkg.id || '').toLowerCase().includes(bundleSearchQuery);
    return nameMatch || idMatch;
  });

  if (filtered.length === 0) {
    tbody.innerHTML = '';
    if (tableWrapper) tableWrapper.classList.add('hidden');
    if (emptyState) emptyState.classList.remove('hidden');
    if (btnInstallAll) btnInstallAll.disabled = true;
    if (btnHeroInstall) btnHeroInstall.disabled = true;
    if (chkHeader) {
      chkHeader.checked = false;
      chkHeader.indeterminate = false;
    }
    return;
  }

  if (emptyState) emptyState.classList.add('hidden');
  if (tableWrapper) tableWrapper.classList.remove('hidden');

  const rows = filtered.map((pkg) => {
    const installedMatch = findInstalledApp(pkg);
    const isInst = !!installedMatch || !!pkg.installed;
    const isChecked = pkg.selected !== undefined ? pkg.selected : !isInst;

    let statusBadge = '';
    if (bundleInstallInProgress && pkg.installStatus === 'installing') {
      statusBadge = `<span class="bundle-status-badge bundle-status-installing">${window.i18n ? window.i18n.t('bundles_badge_installing') : 'Installing...'}</span>`;
    } else if (pkg.installStatus === 'completed' || isInst) {
      statusBadge = `<span class="bundle-status-badge bundle-status-installed">${window.i18n ? window.i18n.t('bundles_badge_installed') : 'Installed'}</span>`;
    } else if (bundleInstallInProgress && pkg.installStatus === 'failed') {
      statusBadge = `<span class="bundle-status-badge bundle-status-failed">${window.i18n ? window.i18n.t('bundles_badge_failed') : 'Failed'}</span>`;
    } else {
      statusBadge = `<span class="bundle-status-badge bundle-status-pending">${window.i18n ? window.i18n.t('bundles_badge_not_installed') : 'Not Installed'}</span>`;
    }

    // Auto-enrich pkg.iconBase64 if matched from system
    if (installedMatch && installedMatch.iconBase64 && !pkg.iconBase64) {
      pkg.iconBase64 = installedMatch.iconBase64;
    }
    const iconSource = (pkg.iconBase64 && pkg.iconBase64.length > 50) ? pkg : (installedMatch || pkg);
    const iconHtml = renderAppIcon(iconSource);

    return `
      <tr class="bundle-app-row ${isChecked ? 'is-selected' : ''}" data-id="${escapeHtml(pkg.id || '')}">
        <td class="col-check" style="width: 44px; text-align: center;">
          <input type="checkbox" class="custom-checkbox bundle-app-checkbox" data-id="${escapeHtml(pkg.id || '')}" ${isChecked ? 'checked' : ''}>
        </td>
        <td class="col-name">
          <div class="app-info-cell" style="display: flex; align-items: center; gap: 12px;">
            ${iconHtml}
            <div style="min-width: 0;">
              <div style="font-weight: 600; color: #f8fafc; font-size: 13px;">${escapeHtml(pkg.name || pkg.id)}</div>
              <div style="font-family: var(--font-mono); font-size: 11px; color: #38bdf8; opacity: 0.85;">${escapeHtml(pkg.id)}</div>
            </div>
          </div>
        </td>
        <td class="col-version" style="font-size: 12px; color: var(--color-text-secondary); text-align: center;">${escapeHtml(pkg.version || T('bundles_version_latest'))}</td>
        <td style="text-align: center;">${statusBadge}</td>
        <td style="text-align: center;">
          <button class="btn-bundle-action btn-bundle-remove-row" data-id="${escapeHtml(pkg.id)}" title="${window.i18n ? window.i18n.t('btn_bundle_remove_item') : 'Remove'}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.innerHTML = rows;

  const updateBundleSelectionState = () => {
    const allCbs = Array.from(tbody.querySelectorAll('.bundle-app-checkbox'));
    const checkedCbs = Array.from(tbody.querySelectorAll('.bundle-app-checkbox:checked'));
    if (chkHeader) {
      chkHeader.checked = allCbs.length > 0 && checkedCbs.length === allCbs.length;
      chkHeader.indeterminate = checkedCbs.length > 0 && checkedCbs.length < allCbs.length;
    }
    if (btnInstallAll) {
      btnInstallAll.disabled = (checkedCbs.length === 0 || bundleInstallInProgress);
    }
    if (btnHeroInstall) {
      btnHeroInstall.disabled = (checkedCbs.length === 0 || bundleInstallInProgress);
    }
  };

  updateBundleSelectionState();

  // Checkbox event listeners
  tbody.querySelectorAll('.bundle-app-checkbox').forEach(cb => {
    cb.addEventListener('change', () => {
      const id = cb.getAttribute('data-id');
      const tr = cb.closest('tr');
      if (tr) tr.classList.toggle('is-selected', cb.checked);
      const pkg = currentBundlePack.packages.find(p => p.id === id);
      if (pkg) pkg.selected = cb.checked;
      updateBundleSelectionState();
    });
  });

  // Row click toggles checkbox
  tbody.querySelectorAll('tr.bundle-app-row').forEach(tr => {
    tr.addEventListener('click', (e) => {
      if (e.target.closest('button') || e.target.closest('input')) return;
      const cb = tr.querySelector('.bundle-app-checkbox');
      if (cb) {
        cb.checked = !cb.checked;
        cb.dispatchEvent(new Event('change'));
      }
    });
  });

  // Header checkbox
  if (chkHeader) {
    chkHeader.onchange = () => {
      const isChecked = chkHeader.checked;
      tbody.querySelectorAll('.bundle-app-checkbox').forEach(cb => {
        cb.checked = isChecked;
        const id = cb.getAttribute('data-id');
        const pkg = currentBundlePack.packages.find(p => p.id === id);
        if (pkg) pkg.selected = isChecked;
        const tr = cb.closest('tr');
        if (tr) tr.classList.toggle('is-selected', isChecked);
      });
      updateBundleSelectionState();
    };
  }

  tbody.querySelectorAll('.btn-bundle-remove-row').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idToRemove = btn.getAttribute('data-id');
      currentBundlePack.packages = currentBundlePack.packages.filter(p => p.id !== idToRemove);
      renderBundlesTable();
    });
  });
}

async function handleBundlesLoadPack() {
  const api = window.electronAPI || window.wingetAPI;
  if (!api || typeof api.bundlesLoadPack !== 'function') {
    showToast('Load API unavailable.', 'error');
    return;
  }
  try {
    const res = await api.bundlesLoadPack();
    if (res && res.canceled) return;
    if (res && res.success) {
      const loadedPack = res.pack || {
        name: res.name || 'My Software Pack',
        description: res.description || '',
        packages: res.packages || []
      };
      if (!Array.isArray(loadedPack.packages)) {
        loadedPack.packages = [];
      }
      currentBundlePack = loadedPack;

      const packNameInput = document.getElementById('bundle-pack-name');
      if (packNameInput) {
        packNameInput.value = currentBundlePack.name || 'My Software Pack';
      }

      if (typeof switchView === 'function') {
        switchView('bundles');
      }

      if (!allInstalledApps || allInstalledApps.length === 0) {
        renderBundlesTable();
        await handleScanInstalled();
      }

      // Clear any stale installStatus from saved files and enrich icons
      currentBundlePack.packages.forEach(pkg => {
        delete pkg.installStatus;
        if (!pkg.iconBase64 && allInstalledApps && allInstalledApps.length > 0) {
          const match = findInstalledApp(pkg);
          if (match && match.iconBase64) {
            pkg.iconBase64 = match.iconBase64;
          }
        }
      });

      renderBundlesTable();
      showToast(window.i18n ? window.i18n.t('toast_bundle_loaded', { count: currentBundlePack.packages.length }) : `Software pack loaded with ${currentBundlePack.packages.length} apps.`, 'success');
    } else if (res && !res.success) {
      showToast(window.i18n ? window.i18n.t('toast_bundle_load_error', { error: res.error || 'Unknown error' }) : `Could not load pack: ${res.error || 'Unknown error'}`, 'error');
    }
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
}

async function handleBundlesSavePack() {
  const api = window.electronAPI || window.wingetAPI;
  if (!api || typeof api.bundlesSavePack !== 'function') {
    showToast('Pack API unavailable.', 'error');
    return;
  }
  if (!currentBundlePack.packages || currentBundlePack.packages.length === 0) {
    showToast(window.i18n ? window.i18n.t('toast_bundle_empty') : 'Your software pack is empty. Please add applications before continuing.', 'warning');
    return;
  }
  const packNameInput = document.getElementById('bundle-pack-name');
  if (packNameInput) {
    currentBundlePack.name = packNameInput.value.trim() || 'My Software Pack';
  }

  // Ensure every package embeds its base64 icon and strips runtime installStatus
  if (currentBundlePack.packages && Array.isArray(currentBundlePack.packages)) {
    currentBundlePack.packages.forEach(pkg => {
      delete pkg.installStatus;
      if (!pkg.iconBase64) {
        const match = findInstalledApp(pkg);
        if (match && match.iconBase64) {
          pkg.iconBase64 = match.iconBase64;
        }
      }
    });
  }
  try {
    const res = await api.bundlesSavePack(currentBundlePack);
    if (res && res.success) {
      showToast(window.i18n ? window.i18n.t('toast_bundle_saved') : 'Software pack created and saved successfully!', 'success');
    } else if (res && !res.success && !res.canceled) {
      showToast(`Error: ${res.error || 'Failed to save pack'}`, 'error');
    }
  } catch (err) {
    showToast(`Error: ${err.message}`, 'error');
  }
}

function handleBundlesInstallAll() {
  if (bundleInstallInProgress) return;
  if (!currentBundlePack.packages || currentBundlePack.packages.length === 0) {
    showToast(window.i18n ? window.i18n.t('toast_bundle_empty') : 'Your software pack is empty.', 'warning');
    return;
  }

  // Get only checked applications
  const checkedBoxes = Array.from(document.querySelectorAll('.bundle-app-checkbox:checked'));
  if (checkedBoxes.length === 0) {
    showToast(window.i18n ? window.i18n.t('toast_bundle_nothing_selected') : 'No applications selected. Please check at least one application to install.', 'warning');
    return;
  }

  const selectedIds = new Set(checkedBoxes.map(cb => (cb.getAttribute('data-id') || '').toLowerCase()));
  const packagesToInstall = currentBundlePack.packages.filter(p => p.id && selectedIds.has(p.id.toLowerCase()));

  if (packagesToInstall.length === 0) {
    showToast(window.i18n ? window.i18n.t('toast_bundle_nothing_selected') : 'No applications selected to install.', 'warning');
    return;
  }

  const api = window.electronAPI || window.wingetAPI;
  if (!api || typeof api.bundlesInstallPack !== 'function') {
    showToast('Installation API unavailable.', 'error');
    return;
  }

  bundleInstallInProgress = true;
  const progressCard = document.getElementById('bundle-install-progress-card');
  const progressBar = document.getElementById('bundle-install-progress-bar');
  const percentText = document.getElementById('bundle-install-percent');
  const currentText = document.getElementById('bundle-install-current-text');
  const detailText = document.getElementById('bundle-install-detail-text');
  const statsText = document.getElementById('bundle-install-stats-text');
  const btnInstallAll = document.getElementById('btn-bundles-install-all');
  const btnHeroInstall = document.getElementById('btn-hero-install-pack');

  if (progressCard) {
    progressCard.classList.remove('hud-fade-out');
    progressCard.classList.remove('hidden');
  }
  if (progressBar) progressBar.style.width = '0%';
  if (percentText) percentText.textContent = '0%';
  const firstName = packagesToInstall[0]?.name || packagesToInstall[0]?.id || 'Starting...';
  if (currentText) currentText.textContent = firstName;
  if (detailText) detailText.textContent = T('bundles_preparing_install', { count: packagesToInstall.length });
  if (statsText) statsText.textContent = `0 / ${packagesToInstall.length}`;
  if (btnInstallAll) btnInstallAll.disabled = true;
  if (btnHeroInstall) btnHeroInstall.disabled = true;

  setStatusBar('Installing Software Pack...', T('queue_summary_completed', { done: 0, total: packagesToInstall.length }), 0, 'busy');

  // Mark only selected packages as pending
  packagesToInstall.forEach(p => p.installStatus = undefined);
  renderBundlesTable();

  showToast(window.i18n ? window.i18n.t('toast_bundle_install_started', { count: packagesToInstall.length }) : `Starting installation of ${packagesToInstall.length} selected apps...`, 'info');

  api.bundlesInstallPack(packagesToInstall);
}

function handleBundleInstallProgress(data) {
  const progressBar = document.getElementById('bundle-install-progress-bar');
  const percentText = document.getElementById('bundle-install-percent');
  const currentText = document.getElementById('bundle-install-current-text');
  const detailText = document.getElementById('bundle-install-detail-text');
  const statsText = document.getElementById('bundle-install-stats-text');

  const current = data.current ?? data.index ?? 0;
  const total = data.total || 1;
  const pkgId = data.pkgId || data.packageId;
  const pkgName = data.pkgName || data.name || pkgId;
  const pct = data.percent !== undefined ? data.percent : Math.round((current / total) * 100);

  if (progressBar) progressBar.style.width = `${pct}%`;
  if (percentText) percentText.textContent = `${pct}%`;
  if (currentText) currentText.textContent = pkgName;
  if (detailText) {
    detailText.textContent = data.message || T('bundles_installing_item_progress', { name: pkgName, current, total });
  }
  if (statsText) {
    statsText.textContent = `${current} / ${total}`;
  }

  // Update global bottom status bar with action and percentage
  setStatusBar(
    T('status_installing_pkg', { name: pkgName }),
    data.message || T('bundles_status_pkg_progress', { current, total, pct }),
    pct,
    'busy'
  );

  // Update status in package list
  const pkg = currentBundlePack.packages.find(p => p.id && p.id.toLowerCase() === (pkgId || '').toLowerCase());
  if (pkg) {
    if (data.status === 'installing' || data.status === 'downloading' || data.status === 'verifying') {
      pkg.installStatus = 'installing';
    } else if (data.status === 'success' || data.status === 'done') {
      pkg.installStatus = 'completed';
    } else if (data.status === 'failed') {
      pkg.installStatus = 'failed';
    }
  }
  renderBundlesTable();
}

function handleBundleInstallDone(result) {
  bundleInstallInProgress = false;
  const progressCard = document.getElementById('bundle-install-progress-card');
  const progressBar = document.getElementById('bundle-install-progress-bar');
  const percentText = document.getElementById('bundle-install-percent');
  const currentText = document.getElementById('bundle-install-current-text');
  const detailText = document.getElementById('bundle-install-detail-text');
  const statsText = document.getElementById('bundle-install-stats-text');
  const btnInstallAll = document.getElementById('btn-bundles-install-all');
  const btnHeroInstall = document.getElementById('btn-hero-install-pack');

  if (btnInstallAll) btnInstallAll.disabled = false;
  if (btnHeroInstall) btnHeroInstall.disabled = false;

  const total = currentBundlePack?.packages?.length || 0;
  const successCount = result.results ? result.results.filter(r => r.success).length : (result.installedCount || 0);

  // Update packages installed status immediately from results
  if (result.results && Array.isArray(result.results)) {
    result.results.forEach(outcome => {
      if (outcome.success) {
        const pId = (outcome.pkgId || '').toLowerCase();
        const pName = (outcome.pkgName || '').toLowerCase();
        const pkg = currentBundlePack?.packages?.find(p =>
          (p.id && p.id.toLowerCase() === pId) ||
          (p.name && p.name.toLowerCase() === pName)
        );
        if (pkg) {
          pkg.installStatus = 'completed';
          pkg.installed = true;
          pkg.selected = false;
        }
        if (Array.isArray(allInstalledApps)) {
          const already = allInstalledApps.some(a =>
            (a.id && a.id.toLowerCase() === pId) ||
            (a.name && a.name.toLowerCase() === pName)
          );
          if (!already) {
            allInstalledApps.push({
              id: outcome.pkgId,
              name: outcome.pkgName || outcome.pkgId,
              version: 'Latest',
              iconBase64: pkg?.iconBase64 || ''
            });
          }
        }
      }
    });
  }

  // Refresh table immediately so badges switch to Installed
  renderBundlesTable();

  const hideProgressCard = (delayMs = 600) => {
    setTimeout(async () => {
      if (progressCard) {
        progressCard.classList.add('hud-fade-out');
        setTimeout(() => {
          progressCard.classList.add('hidden');
          progressCard.classList.remove('hud-fade-out');
        }, 300);
      }
      resetStatusBar();
      renderBundlesTable();
      await handleScanInstalled();
      renderBundlesTable();
    }, delayMs);
  };

  if (result.success) {
    if (progressBar) progressBar.style.width = '100%';
    if (percentText) percentText.textContent = '100%';
    if (currentText) currentText.textContent = 'Completed';
    if (detailText) detailText.textContent = T('bundles_all_installed_detail');
    if (statsText) statsText.textContent = `${successCount} / ${total}`;

    setStatusBar('Pack installation completed', `All ${successCount} packages installed successfully`, 100, 'idle');
    showToast(window.i18n ?
      window.i18n.t('toast_bundle_install_done', { success: successCount, failed: 0 }) :
      `Batch installation completed! ${successCount} installed.`, 'success');

    hideProgressCard(600);
  } else if (result.cancelled) {
    if (detailText) detailText.textContent = 'Installation cancelled.';
    setStatusBar('Installation cancelled', 'Software pack installation stopped by user', null, 'error');
    showToast(window.i18n ? window.i18n.t('toast_bundle_install_cancelled') : 'Installation cancelled.', 'warning');
    hideProgressCard(500);
  } else {
    const failedCount = result.results ? result.results.filter(r => !r.success).length : (result.failedCount || 1);
    if (detailText) detailText.textContent = T('bundles_finished_errors_detail', { failed: failedCount });
    setStatusBar('Installation finished with errors', `${failedCount} package(s) failed`, 100, 'error');
    showToast(`Installation finished with errors: ${result.error || `${failedCount} failed`}`, 'error');
    hideProgressCard(1200);
  }
}

// ─── Live re-render of dynamic views when the language changes ─────────────────
window.addEventListener('languageChanged', () => {
  try {
    if (typeof renderPackageTable === 'function' && Array.isArray(filteredPackages)) renderPackageTable(filteredPackages);
    if (typeof renderInstalledAppsTable === 'function' && Array.isArray(filteredInstalledApps) && filteredInstalledApps.length) renderInstalledAppsTable(filteredInstalledApps);
    if (typeof renderBundlesTable === 'function') renderBundlesTable();
    if (typeof updateGlobalGpuDriverAlert === 'function') updateGlobalGpuDriverAlert();
    if (currentGpuData && typeof renderGpuInfo === 'function') renderGpuInfo(currentGpuData);
    if (queueItemsList && Array.isArray(currentQueueItems) && currentQueueItems.length) {
      queueItemsList.querySelectorAll('.badge-pending .status-badge-text').forEach(el => { el.textContent = T('queue_badge_queued'); });
      const done = queueItemsList.querySelectorAll('.item-completed').length;
      if (queueSummaryText) queueSummaryText.textContent = T('queue_summary_completed', { done, total: currentQueueItems.length });
      if (statusQueueLabel) statusQueueLabel.textContent = T('queue_status_counter', { done, total: currentQueueItems.length });
    }
    if (typeof syncRestoreSelectionUI === 'function') syncRestoreSelectionUI();
    if (!isUpdating && typeof resetStatusBar === 'function' && btnStatusQueueToggle && btnStatusQueueToggle.classList.contains('hidden')) resetStatusBar();
  } catch (_) {}
});

// ─── Activity History Log & Modal (v1.3.1) ─────────────────────────────────────
function logActivityEvent(entry) {
  try {
    if (window.electronAPI && window.electronAPI.addActivityLog) {
      window.electronAPI.addActivityLog(entry);
    }
  } catch (_) {}
}

(function initActivityHistoryModal() {
  let cachedItems = [];
  let activeFilter = 'all';

  const isEs = () => !!(window.i18n && window.i18n.currentLang === 'es');

  function formatActivityTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } catch (_) {
      return iso;
    }
  }

  function applyActivityTranslations() {
    const es = isEs();
    const menuLbl = document.getElementById('menu-activity-history-label');
    if (menuLbl) menuLbl.textContent = es ? 'Historial de Actividad' : 'Activity History';

    const title = document.getElementById('activity-modal-title');
    if (title) title.textContent = es ? 'Historial de Actividad' : 'Activity History';

    const sub = document.getElementById('activity-modal-sub');
    if (sub) sub.textContent = es
      ? 'Actualizaciones, limpiezas, desinstalaciones y puntos de restauración recientes.'
      : 'Recent updates, cleanups, uninstalls, and restore points.';

    const btnClear = document.getElementById('btn-activity-clear');
    if (btnClear) btnClear.textContent = es ? 'Limpiar Historial' : 'Clear History';

    const btnCopy = document.getElementById('btn-activity-copy');
    if (btnCopy) btnCopy.textContent = es ? 'Copiar Log' : 'Copy Log';

    const filterMap = es
      ? { all: 'Todo', update: 'Actualizaciones', cleaner: 'Limpiador', restore: 'Restauración', uninstall: 'Desinstalador' }
      : { all: 'All', update: 'Updates', cleaner: 'Cleaner', restore: 'Restore', uninstall: 'Uninstaller' };

    document.querySelectorAll('#activity-filter-row .activity-filter-pill').forEach(btn => {
      const key = btn.dataset.filter;
      if (filterMap[key]) btn.textContent = filterMap[key];
    });
  }

  function renderActivityList() {
    const listEl = document.getElementById('activity-history-list');
    if (!listEl) return;
    const es = isEs();

    const filtered = activeFilter === 'all'
      ? cachedItems
      : cachedItems.filter(item => item.action === activeFilter);

    if (!filtered.length) {
      listEl.innerHTML = `<div class="gh-watched-empty">${es ? 'Todavía no hay actividad registrada.' : 'No activity recorded yet.'}</div>`;
      return;
    }

    const badgeLabels = es
      ? { update: 'Actualización', cleaner: 'Limpiador', restore: 'Restauración', uninstall: 'Desinstalador', install: 'Instalación' }
      : { update: 'Update', cleaner: 'Cleaner', restore: 'Restore', uninstall: 'Uninstall', install: 'Install' };

    const statusLabels = es
      ? { success: 'OK', error: 'Error', warning: 'Aviso' }
      : { success: 'Done', error: 'Error', warning: 'Warn' };

    listEl.innerHTML = filtered.map(item => {
      const act = item.action || 'update';
      const st = item.status || 'success';
      return `
        <div class="activity-row">
          <div class="activity-row-main">
            <div class="activity-row-top">
              <span class="activity-badge act-${escapeHtml(act)}">${escapeHtml(badgeLabels[act] || act)}</span>
              <span class="activity-target" title="${escapeHtml(item.target)}">${escapeHtml(item.target)}</span>
            </div>
            ${item.details ? `<div class="activity-details" title="${escapeHtml(item.details)}">${escapeHtml(item.details)}</div>` : ''}
          </div>
          <div class="activity-row-right">
            <span class="activity-status-pill is-${escapeHtml(st)}">${escapeHtml(statusLabels[st] || st)}</span>
            <span class="activity-time">${escapeHtml(formatActivityTime(item.timestamp))}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  async function openActivityModal() {
    const modal = document.getElementById('modal-activity-history');
    if (!modal) return;
    const dropdown = document.getElementById('titlebar-dropdown-menu');
    if (dropdown) dropdown.classList.add('hidden');

    applyActivityTranslations();
    modal.classList.remove('hidden');

    try {
      const res = await window.electronAPI.getActivityHistory();
      cachedItems = (res && Array.isArray(res.items)) ? res.items : [];
    } catch (_) {
      cachedItems = [];
    }
    renderActivityList();
  }

  function closeActivityModal() {
    const modal = document.getElementById('modal-activity-history');
    if (modal) modal.classList.add('hidden');
  }

  function bind() {
    applyActivityTranslations();

    const menuBtn = document.getElementById('menu-activity-history');
    if (menuBtn) menuBtn.addEventListener('click', openActivityModal);

    const closeBtn = document.getElementById('btn-close-activity-modal');
    if (closeBtn) closeBtn.addEventListener('click', closeActivityModal);

    const modal = document.getElementById('modal-activity-history');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeActivityModal();
      });
    }

    document.querySelectorAll('#activity-filter-row .activity-filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter || 'all';
        document.querySelectorAll('#activity-filter-row .activity-filter-pill').forEach(b => b.classList.toggle('active', b === btn));
        renderActivityList();
      });
    });

    const btnCopy = document.getElementById('btn-activity-copy');
    if (btnCopy) {
      btnCopy.addEventListener('click', async () => {
        const filtered = activeFilter === 'all' ? cachedItems : cachedItems.filter(i => i.action === activeFilter);
        const text = filtered.map(i => `[${i.timestamp}] [${(i.action || '').toUpperCase()}] [${(i.status || '').toUpperCase()}] ${i.target}${i.details ? ' — ' + i.details : ''}`).join('\n');
        try {
          await navigator.clipboard.writeText(text || 'No activity recorded.');
          showToast(isEs() ? 'Log copiado al portapapeles.' : 'Activity log copied to clipboard.', 'success');
        } catch (_) {
          showToast(isEs() ? 'No se pudo copiar el log.' : 'Could not copy log.', 'error');
        }
      });
    }

    const btnClear = document.getElementById('btn-activity-clear');
    if (btnClear) {
      btnClear.addEventListener('click', async () => {
        if (!cachedItems.length) return;
        try {
          await window.electronAPI.clearActivityHistory();
          cachedItems = [];
          renderActivityList();
          showToast(isEs() ? 'Historial limpiado.' : 'Activity history cleared.', 'info');
        } catch (_) {}
      });
    }

    window.addEventListener('languageChanged', () => {
      applyActivityTranslations();
      const m = document.getElementById('modal-activity-history');
      if (m && !m.classList.contains('hidden')) renderActivityList();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();

// ─── Per-App DirectX GPU Preferences Module (v1.3.2) ─────────────────────────
(function initGpuAppPreferencesModule() {
  let gpuPrefItems = [];
  let selectedApp = null;
  let powerPlans = [];
  let loadedOnce = false;

  const isEs = () => !!(window.i18n && window.i18n.currentLang === 'es');

  function applyTranslations() {
    const es = isEs();
    const toggleLbl = document.getElementById('gpu-app-prefs-toggle-label');
    const titleEl = document.getElementById('gpu-prefs-title');
    const descEl = document.getElementById('gpu-prefs-desc');
    const addLbl = document.getElementById('btn-gpu-prefs-add-label');
    const autoT = document.getElementById('gpu-choice-auto-title');
    const autoS = document.getElementById('gpu-choice-auto-sub');
    const dgpuT = document.getElementById('gpu-choice-dgpu-title');
    const dgpuS = document.getElementById('gpu-choice-dgpu-sub');
    const igpuT = document.getElementById('gpu-choice-igpu-title');
    const igpuS = document.getElementById('gpu-choice-igpu-sub');
    const planToggleLbl = document.getElementById('gpu-pref-plan-toggle-label');

    const baseToggle = es
      ? 'Preferencias de GPU por aplicación (Automático / Dedicada / Integrada)'
      : 'Per-app GPU preferences (Automatic / Dedicated / Integrated)';
    if (toggleLbl) {
      toggleLbl.textContent = gpuPrefItems.length > 0 ? `${baseToggle} (${gpuPrefItems.length})` : baseToggle;
    }
    if (titleEl) titleEl.textContent = es ? 'Preferencia de Gráfica por Aplicación' : 'Per-App Graphics Preference';
    if (descEl) {
      descEl.textContent = es
        ? 'Elige una aplicación (.exe) y selecciona si debe usar Automático, GPU Dedicada o GPU Integrada.'
        : 'Choose an application (.exe) and assign it to Automatic, Dedicated GPU, or Integrated GPU.';
    }
    if (addLbl) addLbl.textContent = es ? 'Elegir aplicación (.exe)' : 'Choose Application (.exe)';
    if (autoT) autoT.textContent = es ? 'Automático' : 'Automatic';
    if (autoS) autoS.textContent = es ? 'Windows decide' : 'Windows decides';
    if (dgpuT) dgpuT.textContent = es ? 'GPU Dedicada' : 'Dedicated GPU';
    if (dgpuS) dgpuS.textContent = es ? 'Alto rendimiento' : 'High performance';
    if (igpuT) igpuT.textContent = es ? 'GPU Integrada' : 'Integrated GPU';
    if (igpuS) igpuS.textContent = es ? 'Ahorro de energía' : 'Power saving';
    if (planToggleLbl) {
      planToggleLbl.textContent = es
        ? 'Opcional: Plan de rendimiento (Plan de energía de Windows)'
        : 'Optional: App Performance Plan (Windows Power Plan)';
    }
  }

  function renderSelectedPanel() {
    const panel = document.getElementById('gpu-pref-selected-panel');
    const iconWrap = document.getElementById('gpu-pref-selected-icon');
    const nameEl = document.getElementById('gpu-pref-selected-name');
    const pathEl = document.getElementById('gpu-pref-selected-path');
    if (!panel) return;

    if (!selectedApp) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');

    if (iconWrap) {
      iconWrap.innerHTML = selectedApp.iconBase64
        ? `<img src="${selectedApp.iconBase64}" class="app-icon-img" alt="" />`
        : `<div class="app-icon-badge">${escapeHtml((selectedApp.name || '?').slice(0, 2).toUpperCase())}</div>`;
    }
    if (nameEl) nameEl.textContent = selectedApp.name || '';
    if (pathEl) pathEl.textContent = selectedApp.exePath || '';

    document.querySelectorAll('#gpu-pref-mode-buttons .gpu-pref-choice-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.mode === selectedApp.mode);
    });
  }

  function renderPowerPlans() {
    const wrap = document.getElementById('gpu-pref-plan-buttons');
    if (!wrap) return;
    wrap.innerHTML = '';
    const es = isEs();
    if (!powerPlans.length) {
      wrap.innerHTML = `<span style="font-size:11px;color:#6b7280;">${escapeHtml(es ? 'No se detectaron planes de energía.' : 'No power plans detected.')}</span>`;
      return;
    }
    powerPlans.forEach(plan => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `gpu-pref-plan-btn ${plan.active ? 'active' : ''}`;
      btn.textContent = plan.name;
      btn.addEventListener('click', async () => {
        if (plan.active) return;
        const res = await window.electronAPI.setPowerPlan(plan.guid);
        if (res && res.success) {
          powerPlans.forEach(p => { p.active = p.guid === plan.guid; });
          renderPowerPlans();
          showToast(
            isEs() ? `Plan de rendimiento cambiado a: ${plan.name}` : `Power plan switched to: ${plan.name}`,
            'success'
          );
        } else {
          showToast(res?.error || 'Could not switch power plan.', 'error');
        }
      });
      wrap.appendChild(btn);
    });
  }

  async function applyModeForApp(appObj, mode) {
    if (!appObj || !appObj.exePath) return;
    const res = await window.electronAPI.setGpuAppPreference({ exePath: appObj.exePath, mode });
    if (res && res.success) {
      appObj.mode = mode;
      const existing = gpuPrefItems.find(x => x.exePath.toLowerCase() === appObj.exePath.toLowerCase());
      if (existing) {
        existing.mode = mode;
      } else {
        gpuPrefItems.unshift({ ...appObj });
      }
      renderSelectedPanel();
      renderList();
      showToast(
        isEs()
          ? `${appObj.name}: ${mode === 'high' ? 'GPU Dedicada' : (mode === 'power' ? 'GPU Integrada' : 'Automático')}`
          : `${appObj.name}: set to ${mode === 'high' ? 'Dedicated GPU' : (mode === 'power' ? 'Integrated GPU' : 'Automatic')}`,
        'success'
      );
    } else {
      showToast(res?.error || 'Failed to update GPU preference.', 'error');
    }
  }

  function renderList() {
    const listEl = document.getElementById('gpu-prefs-list');
    if (!listEl) return;
    applyTranslations();
    const es = isEs();

    if (!gpuPrefItems.length) {
      listEl.innerHTML = `<div class="gpu-prefs-empty">${escapeHtml(
        es
          ? 'No hay aplicaciones configuradas todavía. Pulsa "Elegir aplicación (.exe)" para asignar Automático, GPU Dedicada o GPU Integrada.'
          : 'No configured applications yet. Click "Choose Application (.exe)" to assign Automatic, Dedicated GPU, or Integrated GPU.'
      )}</div>`;
      return;
    }

    const lblDef = es ? 'Automático' : 'Automatic';
    const lblPower = es ? 'Integrada' : 'Integrated';
    const lblHigh = es ? 'Dedicada' : 'Dedicated';

    listEl.innerHTML = '';
    gpuPrefItems.forEach(item => {
      const row = document.createElement('div');
      row.className = 'gpu-pref-row clickable';
      const iconHtml = item.iconBase64
        ? `<img src="${item.iconBase64}" class="app-icon-img" alt="" />`
        : `<div class="app-icon-badge">${escapeHtml((item.name || '?').slice(0, 2).toUpperCase())}</div>`;

      row.innerHTML = `
        <div class="gpu-pref-left">
          ${iconHtml}
          <div class="gpu-pref-info">
            <div class="gpu-pref-name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
            <div class="gpu-pref-path" title="${escapeHtml(item.exePath)}">${escapeHtml(item.exePath)}</div>
          </div>
        </div>
        <div class="gpu-pref-controls">
          <div class="gpu-pref-segmented" role="group">
            <button type="button" class="gpu-pref-seg-btn ${item.mode === 'default' ? 'active' : ''}" data-mode="default">${escapeHtml(lblDef)}</button>
            <button type="button" class="gpu-pref-seg-btn ${item.mode === 'high' ? 'active' : ''}" data-mode="high">${escapeHtml(lblHigh)}</button>
            <button type="button" class="gpu-pref-seg-btn ${item.mode === 'power' ? 'active' : ''}" data-mode="power">${escapeHtml(lblPower)}</button>
          </div>
          <button type="button" class="gpu-pref-del" title="${escapeHtml(es ? 'Eliminar preferencia' : 'Remove preference')}" aria-label="Remove">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      `;

      row.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        selectedApp = { ...item };
        renderSelectedPanel();
      });

      row.querySelectorAll('.gpu-pref-seg-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
          const mode = btn.dataset.mode;
          if (!mode || mode === item.mode) return;
          if (selectedApp && selectedApp.exePath.toLowerCase() === item.exePath.toLowerCase()) {
            selectedApp.mode = mode;
          }
          await applyModeForApp(item, mode);
        });
      });

      const delBtn = row.querySelector('.gpu-pref-del');
      if (delBtn) {
        delBtn.addEventListener('click', async () => {
          const res = await window.electronAPI.setGpuAppPreference({ exePath: item.exePath, mode: 'remove' });
          if (res && res.success) {
            gpuPrefItems = gpuPrefItems.filter(x => x.exePath !== item.exePath);
            if (selectedApp && selectedApp.exePath.toLowerCase() === item.exePath.toLowerCase()) {
              selectedApp = null;
              renderSelectedPanel();
            }
            renderList();
            showToast(isEs() ? `Preferencia eliminada para ${item.name}.` : `Removed GPU preference for ${item.name}.`, 'info');
          }
        });
      }

      listEl.appendChild(row);
    });
  }

  async function loadPreferences() {
    try {
      const res = await window.electronAPI.listGpuAppPreferences();
      if (res && res.success) {
        gpuPrefItems = Array.isArray(res.items) ? res.items : [];
        loadedOnce = true;
        renderList();
      }
    } catch (_) {}
  }

  async function loadPowerPlans() {
    try {
      const res = await window.electronAPI.listPowerPlans();
      if (res && res.success) {
        powerPlans = Array.isArray(res.plans) ? res.plans : [];
        renderPowerPlans();
      }
    } catch (_) {}
  }

  function bind() {
    applyTranslations();
    const btnToggle = document.getElementById('btn-toggle-gpu-app-prefs');
    const container = document.getElementById('gpu-app-prefs-container');
    const btnAdd = document.getElementById('btn-gpu-prefs-add');
    const btnClearSel = document.getElementById('btn-gpu-pref-clear-sel');
    const btnPlanToggle = document.getElementById('btn-toggle-gpu-power-plan');
    const planBody = document.getElementById('gpu-pref-plan-body');

    if (btnToggle && container) {
      btnToggle.addEventListener('click', () => {
        const expanded = btnToggle.getAttribute('aria-expanded') === 'true';
        btnToggle.setAttribute('aria-expanded', String(!expanded));
        container.classList.toggle('hidden', expanded);
        if (!expanded && !loadedOnce) {
          loadPreferences();
        }
      });
    }

    if (btnAdd) {
      btnAdd.addEventListener('click', async () => {
        const pick = await window.electronAPI.pickGpuAppExe();
        if (!pick || pick.canceled || !pick.exePath) return;
        const existing = gpuPrefItems.find(x => x.exePath.toLowerCase() === pick.exePath.toLowerCase());
        selectedApp = existing
          ? { ...existing }
          : { exePath: pick.exePath, name: pick.name || 'App', iconBase64: pick.iconBase64 || '', mode: '' };
        renderSelectedPanel();
      });
    }

    if (btnClearSel) {
      btnClearSel.addEventListener('click', () => {
        selectedApp = null;
        renderSelectedPanel();
      });
    }

    document.querySelectorAll('#gpu-pref-mode-buttons .gpu-pref-choice-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!selectedApp) return;
        const mode = btn.dataset.mode;
        await applyModeForApp(selectedApp, mode);
      });
    });

    if (btnPlanToggle && planBody) {
      btnPlanToggle.addEventListener('click', () => {
        const expanded = btnPlanToggle.getAttribute('aria-expanded') === 'true';
        btnPlanToggle.setAttribute('aria-expanded', String(!expanded));
        planBody.classList.toggle('hidden', expanded);
        if (!expanded && !powerPlans.length) {
          loadPowerPlans();
        }
      });
    }

    window.addEventListener('languageChanged', () => {
      applyTranslations();
      if (selectedApp) renderSelectedPanel();
      if (loadedOnce) renderList();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();

// ─── Wingetix Profile Backup & Restore (v1.3.1) ────────────────────────────────
(function initProfileBackupMenu() {
  const isEs = () => !!(window.i18n && window.i18n.currentLang === 'es');

  const syncLabels = () => {
    const expLbl = document.getElementById('menu-export-profile-label');
    const impLbl = document.getElementById('menu-import-profile-label');
    if (expLbl) expLbl.textContent = isEs() ? 'Exportar Perfil (.json)' : 'Export Profile Backup';
    if (impLbl) impLbl.textContent = isEs() ? 'Importar Perfil (.json)' : 'Import Profile Backup';
  };

  function bind() {
    syncLabels();
    const btnExport = document.getElementById('menu-export-profile');
    const btnImport = document.getElementById('menu-import-profile');

    if (btnExport) {
      btnExport.addEventListener('click', async () => {
        const dropdown = document.getElementById('titlebar-dropdown-menu');
        if (dropdown) dropdown.classList.add('hidden');
        try {
          const prefs = {
            updateRestorePoint: localStorage.getItem('wingetix_update_restore_point') === 'true',
            lang: window.i18n?.currentLang || 'en'
          };
          const res = await window.electronAPI.exportWingetixProfile(prefs);
          if (res?.canceled) return;
          if (res?.success) {
            showToast(isEs() ? 'Perfil de Wingetix exportado con éxito.' : 'Wingetix profile backup exported successfully.', 'success');
          } else {
            showToast(res?.error || 'Export failed.', 'error');
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    if (btnImport) {
      btnImport.addEventListener('click', async () => {
        const dropdown = document.getElementById('titlebar-dropdown-menu');
        if (dropdown) dropdown.classList.add('hidden');
        try {
          const res = await window.electronAPI.importWingetixProfile();
          if (res?.canceled) return;
          if (res?.success) {
            const prefs = res.rendererPrefs || {};
            if (typeof prefs.updateRestorePoint === 'boolean') {
              localStorage.setItem('wingetix_update_restore_point', prefs.updateRestorePoint ? 'true' : 'false');
              const chk = document.getElementById('chk-update-restore-point');
              if (chk) chk.checked = prefs.updateRestorePoint;
            }
            if (prefs.lang && window.i18n?.setLanguage) {
              window.i18n.setLanguage(prefs.lang);
            }
            showToast(
              isEs()
                ? 'Perfil restaurado. Recargando ajustes...'
                : 'Profile restored. Reloading settings...',
              'success'
            );
            setTimeout(() => window.location.reload(), 900);
          } else {
            showToast(res?.error || 'Import failed.', 'error');
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    window.addEventListener('languageChanged', syncLabels);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();

// ─── PC Optimizations Module (v1.3.2) ───────────────────────────────────────
(function initPcOptimizationsModule() {
  const isEs = () => !!(window.i18n && window.i18n.currentLang === 'es');

  const TWEAKS_CATALOG = [
    // Gaming & GPU
    {
      id: 'game_mode', cat: 'gaming', rec: true, admin: false,
      en: { name: 'Windows Game Mode', desc: 'Prioritizes game processes and pauses background Windows Update restarts while playing.' },
      es: { name: 'Modo de Juego de Windows', desc: 'Prioriza los procesos de juegos y pausa reinicios de Windows Update mientras juegas.' }
    },
    {
      id: 'hags', cat: 'gaming', rec: true, admin: true,
      en: { name: 'Hardware-Accelerated GPU Scheduling (HAGS)', desc: 'Lets your GPU manage its own video memory scheduling to reduce latency (requires reboot).' },
      es: { name: 'Programación de GPU acelerada por hardware (HAGS)', desc: 'Permite a tu GPU gestionar su propia cola de memoria para reducir latencia (requiere reiniciar).' }
    },
    {
      id: 'mmcss_games', cat: 'gaming', rec: true, admin: true,
      en: { name: 'High Gaming Priority (MMCSS)', desc: 'Sets GPU Priority=8 and High CPU Scheduling Category for Windows multimedia game tasks.' },
      es: { name: 'Prioridad Alta para Juegos (MMCSS)', desc: 'Asigna GPU Priority=8 y prioridad alta de CPU en las tareas multimedia de juegos.' }
    },
    {
      id: 'ultimate_power', cat: 'gaming', rec: false, admin: true,
      en: { name: 'Ultimate Performance Power Plan', desc: 'Unlocks and activates Windows hidden Ultimate Performance power scheme to avoid CPU sleep micro-stutters.' },
      es: { name: 'Plan de Energía Máximo Rendimiento', desc: 'Activa el plan oculto Máximo Rendimiento de Windows para evitar micro-tirones de CPU.' }
    },

    // Privacy & Zero-Bloat
    {
      id: 'telemetry', cat: 'privacy', rec: true, admin: true,
      en: { name: 'Disable Windows Telemetry (DiagTrack)', desc: 'Sets AllowTelemetry=0 and disables the Connected User Experiences & Telemetry service.' },
      es: { name: 'Desactivar Telemetría de Windows (DiagTrack)', desc: 'Configura AllowTelemetry=0 y deshabilita el servicio de telemetría diagnóstica.' }
    },
    {
      id: 'windows_ads', cat: 'privacy', rec: true, admin: false,
      en: { name: 'Disable Start Menu & Lock Screen Ads', desc: 'Stops Windows from showing promoted app suggestions, tips, and lock-screen recommendations.' },
      es: { name: 'Quitar Anuncios del Menú Inicio y Bloqueo', desc: 'Elimina sugerencias de apps promocionadas, consejos y publicidad en Inicio y pantalla de bloqueo.' }
    },
    {
      id: 'activity_history', cat: 'privacy', rec: true, admin: true,
      en: { name: 'Disable Advertising ID & Activity History', desc: 'Prevents cross-app ad tracking ID and stops publishing user activity history to Microsoft.' },
      es: { name: 'Desactivar ID de Publicidad e Historial', desc: 'Desactiva el identificador de publicidad entre apps y el envío del historial de actividad.' }
    },
    {
      id: 'bg_apps_global', cat: 'privacy', rec: false, admin: false,
      en: { name: 'Disable Background UWP Apps', desc: 'Prevents Microsoft Store apps from running silently in the background when closed.' },
      es: { name: 'Desactivar Apps en Segundo Plano (Store)', desc: 'Impide que las aplicaciones de Microsoft Store sigan ejecutándose ocultas al cerrarlas.' }
    },

    // System & Storage
    {
      id: 'hibernation', cat: 'system', rec: false, admin: true,
      en: { name: 'Disable Hibernation (Free SSD Space)', desc: 'Removes hiberfil.sys to free several GBs of SSD storage (recommended on desktop PCs).' },
      es: { name: 'Desactivar Hibernación (Liberar GB en SSD)', desc: 'Elimina hiberfil.sys para liberar varios GB de espacio en disco (ideal en PC de sobremesa).' }
    },
    {
      id: 'mouse_accel', cat: 'system', rec: true, admin: false,
      en: { name: 'Disable Mouse Acceleration (Raw 1:1)', desc: 'Turns off "Enhance pointer precision" in Windows for consistent 1:1 aim in FPS games.' },
      es: { name: 'Desactivar Aceleración del Ratón (1:1)', desc: 'Desactiva "Mejorar la precisión del puntero" para tener puntería 1:1 real en juegos.' }
    },
    {
      id: 'fast_startup', cat: 'system', rec: false, admin: true,
      en: { name: 'Disable Windows Fast Startup', desc: 'Forces clean kernel shutdowns instead of hybrid sleep, preventing driver and update glitches.' },
      es: { name: 'Desactivar Inicio Rápido (Fast Startup)', desc: 'Asegura apagados limpios del kernel evitando fallos de drivers y sesiones sucias.' }
    },
    {
      id: 'ui_response', cat: 'system', rec: true, admin: false,
      en: { name: 'Snappier Menus & Faster App Shutdown', desc: 'Reduces MenuShowDelay to 50ms and speeds up closing unresponsive apps.' },
      es: { name: 'Menús Rápidos y Cierre Ágil de Apps', desc: 'Reduce el retardo de menús a 50ms y acelera el cierre de programas que no responden.' }
    },

    // Network & Services
    {
      id: 'network_throttling', cat: 'network', rec: true, admin: true,
      en: { name: 'Disable Network Throttling', desc: 'Sets NetworkThrottlingIndex to unlimited so background audio/video never caps network throughput.' },
      es: { name: 'Desactivar Limitación de Red (Throttling)', desc: 'Evita que Windows limite el ancho de banda de red mientras reproduces audio o vídeo.' }
    },
    {
      id: 'nagle', cat: 'network', rec: false, admin: true,
      en: { name: "Disable Nagle's Algorithm (TCPNoDelay)", desc: 'Sends small TCP game packets immediately without buffering to lower micro-latency.' },
      es: { name: 'Desactivar Algoritmo de Nagle (TCPNoDelay)', desc: 'Envía paquetes pequeños al instante sin esperar búfer para reducir latencia en juegos.' }
    },
    {
      id: 'safe_services', cat: 'network', rec: true, admin: true,
      en: { name: 'Disable Safe Unnecessary Services', desc: 'Disables Fax, RetailDemo, and Downloaded Maps Manager (MapsBroker) without affecting Windows.' },
      es: { name: 'Desactivar Servicios Innecesarios Seguros', desc: 'Deshabilita Fax, RetailDemo y Administrador de Mapas (MapsBroker) sin riesgo para el sistema.' }
    },

    // Windows Personalization
    {
      id: 'win11_context_menu', cat: 'personalization', rec: false, admin: false,
      en: { name: 'Classic Full Context Menu (Windows 11)', desc: 'Shows the full right-click menu immediately without clicking "Show more options" (reopen Explorer to apply).' },
      es: { name: 'Menú Contextual Clásico (Windows 11)', desc: 'Muestra todas las opciones al hacer clic derecho sin pulsar "Mostrar más opciones" (requiere reiniciar Explorador).' }
    },
    {
      id: 'show_file_ext', cat: 'personalization', rec: true, admin: false,
      en: { name: 'Show File Extensions in Explorer', desc: 'Displays real file extensions (.exe, .zip, .ps1) in File Explorer for clarity and security.' },
      es: { name: 'Mostrar Extensiones de Archivo', desc: 'Muestra siempre las extensiones reales (.exe, .zip, .ps1) en el Explorador de Windows.' }
    },
    {
      id: 'disable_bing_search', cat: 'personalization', rec: true, admin: false,
      en: { name: 'Disable Bing Web Results in Start Search', desc: 'Makes Windows Start/Taskbar search faster and cleaner by searching only your local apps and files.' },
      es: { name: 'Quitar Búsqueda Web de Bing en Inicio', desc: 'Acelera el buscador del menú Inicio mostrando solo tus apps y archivos locales sin resultados de Bing.' }
    },
    {
      id: 'disable_transparency', cat: 'personalization', rec: false, admin: false,
      en: { name: 'Disable Window Transparency Effects', desc: 'Turns off Acrylic/Mica blur on Taskbar & Start for crisper UI responsiveness and lower idle GPU usage.' },
      es: { name: 'Desactivar Transparencias de Windows', desc: 'Quita los efectos de desenfoque Acrylic/Mica para ganar fluidez visual y reducir carga en GPU.' }
    }
  ];

  let tweakStates = {};
  let tweakIsAdmin = false;
  let activeCat = 'all';
  let searchQuery = '';
  let loadedOnce = false;
  let busyIds = new Set();

  function applyTranslations() {
    const es = isEs();
    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    setText('nav-tweaks-label', es ? 'Optimizaciones' : 'PC Optimizations');
    setText('stat-tweaks-active-lbl', es ? 'Activas' : 'Optimized');
    setText('stat-tweaks-total-lbl', es ? 'Disponibles' : 'Available');
    setText('btn-tweaks-refresh-lbl', es ? 'Comprobar estado' : 'Check Status');
    setText('btn-tweaks-apply-rec-lbl', es ? 'Aplicar recomendadas' : 'Apply Recommended');
    setText('btn-tweaks-restore-all-lbl', es ? 'Restaurar valores' : 'Restore Defaults');
    setText('btn-tweaks-create-restore-lbl', es ? 'Crear punto de restauración' : 'Create Restore Point');
    setText('tweaks-cat-all', es ? 'Todas' : 'All');
    setText('tweaks-cat-gaming', es ? 'Gaming y GPU' : 'Gaming & GPU');
    setText('tweaks-cat-privacy', es ? 'Privacidad' : 'Privacy');
    setText('tweaks-cat-system', es ? 'Sistema y Disco' : 'System & Storage');
    setText('tweaks-cat-network', es ? 'Red y Servicios' : 'Network & Services');
    setText('tweaks-cat-personalization', es ? 'Personalización' : 'Personalization');
    setText('tweaks-banner-title', es ? 'Optimizaciones de Windows' : 'Windows PC Optimizations');
    setText(
      'tweaks-banner-desc',
      es
        ? 'Ajustes seguros y 100% reversibles para latencia en juegos, privacidad, disco y fluidez del sistema. Puedes revertir cualquiera en 1 clic.'
        : 'Safe, reversible system tweaks for gaming latency, privacy, storage, and responsiveness. Every change can be reverted in 1 click.'
    );

    const searchInput = document.getElementById('search-tweaks-input');
    if (searchInput) {
      searchInput.placeholder = es ? 'Buscar optimizaciones... (Ctrl+F)' : 'Search optimizations... (Ctrl+F)';
    }

    const adminHint = document.getElementById('tweaks-admin-hint');
    if (adminHint) {
      if (!tweakIsAdmin && loadedOnce) {
        adminHint.textContent = es
          ? 'Modo usuario: algunos ajustes requieren Ejecutar como Administrador'
          : 'Standard mode: some tweaks require Run as Admin';
        adminHint.classList.remove('hidden');
      } else {
        adminHint.classList.add('hidden');
      }
    }
  }

  function renderTweaks() {
    applyTranslations();
    const container = document.getElementById('tweaks-list-container');
    if (!container) return;

    const es = isEs();
    const activeCount = TWEAKS_CATALOG.filter(t => !!tweakStates[t.id]).length;
    const activeEl = document.getElementById('stat-tweaks-active');
    const totalEl = document.getElementById('stat-tweaks-total');
    if (activeEl) activeEl.textContent = loadedOnce ? String(activeCount) : '—';
    if (totalEl) totalEl.textContent = String(TWEAKS_CATALOG.length);

    const q = searchQuery.trim().toLowerCase();
    const filtered = TWEAKS_CATALOG.filter(t => {
      if (activeCat !== 'all' && t.cat !== activeCat) return false;
      if (!q) return true;
      const meta = es ? t.es : t.en;
      return meta.name.toLowerCase().includes(q) || meta.desc.toLowerCase().includes(q);
    });

    if (!filtered.length) {
      container.innerHTML = `<div class="gpu-prefs-empty">${escapeHtml(es ? 'No se encontraron optimizaciones con ese filtro.' : 'No optimizations match your search.')}</div>`;
      return;
    }

    const catOrder = ['gaming', 'privacy', 'system', 'network', 'personalization'];
    const catLabels = {
      gaming: es ? 'Rendimiento y Gaming' : 'Gaming & Performance',
      privacy: es ? 'Privacidad y Zero-Bloat' : 'Privacy & Zero-Bloat',
      system: es ? 'Sistema y Almacenamiento' : 'System & Storage',
      network: es ? 'Red y Servicios Seguros' : 'Network & Safe Services',
      personalization: es ? 'Personalización de Windows' : 'Windows Personalization'
    };

    container.innerHTML = '';
    catOrder.forEach(cat => {
      const items = filtered.filter(t => t.cat === cat);
      if (!items.length) return;

      const group = document.createElement('div');
      group.className = 'tweaks-group-block';
      group.innerHTML = `<div class="tweaks-group-title">${escapeHtml(catLabels[cat])}</div>`;

      const grid = document.createElement('div');
      grid.className = 'tweaks-grid';

      items.forEach(t => {
        const meta = es ? t.es : t.en;
        const isOn = !!tweakStates[t.id];
        const isBusy = busyIds.has(t.id);

        const card = document.createElement('div');
        card.className = `tweak-card ${isOn ? 'active' : ''}`;
        card.innerHTML = `
          <div class="tweak-card-info">
            <div class="tweak-card-top">
              <span class="tweak-card-name">${escapeHtml(meta.name)}</span>
              ${t.rec ? `<span class="tweak-tag rec">${escapeHtml(es ? 'Recomendada' : 'Recommended')}</span>` : ''}
              ${t.admin ? `<span class="tweak-tag admin">Admin</span>` : ''}
            </div>
            <div class="tweak-card-desc">${escapeHtml(meta.desc)}</div>
          </div>
          <div class="tweak-card-actions">
            <button type="button" class="tweak-toggle-btn ${isOn ? 'on' : ''}" ${isBusy ? 'disabled' : ''}>
              ${escapeHtml(isBusy ? (es ? 'Aplicando...' : 'Applying...') : (isOn ? (es ? 'Activada' : 'Optimized') : (es ? 'Aplicar' : 'Optimize')))}
            </button>
          </div>
        `;

        const btn = card.querySelector('.tweak-toggle-btn');
        if (btn) {
          btn.addEventListener('click', () => handleApplyTweaks([t.id], !isOn));
        }
        grid.appendChild(card);
      });

      group.appendChild(grid);
      container.appendChild(group);
    });
  }

  async function handleApplyTweaks(ids, enable) {
    const es = isEs();
    ids.forEach(id => busyIds.add(id));
    renderTweaks();
    try {
      const res = await window.electronAPI.applyPcTweak({ ids, enable });
      if (res && res.needsElevation) {
        showToast(
          es
            ? 'Este ajuste requiere permisos de Administrador. Pulsa "Run as Admin" arriba.'
            : 'This optimization requires Administrator privileges. Click "Run as Admin" in the titlebar.',
          'warning'
        );
        const btnAdmin = document.getElementById('btn-titlebar-admin');
        if (btnAdmin) btnAdmin.classList.add('pulse');
        return;
      }
      if (res && res.success) {
        if (res.states) tweakStates = res.states;
        try {
          const saved = JSON.parse(localStorage.getItem('wingetix_applied_tweaks') || '[]');
          const set = new Set(Array.isArray(saved) ? saved : []);
          if (enable) ids.forEach(id => set.add(id));
          else ids.forEach(id => set.delete(id));
          localStorage.setItem('wingetix_applied_tweaks', JSON.stringify([...set]));
        } catch (_) {}
        showToast(
          es
            ? (enable ? 'Optimización aplicada correctamente.' : 'Valor original de Windows restaurado.')
            : (enable ? 'Optimization applied successfully.' : 'Windows default restored.'),
          'success'
        );
      } else {
        showToast(res?.error || 'Failed to apply optimization.', 'error');
      }
    } catch (err) {
      showToast(err.message || 'Error applying optimization.', 'error');
    } finally {
      ids.forEach(id => busyIds.delete(id));
      renderTweaks();
    }
  }

  async function loadTweaks() {
    try {
      const res = await window.electronAPI.scanPcTweaks();
      if (res && res.success) {
        tweakStates = res.states || {};
        tweakIsAdmin = !!res.isAdmin;
        loadedOnce = true;
        renderTweaks();
      }
    } catch (_) {}
  }

  window.__loadPcTweaks = () => {
    if (!loadedOnce) loadTweaks();
    else renderTweaks();
  };

  function bind() {
    applyTranslations();
    const searchInput = document.getElementById('search-tweaks-input');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value || '';
        renderTweaks();
      });
    }

    document.querySelectorAll('#tweaks-filter-pills .tweaks-filter-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        activeCat = pill.dataset.cat || 'all';
        document.querySelectorAll('#tweaks-filter-pills .tweaks-filter-pill').forEach(p => {
          p.classList.toggle('active', p === pill);
        });
        renderTweaks();
      });
    });

    const btnRefresh = document.getElementById('btn-tweaks-refresh');
    if (btnRefresh) btnRefresh.addEventListener('click', loadTweaks);

    const btnApplyRec = document.getElementById('btn-tweaks-apply-rec');
    if (btnApplyRec) {
      btnApplyRec.addEventListener('click', () => {
        const recIds = TWEAKS_CATALOG.filter(t => t.rec && !tweakStates[t.id]).map(t => t.id);
        if (!recIds.length) {
          showToast(isEs() ? 'Todas las optimizaciones recomendadas ya están activas.' : 'All recommended optimizations are already active.', 'info');
          return;
        }
        handleApplyTweaks(recIds, true);
      });
    }

    const btnRestoreAll = document.getElementById('btn-tweaks-restore-all');
    if (btnRestoreAll) {
      btnRestoreAll.addEventListener('click', () => {
        let appliedByWingetix = [];
        try {
          const saved = JSON.parse(localStorage.getItem('wingetix_applied_tweaks') || '[]');
          if (Array.isArray(saved)) appliedByWingetix = saved;
        } catch (_) {}
        const toRestore = TWEAKS_CATALOG
          .filter(t => !!tweakStates[t.id] && appliedByWingetix.includes(t.id))
          .map(t => t.id);
        if (!toRestore.length) {
          showToast(
            isEs()
              ? 'No hay cambios aplicados desde Wingetix que restaurar. Tus optimizaciones propias no se tocan.'
              : 'No Wingetix-applied tweaks to restore. Your own pre-existing optimizations are left untouched.',
            'info'
          );
          return;
        }
        handleApplyTweaks(toRestore, false);
      });
    }

    const btnCreateRestore = document.getElementById('btn-tweaks-create-restore');
    if (btnCreateRestore) {
      btnCreateRestore.addEventListener('click', async () => {
        const es = isEs();
        const lbl = document.getElementById('btn-tweaks-create-restore-lbl');
        btnCreateRestore.disabled = true;
        if (lbl) lbl.textContent = es ? 'Creando punto...' : 'Creating...';
        try {
          const res = await window.electronAPI.createRestorePoint('Wingetix PC Optimizations Backup');
          if (res && res.success) {
            showToast(
              es ? 'Punto de restauración creado correctamente.' : 'System restore point created successfully.',
              'success'
            );
            restoreDataLoaded = false;
          } else if (res && res.needsElevation) {
            showToast(
              es
                ? 'Crear un punto de restauración requiere permisos de Administrador (pulsa "Run as Admin" arriba).'
                : 'Creating a restore point requires Administrator privileges (click "Run as Admin" above).',
              'warning'
            );
          } else {
            showToast(res?.error || (es ? 'No se pudo crear el punto de restauración.' : 'Could not create restore point.'), 'error');
          }
        } catch (err) {
          showToast(err.message || 'Error creating restore point.', 'error');
        } finally {
          btnCreateRestore.disabled = false;
          if (lbl) lbl.textContent = isEs() ? 'Crear punto de restauración' : 'Create Restore Point';
        }
      });
    }

    window.addEventListener('languageChanged', () => {
      if (loadedOnce) renderTweaks();
      else applyTranslations();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();

// ─── Repair WinGet & Export Installed Apps to Pack (v1.3.2) ──────────────────
(function initUtilityActionsModule() {
  const isEs = () => !!(window.i18n && window.i18n.currentLang === 'es');

  function syncUtilityLabels() {
    const es = isEs();
    const repairLbl = document.getElementById('btn-cleaner-repair-winget-lbl');
    if (repairLbl && !repairLbl.dataset.busy) {
      repairLbl.textContent = es ? 'Reparar WinGet' : 'Repair WinGet';
    }
    const exportBtn = document.getElementById('btn-bundles-export-installed');
    const exportLbl = document.getElementById('btn-bundles-export-installed-lbl');
    if (exportLbl && !exportLbl.dataset.busy) {
      exportLbl.textContent = es ? 'Exportar Backup WinGet' : 'Export WinGet Backup';
    }
    if (exportBtn) {
      exportBtn.title = es
        ? 'Exporta tus apps compatibles con WinGet para reinstalarlas en 1 clic tras formatear (excluye juegos de Steam o apps sin fuente WinGet).'
        : 'Exports all WinGet-compatible installed apps so you can reinstall them in 1 click after formatting (excludes Steam games or non-WinGet apps).';
    }
  }

  function bind() {
    syncUtilityLabels();

    const btnRepair = document.getElementById('btn-cleaner-repair-winget');
    if (btnRepair) {
      btnRepair.addEventListener('click', async () => {
        const es = isEs();
        const lbl = document.getElementById('btn-cleaner-repair-winget-lbl');
        btnRepair.disabled = true;
        if (lbl) {
          lbl.dataset.busy = '1';
          lbl.textContent = es ? 'Reparando...' : 'Repairing...';
        }
        try {
          const res = await window.electronAPI.repairWinGet();
          if (res && res.success) {
            showToast(
              es ? 'WinGet reparado y fuentes actualizadas correctamente.' : 'WinGet sources reset and updated successfully.',
              'success'
            );
          } else if (res && res.needsElevation) {
            showToast(
              es ? 'Reparar WinGet requiere permisos de Administrador ("Run as Admin").' : 'Repairing WinGet requires Administrator privileges ("Run as Admin").',
              'warning'
            );
          } else {
            showToast(res?.error || (es ? 'No se pudo reparar WinGet.' : 'Could not repair WinGet.'), 'error');
          }
        } catch (err) {
          showToast(err.message || 'Error repairing WinGet.', 'error');
        } finally {
          btnRepair.disabled = false;
          if (lbl) {
            delete lbl.dataset.busy;
            lbl.textContent = isEs() ? 'Reparar WinGet' : 'Repair WinGet';
          }
        }
      });
    }

    const btnExportPack = document.getElementById('btn-bundles-export-installed');
    if (btnExportPack) {
      btnExportPack.addEventListener('click', async () => {
        const es = isEs();
        const lbl = document.getElementById('btn-bundles-export-installed-lbl');
        btnExportPack.disabled = true;
        if (lbl) {
          lbl.dataset.busy = '1';
          lbl.textContent = es ? 'Exportando...' : 'Exporting...';
        }
        try {
          const res = await window.electronAPI.exportInstalledToPack();
          if (res && res.success && Array.isArray(res.packages) && res.packages.length > 0) {
            exportedWingetIds = new Set(res.packages.map(p => String(p.id || '').trim().toLowerCase()).filter(Boolean));
            const packName = es ? 'Copia de mi PC' : 'My PC Apps Backup';
            const mapped = res.packages.map(p => {
              const idParts = String(p.id || '').split('.');
              const fallbackName = p.name || (idParts.length > 1 ? idParts.slice(1).join(' ') : p.id);
              const match = typeof findInstalledApp === 'function' ? findInstalledApp({ id: p.id, name: fallbackName }) : null;
              return {
                id: p.id,
                name: p.name || match?.name || fallbackName,
                publisher: match?.publisher || (idParts.length > 1 ? idParts[0] : 'Microsoft Store'),
                source: p.source || 'winget',
                iconBase64: match?.iconBase64 || ''
              };
            });
            currentBundlePack = {
              name: packName,
              packages: mapped
            };
            const nameInput = document.getElementById('bundle-pack-name');
            if (nameInput) nameInput.value = packName;
            if (typeof renderBundlesTable === 'function') renderBundlesTable();
            showToast(
              es
                ? `${mapped.length} apps compatibles con WinGet exportadas (las de fuera de WinGet, como Steam, se omiten).`
                : `Exported ${mapped.length} WinGet-compatible apps (non-WinGet apps like Steam are excluded).`,
              'success'
            );
            if (typeof handleBundlesSavePack === 'function') {
              await handleBundlesSavePack();
            }
          } else {
            showToast(res?.error || (es ? 'No se encontraron apps exportables con WinGet.' : 'No exportable WinGet packages found.'), 'warning');
          }
        } catch (err) {
          showToast(err.message || 'Error exporting installed apps.', 'error');
        } finally {
          btnExportPack.disabled = false;
          if (lbl) {
            delete lbl.dataset.busy;
            lbl.textContent = isEs() ? 'Exportar Backup WinGet' : 'Export WinGet Backup';
          }
        }
      });
    }

    window.addEventListener('languageChanged', syncUtilityLabels);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();

// ─── Bootstrap ─────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  init();
  setupWinGetActivationListeners();
});


