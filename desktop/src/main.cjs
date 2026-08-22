const { app, BrowserWindow, globalShortcut, ipcMain, shell } = require("electron");
const { spawn } = require("child_process");
const http = require("http");
const path = require("path");
const os = require("os");

const PORT = 8765;
let backendProc = null;
let mainWindow = null;

const isDev = process.argv.includes("--dev");

function dataDir() {
  return path.join(os.localappdata ? os.localappdata() : app.getPath("userData"), "Sonara");
}

function startBackend() {
  if (isDev) {
    // Dev: assume a Python env is active; run module directly.
    backendProc = spawn(
      "python",
      ["-m", "uvicorn", "sonara_server.main:app", "--host", "127.0.0.1", "--port", String(PORT)],
      { cwd: path.join(__dirname, "..", "..", "backend"), shell: true },
    );
  } else {
    const exe = path.join(process.resourcesPath, "engine", "sonara-server", "sonara-server.exe");
    backendProc = spawn(exe, [], {
      windowsHide: true,
      env: {
        ...process.env,
        SONARA_PORT: String(PORT),
        SONARA_DATA_DIR: dataDir(),
      },
    });
  }
  backendProc.on("exit", (code) => console.log("[sonara] backend exited", code));
}

function waitForBackend(retries = 60) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      const req = http.get(`http://127.0.0.1:${PORT}/health`, (res) => {
        res.resume();
        resolve();
      });
      req.on("error", () => {
        if (left <= 0) return reject(new Error("backend did not start"));
        setTimeout(() => attempt(left - 1), 500);
      });
    };
    attempt(retries);
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: "#07070d",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  if (isDev) {
    await mainWindow.loadURL("http://localhost:5173");
  } else {
    await mainWindow.loadURL(`http://127.0.0.1:${PORT}/`);
  }
}

function registerMediaKeys() {
  const send = (a) => mainWindow && mainWindow.webContents.send("media", a);
  globalShortcut.register("MediaPlayPause", () => send("toggle"));
  globalShortcut.register("MediaNextTrack", () => send("next"));
  globalShortcut.register("MediaPreviousTrack", () => send("prev"));
}

ipcMain.handle("sonara:ping", () => "pong");

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    startBackend();
    try {
      await waitForBackend();
    } catch (e) {
      console.error(e);
    }
    await createWindow();
    registerMediaKeys();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("before-quit", () => {
    globalShortcut.unregisterAll();
    if (backendProc) backendProc.kill();
  });
}
