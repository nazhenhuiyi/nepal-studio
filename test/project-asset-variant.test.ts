import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  prepareProjectAssetVariantRecipe,
  registerProjectAssetVariantFromFile,
} from "../src/main/project/project-asset-variants";
import {
  readProjectDocument,
  writeProjectDocument,
} from "../src/main/project/project-document-store";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import type {
  Asset,
  Field,
  NepalProjectDocument,
  Page,
  SlotValue,
} from "../src/shared/types";

const now = "2026-05-29T00:00:00.000Z";

describe("project asset variants", () => {
  it("prepares a Codex image_gen recipe without writing project data", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
        pages: [
          page({
            id: "page-pull",
            templateId: "pull-tab",
            content: {},
          }),
        ],
      }),
    });
    const before = await readProjectDocument(fixture.dataDirectory, fixture.projectId);

    const result = await prepareProjectAssetVariantRecipe(
      fixture.dataDirectory,
      fixture.projectId,
      {
        recipeId: "portrait-paper-doll",
        sourceAssetId: "source-photo",
        target: { pageId: "page-pull", slotId: "pullCard" },
      }
    );
    const after = await readProjectDocument(fixture.dataDirectory, fixture.projectId);

    expect(after).toEqual(before);
    expect(result.recipe.id).toBe("portrait-paper-doll");
    expect(result.recipe.output.transparentBackground).toBe(true);
    expect(result.recipe.prompt).toContain("paper doll");
    expect(result.sourceAsset.absoluteFilePath).toBe(
      path.join(fixture.projectDirectory, "assets/original/source-photo/source.png")
    );
    expect(result.target).toMatchObject({
      pageId: "page-pull",
      slotId: "pullCard",
      slotLabel: "拉出后出现的角色",
    });
  });

  it("registers a generated PNG and binds it to a single pilot slot", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
        pages: [
          page({
            id: "page-pull",
            templateId: "pull-tab",
            content: {},
          }),
        ],
      }),
    });
    await writeGeneratedPng(fixture.projectDirectory, "tmp/imagegen/paper-doll.png");

    const result = await registerProjectAssetVariantFromFile(
      fixture.dataDirectory,
      fixture.projectId,
      {
        generatedFilePath: "tmp/imagegen/paper-doll.png",
        model: "codex-image_gen",
        prompt: "Custom prompt",
        recipeId: "portrait-paper-doll",
        sourceAssetId: "source-photo",
        target: { pageId: "page-pull", slotId: "pullCard" },
      }
    );
    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const storedPage = storedDocument.pages[0]!;
    const pullCard = storedPage.mechanism.content.pullCard as Extract<
      SlotValue,
      { type: "asset" }
    >;

    expect(result.asset.origin).toBe("ai");
    expect(result.asset.capabilities).toEqual([
      "paper-doll",
      "transparent-cutout",
    ]);
    expect(result.asset.derivation).toMatchObject({
      model: "codex-image_gen",
      outputCapability: "paper-doll",
      prompt: "Custom prompt",
      recipeId: "portrait-paper-doll",
      sourceAssetIds: ["source-photo"],
    });
    expect(pullCard.asset.ref).toMatchObject({
      assetId: result.asset.id,
      source: "project",
    });
    expect(storedDocument.assets.map((asset) => asset.id)).toContain(
      result.asset.id
    );
    await expect(
      readFile(path.join(fixture.projectDirectory, result.asset.file!.path))
    ).resolves.toEqual(Buffer.from("generated-png"));
  });

  it("appends a generated card to a pilot asset group slot", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
        pages: [
          page({
            id: "page-pocket",
            templateId: "pocket",
            content: {
              pocketItems: {
                assets: [assetUse("existing-card")],
                type: "assetGroup",
              },
            },
          }),
        ],
      }),
    });
    await writeGeneratedPng(fixture.projectDirectory, "tmp/imagegen/card.png");

    const result = await registerProjectAssetVariantFromFile(
      fixture.dataDirectory,
      fixture.projectId,
      {
        generatedFilePath: "tmp/imagegen/card.png",
        recipeId: "photo-vintage-card",
        sourceAssetId: "source-photo",
        target: { pageId: "page-pocket", slotId: "pocketItems" },
      }
    );
    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const pocketItems = storedDocument.pages[0]!.mechanism.content
      .pocketItems as Extract<SlotValue, { type: "assetGroup" }>;

    expect(result.asset.capabilities).toEqual(["photo-card"]);
    expect(
      pocketItems.assets.map((asset) =>
        asset.ref.source === "project" ? asset.ref.assetId : asset.ref.id
      )
    ).toEqual(["existing-card", result.asset.id]);
  });

  it("does not write project data when the generated file is invalid", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
        pages: [],
      }),
    });
    const before = await readProjectDocument(fixture.dataDirectory, fixture.projectId);

    await expect(
      registerProjectAssetVariantFromFile(fixture.dataDirectory, fixture.projectId, {
        generatedFilePath: "tmp/imagegen/card.jpg",
        recipeId: "photo-vintage-card",
        sourceAssetId: "source-photo",
      })
    ).rejects.toThrow("PNG");

    await expect(
      readProjectDocument(fixture.dataDirectory, fixture.projectId)
    ).resolves.toEqual(before);
    await expect(
      access(path.join(fixture.projectDirectory, "assets", "generated"))
    ).rejects.toThrow();
  });

  it("rejects unsupported source files before preparing a recipe", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [
          sourceAsset("source-note", {
            filePath: "assets/original/source-note/note.txt",
            mimeType: "text/plain",
          }),
        ],
        pages: [],
      }),
      sourceFilePath: "assets/original/source-note/note.txt",
      sourceFileText: "not an image",
    });

    await expect(
      prepareProjectAssetVariantRecipe(fixture.dataDirectory, fixture.projectId, {
        recipeId: "portrait-paper-doll",
        sourceAssetId: "source-note",
      })
    ).rejects.toThrow("暂时只支持 JPG、PNG 和 WebP 图片生成变体。");
  });
});

async function createProjectFixture({
  document,
  sourceFilePath = "assets/original/source-photo/source.png",
  sourceFileText = "source-png",
}: {
  document: NepalProjectDocument;
  sourceFilePath?: string;
  sourceFileText?: string;
}) {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-variant-"));
  const projectId = "asset-variant-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Asset Variant Test");
  await mkdir(path.dirname(path.join(projectDirectory, sourceFilePath)), {
    recursive: true,
  });
  await writeFile(path.join(projectDirectory, sourceFilePath), sourceFileText);
  await writeProjectDocument(dataDirectory, projectId, document);

  return { dataDirectory, projectDirectory, projectId };
}

async function writeGeneratedPng(projectDirectory: string, filePath: string) {
  const absolutePath = path.join(projectDirectory, filePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, "generated-png");
}

function baseDocument({
  assets,
  pages,
}: {
  assets: Asset[];
  pages: Page[];
}): NepalProjectDocument {
  return {
    schemaVersion: 1,
    assets,
    pages,
    createdAt: now,
    updatedAt: now,
  };
}

function sourceAsset(
  id: string,
  {
    filePath = "assets/original/source-photo/source.png",
    mimeType = "image/png",
  }: {
    filePath?: string;
    mimeType?: string;
  } = {}
): Asset {
  return {
    id,
    type: "photo",
    origin: "user",
    title: field(`素材 ${id}`),
    file: {
      path: filePath,
      mimeType,
      sizeBytes: 10,
    },
    people: field([]),
    tags: field([]),
    suggestedUses: field(["decoration"]),
    createdAt: now,
    updatedAt: now,
  };
}

function page({
  content,
  id,
  templateId,
}: {
  content: Record<string, SlotValue>;
  id: string;
  templateId: Page["mechanism"]["templateId"];
}): Page {
  return {
    id,
    order: 0,
    title: field("页面标题"),
    chapter: field("章节"),
    story: field("故事"),
    mechanism: {
      content,
      id: `${id}-mechanism`,
      skin: { id: "default" },
      templateId,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function assetUse(assetId: string) {
  return {
    ref: {
      assetId,
      source: "project" as const,
    },
  };
}

function field<T>(value: T): Field<T> {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}
