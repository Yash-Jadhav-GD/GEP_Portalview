import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  saveModel: (filename: string, buffer: ArrayBuffer) => ipcRenderer.invoke('save-model', filename, buffer)
})
