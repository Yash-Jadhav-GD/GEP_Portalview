import { app, BrowserWindow, session, ipcMain } from 'electron';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    webPreferences: {
      // nodeIntegration MUST be false. When true, Electron exposes Node.js
      // globals (module, exports, require) in the renderer. MediaPipe's UMD
      // scripts detect `module` and export to module.exports instead of
      // setting window.FaceMesh / window.Camera / window.drawConnectors,
      // which breaks face tracking entirely.
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.mjs'),
      webSecurity: false, // allows loading local file:// paths for 3D models
      allowRunningInsecureContent: true,
    },
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'));
  }
}

app.whenReady().then(() => {
  // Set up IPC for saving models
  ipcMain.handle('save-model', async (_event, filename: string, buffer: ArrayBuffer) => {
    const userDataPath = app.getPath('userData');
    const modelsDir = path.join(userDataPath, 'imported_models');
    
    if (!fs.existsSync(modelsDir)) {
      fs.mkdirSync(modelsDir, { recursive: true });
    }
    
    const filePath = path.join(modelsDir, filename);
    fs.writeFileSync(filePath, Buffer.from(buffer));
    
    return filePath;
  });

  // Grant all permissions unconditionally (camera, microphone, etc.)
  session.defaultSession.setPermissionCheckHandler(() => true);
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(true));

  // Strip Content-Security-Policy headers so CDN scripts & WASM can load
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...details.responseHeaders };
    for (const key of Object.keys(responseHeaders)) {
      if (key.toLowerCase() === 'content-security-policy') {
        delete responseHeaders[key];
      }
    }
    callback({ responseHeaders });
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
