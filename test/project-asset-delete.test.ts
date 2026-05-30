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
import { ensureLibraryScaffold, listLibraryAssets } from "../src/main/library/nepal-library";
import { deleteProjectAsset } from "../src/main/project/delete-project-asset";
import {
  readProjectDocument,
  writeProjectDocument,
} from "../src/main/project/project-document-store";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import type {
  Asset,
  Field,
  GeneratedLibraryAsset,
  NepalProjectDocument,
  Page,
  PageDecoration,
  SlotValue,
} from "../src/shared/types";

const now = "2026-05-24T00:00:00.000Z";

describe("project asset deletion", () => {
  it("deletes a project asset and cascades project references, notes, files, and empty folders", async () => {
    const fixture = await createProjectFixture();
    const deleteId = "asset-delete";
    const keepId = "asset-keep";
    const uploadDirectory = path.join(
      fixture.projectDirectory,
      "assets",
      "original",
      "upload-delete"
    );
    const filePath = "assets/original/upload-delete/photo.png";

    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(path.join(fixture.projectDirectory, filePath), "photo");
    await writeFile(
      path.join(fixture.projectDirectory, "notes", "asset-index.md"),
      [
        "# Asset Index",
        `| \`${deleteId}\` | 要删除 | ${filePath} |`,
        `| \`${deleteId}-extra\` | 前缀相似但要保留 | assets/original/extra.png |`,
        `| \`${keepId}\` | 要保留 | assets/original/keep.png |`,
        "",
      ].join("\n"),
      "utf8"
    );
    await writeFile(
      path.join(fixture.projectDirectory, "notes", "brief.md"),
      `# 礼物书创作底稿\n\n## 真实记忆\n\n- ${deleteId} 这一行应被清掉。\n- 这一行保留。\n`,
      "utf8"
    );
    await writeFile(
      path.join(fixture.projectDirectory, "notes", "custom.md"),
      `# Custom Notes\n\n- ${deleteId} 自定义笔记里的引用也要清理。\n- 自定义笔记保留行。\n`,
      "utf8"
    );
    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [
        asset(deleteId, { filePath }),
        asset(keepId, { sourceIds: [deleteId] }),
      ],
      pages: [
        page({
          content: {
            accordionItems: assetGroupSlot([deleteId, keepId]),
            photoAsset: assetSlot(deleteId),
            photoCaption: {
              type: "text",
              field: field("照片说明", [deleteId]),
            },
          },
          skinOverrides: {
            backgroundAsset: assetSlot(deleteId) as Extract<
              SlotValue,
              { type: "asset" }
            >,
          },
          titleSourceIds: [deleteId],
        }),
      ],
    });
    const documentWithDecoration = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...documentWithDecoration,
      pages: [
        {
          ...documentWithDecoration.pages[0]!,
          layout: {
            decorations: [
              pageDecoration("decoration-delete", deleteId),
              pageDecoration("decoration-keep", keepId),
            ],
          },
        },
      ],
    });

    const result = await deleteProjectAsset(
      fixture.dataDirectory,
      fixture.projectId,
      deleteId
    );
    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const storedPage = storedDocument.pages[0]!;
    const assetGroup = storedPage.mechanism.content.accordionItems as Extract<
      SlotValue,
      { type: "assetGroup" }
    >;
    const assetIndex = await readFile(
      path.join(fixture.projectDirectory, "notes", "asset-index.md"),
      "utf8"
    );
    const brief = await readFile(
      path.join(fixture.projectDirectory, "notes", "brief.md"),
      "utf8"
    );
    const customNote = await readFile(
      path.join(fixture.projectDirectory, "notes", "custom.md"),
      "utf8"
    );

    expect(result.document.assets.map((candidate) => candidate.id)).toEqual([
      keepId,
    ]);
    expect(storedDocument.assets[0]?.title.sourceIds).toBeUndefined();
    expect(storedPage.title.sourceIds).toBeUndefined();
    expect(
      (storedPage.mechanism.content.photoCaption as Extract<
        SlotValue,
        { type: "text" }
      >).field.sourceIds
    ).toBeUndefined();
    expect(storedPage.mechanism.content.photoAsset).toBeUndefined();
    expect(assetGroup.assets.map((assetUse) => assetUse.ref)).toEqual([
      { assetId: keepId, source: "project" },
    ]);
    expect(storedPage.mechanism.skin.overrides).toBeUndefined();
    expect(storedPage.layout?.decorations?.map((decoration) => decoration.id)).toEqual([
      "decoration-keep",
    ]);
    expect(result.deletedFilePaths).toEqual([filePath]);
    expect(result.updatedNotePaths).toEqual(
      expect.arrayContaining([
        "notes/asset-index.md",
        "notes/custom.md",
        "notes/brief.md",
      ])
    );
    expect(result.stats).toMatchObject({
      removedAssets: 1,
      removedPageReferences: 4,
      removedSourceIds: 3,
      unlinkedLibraryAsset: false,
    });
    expect(assetIndex).not.toContain(`\`${deleteId}\``);
    expect(assetIndex).not.toContain(filePath);
    expect(assetIndex).toContain(`${deleteId}-extra`);
    expect(assetIndex).toContain(keepId);
    expect(brief).not.toContain(deleteId);
    expect(brief).toContain("这一行保留");
    expect(customNote).not.toContain(deleteId);
    expect(customNote).toContain("自定义笔记保留行");
    await expect(access(path.join(fixture.projectDirectory, filePath))).rejects.toThrow();
    await expect(access(uploadDirectory)).rejects.toThrow();
  });

  it("skips unsafe file paths while still removing project metadata", async () => {
    const fixture = await createProjectFixture();
    const outsidePath = path.join(fixture.dataDirectory, "outside.png");

    await writeFile(outsidePath, "outside");
    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-unsafe", { filePath: "../outside.png" })],
      pages: [],
    });

    const result = await deleteProjectAsset(
      fixture.dataDirectory,
      fixture.projectId,
      "asset-unsafe"
    );
    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );

    expect(storedDocument.assets).toHaveLength(0);
    expect(result.deletedFilePaths).toEqual([]);
    expect(result.warnings).toContain("已跳过不受控的素材文件路径：../outside.png");
    await expect(readFile(outsidePath, "utf8")).resolves.toBe("outside");
  });

  it("warns when an owned file is already missing but still cleans the document", async () => {
    const fixture = await createProjectFixture();
    const filePath = "assets/original/missing/photo.png";

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-missing-file", { filePath })],
      pages: [],
    });

    const result = await deleteProjectAsset(
      fixture.dataDirectory,
      fixture.projectId,
      "asset-missing-file"
    );
    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );

    expect(storedDocument.assets).toHaveLength(0);
    expect(result.deletedFilePaths).toEqual([]);
    expect(result.warnings).toContain(`素材文件已不存在：${filePath}`);
  });

  it("unlinks imported library assets without deleting the global library original", async () => {
    const fixture = await createProjectFixture();
    const libraryDirectory = await ensureLibraryScaffold(fixture.dataDirectory);
    const libraryAssetId = "asset-global";
    const projectAssetId = `library-${libraryAssetId}`;
    const libraryFilePath = path.join(
      libraryDirectory,
      "assets",
      "generated",
      `${libraryAssetId}.png`
    );
    const projectFilePath = `assets/generated/${projectAssetId}.png`;

    await mkdir(path.dirname(libraryFilePath), { recursive: true });
    await writeFile(libraryFilePath, "global");
    await writeFile(
      path.join(libraryDirectory, "library.json"),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          assets: [
            libraryAsset({
              id: libraryAssetId,
              linkedProjectIds: [fixture.projectId],
              path: `assets/generated/${libraryAssetId}.png`,
            }),
          ],
          updatedAt: now,
        },
        null,
        2
      )}\n`,
      "utf8"
    );
    await mkdir(
      path.join(fixture.projectDirectory, "assets", "generated"),
      { recursive: true }
    );
    await writeFile(path.join(fixture.projectDirectory, projectFilePath), "copy");
    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [
        asset(projectAssetId, {
          filePath: projectFilePath,
          origin: "ai",
          type: "decoration",
        }),
      ],
      pages: [],
    });

    const result = await deleteProjectAsset(
      fixture.dataDirectory,
      fixture.projectId,
      projectAssetId
    );
    const libraryAssets = await listLibraryAssets(fixture.dataDirectory);

    expect(result.stats.unlinkedLibraryAsset).toBe(true);
    expect(libraryAssets[0]?.linkedProjectIds).toEqual([]);
    await expect(readFile(libraryFilePath, "utf8")).resolves.toBe("global");
    await expect(
      access(path.join(fixture.projectDirectory, projectFilePath))
    ).rejects.toThrow();
  });
});

async function createProjectFixture() {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-asset-delete-"));
  const projectId = "asset-delete-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Asset Delete Test");

  return { dataDirectory, projectDirectory, projectId };
}

function baseDocument(): NepalProjectDocument {
  return {
    schemaVersion: 1,
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function asset(
  id: string,
  options: {
    filePath?: string;
    origin?: Asset["origin"];
    sourceIds?: string[];
    type?: Asset["type"];
  } = {}
): Asset {
  return {
    id,
    type: options.type ?? "photo",
    origin: options.origin ?? "user",
    title: field(`素材 ${id}`, options.sourceIds),
    ...(options.filePath
      ? {
          file: {
            path: options.filePath,
            mimeType: "image/png",
            sizeBytes: 5,
          },
        }
      : {}),
    people: field<string[]>([]),
    tags: field<string[]>([]),
    suggestedUses: field<Asset["suggestedUses"]["value"]>(["polaroid"]),
    createdAt: now,
    updatedAt: now,
  };
}

function page({
  content,
  skinOverrides,
  titleSourceIds,
}: {
  content: Record<string, SlotValue>;
  skinOverrides?: NonNullable<Page["mechanism"]["skin"]["overrides"]>;
  titleSourceIds?: string[];
}): Page {
  return {
    id: "page-1",
    order: 0,
    title: field("素材测试页", titleSourceIds),
    chapter: field("测试章节"),
    story: field("这一页用于测试素材删除。"),
    mechanism: {
      id: "mechanism-1",
      templateId: "polaroid",
      content,
      skin: {
        id: "default",
        ...(skinOverrides ? { overrides: skinOverrides } : {}),
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function assetSlot(assetId: string): SlotValue {
  return {
    type: "asset",
    asset: {
      ref: {
        assetId,
        source: "project",
      },
    },
  };
}

function assetGroupSlot(assetIds: string[]): SlotValue {
  return {
    type: "assetGroup",
    assets: assetIds.map((assetId) => ({
      ref: {
        assetId,
        source: "project",
      },
    })),
  };
}

function pageDecoration(id: string, assetId: string): PageDecoration {
  return {
    assetRef: {
      assetId,
      source: "project",
    },
    createdAt: now,
    id,
    kind: "sticker",
    placement: {
      height: 120,
      rotation: -4,
      width: 120,
      x: 300,
      y: 620,
      zIndex: 80,
    },
    title: id,
    updatedAt: now,
    variantId: assetId,
  };
}

function field<T>(value: T, sourceIds?: string[]): Field<T> {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
    ...(sourceIds?.length ? { sourceIds } : {}),
  };
}

function libraryAsset(
  overrides: Partial<GeneratedLibraryAsset>
): GeneratedLibraryAsset {
  return {
    id: "asset-global",
    title: "全局素材",
    description: "全局素材描述",
    prompt: "Global test image.",
    tags: ["测试"],
    category: "other",
    path: "assets/generated/asset-global.png",
    mimeType: "image/png",
    sizeBytes: 6,
    linkedProjectIds: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}
