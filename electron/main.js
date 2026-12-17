const { app, BrowserWindow, ipcMain, screen, nativeImage, Tray, Menu, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const log = require('electron-log');
const path = require('path');
const fs = require('fs');

// ============================================
// CONFIGURACIÓN DE LOGS
// ============================================
log.transports.file.level = 'info';
log.transports.file.maxSize = 5 * 1024 * 1024; // 5MB
log.transports.file.format = '[{y}-{m}-{d} {h}:{i}:{s}] [{level}] {text}';
autoUpdater.logger = log;
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;

// ============================================
// CONFIGURACIÓN GITHUB (CAMBIA ESTOS VALORES)
// ============================================
const GITHUB_OWNER = 'TU_USUARIO_GITHUB';        // ← Cambia por tu usuario GitHub
const GITHUB_REPO = 'PIZZARA-ANGUILLA';           // ← Cambia por tu repo
const GITHUB_BRANCH = 'main';                      // Rama a vigilar
const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000;      // Cada 1 hora
const FORCE_UPDATE_CHECK_ON_START = true;          // Verificar al iniciar

// ============================================
// VARIABLES GLOBALES
// ============================================
let mainWindow = null;
let tray = null;
let isQuitting = false;
let updateDownloaded = false;
const isDev = process.argv.includes('--dev');
const appPath = isDev ? path.join(__dirname, '..') : path.join(process.resourcesPath, 'app');

// ============================================
// FUNCIONES AUXILIARES
// ============================================

function getIndexPath() {
  // En desarrollo: archivo local
  // En producción: extraResources/app/index.html
  const candidates = [
    path.join(appPath, 'index.html'),
    path.join(process.resourcesPath, 'app', 'index.html'),
    path.join(__dirname, '..', 'index.html')
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function createTray() {
  // Icono del tray (usar el logo existente)
  const iconPath = path.join(appPath, 'nuevologo.png');
  let trayIcon = nativeImage.createEmpty();

  if (fs.existsSync(iconPath)) {
    trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 });
  }

  tray = new Tray(trayIcon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Pizarra Anguilla',
      enabled: false
    },
    { type: 'separator' },
    {
      label: 'Mostrar / Ocultar',
      click: () => {
        if (mainWindow) {
          if (mainWindow.isVisible()) mainWindow.hide();
          else mainWindow.show();
        }
      }
    },
    {
      label: 'Reiniciar App',
      click: () => {
        if (mainWindow) mainWindow.reload();
      }
    },
    { type: 'separator' },
    {
      label: 'Verificar Actualizaciones',
      click: () => autoUpdater.checkForUpdatesAndNotify()
    },
    { type: 'separator' },
    {
      label: 'Salir',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setToolTip('Pizarra Anguilla - Bancas Kiko');
  tray.setContextMenu(contextMenu);

  // Doble click para mostrar/ocultar
  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) mainWindow.hide();
      else mainWindow.show();
    }
  });
}

function createMainWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width: width,
    height: height,
    x: 0,
    y: 0,
    fullscreen: true,           // Pantalla completa real (sin bordes)
    kiosk: !isDev,              // Modo kiosco en producción (sin escape fácil)
    frame: false,               // Sin marco de ventana
    transparent: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    closable: !isDev,           // En dev sí se puede cerrar
    alwaysOnTop: true,          // Siempre encima
    skipTaskbar: false,
    show: false,                // No mostrar hasta que esté listo
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: false,       // Permite cargar recursos locales
      allowRunningInsecureContent: true,
      images: true,
      webgl: true,
      hardwareAcceleration: true
    },
    icon: path.join(appPath, 'nuevologo.png')
  });

  // Menú contextual solo en desarrollo
  if (isDev) {
    mainWindow.webContents.on('context-menu', (e, params) => {
      const menu = Menu.buildFromTemplate([
        { label: 'Inspeccionar', click: () => mainWindow.webContents.inspectElement(params.x, params.y) },
        { label: 'Recargar', click: () => mainWindow.reload() },
        { type: 'separator' },
        { label: 'DevTools', click: () => mainWindow.webContents.toggleDevTools() }
      ]);
      menu.popup();
    });
  }

  // Cargar la app
  const indexPath = getIndexPath();
  log.info(`Cargando: ${indexPath}`);

  if (isDev) {
    mainWindow.loadFile(indexPath);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(indexPath);
  }

  // Mostrar cuando esté listo
  mainWindow.once('ready-to-show', () => {
    if (!mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
      log.info('Ventana principal mostrada');
    }
  });

  // Manejar cierre
  mainWindow.on('close', (e) => {
    if (!isQuitting && !isDev) {
      e.preventDefault();
      mainWindow.hide(); // Minimiza a tray en lugar de cerrar
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Prevenir navegación externa
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Bloquear teclas de salida en producción (F11, Alt+F4, Escape, F4, etc.)
  if (!isDev) {
    mainWindow.webContents.on('before-input-event', (e, input) => {
      const blockedKeys = [
        'F11', 'F4', 'Escape', 'F12',
        'F5', 'F3', 'F1', 'F2', 'F6', 'F7', 'F8', 'F9', 'F10'
      ];

      if (input.type === 'keyDown') {
        // Alt+F4
        if (input.alt && input.key === 'F4') {
          e.preventDefault();
          return;
        }
        // Ctrl+Shift+I (DevTools)
        if (input.control && input.shift && input.key === 'I') {
          e.preventDefault();
          return;
        }
        // Ctrl+R (Reload)
        if (input.control && input.key === 'R') {
          e.preventDefault();
          return;
        }
        // Windows key / Super
        if (input.key === 'Meta' || input.key === 'Super') {
          e.preventDefault();
          return;
        }
        // Bloquear teclas específicas
        if (blockedKeys.includes(input.key)) {
          e.preventDefault();
          return;
        }
      }
    });
  }
}

function setupAutoUpdater() {
  // Configurar feed URL para GitHub
  autoUpdater.setFeedURL({
    provider: 'github',
    owner: GITHUB_OWNER,
    repo: GITHUB_REPO,
    branch: GITHUB_BRANCH
  });

  autoUpdater.on('checking-for-update', () => {
    log.info('Verificando actualizaciones...');
  });

  autoUpdater.on('update-available', (info) => {
    log.info('Actualización disponible:', info.version);
    if (mainWindow) {
      mainWindow.webContents.send('update-available', info);
    }
  });

  autoUpdater.on('update-not-available', (info) => {
    log.info('No hay actualizaciones:', info.version);
  });

  autoUpdater.on('error', (err) => {
    log.error('Error en actualización:', err);
    if (mainWindow) {
      mainWindow.webContents.send('update-error', err.message);
    }
  });

  autoUpdater.on('download-progress', (progress) => {
    log.info(`Descargando: ${Math.round(progress.percent)}%`);
    if (mainWindow) {
      mainWindow.webContents.send('update-download-progress', progress);
    }
  });

  autoUpdater.on('update-downloaded', (info) => {
    log.info('Actualización descargada:', info.version);
    updateDownloaded = true;
    if (mainWindow) {
      mainWindow.webContents.send('update-downloaded', info);
    }
  });

  // Verificar al iniciar
  if (FORCE_UPDATE_CHECK_ON_START) {
    setTimeout(() => {
      autoUpdater.checkForUpdatesAndNotify().catch(err => {
        log.warn('Error verificando actualizaciones al inicio:', err.message);
      });
    }, 5000); // Esperar 5s después de cargar
  }

  // Verificar periódicamente
  setInterval(() => {
    if (!updateDownloaded) {
      autoUpdater.checkForUpdatesAndNotify().catch(err => {
        log.debug('Error en verificación periódica:', err.message);
      });
    }
  }, UPDATE_CHECK_INTERVAL);
}

function setupAutoStart() {
  // Configurar auto-inicio en Windows
  if (process.platform === 'win32') {
    const exeName = path.basename(process.execPath);
    app.setLoginItemSettings({
      openAtLogin: true,
      openAsHidden: true,  // Iniciar minimizado (en tray)
      path: process.execPath,
      args: []
    });
    log.info('Auto-inicio configurado');
  }
}

function checkSingleInstance() {
  const gotTheLock = app.requestSingleInstanceLock();

  if (!gotTheLock) {
    app.quit();
    return false;
  }

  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  return true;
}

// ============================================
// EVENTOS PRINCIPALES DE LA APP
// ============================================

app.whenReady().then(() => {
  log.info('=== INICIANDO PIZARRA ANGUILLA ===');
  log.info(`Versión: ${app.getVersion()}`);
  log.info(`Modo: ${isDev ? 'DESARROLLO' : 'PRODUCCIÓN'}`);
  log.info(`Ruta app: ${appPath}`);
  log.info(`Recursos: ${process.resourcesPath}`);

  // Verificar instancia única
  if (!checkSingleInstance()) return;

  // Configurar auto-inicio
  setupAutoStart();

  // Crear tray
  createTray();

  // Configurar auto-updater
  setupAutoUpdater();

  // Crear ventana principal
  createMainWindow();

  // En macOS, recrear ventana si se hace click en el dock
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  // En Windows/Linux, cerrar la app solo si no está en tray
  if (process.platform !== 'darwin') {
    if (isQuitting) app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
});

// IPC: Mensajes desde el renderer
ipcMain.handle('app-version', () => app.getVersion());
ipcMain.handle('app-platform', () => process.platform);
ipcMain.handle('check-updates', () => autoUpdater.checkForUpdatesAndNotify());
ipcMain.handle('install-update', () => {
  isQuitting = true;
  autoUpdater.quitAndInstall(false, true);
});
ipcMain.handle('show-window', () => {
  if (mainWindow) mainWindow.show();
});
ipcMain.handle('hide-window', () => {
  if (mainWindow) mainWindow.hide();
});
ipcMain.handle('restart-app', () => {
  app.relaunch();
  app.exit(0);
});

// Manejar URLs de actualización (si se usa Squirrel en Windows)
if (process.platform === 'win32') {
  app.on('open-url', (e, url) => {
    e.preventDefault();
    log.info('URL recibida:', url);
  });
}