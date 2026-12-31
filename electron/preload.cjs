const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopApi', {
  chooseBackupDirectory: () => ipcRenderer.invoke('backups:choose-directory'),
});
