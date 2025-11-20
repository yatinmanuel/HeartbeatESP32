const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const SerialManager = require('./serialManager.cjs');

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

let mainWindow = null;
const serialManager = new SerialManager();

function createWindow() {
  const preloadPath = path.join(__dirname, '../preload.js');
  
  console.log('Creating window...');
  console.log('Preload path:', preloadPath);
  console.log('__dirname:', __dirname);
  console.log('Preload exists:', require('fs').existsSync(preloadPath));
  
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    backgroundColor: '#0f172a',
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }
  
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('Failed to load:', errorCode, errorDescription);
  });
  
  mainWindow.webContents.on('console-message', (event, level, message) => {
    console.log(`[Renderer ${level}]:`, message);
  });
}

function forwardSerialEvent(type, payload) {
  if (mainWindow && mainWindow.webContents) {
    mainWindow.webContents.send('serial:event', { type, payload });
  }
}

function wireSerialEvents() {
  serialManager.on('log', (payload) => forwardSerialEvent('log', payload));
  serialManager.on('status', (payload) => forwardSerialEvent('status', payload));
  serialManager.on('measurement', (payload) =>
    forwardSerialEvent('measurement', payload)
  );
}

app.whenReady().then(() => {
  console.log('App ready, setting up IPC handlers...');
  wireSerialEvents();

  ipcMain.handle('serial:listPorts', async () => {
    try {
      console.log('IPC: serial:listPorts called');
      const ports = await serialManager.listPorts();
      console.log('IPC: Returning ports:', ports);
      return ports;
    } catch (error) {
      console.error('IPC: Error listing ports:', error);
      return [];
    }
  });

  ipcMain.handle('serial:connect', async (_event, portPath = null) => {
    console.log('IPC: serial:connect called with portPath:', portPath);
    await serialManager.connect(portPath);
    return true;
  });

  ipcMain.handle('serial:disconnect', async (_event, options = {}) => {
    console.log('IPC: serial:disconnect called');
    await serialManager.disconnect(options.manual ?? false);
    return true;
  });

  ipcMain.handle('heartbeat:ping', () => {
    console.log('IPC: heartbeat:ping called');
    return 'pong';
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  serialManager.disconnect(true).catch(() => {});
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

