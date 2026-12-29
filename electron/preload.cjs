const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('eclipseDesktop', {
  isDesktop: true,
  quitGame: () => ipcRenderer.send('eclipse:quit-game'),
});
