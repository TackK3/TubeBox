const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage } = require("electron");
const path = require("path");
const fs = require("fs");

let mainWindow = null;
let tray = null;

// ==================== Playlist Store ====================
const dataPath = path.join(app.getPath("userData"), "playlists.json");

function loadPlaylists() {
  try {
    if (fs.existsSync(dataPath)) {
      return JSON.parse(fs.readFileSync(dataPath, "utf-8"));
    }
  } catch (e) {
    console.error("Failed to load playlists:", e);
  }
  return { playlists: [] };
}

function savePlaylists(store) {
  fs.writeFileSync(dataPath, JSON.stringify(store, null, 2));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

let store = { playlists: [] };

// ==================== Window ====================
function createWindow() {
  const isDev = process.env.TUBEBOX_DEV === "1";

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 400,
    minHeight: 300,
    frame: false,
    backgroundColor: "#0f0f0f",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      webviewTag: true,
    },
    icon: path.join(__dirname, "../public/icon.png"),
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:1420");
  } else {
    mainWindow.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  mainWindow.on("close", (e) => {
    e.preventDefault();
    mainWindow.hide();
  });
}

// ==================== Tray ====================
function createTray() {
  const iconPath = path.join(__dirname, "../public/icon.png");
  let icon;
  try {
    icon = nativeImage.createFromPath(iconPath);
    if (icon.isEmpty()) {
      icon = nativeImage.createEmpty();
    }
  } catch {
    icon = nativeImage.createEmpty();
  }

  tray = new Tray(icon);
  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Show TubeBox",
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      },
    },
    { type: "separator" },
    {
      label: "Quit",
      click: () => {
        mainWindow.destroy();
        app.quit();
      },
    },
  ]);

  tray.setToolTip("TubeBox");
  tray.setContextMenu(contextMenu);
  tray.on("double-click", () => {
    mainWindow.show();
    mainWindow.focus();
  });
}

// ==================== IPC Handlers ====================
function setupIPC() {
  // Window controls
  let isMiniPlayer = false;
  ipcMain.handle("window:minimize", () => mainWindow.minimize());
  ipcMain.handle("window:maximize", () => {
    if (isMiniPlayer) return;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  });
  ipcMain.handle("window:close", () => mainWindow.hide());
  ipcMain.handle("window:toggleAlwaysOnTop", () => {
    const next = !mainWindow.isAlwaysOnTop();
    mainWindow.setAlwaysOnTop(next);
    return next;
  });
  ipcMain.handle("window:setMiniPlayer", (_, enabled) => {
    isMiniPlayer = enabled;
    if (enabled) {
      mainWindow.setSize(480, 320);
      mainWindow.setAlwaysOnTop(true);
      mainWindow.setResizable(false);
      mainWindow.setMaximizable(false);
    } else {
      mainWindow.setResizable(true);
      mainWindow.setMaximizable(true);
      mainWindow.setSize(1200, 800);
      mainWindow.setAlwaysOnTop(false);
    }
  });
  ipcMain.handle("window:isMiniPlayer", () => isMiniPlayer);

  // Playlist CRUD
  ipcMain.handle("playlist:getAll", () => store.playlists);

  ipcMain.handle("playlist:create", (_, name) => {
    const pl = { id: generateId(), name, tracks: [] };
    store.playlists.push(pl);
    savePlaylists(store);
    return pl;
  });

  ipcMain.handle("playlist:delete", (_, playlistId) => {
    store.playlists = store.playlists.filter((p) => p.id !== playlistId);
    savePlaylists(store);
  });

  ipcMain.handle("playlist:rename", (_, playlistId, name) => {
    const pl = store.playlists.find((p) => p.id === playlistId);
    if (pl) {
      pl.name = name;
      savePlaylists(store);
    }
  });

  ipcMain.handle("playlist:addTrack", (_, playlistId, track) => {
    const pl = store.playlists.find((p) => p.id === playlistId);
    if (pl) {
      const t = { id: generateId(), ...track };
      pl.tracks.push(t);
      savePlaylists(store);
      return t;
    }
    return null;
  });

  ipcMain.handle("playlist:removeTrack", (_, playlistId, trackId) => {
    const pl = store.playlists.find((p) => p.id === playlistId);
    if (pl) {
      pl.tracks = pl.tracks.filter((t) => t.id !== trackId);
      savePlaylists(store);
    }
  });

  ipcMain.handle("playlist:reorderTracks", (_, playlistId, trackIds) => {
    const pl = store.playlists.find((p) => p.id === playlistId);
    if (pl) {
      const reordered = [];
      for (const tid of trackIds) {
        const t = pl.tracks.find((tr) => tr.id === tid);
        if (t) reordered.push(t);
      }
      if (reordered.length === pl.tracks.length) {
        pl.tracks = reordered;
        savePlaylists(store);
      }
    }
  });
}

// ==================== App ====================
app.whenReady().then(() => {
  store = loadPlaylists();
  setupIPC();
  createWindow();
  createTray();
});

app.on("window-all-closed", () => {
  // Don't quit on window close — stay in tray
});

app.on("activate", () => {
  if (!mainWindow) createWindow();
  else mainWindow.show();
});
