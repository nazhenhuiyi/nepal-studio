import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PROJECT_NOTE_PATHS } from "../src/shared/data/project-notes";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import {
  readProjectDocument,
  writeProjectDocument,
} from "../src/main/project/project-document-store";
import { updateProjectDocument } from "../src/main/project/update-project";

const now = "2026-05-17T00:00:00.000Z";

describe("project document IO schema boundaries", () => {
  it("rejects removed legacy fields on write", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();
    const invalidDocument = createInvalidLegacyProjectDocument();

    await expect(
      writeProjectDocument(dataDirectory, projectId, invalidDocument)
    ).rejects.toThrow("Project document is invalid");

    const storedDocument = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    );

    expect(storedDocument.pages).toEqual([]);
  });

  it("rejects stored documents with removed legacy fields on read", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();

    await writeFile(
      path.join(projectDirectory, "project.json"),
      `${JSON.stringify(createInvalidLegacyProjectDocument(), null, 2)}\n`,
      "utf8"
    );

    await expect(readProjectDocument(dataDirectory, projectId)).rejects.toThrow(
      "Project document is invalid"
    );
  });

  it("migrates legacy built-in postage stamp decorations on read", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();

    await writeFile(
      path.join(projectDirectory, "project.json"),
      `${JSON.stringify(createLegacyPostageStampProjectDocument(), null, 2)}\n`,
      "utf8"
    );

    const document = await readProjectDocument(dataDirectory, projectId);
    const decoration = document.pages[0]?.layout?.decorations?.[0];
    const storedDocument = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    );

    expect(decoration).toMatchObject({
      assetRef: {
        source: "project",
      },
      decorationAssetId: "square-commemorative",
      kind: "postage-stamp",
      placement: {
        height: 144,
        width: 116,
      },
      stampComposition: {
        imageFit: "contain",
        templateId: "square-commemorative",
      },
    });
    const migratedAssetRef = decoration?.assetRef;

    if (!migratedAssetRef || migratedAssetRef.source !== "project") {
      throw new Error("Expected migrated stamp to reference a project asset.");
    }

    expect(document.assets.some((asset) => asset.id === migratedAssetRef.assetId)).toBe(
      true
    );
    expect(storedDocument.pages[0].layout.decorations[0].stampComposition).toBeTruthy();
  });

  it("scaffolds every supported project note file", async () => {
    const { projectDirectory } = await createProjectFixture();

    await Promise.all(
      PROJECT_NOTE_PATHS.map(async (notePath) => {
        await expect(
          readFile(path.join(projectDirectory, "notes", notePath), "utf8")
        ).resolves.toMatch(/^# /);
      })
    );
  });

  it("returns the normalized document from updater writes", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();
    const result = await updateProjectDocument(
      dataDirectory,
      projectId,
      (document) => ({
        ...document,
        updatedAt: "",
      })
    );
    const storedDocument = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    );

    expect(result.document.updatedAt).not.toBe("");
    expect(storedDocument.updatedAt).toBe(result.document.updatedAt);
  });
});

async function createProjectFixture() {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-project-io-"));
  const projectId = "project-io-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Project IO Test");

  return { dataDirectory, projectDirectory, projectId };
}

function createInvalidLegacyProjectDocument() {
  return {
    schemaVersion: 2,
    assets: [
      {
        id: "asset-1",
        type: "photo",
        origin: "user",
        title: field("照片"),
        people: field([]),
        tags: field([]),
        suggestedUses: field(["decoration"]),
        linkedPageIds: ["page-1"],
        createdAt: now,
        updatedAt: now,
      },
    ],
    pages: [
      {
        id: "page-1",
        order: 0,
        title: field("标题"),
        chapter: field("章节"),
        story: field("故事"),
        caption: field("旧短句"),
        hiddenNote: field("旧隐藏文字"),
        status: "preview-ready",
        mechanism: {
          id: "mechanism-1",
          templateId: "polaroid",
          variantId: "default",
content: {
            photoCaption: { type: "text", field: field("背面") },
          },
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

function createLegacyPostageStampProjectDocument() {
  return {
    schemaVersion: 2,
    assets: [],
    pages: [
      {
        id: "page-1",
        order: 0,
        title: field("邮票页"),
        chapter: field("章节"),
        story: field("故事"),
        layout: {
          decorations: [
            {
              id: "decoration-stamp-1",
              kind: "postage-stamp",
              decorationAssetId: "postage-stamp-01",
              placement: {
                x: 120,
                y: 160,
                width: 116,
                height: 144,
                rotation: -4,
                zIndex: 80,
              },
              title: "旧邮票",
              createdAt: now,
              updatedAt: now,
            },
          ],
        },
        mechanism: {
          id: "mechanism-1",
          templateId: "emotion-static-letter",
          variantId: "default",
          content: {},
        },
        createdAt: now,
        updatedAt: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

function field<T>(value: T) {
  return {
    value,
    origin: "user" as const,
    confirmedByUser: true,
  };
}
