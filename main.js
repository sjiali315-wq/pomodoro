const { app, BrowserWindow, Tray, Menu, nativeImage, Notification, ipcMain } = require('electron');
const path = require('path');

let mainWindow;
let tray;

// 在关闭窗口时隐藏到托盘而不是退出
app.on('window-all-closed', (e) => {
  // macOS 下不退出应用
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  } else {
    mainWindow.show();
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 560,
    resizable: false,
    frame: false,
    transparent: true,
    hasShadow: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  createTray();
}

function createTray() {
  // 创建一个简单的 16x16 图标
  const icon = nativeImage.createFromBuffer(createTrayIconBuffer());
  tray = new Tray(icon);
  tray.setToolTip('番茄钟');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => mainWindow.show(),
    },
    {
      label: '开始/暂停',
      click: () => mainWindow.webContents.send('tray-toggle'),
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => mainWindow.show());
}

function createTrayIconBuffer() {
  // 用 SVG 创建一个番茄图标
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">
    <circle cx="16" cy="16" r="14" fill="#eb5c54"/>
    <path d="M12 8 Q16 4 20 8" stroke="#2e7d32" stroke-width="2" fill="none"/>
    <circle cx="12" cy="14" r="1.5" fill="#fff" opacity="0.6"/>
    <circle cx="20" cy="14" r="1.5" fill="#fff" opacity="0.6"/>
    <path d="M14 20 Q16 22 18 20" stroke="#fff" stroke-width="1.5" fill="none" opacity="0.6"/>
  </svg>`;
  return Buffer.from(svg);
}

ipcMain.on('show-notification', (event, { title, body }) => {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title,
      body,
      icon: nativeImage.createFromBuffer(createTrayIconBuffer()),
    });
    notification.on('click', () => {
      mainWindow.show();
    });
    notification.show();
  }
});

ipcMain.on('minimize-window', () => {
  mainWindow.hide();
});

ipcMain.on('close-window', () => {
  mainWindow.hide();
});

ipcMain.on('update-tray-timer', (event, timeLeft) => {
  tray.setToolTip(`番茄钟 - ${timeLeft}`);
});

app.whenReady().then(createWindow);
