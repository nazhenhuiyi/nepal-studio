import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PROJECT_NOTE_PATHS } from "../src/shared/data/project-notes";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import { readProject } from "../src/main/project/read-project";
import { updateProjectDocument } from "../src/main/project/update-project";
import { writeProject } from "../src/main/project/write-project";

const now = "2026-05-17T00:00:00.000Z";

describe("project document IO schema boundaries", () => {
  it("rejects removed legacy fields on write", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();
    const invalidDocument = createInvalidLegacyProjectDocument();

    await expect(
      writeProject(dataDirectory, projectId, invalidDocument)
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

    await expect(readProject(dataDirectory, projectId)).rejects.toThrow(
      "Project document is invalid"
    );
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

  await ensureProjectScaffold(projectDirectory, "Project IO Test", projectId);

  return { dataDirectory, projectDirectory, projectId };
}

function createInvalidLegacyProjectDocument() {
  return {
    schemaVersion: 1,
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
        assetIds: [],
        caption: field("旧短句"),
        hiddenNote: field("旧隐藏文字"),
        status: "preview-ready",
        mechanism: {
          id: "mechanism-1",
          templateId: "flip",
          slots: {
            frontContent: { type: "text", field: field("正面") },
            backContent: { type: "text", field: field("背面") },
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

function field<T>(value: T) {
  return {
    value,
    origin: "user" as const,
    confirmedByUser: true,
  };
}
