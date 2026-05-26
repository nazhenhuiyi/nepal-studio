import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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
  it("strips legacy project object on read", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();
    const storedDocument = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    );
    const metadataPath = path.join(projectDirectory, "metadata.json");

    await rm(metadataPath);

    await writeFile(
      path.join(projectDirectory, "project.json"),
      `${JSON.stringify(addLegacyProjectBriefFields(storedDocument), null, 2)}\n`,
      "utf8"
    );

    const document = await readProjectDocument(dataDirectory, projectId);
    const migratedDocument = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    );
    const metadata = JSON.parse(await readFile(metadataPath, "utf8"));

    expect(document).not.toHaveProperty("project");
    expect(migratedDocument).not.toHaveProperty("project");
    expect(metadata.name).toBe("Project IO Test");
  });

  it("strips legacy project object on write", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();
    const storedDocument = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    );
    const metadataPath = path.join(projectDirectory, "metadata.json");

    await rm(metadataPath);

    const result = await writeProjectDocument(
      dataDirectory,
      projectId,
      addLegacyProjectBriefFields(storedDocument)
    );
    const writtenDocument = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    );
    const metadata = JSON.parse(await readFile(metadataPath, "utf8"));

    expect(result.document).not.toHaveProperty("project");
    expect(writtenDocument).not.toHaveProperty("project");
    expect(metadata.name).toBe("Project IO Test");
  });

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
        caption: field("旧短句"),
        hiddenNote: field("旧隐藏文字"),
        status: "preview-ready",
        mechanism: {
          id: "mechanism-1",
          templateId: "flip",
          skin: { id: "default" },
content: {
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

function addLegacyProjectBriefFields(document: Record<string, unknown>) {
  return {
    ...document,
    project: {
      ...(document.project as Record<string, unknown>),
      id: "project-io-test",
      title: field("Project IO Test"),
      recipient: field("TNT"),
      occasion: field("大阪旅行"),
      relationship: field("夫妻"),
      tone: field("warm"),
      targetPageCount: 6,
      creatorGoal: field("想认真做一本礼物书"),
      styleIntent: field("温柔一点，也可以好笑"),
    },
  };
}

function field<T>(value: T) {
  return {
    value,
    origin: "user" as const,
    confirmedByUser: true,
  };
}
