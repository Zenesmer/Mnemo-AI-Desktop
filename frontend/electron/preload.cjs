const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("mnemoDesktop", {
  getStatus: () => ipcRenderer.invoke("desktop:get-status"),
  installModel: (model) => ipcRenderer.invoke("desktop:install-model", model),
  restartBackend: () => ipcRenderer.invoke("desktop:restart-backend"),
});
