import { app, BrowserWindow, net, protocol, shell } from "electron";
import { dirname, isAbsolute, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { registerChatIpc } from "./ipc/chat-ipc";
import { registerLibraryIpc } from "./ipc/library-ipc";
import { registerProjectIpc } from "./ipc/project-ipc";

const currentDir = dirname(fileURLToPath(import.meta.url));
const isDevelopment = !app.isPackaged;
const localFileProtocol = "nepal-local";

protocol.registerSchemesAsPrivileged([
  {
    scheme: localFileProtocol,
    privileges: {
      secure: true,
      standard: true,
      stream: true,
    },
  },
]);

function registerLocalFileProtocol() {
  protocol.handle(localFileProtocol, (request) => {
    const url = new URL(request.url);
    const path = url.searchParams.get("path");

    if (!path) {
      return new Response("Missing local file path.", { status: 400 });
    }

    const normalizedPath = normalize(path);

    if (!isAbsolute(normalizedPath)) {
      return new Response("Local file path must be absolute.", { status: 400 });
    }

    return net.fetch(pathToFileURL(normalizedPath).toString());
  });
}

function createMainWindow() {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 1024,
    minHeight: 720,
    title: "Nepal Studio",
    backgroundColor: "#f7f1e6",
    show: false,
    webPreferences: {
      preload: join(currentDir, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  if (isDevelopment && process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(join(currentDir, "../../dist/renderer/index.html"));
  }
}

app.whenReady().then(() => {
  registerLocalFileProtocol();
  registerProjectIpc();
  registerChatIpc();
  registerLibraryIpc();
  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
