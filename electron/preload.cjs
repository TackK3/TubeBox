const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tubebox", {
  // Window controls
  minimize: () => ipcRenderer.invoke("window:minimize"),
  maximize: () => ipcRenderer.invoke("window:maximize"),
  close: () => ipcRenderer.invoke("window:close"),
  toggleAlwaysOnTop: () => ipcRenderer.invoke("window:toggleAlwaysOnTop"),
  setMiniPlayer: (enabled) => ipcRenderer.invoke("window:setMiniPlayer", enabled),

  // Playlists
  getPlaylists: () => ipcRenderer.invoke("playlist:getAll"),
  createPlaylist: (name) => ipcRenderer.invoke("playlist:create", name),
  deletePlaylist: (id) => ipcRenderer.invoke("playlist:delete", id),
  renamePlaylist: (id, name) => ipcRenderer.invoke("playlist:rename", id, name),
  addTrack: (playlistId, track) => ipcRenderer.invoke("playlist:addTrack", playlistId, track),
  removeTrack: (playlistId, trackId) => ipcRenderer.invoke("playlist:removeTrack", playlistId, trackId),
  reorderTracks: (playlistId, trackIds) => ipcRenderer.invoke("playlist:reorderTracks", playlistId, trackIds),
});
