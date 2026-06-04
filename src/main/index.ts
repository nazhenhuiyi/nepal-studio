import { app, BrowserWindow, nativeImage, protocol, shell } from "electron";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { access, mkdir, readFile, rename, rm, stat } from "node:fs/promises";
import { promisify } from "node:util";
import { dirname, extname, isAbsolute, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { registerChatIpc } from "./ipc/chat-ipc";
import { registerLibraryIpc } from "./ipc/library-ipc";
import { registerProjectIpc } from "./ipc/project-ipc";

const currentDir = dirname(fileURLToPath(import.meta.url));
const isDevelopment = !app.isPackaged;
const localFileProtocol = "nepal-local";
const productName = "所念成册";
const appIconPath = isDevelopment
  ? join(currentDir, "../../build/icon.png")
  : join(process.resourcesPath, "icon.png");
const execFileAsync = promisify(execFile);
const sdrVariant = "sdr";
const sdrSourceExtensions = new Set([".jpeg", ".jpg"]);
const sRgbProfilePath = "/System/Library/ColorSync/Profiles/sRGB Profile.icc";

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
    const variant = url.searchParams.get("variant");
    const hasVersion = url.searchParams.has("v");

    if (!path) {
      return new Response("Missing local file path.", { status: 400 });
    }

    const normalizedPath = normalize(path);

    if (!isAbsolute(normalizedPath)) {
      return new Response("Local file path must be absolute.", { status: 400 });
    }

    try {
      const responsePath =
        variant === sdrVariant
          ? await resolveSdrVariantPath(normalizedPath)
          : normalizedPath;
      const content = await readFile(responsePath);

      return new Response(content, {
        headers: {
          "Cache-Control": hasVersion
            ? "public, max-age=31536000, immutable"
            : "no-cache",
          "Content-Length": String(content.byteLength),
          "Content-Type":
            variant === sdrVariant && responsePath !== normalizedPath
              ? "image/jpeg"
              : mimeTypeForPath(normalizedPath),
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

async function resolveSdrVariantPath(sourcePath: string) {
  if (!canCreateSdrVariant(sourcePath)) {
    return sourcePath;
  }

  let temporaryCachePath: string | null = null;

  try {
    const sourceStats = await stat(sourcePath);

    if (!sourceStats.isFile()) {
      return sourcePath;
    }

    const cachePath = sdrCachePathForSource(sourcePath, {
      mtimeMs: sourceStats.mtimeMs,
      size: sourceStats.size,
    });

    if (await pathExists(cachePath)) {
      return cachePath;
    }

    await mkdir(dirname(cachePath), { recursive: true });
    temporaryCachePath = `${cachePath}.${process.pid}-${Date.now()}.tmp`;

    await execFileAsync(
      "/usr/bin/sips",
      [
        "--matchTo",
        sRgbProfilePath,
        "--setProperty",
        "format",
        "jpeg",
        "--setProperty",
        "formatOptions",
        "85",
        sourcePath,
        "--out",
        temporaryCachePath,
      ],
      { timeout: 30_000 }
    );
    await rename(temporaryCachePath, cachePath);

    return cachePath;
  } catch {
    if (temporaryCachePath) {
      await rm(temporaryCachePath, { force: true }).catch(() => undefined);
    }

    return sourcePath;
  }
}

function canCreateSdrVariant(sourcePath: string) {
  return (
    process.platform === "darwin" &&
    sdrSourceExtensions.has(extname(sourcePath).toLowerCase())
  );
}

function sdrCachePathForSource(
  sourcePath: string,
  sourceStats: { mtimeMs: number; size: number }
) {
  const cacheKey = createHash("sha256")
    .update(sourcePath)
    .update("\0")
    .update(String(sourceStats.mtimeMs))
    .update("\0")
    .update(String(sourceStats.size))
    .digest("hex")
    .slice(0, 32);

  return join(app.getPath("userData"), "image-cache", "sdr", `${cacheKey}.jpg`);
}

async function pathExists(filePath: string) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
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
    title: productName,
    icon: appIconPath,
    backgroundColor: "#f7f1e6",
    show: false,
    webPreferences: {
      preload: join(currentDir, "../preload/index.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  let didShowMainWindow = false;

  const showMainWindow = () => {
    if (didShowMainWindow || mainWindow.isDestroyed()) {
      return;
    }

    mainWindow.show();
    mainWindow.focus();
    didShowMainWindow = true;

    if (!mainWindow.isMaximized()) {
      mainWindow.maximize();
    }
  };

  mainWindow.once("ready-to-show", showMainWindow);
  mainWindow.webContents.once("did-finish-load", showMainWindow);
  mainWindow.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, validatedUrl) => {
      console.error(
        `Failed to load ${productName} window (${errorCode}): ${errorDescription} ${validatedUrl}`
      );
    }
  );

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: "deny" };
  });

  if (isDevelopment && process.env.VITE_DEV_SERVER_URL) {
    void mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    void mainWindow.loadFile(join(currentDir, "../../dist/renderer/index.html"));
  }

  setTimeout(showMainWindow, 3_000);
}

app.whenReady().then(() => {
  registerLocalFileProtocol();
  registerProjectIpc();
  registerChatIpc();
  registerLibraryIpc();
  const appIcon = nativeImage.createFromPath(appIconPath);
  if (process.platform === "darwin" && !appIcon.isEmpty()) {
    app.dock.setIcon(appIcon);
  }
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
