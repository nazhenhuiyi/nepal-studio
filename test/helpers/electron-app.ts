import { access, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { _electron as electron, expect, type ElectronApplication, type Page } from "@playwright/test";
import electronPath from "electron";

const helpersDirectory = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(helpersDirectory, "../..");
const mainEntryPath = path.join(repoRoot, "dist-electron/main/index.js");

export type NepalElectronApp = {
  cleanupDataDirectory: () => Promise<void>;
  close: () => Promise<void>;
  dataDirectory: string;
  electronApp: ElectronApplication;
  page: Page;
};

export async function launchNepalElectronApp({
  dataDirectory,
}: {
  dataDirectory?: string;
} = {}): Promise<NepalElectronApp> {
  await assertBuiltMainEntry();

  const ownsDataDirectory = dataDirectory === undefined;
  const resolvedDataDirectory =
    dataDirectory ?? (await mkdtemp(path.join(os.tmpdir(), "nepal-electron-e2e-")));
  const electronApp = await electron.launch({
    args: [mainEntryPath],
    cwd: repoRoot,
    env: {
      ...process.env,
      ELECTRON_DISABLE_SECURITY_WARNINGS: "true",
      NEPAL_STUDIO_DATA_DIR: resolvedDataDirectory,
      VITE_DEV_SERVER_URL: "",
    },
    executablePath: String(electronPath),
  });
  const cleanupDataDirectory = async () => {
    if (!ownsDataDirectory) {
      return;
    }

    await rm(resolvedDataDirectory, { force: true, recursive: true });
  };
  const close = async () => {
    await electronApp.close();
  };

  try {
    const page = await electronApp.firstWindow();

    await page.waitForLoadState("domcontentloaded");
    await expect(page).toHaveTitle("所念成册");
    expect(page.url()).not.toContain("default_app.asar");

    const appPath = await electronApp.evaluate(({ app }) => app.getAppPath());

    expect(appPath).toContain("nepal-studio");
    expect(appPath).not.toContain("default_app.asar");

    return {
      cleanupDataDirectory,
      close,
      dataDirectory: resolvedDataDirectory,
      electronApp,
      page,
    };
  } catch (error) {
    await electronApp.close().catch(() => undefined);
    await cleanupDataDirectory().catch(() => undefined);
    throw error;
  }
}

async function assertBuiltMainEntry() {
  try {
    await access(mainEntryPath);
  } catch {
    throw new Error("Electron e2e requires a built main entry. Run `pnpm build` first.");
  }
}
