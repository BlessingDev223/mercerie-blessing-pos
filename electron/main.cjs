const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

app.setName('Mercerie Blessing');
app.disableHardwareAcceleration();

let apiApp = null;
let apiUrl = null;
let mainWindow = null;
let isShuttingDown = false;

ipcMain.handle('backups:choose-directory', async () => {
  const options = {
    title: 'Choisir le dossier de sauvegarde externe',
    properties: ['openDirectory', 'createDirectory'],
    defaultPath: app.getPath('documents'),
  };
  const result =
    mainWindow && !mainWindow.isDestroyed()
      ? await dialog.showOpenDialog(mainWindow, options)
      : await dialog.showOpenDialog(options);
  return result.canceled ? null : result.filePaths[0] ?? null;
});

function getStagedRoot() {
  return app.isPackaged
    ? path.join(process.resourcesPath, 'runtime')
    : path.join(__dirname, '..', 'desktop-staging');
}

function loadOrCreateSecrets(dataDir) {
  const secretsFile = path.join(dataDir, 'desktop-secrets.json');
  try {
    const parsed = JSON.parse(fs.readFileSync(secretsFile, 'utf8'));
    if (
      typeof parsed.jwtAccessSecret === 'string' &&
      parsed.jwtAccessSecret.length >= 32 &&
      typeof parsed.jwtRefreshSecret === 'string' &&
      parsed.jwtRefreshSecret.length >= 32
    ) {
      return parsed;
    }
  } catch {
    // fichier absent ou illisible : génération de nouveaux secrets ci-dessous
  }

  const secrets = {
    jwtAccessSecret: crypto.randomBytes(48).toString('hex'),
    jwtRefreshSecret: crypto.randomBytes(48).toString('hex'),
  };
  fs.writeFileSync(secretsFile, JSON.stringify(secrets, null, 2), { mode: 0o600 });
  try {
    fs.chmodSync(secretsFile, 0o600);
  } catch {
    // non bloquant sous Windows
  }
  return secrets;
}

function createMainWindow() {
  const window = new BrowserWindow({
    width: 1366,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: true,
    autoHideMenuBar: true,
    backgroundColor: '#fafafa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow = window;
  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
  });

  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, targetUrl) => {
    if (apiUrl && !targetUrl.startsWith(apiUrl)) {
      event.preventDefault();
    }
  });

  window
    .loadURL(apiUrl)
    .then(() => {
      if (!window.isDestroyed()) {
        window.show();
        window.focus();
      }
    })
    .catch((err) => {
      dialog.showErrorBox('Mercerie Blessing', `Impossible de charger l'interface : ${err.message}`);
    });
  return window;
}

async function startApplication() {
  const stagedRoot = getStagedRoot();
  const apiRoot = path.join(stagedRoot, 'api');
  const webRoot = path.join(stagedRoot, 'web');
  const apiMain = path.join(apiRoot, 'dist', 'main.js');

  if (!fs.existsSync(apiMain) || !fs.existsSync(path.join(webRoot, 'index.html'))) {
    throw new Error(
      'Ressources applicatives absentes. Lancez "npm run desktop:prepare" avant de démarrer Electron.',
    );
  }

  const dataDir = app.getPath('userData');
  fs.mkdirSync(dataDir, { recursive: true });
  const secrets = loadOrCreateSecrets(dataDir);

  process.env.MERCERIE_DATA_DIR = dataDir;
  process.env.MERCERIE_APP_DIR = app.isPackaged
    ? path.dirname(app.getPath('exe'))
    : path.resolve(__dirname, '..');
  const dbPath = path.join(dataDir, 'mercerie.sqlite');
  process.env.DB_PATH = dbPath;

  const pendingRestore = `${dbPath}.restore-pending`;
  if (fs.existsSync(pendingRestore)) {
    try {
      fs.copyFileSync(pendingRestore, dbPath);
      fs.unlinkSync(pendingRestore);
      console.log('Sauvegarde restaurée avant démarrage de l’API.');
    } catch (err) {
      console.error('Échec de la restauration de sauvegarde :', err);
    }
  }
  process.env.HOST = '127.0.0.1';
  process.env.PORT = '0';
  process.env.API_PREFIX = 'api/v1';
  process.env.WEB_DIST_DIR = webRoot;
  process.env.JWT_ACCESS_SECRET = secrets.jwtAccessSecret;
  process.env.JWT_REFRESH_SECRET = secrets.jwtRefreshSecret;
  process.env.JWT_ACCESS_EXPIRATION = process.env.JWT_ACCESS_EXPIRATION || '15m';
  process.env.JWT_REFRESH_EXPIRATION = process.env.JWT_REFRESH_EXPIRATION || '7d';
  process.env.NODE_ENV = 'production';
  delete process.env.CORS_ORIGIN;

  const { bootstrap } = require(apiMain);
  apiApp = await bootstrap();
  apiUrl = apiApp.url;
  createMainWindow();
}

function showOrCreateMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    if (apiUrl) createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showOrCreateMainWindow();
  });

  app.whenReady().then(startApplication).catch((err) => {
    dialog.showErrorBox('Erreur de démarrage', err && err.stack ? err.stack : String(err));
    app.quit();
  });

  app.on('activate', () => {
    showOrCreateMainWindow();
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', (event) => {
    if (!apiApp || isShuttingDown) return;
    event.preventDefault();
    isShuttingDown = true;
    const runningServer = apiApp;
    apiApp = null;
    const forceExit = setTimeout(() => app.exit(0), 3000);
    Promise.resolve()
      .then(() => runningServer.app.close())
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(forceExit);
        app.exit(0);
      });
  });
}
