const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  showNotification: (title, body) =>
    ipcRenderer.send('show-notification', { title, body }),
  minimizeWindow: () => ipcRenderer.send('minimize-window'),
  closeWindow: () => ipcRenderer.send('close-window'),
  updateTrayTimer: (timeLeft) => ipcRenderer.send('update-tray-timer', timeLeft),
  onTrayToggle: (callback) => ipcRenderer.on('tray-toggle', callback),
});
