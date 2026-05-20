import { app, BrowserWindow, protocol, shell } from "electron";
import { readFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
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
      supportFetchAPI: true,
      stream: true,
    },
  },
]);

function registerLocalFileProtocol() {
  protocol.handle(localFileProtocol, async (request) => {
    const url = new URL(request.url);
    const path = url.searchParams.get("path");
    const hasVersion = url.searchParams.has("v");

    if (!path) {
      return new Response("Missing local file path.", { status: 400 });
    }

    const normalizedPath = normalize(path);

    if (!isAbsolute(normalizedPath)) {
      return new Response("Local file path must be absolute.", { status: 400 });
    }

    try {
      const content = await readFile(normalizedPath);

      return new Response(content, {
        headers: {
          "Cache-Control": hasVersion
            ? "public, max-age=31536000, immutable"
            : "no-cache",
          "Content-Length": String(content.byteLength),
          "Content-Type": mimeTypeForPath(normalizedPath),
        },
      });
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") {
        return new Response("Local file not found.", { status: 404 });
      }

      return new Response("Failed to read local file.", { status: 500 });
    }
  });
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function mimeTypeForPath(filePath: string) {
  switch (extname(filePath).toLowerCase()) {
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    case ".gif":
      return "image/gif";
    case ".svg":
      return "image/svg+xml";
    default:
      return "application/octet-stream";
  }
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
