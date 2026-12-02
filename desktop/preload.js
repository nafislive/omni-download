const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('omniDesktop', {
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),
  notify: (title, body) => ipcRenderer.send('app:notify', { title, body }),
});
