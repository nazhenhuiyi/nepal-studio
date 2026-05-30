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
        transparentBackground: true,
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
    expect(result.generation.prompt).toContain("transparent background");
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
    await writeGeneratedImage(fixture.projectDirectory, "tmp/imagegen/sticker.png");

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
        transparentBackground: true,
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
    ).resolves.toEqual(Buffer.from("generated-png"));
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
        transparentBackground: true,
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

async function writeGeneratedImage(projectDirectory: string, relativePath: string) {
  const absolutePath = path.join(projectDirectory, relativePath);

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, "generated-png");
}

function field<T>(value: T, sourceIds?: string[]): Field<T> {
  return {
    value,
    origin: "ai",
    confirmedByUser: true,
    ...(sourceIds?.length ? { sourceIds } : {}),
  };
}
