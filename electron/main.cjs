const path = require('node:path');
const { app, BrowserWindow, dialog, protocol, shell } = require('electron');
const { buildApp } = require('../server/app.cjs');
const { createProtocolHandler } = require('./protocol-handler.cjs');

const APP_SCHEME = 'toolbox';
const APP_HOST = 'app';
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

let mainWindow = null;
let fastifyApp = null;

const devServerUrl = process.env.ELECTRON_RENDERER_URL || '';
const allowedOrigin = devServerUrl ? new URL(devServerUrl).origin : APP_ORIGIN;

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    if (!devServerUrl) {
      fastifyApp = buildApp({ logger: false });
      await fastifyApp.ready();

      const distDir = path.join(__dirname, '..', 'dist');
      protocol.handle(APP_SCHEME, createProtocolHandler({ fastifyApp, distDir }));
    }

    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });
}

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: '工具箱 · Toolbox',
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    mainWindow.show();
    if (process.env.ELECTRON_OPEN_DEVTOOLS === 'true') {
      mainWindow.webContents.openDevTools({ mode: 'detach' });
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    try {
      const targetOrigin = new URL(url).origin;
      if (targetOrigin !== allowedOrigin) {
        event.preventDefault();
        if (/^https?:\/\//i.test(url)) {
          void shell.openExternal(url);
        }
      }
    } catch {
      event.preventDefault();
    }
  });

  mainWindow.webContents.on('will-prevent-unload', (event) => {
    if (!mainWindow || mainWindow.isDestroyed()) {
      event.preventDefault();
      return;
    }
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'question',
      buttons: ['关闭窗口', '取消'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
      title: '确认关闭',
      message: '当前页面有未保存的更改，确定要关闭窗口吗？'
    });
    if (choice === 0) {
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  const startUrl = devServerUrl || `${APP_ORIGIN}/`;
  void mainWindow.loadURL(startUrl);
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  if (fastifyApp) {
    void fastifyApp.close();
    fastifyApp = null;
  }
});
