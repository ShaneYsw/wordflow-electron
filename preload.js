/**
 * WordFlow - Preload Script
 *
 * Exposes a safe electronAPI to the renderer via contextBridge.
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Window control
  minimize: () => ipcRenderer.invoke('minimizeWindow'),
  close: () => ipcRenderer.invoke('closeWindow'),
  quit: () => ipcRenderer.invoke('quitApp'),
  showContextMenu: () => ipcRenderer.invoke('showContextMenu'),

  // Word list data (enriched JSON, pre-fetched)
  getWordListsPath: () => ipcRenderer.invoke('getWordListsPath'),
  listWordLists: () => ipcRenderer.invoke('listWordLists'),
  readWordList: (listId) => ipcRenderer.invoke('readWordList', listId),
  deleteWordList: (listId) => ipcRenderer.invoke('deleteWordList', listId),

  // Tray menu → renderer events
  onTrayAction: (callback) => {
    ipcRenderer.on('tray-action', (event, action) => callback(action));
  }
});
