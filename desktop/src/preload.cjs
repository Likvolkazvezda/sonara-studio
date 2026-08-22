const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("sonaraDesktop", {
  onMedia: (cb) => ipcRenderer.on("media", (_e, action) => cb(action)),
});
