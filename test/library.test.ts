import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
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
  runLibraryTurn,
  saveLibraryImageAttachments,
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

  it("runs a fake library turn and saves generated asset metadata", async () => {
    const dataDirectory = await createTempDataDirectory();
    const result = await runLibraryTurn(
      dataDirectory,
      {
        conversationId: "draft-library-test",
        userRequest: "生成几张金色小星星",
      },
      {
        planner: async () => ({
          value: {
            action: "created",
            reply: "可以，已经准备生成。",
            summary: "金色星星装饰素材",
            assets: [
              {
                title: "金色小星星",
                description: "适合点缀光照机关页面。",
                category: "sticker",
                tags: ["星星", "金色", "光照"],
                prompt:
                  "Small golden star decorations, non-transparent background, no text, handmade digital memory book.",
              },
            ],
          },
          threadId: "thread-test",
          usage: null,
        }),
        imageGenerator: async () => ({
          content: Buffer.from("fake-png"),
          mimeType: "image/png",
        }),
      }
    );

    expect(result.createdAssets).toHaveLength(1);
    expect(result.assets).toHaveLength(1);
    expect(result.conversation.status).toBe("completed");
    expect(result.messages.some((message) => message.role === "assistant")).toBe(
      true
    );

    const generatedPath = path.join(
      dataDirectory,
      "library",
      ...(result.createdAssets[0]?.path.split("/") ?? [])
    );
    await expect(readFile(generatedPath, "utf8")).resolves.toBe("fake-png");
  });

  it("saves reference images and passes them through library turns", async () => {
    const dataDirectory = await createTempDataDirectory();
    const referenceContent = Buffer.from("reference");
    const saved = await saveLibraryImageAttachments(dataDirectory, [
      {
        name: "paper mood.png",
        mimeType: "image/png",
        size: referenceContent.byteLength,
        content: referenceContent.buffer.slice(
          referenceContent.byteOffset,
          referenceContent.byteOffset + referenceContent.byteLength
        ),
      },
    ]);
    const attachment = saved.attachments[0];

    expect(attachment?.path).toMatch(/^assets\/references\//u);
    expect(attachment?.url).toMatch(/^data:image\/png;base64,/u);

    const result = await runLibraryTurn(
      dataDirectory,
      {
        conversationId: "draft-reference-test",
        userRequest: "参考这张图生成纸纹边框",
        attachments: saved.attachments.map(
          ({ id, type, name, mimeType, size, path }) => ({
            id,
            type,
            name,
            mimeType,
            size,
            path,
          })
        ),
      },
      {
        planner: async ({ attachments }) => {
          expect(attachments).toHaveLength(1);

          return {
            value: {
              action: "created",
              reply: "已根据参考图准备生成。",
              summary: "参考图纸纹边框",
              assets: [
                {
                  title: "参考纸纹边框",
                  description: "保留参考图的温柔纸纹气质。",
                  category: "border",
                  tags: ["纸纹", "边框"],
                  prompt:
                    "Decorative paper texture border inspired by uploaded reference image, non-transparent background, no text, suitable for a handmade digital memory book.",
                },
              ],
            },
            threadId: "thread-reference-test",
            usage: null,
          };
        },
        imageGenerator: async ({ attachments }) => {
          expect(attachments).toHaveLength(1);

          return {
            content: Buffer.from("reference-output"),
            mimeType: "image/png",
          };
        },
      }
    );

    const userMessage = result.messages.find((message) => message.role === "user");

    expect(result.createdAssets).toHaveLength(1);
    expect(userMessage?.attachments?.[0]?.url).toContain("nepal-local://asset");
  });

  it("adds a library decoration asset to a project document", async () => {
    const dataDirectory = await createTempDataDirectory();
    const projectId = "test-project";
    const projectDirectory = path.join(dataDirectory, "projects", projectId);

    await ensureProjectScaffold(projectDirectory, "Test Project", projectId);
    await makeProjectSchemaValid(projectDirectory);

    const generated = await runLibraryTurn(
      dataDirectory,
      {
        conversationId: "draft-add-test",
        userRequest: "生成纸纹背景",
      },
      {
        planner: async () => ({
          value: {
            action: "created",
            reply: "已准备纸纹背景。",
            summary: "纸纹背景",
            assets: [
              {
                title: "温柔纸纹背景",
                description: "适合做记忆书页面底纹。",
                category: "background",
                tags: ["纸纹", "背景"],
                prompt:
                  "Warm paper texture background, non-transparent, no text, handmade digital memory book.",
              },
            ],
          },
          threadId: "thread-add-test",
          usage: null,
        }),
        imageGenerator: async () => ({
          content: Buffer.from("paper"),
          mimeType: "image/png",
        }),
      }
    );
    const assetId = generated.createdAssets[0]?.id;

    expect(assetId).toBeTruthy();

    const result = await addLibraryAssetToProject(
      dataDirectory,
      projectId,
      assetId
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

async function makeProjectSchemaValid(projectDirectory: string) {
  const projectJsonPath = path.join(projectDirectory, "project.json");
  const projectDocument = JSON.parse(await readFile(projectJsonPath, "utf8"));

  if (projectDocument.project?.targetPageCount === 0) {
    projectDocument.project.targetPageCount = 6;
  }

  await writeFile(
    projectJsonPath,
    `${JSON.stringify(projectDocument, null, 2)}\n`,
    "utf8"
  );
}
