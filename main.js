/**
 * WordFlow - Electron Main Process
 *
 * Single floating card window (compact mode).
 * All configuration is accessed via the system tray right-click menu.
 */

const { app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

let win = null;
let tray = null;
let isQuitting = false;

const WIN_W = 320;
const WIN_H = 350;

// ---------------------------------------------------------------------------
// Window Creation
// ---------------------------------------------------------------------------

function createWindow() {
  if (win) {
    win.show();
    win.focus();
    return;
  }

  win = new BrowserWindow({
    width: WIN_W,
    height: WIN_H,
    frame: false,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: false,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  win.loadFile('index.html');

  win.on('closed', () => { win = null; });
}

// ---------------------------------------------------------------------------
// System Tray
// ---------------------------------------------------------------------------

function createTray() {
  const size = 16;
  const canvas = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const offset = i * 4;
    canvas[offset] = 129;      // R
    canvas[offset + 1] = 140;  // G
    canvas[offset + 2] = 248;  // B
    canvas[offset + 3] = 255;  // A
  }
  const trayIcon = nativeImage.createFromBuffer(canvas, { width: size, height: size });

  tray = new Tray(trayIcon);
  tray.setToolTip('WordFlow');

  rebuildTrayMenu();

  tray.on('double-click', () => toggleVisibility());
}

function rebuildTrayMenu() {
  const contextMenu = Menu.buildFromTemplate([
    {
      label: '选择词库',
      click: () => { showWindow(); win?.webContents.send('tray-action', 'show-wordbooks'); }
    },
    {
      label: '设置',
      click: () => { showWindow(); win?.webContents.send('tray-action', 'show-settings'); }
    },
    {
      label: '重新导入词库',
      click: () => { showWindow(); win?.webContents.send('tray-action', 're-seed'); }
    },
    { type: 'separator' },
    { label: '显示/隐藏卡片', click: () => toggleVisibility() },
    { type: 'separator' },
    {
      label: '关于 WordFlow',
      click: () => { showWindow(); win?.webContents.send('tray-action', 'show-about'); }
    },
    {
      label: '退出',
      click: () => { isQuitting = true; app.quit(); }
    }
  ]);

  tray.setContextMenu(contextMenu);
}

// ---------------------------------------------------------------------------
// Visibility Helpers
// ---------------------------------------------------------------------------

function showWindow() {
  if (!win || win.isDestroyed()) {
    createWindow();
  } else {
    win.show();
    win.focus();
  }
}

function toggleVisibility() {
  if (win && win.isVisible()) {
    win.hide();
  } else {
    showWindow();
  }
}

// ---------------------------------------------------------------------------
// IPC Handlers
// ---------------------------------------------------------------------------

ipcMain.handle('minimizeWindow', () => {
  if (win && !win.isDestroyed()) win.minimize();
});

ipcMain.handle('closeWindow', () => {
  if (win && !win.isDestroyed()) win.hide();
});

ipcMain.handle('quitApp', () => {
  isQuitting = true;
  app.quit();
});

ipcMain.handle('showContextMenu', () => {
  const menu = Menu.buildFromTemplate([
    {
      label: '选择词库',
      click: () => { showWindow(); win?.webContents.send('tray-action', 'show-wordbooks'); }
    },
    {
      label: '设置',
      click: () => { showWindow(); win?.webContents.send('tray-action', 'show-settings'); }
    },
    {
      label: '重新导入词库',
      click: () => { showWindow(); win?.webContents.send('tray-action', 're-seed'); }
    },
    { type: 'separator' },
    { label: '关于 WordFlow', click: () => { showWindow(); win?.webContents.send('tray-action', 'show-about'); } },
    { type: 'separator' },
    { label: '退出', click: () => { isQuitting = true; app.quit(); } }
  ]);
  menu.popup({ window: win });
});

ipcMain.handle('getWordListsPath', () => {
  return path.join(__dirname, 'data');
});

ipcMain.handle('listWordLists', () => {
  const dataDir = path.join(__dirname, 'data');
  try {
    const files = fs.readdirSync(dataDir).filter(f => f.endsWith('.json'));
    return files.map(f => {
      const fp = path.join(dataDir, f);
      const raw = fs.readFileSync(fp, 'utf-8');
      const parsed = JSON.parse(raw);
      const wordCount = Array.isArray(parsed.words) ? parsed.words.length : 0;
      return { id: parsed.id, name: parsed.name, desc: parsed.desc, wordCount };
    });
  } catch {
    return [];
  }
});

ipcMain.handle('readWordList', (event, listId) => {
  const filePath = path.join(__dirname, 'data', `${listId}.json`);
  try {
    const data = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(data);
  } catch {
    return null;
  }
});

ipcMain.handle('deleteWordList', (event, listId) => {
  const filePath = path.join(__dirname, 'data', `${listId}.json`);
  try {
    fs.unlinkSync(filePath);
    rebuildTrayMenu();
    return true;
  } catch {
    return false;
  }
});

// ---------------------------------------------------------------------------
// App Lifecycle
// ---------------------------------------------------------------------------

app.whenReady().then(() => {
  createWindow();
  createTray();

  globalShortcut.register('CommandOrControl+Shift+W', () => {
    toggleVisibility();
  });
});

app.on('window-all-closed', () => {
  if (!isQuitting) {
    // Keep running in tray
  }
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  if (tray) { tray.destroy(); }
});

app.on('activate', () => {
  showWindow();
});
