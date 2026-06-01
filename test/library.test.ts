import { access, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import schema from "../src/shared/schemas/project-document.schema.json";
import {
  addLibraryAssetToProject,
  ensureLibraryScaffold,
  listLibraryAssets,
  unlinkLibraryAssetFromProject,
} from "../src/main/library/nepal-library";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import type { GeneratedLibraryAsset } from "../src/shared/types";

describe("global asset library", () => {
  it("creates the library scaffold and filters unsafe asset paths", async () => {
    const dataDirectory = await createTempDataDirectory();
    const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
    const goodAsset = createStoredLibraryAsset({
      id: "asset-good",
      path: "assets/generated/asset-good.png",
    });

    await mkdir(path.join(libraryDirectory, "assets", "generated"), {
      recursive: true,
    });
    await writeFile(
      path.join(libraryDirectory, "assets", "generated", "asset-good.png"),
      Buffer.from("png")
    );
    await writeFile(
      path.join(libraryDirectory, "library.json"),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          assets: [
            goodAsset,
            createStoredLibraryAsset({
              id: "asset-bad",
              path: "../outside.png",
            }),
          ],
          updatedAt: new Date().toISOString(),
        },
        null,
        2
      )}\n`,
      "utf8"
    );

    const assets = await listLibraryAssets(dataDirectory);

    expect(assets).toHaveLength(1);
    expect(assets[0]?.id).toBe("asset-good");
    expect(assets[0]?.url).toContain("nepal-local://asset");
  });

  it("adds a library decoration asset to a project document", async () => {
    const dataDirectory = await createTempDataDirectory();
    const projectId = "test-project";
    const projectDirectory = path.join(dataDirectory, "projects", projectId);
    const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
    const libraryAsset = createStoredLibraryAsset({
      id: "asset-background",
      title: "温柔纸纹背景",
      category: "background",
      path: "assets/generated/asset-background.png",
      prompt:
        "Warm paper texture background, non-transparent, no text, handmade digital memory book.",
      tags: ["纸纹", "背景"],
    });

    await ensureProjectScaffold(projectDirectory, "Test Project");
    await mkdir(path.join(libraryDirectory, "assets", "generated"), {
      recursive: true,
    });
    await writeFile(
      path.join(libraryDirectory, "assets", "generated", "asset-background.png"),
      Buffer.from("paper")
    );
    await writeFile(
      path.join(libraryDirectory, "library.json"),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          assets: [libraryAsset],
          updatedAt: new Date().toISOString(),
        },
        null,
        2
      )}\n`,
      "utf8"
    );

    const result = await addLibraryAssetToProject(
      dataDirectory,
      projectId,
      libraryAsset.id
    );
    const projectDocument = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    );
    const ajv = new Ajv2020({ allErrors: true });

    addFormats(ajv);
    const validate = ajv.compile(schema);

    expect(result.asset.type).toBe("decoration");
    expect(result.asset.origin).toBe("ai");
    expect(result.asset.file?.path).toMatch(/^assets\/generated\//u);
    expect(result.libraryAsset.linkedProjectIds).toContain(projectId);
    expect(validate(projectDocument), JSON.stringify(validate.errors)).toBe(true);
  });

  it("validates project link input before creating the library scaffold", async () => {
    const dataDirectory = await createTempDataDirectory();

    await expect(
      addLibraryAssetToProject(dataDirectory, "../bad", "asset-good")
    ).rejects.toThrow("Project id is invalid.");
    await expect(
      unlinkLibraryAssetFromProject(dataDirectory, "test-project", "../bad")
    ).rejects.toThrow("Library asset id is invalid.");
    await expect(access(path.join(dataDirectory, "library"))).rejects.toMatchObject({
      code: "ENOENT",
    });
  });
});

async function createTempDataDirectory() {
  return mkdtemp(path.join(os.tmpdir(), "nepal-library-test-"));
}

function createStoredLibraryAsset(
  overrides: Partial<GeneratedLibraryAsset>
): GeneratedLibraryAsset {
  const now = new Date().toISOString();

  return {
    id: "asset-test",
    title: "测试素材",
    description: "测试素材描述",
    prompt: "Decorative test asset, non-transparent, no text.",
    tags: ["测试"],
    category: "other",
    path: "assets/generated/asset-test.png",
    mimeType: "image/png",
    sizeBytes: 3,
    linkedProjectIds: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
