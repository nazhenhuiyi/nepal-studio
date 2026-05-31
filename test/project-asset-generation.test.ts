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
import { deleteProjectAsset } from "../src/main/project/delete-project-asset";
import {
  prepareProjectAssetGeneration,
  registerGeneratedProjectAssetsFromFiles,
  registerGeneratedProjectAssetFromFile,
} from "../src/main/project/project-asset-generation";
import {
  readProjectDocument,
  writeProjectDocument,
} from "../src/main/project/project-document-store";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import type {
  Asset,
  Field,
  NepalProjectDocument,
} from "../src/shared/types";

const now = "2026-05-30T00:00:00.000Z";
const transparentPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAYAAABWKLW/AAAAGklEQVR4nGNgYGBg+M/A0MAAA/8ZGP4zoAMAWF4DfifO8ZMAAAAASUVORK5CYII=",
  "base64"
);
const opaquePng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAYAAABWKLW/AAAAFUlEQVR4nGP89e3dfwYoYGJAAigcAI2bA+PGOLtyAAAAAElFTkSuQmCC",
  "base64"
);

describe("project asset generation", () => {
  it("prepares a project asset generation plan without writing project data", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
      }),
    });
    const before = await readProjectDocument(fixture.dataDirectory, fixture.projectId);

    const result = await prepareProjectAssetGeneration(
      fixture.dataDirectory,
      fixture.projectId,
      {
        outputCapability: "magnet-card",
        sourceAssetIds: ["source-photo"],
        suggestedUses: ["decoration"],
        tags: ["生日", "冰箱贴"],
        title: "生日冰箱贴",
        userRequest: "用这张照片生成一个生日冰箱贴",
      }
    );
    const after = await readProjectDocument(fixture.dataDirectory, fixture.projectId);

    expect(after).toEqual(before);
    expect(result.generation).toMatchObject({
      outputCapability: "magnet-card",
      output: {
        mimeTypes: ["image/png"],
        transparentBackground: true,
      },
      recipeId: "project-asset-generation",
    });
    expect(result.generation.prompt).toContain("生日冰箱贴");
    expect(result.generation.prompt).toContain("cutout-ready");
    expect(result.generation.prompt).toContain("#00ff00 chroma-key background");
    expect(result.assetPlan).toMatchObject({
      sourceAssetIds: ["source-photo"],
      suggestedUses: ["decoration"],
      tags: ["生日", "冰箱贴", "AI生成"],
      title: "生日冰箱贴",
      type: "decoration",
    });
    expect(result.sourceAssets[0]).toMatchObject({
      absoluteFilePath: path.join(
        fixture.projectDirectory,
        "assets/original/source-photo/source.png"
      ),
      id: "source-photo",
    });
  });

  it("registers a pure description generated project asset", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument(),
    });
    await writeGeneratedImage(
      fixture.projectDirectory,
      "tmp/imagegen/sticker.png",
      transparentPng
    );

    const result = await registerGeneratedProjectAssetFromFile(
      fixture.dataDirectory,
      fixture.projectId,
      {
        generatedFilePath: "tmp/imagegen/sticker.png",
        outputCapability: "transparent-cutout",
        prompt: "Cute handmade birthday sticker prompt",
        suggestedUses: ["decoration"],
        tags: ["生日", "贴纸"],
        title: "生日贴纸",
        userRequest: "生成一个生日贴纸",
      }
    );
    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const storedAsset = storedDocument.assets[0]!;

    expect(storedAsset).toMatchObject({
      id: result.asset.id,
      origin: "ai",
      type: "decoration",
      capabilities: ["transparent-cutout"],
    });
    expect(storedAsset.derivation).toMatchObject({
      outputCapability: "transparent-cutout",
      prompt: expect.stringContaining("Cute handmade birthday sticker prompt"),
      recipeId: "project-asset-generation",
      sourceAssetIds: [],
    });
    expect(storedAsset.file?.path).toMatch(/^assets\/generated\/project\/.+\.png$/u);
    await expect(
      readFile(path.join(fixture.projectDirectory, storedAsset.file!.path))
    ).resolves.toEqual(transparentPng);
  });

  it("treats generation title placeholders as missing metadata", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument(),
    });
    await writeGeneratedImage(
      fixture.projectDirectory,
      "tmp/imagegen/background.png",
      opaquePng
    );

    const result = await registerGeneratedProjectAssetFromFile(
      fixture.dataDirectory,
      fixture.projectId,
      {
        generatedFilePath: "tmp/imagegen/background.png",
        outputCapability: "background-scene",
        title: "由登记工具推断",
        userRequest: "生成一张柔和生日背景纸，暖白底，适合作为祝福书页面背景",
      }
    );

    expect(result.asset.title.value).toBe(
      "生成一张柔和生日背景纸，暖白底，适合作为祝福书页"
    );
    expect(result.asset.title.value).not.toBe("由登记工具推断");
  });

  it("rejects transparent-cutout registration when the PNG has no alpha cutout", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument(),
    });
    await writeGeneratedImage(
      fixture.projectDirectory,
      "tmp/imagegen/sticker.png",
      opaquePng
    );

    await expect(
      registerGeneratedProjectAssetFromFile(
        fixture.dataDirectory,
        fixture.projectId,
        {
          generatedFilePath: "tmp/imagegen/sticker.png",
          outputCapability: "transparent-cutout",
          prompt: "Cute handmade birthday sticker prompt",
          title: "生日贴纸",
          userRequest: "生成一个生日贴纸",
        }
      )
    ).rejects.toThrow("透明像素");

    await expect(
      readProjectDocument(fixture.dataDirectory, fixture.projectId)
    ).resolves.toMatchObject({
      assets: [],
    });
  });

  it("rejects alpha-output capability registration without an alpha cutout", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument(),
    });
    await writeGeneratedImage(
      fixture.projectDirectory,
      "tmp/imagegen/magnet.png",
      opaquePng
    );

    await expect(
      registerGeneratedProjectAssetFromFile(
        fixture.dataDirectory,
        fixture.projectId,
        {
          generatedFilePath: "tmp/imagegen/magnet.png",
          outputCapability: "magnet-card",
          title: "生日冰箱贴",
          userRequest: "生成一个生日冰箱贴",
        }
      )
    ).rejects.toThrow("透明像素");

    await expect(
      readProjectDocument(fixture.dataDirectory, fixture.projectId)
    ).resolves.toMatchObject({
      assets: [],
    });
  });

  it("keeps derivation sources and deletes generated files cleanly", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
      }),
    });
    await writeGeneratedImage(fixture.projectDirectory, "tmp/imagegen/magnet.png");

    const result = await registerGeneratedProjectAssetFromFile(
      fixture.dataDirectory,
      fixture.projectId,
      {
        generatedFilePath: "tmp/imagegen/magnet.png",
        outputCapability: "magnet-card",
        sourceAssetIds: ["source-photo"],
        title: "生日头像冰箱贴",
        userRequest: "参考照片生成生日头像冰箱贴",
      }
    );
    const generatedPath = result.asset.file!.path;

    expect(result.asset.title.sourceIds).toEqual(["source-photo"]);
    expect(result.asset.derivation?.sourceAssetIds).toEqual(["source-photo"]);

    await deleteProjectAsset(
      fixture.dataDirectory,
      fixture.projectId,
      result.asset.id
    );

    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );

    expect(storedDocument.assets.map((asset) => asset.id)).toEqual([
      "source-photo",
    ]);
    await expect(
      access(path.join(fixture.projectDirectory, generatedPath))
    ).rejects.toThrow();
  });

  it("registers split batch project assets in one project write", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument({
        assets: [sourceAsset("source-photo")],
      }),
    });
    await writeGeneratedImage(fixture.projectDirectory, "tmp/imagegen/magnet-01.png");
    await writeGeneratedImage(fixture.projectDirectory, "tmp/imagegen/magnet-02.png");
    await writeGeneratedImage(fixture.projectDirectory, "tmp/imagegen/magnet-03.png");

    const result = await registerGeneratedProjectAssetsFromFiles(
      fixture.dataDirectory,
      fixture.projectId,
      {
        generatedFilePaths: [
          "tmp/imagegen/magnet-01.png",
          "tmp/imagegen/magnet-02.png",
          "tmp/imagegen/magnet-03.png",
        ],
        outputCapability: "magnet-card",
        prompt: "A clean sheet of three handmade birthday magnet units.",
        sourceAssetIds: ["source-photo"],
        tags: ["生日", "冰箱贴"],
        title: "生日头像冰箱贴",
        userRequest: "生成 3 个生日冰箱贴并切分成单元",
      }
    );
    const storedDocument = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const generatedAssets = storedDocument.assets.filter(
      (asset) => asset.origin === "ai"
    );

    expect(result.assets).toHaveLength(3);
    expect(result.copiedTo).toHaveLength(3);
    expect(generatedAssets.map((asset) => asset.title.value)).toEqual([
      "生日头像冰箱贴 1",
      "生日头像冰箱贴 2",
      "生日头像冰箱贴 3",
    ]);
    expect(new Set(generatedAssets.map((asset) => asset.id)).size).toBe(3);
    expect(
      generatedAssets.map((asset) => asset.derivation?.sourceAssetIds)
    ).toEqual([["source-photo"], ["source-photo"], ["source-photo"]]);
    expect(generatedAssets.map((asset) => asset.capabilities)).toEqual([
      ["magnet-card", "transparent-cutout"],
      ["magnet-card", "transparent-cutout"],
      ["magnet-card", "transparent-cutout"],
    ]);

    for (const copiedTo of result.copiedTo) {
      expect(copiedTo).toMatch(/^assets\/generated\/project\/.+\.png$/u);
      await expect(
        readFile(path.join(fixture.projectDirectory, copiedTo))
      ).resolves.toEqual(transparentPng);
    }
  });

  it("rejects oversized batch registration without writing project assets", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument(),
    });

    await expect(
      registerGeneratedProjectAssetsFromFiles(
        fixture.dataDirectory,
        fixture.projectId,
        {
          generatedFilePaths: Array.from(
            { length: 21 },
            (_, index) => `tmp/imagegen/magnet-${index + 1}.png`
          ),
          prompt: "A large batch of handmade magnets.",
          title: "批量冰箱贴",
          userRequest: "生成很多冰箱贴",
        }
      )
    ).rejects.toThrow("一次最多登记 20 个素材");

    await expect(
      readProjectDocument(fixture.dataDirectory, fixture.projectId)
    ).resolves.toMatchObject({
      assets: [],
    });
  });

  it("rejects malformed batch paths without dropping units", async () => {
    const fixture = await createProjectFixture({
      document: baseDocument(),
    });
    await writeGeneratedImage(fixture.projectDirectory, "tmp/imagegen/magnet-01.png");

    await expect(
      registerGeneratedProjectAssetsFromFiles(
        fixture.dataDirectory,
        fixture.projectId,
        {
          generatedFilePaths: ["tmp/imagegen/magnet-01.png", ""],
          prompt: "Two handmade magnet units.",
          title: "批量冰箱贴",
          userRequest: "生成 2 个冰箱贴",
        }
      )
    ).rejects.toThrow("generatedFilePaths[1] 必须是非空字符串");

    await expect(
      readProjectDocument(fixture.dataDirectory, fixture.projectId)
    ).resolves.toMatchObject({
      assets: [],
    });
  });
});

async function createProjectFixture({
  document,
}: {
  document: NepalProjectDocument;
}) {
  const dataDirectory = await mkdtemp(
    path.join(os.tmpdir(), "nepal-project-asset-generation-")
  );
  const projectId = "project-asset-generation-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Project Asset Generation Test");
  await writeSourceImage(projectDirectory, "source-photo");
  await writeProjectDocument(dataDirectory, projectId, document);

  return { dataDirectory, projectDirectory, projectId };
}

function baseDocument(
  overrides: Partial<NepalProjectDocument> = {}
): NepalProjectDocument {
  return {
    schemaVersion: 1,
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function sourceAsset(id: string): Asset {
  return {
    id,
    type: "photo",
    origin: "user",
    title: field(`素材 ${id}`),
    file: {
      path: `assets/original/${id}/source.png`,
      mimeType: "image/png",
      sizeBytes: 6,
    },
    people: field<string[]>([]),
    tags: field<string[]>(["生日"]),
    suggestedUses: field<Asset["suggestedUses"]["value"]>(["decoration"]),
    createdAt: now,
    updatedAt: now,
  };
}

async function writeSourceImage(projectDirectory: string, assetId: string) {
  const relativePath = `assets/original/${assetId}/source.png`;
  const absolutePath = path.join(projectDirectory, relativePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, "source");
}

async function writeGeneratedImage(
  projectDirectory: string,
  relativePath: string,
  content: Buffer | string = transparentPng
) {
  const absolutePath = path.join(projectDirectory, relativePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, content);
}

function field<T>(value: T, sourceIds?: string[]): Field<T> {
  return {
    value,
    origin: "ai",
    confirmedByUser: true,
    ...(sourceIds?.length ? { sourceIds } : {}),
  };
}
