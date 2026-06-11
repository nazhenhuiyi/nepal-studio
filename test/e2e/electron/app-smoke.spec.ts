import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { launchNepalElectronApp } from "../../helpers/electron-app";

const projectName = "E2E Stability Book";
const projectId = "e2e-stability-book";

test("launches the real Electron app to an empty workspace", async () => {
  const app = await launchNepalElectronApp();

  try {
    await expect(app.page.getByText("先打开一本记忆书")).toBeVisible();
    await expect(
      app.page.getByRole("button", { name: "新建记忆书" })
    ).toBeVisible();
    await expect(app.page.getByText("Electron")).not.toBeVisible();
  } finally {
    await app.close();
    await app.cleanupDataDirectory();
  }
});

test("creates a project and restores it after restart", async () => {
  const firstRun = await launchNepalElectronApp();
  let secondRun: Awaited<ReturnType<typeof launchNepalElectronApp>> | null =
    null;
  const projectDirectory = path.join(
    firstRun.dataDirectory,
    "projects",
    projectId
  );

  try {
    await firstRun.page.getByRole("button", { name: "新建记忆书" }).click();
    await expect(
      firstRun.page.getByRole("dialog", { name: "新建记忆书" })
    ).toBeVisible();
    await firstRun.page.getByLabel("记忆书名称").fill(projectName);
    await firstRun.page.getByRole("button", { name: "创建记忆书" }).click();

    await expect(firstRun.page.getByText(projectName).first()).toBeVisible();
    await expect
      .poll(() => readProjectMetadataName(projectDirectory))
      .toBe(projectName);
    await expect
      .poll(() => readProjectSchemaVersion(projectDirectory))
      .toBe(2);

    await firstRun.close();
    secondRun = await launchNepalElectronApp({
      dataDirectory: firstRun.dataDirectory,
    });

    await expect(secondRun.page.getByText(projectName).first()).toBeVisible();
    await expect(secondRun.page.getByText("未选择记忆书")).not.toBeVisible();
  } finally {
    await secondRun?.close();
    await firstRun.close().catch(() => undefined);
    await firstRun.cleanupDataDirectory();
  }
});

async function readProjectMetadataName(projectDirectory: string) {
  const metadata = JSON.parse(
    await readFile(path.join(projectDirectory, "metadata.json"), "utf8")
  ) as { name?: unknown };

  return typeof metadata.name === "string" ? metadata.name : null;
}

async function readProjectSchemaVersion(projectDirectory: string) {
  const document = JSON.parse(
    await readFile(path.join(projectDirectory, "project.json"), "utf8")
  ) as { schemaVersion?: unknown };

  return document.schemaVersion;
}
