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
const transparentPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAYAAABWKLW/AAAAGklEQVR4nGNgYGBg+M/A0MAAA/8ZGP4zoAMAWF4DfifO8ZMAAAAASUVORK5CYII=",
  "base64"
);
const opaquePng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAYAAABWKLW/AAAAFUlEQVR4nGP89e3dfwYoYGJAAigcAI2bA+PGOLtyAAAAAElFTkSuQmCC",
  "base64"
);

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

  it("prepares scene recipes as style-transfer backgrounds without technical metadata", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [
          sourceAsset("source-photo", {
            description:
              "晚上室内餐厅里，一位女生双手捧着一杯啤酒，镜头贴近，表情很安静。文件元数据记录拍摄于 2025-09-21 19:38（日本时间），坐标约 34.720095, 135.483485。",
          }),
        ],
        pages: [
          page({
            id: "page-window",
            templateId: "open-window",
            content: {},
          }),
        ],
      }),
    });

    const result = await prepareProjectAssetVariantRecipe(
      fixture.dataDirectory,
      fixture.projectId,
      {
        recipeId: "photo-window-scene",
        sourceAssetId: "source-photo",
        target: { pageId: "page-window", slotId: "windowImage" },
      }
    );

    expect(result.recipe.prompt).toContain("standalone stylized scene");
    expect(result.recipe.prompt).toContain("complete rectangular visual");
    expect(result.recipe.prompt).toContain("different page layouts");
    expect(result.recipe.prompt).toContain("Do not include page-specific hardware");
    expect(result.recipe.prompt).not.toContain("seen through a small window");
    expect(result.recipe.prompt).not.toContain("opening window doors");
    expect(result.recipe.prompt).not.toContain("文件元数据");
    expect(result.recipe.prompt).not.toContain("2025-09-21");
    expect(result.recipe.prompt).not.toContain("34.720095");
    expect(result.recipe.prompt).not.toContain("720095");
    expect(result.recipe.prompt).not.toContain("135.483485");
    expect(result.recipe.prompt).not.toContain("483485");
  });

  it("prepares birthday handmade object recipes with decoration metadata", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
        pages: [],
      }),
    });
    const cases = [
      {
        decorationKind: "sticker",
        outputCapability: "transparent-cutout",
        promptText: "birthday sticker",
        recipeId: "birthday-portrait-sticker",
      },
      {
        decorationKind: "postage-stamp",
        outputCapability: "stamp",
        promptText: "stamp-style",
        recipeId: "birthday-portrait-stamp",
      },
      {
        decorationKind: "postmark",
        outputCapability: "stamp",
        promptText: "birthday postmark",
        recipeId: "birthday-postmark",
      },
      {
        decorationKind: "sticker",
        outputCapability: "magnet-card",
        promptText: "fridge magnet",
        recipeId: "birthday-fridge-magnet",
      },
    ] as const;

    for (const item of cases) {
      const result = await prepareProjectAssetVariantRecipe(
        fixture.dataDirectory,
        fixture.projectId,
        {
          recipeId: item.recipeId,
          sourceAssetId: "source-photo",
        }
      );

      expect(result.recipe.outputCapability).toBe(item.outputCapability);
      expect(result.recipe.output.transparentBackground).toBe(true);
      expect(result.recipe.recommendedDecorationKind).toBe(item.decorationKind);
      expect(result.recipe.prompt).toContain(item.promptText);
      expect(result.recipe.prompt).toContain("#00ff00 chroma-key background");
    }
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
    ).resolves.toEqual(transparentPng);
  });

  it("rejects transparent variant PNGs without an alpha cutout", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
        pages: [],
      }),
    });
    await writeGeneratedPng(
      fixture.projectDirectory,
      "tmp/imagegen/birthday-sticker.png",
      opaquePng
    );

    await expect(
      registerProjectAssetVariantFromFile(fixture.dataDirectory, fixture.projectId, {
        generatedFilePath: "tmp/imagegen/birthday-sticker.png",
        recipeId: "birthday-portrait-sticker",
        sourceAssetId: "source-photo",
      })
    ).rejects.toThrow("透明像素");

    await expect(
      readProjectDocument(fixture.dataDirectory, fixture.projectId)
    ).resolves.toMatchObject({
      assets: [expect.objectContaining({ id: "source-photo" })],
    });
  });

  it("registers birthday generated assets as custom page decorations", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
        pages: [
          page({
            id: "page-cover",
            templateId: "cover",
            content: {},
          }),
        ],
      }),
    });
    await writeGeneratedPng(
      fixture.projectDirectory,
      "tmp/imagegen/birthday-magnet.png"
    );

    const result = await registerProjectAssetVariantFromFile(
      fixture.dataDirectory,
      fixture.projectId,
      {
        decorationTarget: {
          kind: "sticker",
          pageId: "page-cover",
          placement: {
            height: 174,
            rotation: -6,
            width: 142,
            x: 420,
            y: 620,
            zIndex: 88,
          },
        },
        generatedFilePath: "tmp/imagegen/birthday-magnet.png",
        model: "codex-image_gen",
        prompt: "Birthday magnet prompt",
        recipeId: "birthday-fridge-magnet",
        sourceAssetId: "source-photo",
      }
    );
    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const storedPage = storedDocument.pages[0]!;
    const decoration = storedPage.layout?.decorations?.[0];

    expect(result.asset.capabilities).toEqual([
      "magnet-card",
      "transparent-cutout",
    ]);
    expect(result.asset.suggestedUses.value).toEqual(["decoration", "pocket"]);
    expect(result.asset.derivation).toMatchObject({
      outputCapability: "magnet-card",
      prompt: "Birthday magnet prompt",
      recipeId: "birthday-fridge-magnet",
      sourceAssetIds: ["source-photo"],
    });
    expect(decoration).toMatchObject({
      assetRef: {
        assetId: result.asset.id,
        source: "project",
      },
      kind: "sticker",
      placement: {
        height: 174,
        rotation: -6,
        width: 142,
        x: 420,
        y: 620,
        zIndex: 88,
      },
      variantId: result.asset.id,
    });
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

  it("rejects generated PNGs outside tmp/imagegen before writing project data", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
        pages: [],
      }),
    });
    await writeGeneratedPng(fixture.projectDirectory, "assets/generated/card.png");
    const before = await readProjectDocument(fixture.dataDirectory, fixture.projectId);

    await expect(
      registerProjectAssetVariantFromFile(fixture.dataDirectory, fixture.projectId, {
        generatedFilePath: "assets/generated/card.png",
        recipeId: "photo-vintage-card",
        sourceAssetId: "source-photo",
      })
    ).rejects.toThrow("tmp/imagegen");

    await expect(
      readProjectDocument(fixture.dataDirectory, fixture.projectId)
    ).resolves.toEqual(before);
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

async function writeGeneratedPng(
  projectDirectory: string,
  filePath: string,
  content: Buffer | string = transparentPng
) {
  const absolutePath = path.join(projectDirectory, filePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, content);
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
    description,
    filePath = "assets/original/source-photo/source.png",
    mimeType = "image/png",
  }: {
    description?: string;
    filePath?: string;
    mimeType?: string;
  } = {}
): Asset {
  return {
    id,
    type: "photo",
    origin: "user",
    title: field(`素材 ${id}`),
    ...(description ? { description: field(description) } : {}),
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
