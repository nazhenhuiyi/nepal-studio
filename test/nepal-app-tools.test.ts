import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyPageDraft,
  getProjectSnapshot,
  getSelectedPageVisibleText,
  validateBookSemantic,
  type NepalAppToolsContext,
} from "../src/main/app-tools/nepal-app-tools";
import { createNepalAppToolsSession } from "../src/main/app-tools/app-tools-http-server";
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

const now = "2026-05-24T00:00:00.000Z";

describe("Nepal app tools", () => {
  it("returns project snapshots with validation and selected page context", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [page({ title: "照片1" })],
    });

    const snapshot = await getProjectSnapshot(fixture.context, {});

    expect(snapshot.project.id).toBe(fixture.projectId);
    expect(snapshot.selectedPageId).toBe("page-1");
    expect(snapshot.assets).toHaveLength(1);
    expect(snapshot.pages[0]).toMatchObject({
      id: "page-1",
      title: "照片1",
      validation: {
        canPreview: true,
      },
    });
    expect(snapshot.validation.pageResults[0]?.semanticWarnings).toContain(
      "page.title.generic"
    );
  });

  it("validates draft pages without writing them to project.json", async () => {
    const fixture = await createAppToolsFixture();
    const originalPage = page({ id: "page-original", title: "旧页面" });

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [originalPage],
    });

    const result = await validateBookSemantic(fixture.context, {
      draftPages: [page({ id: "page-draft", title: "草稿页面" })],
    });
    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );

    expect(result.pageResults[0]?.pageId).toBe("page-draft");
    expect(document.pages.map((candidate) => candidate.id)).toEqual([
      "page-original",
    ]);
  });

  it("applies valid page drafts and optional arrangement markdown", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });

    const result = await applyPageDraft(fixture.context, {
      arrangementMarkdown: "# 编排\n\n- 新页面\n",
      pages: [page({ id: "page-applied", title: "京都桥上的合影" })],
    });
    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const arrangement = await readFile(
      path.join(fixture.projectDirectory, "notes", "arrangement.md"),
      "utf8"
    );

    expect(result.appliedPageCount).toBe(1);
    expect(document.pages[0]?.id).toBe("page-applied");
    expect(arrangement).toContain("新页面");
  });

  it("rejects drafts with missing assets or unknown templates", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });

    await expect(
      applyPageDraft(fixture.context, {
        pages: [page({ assetId: "asset-missing" })],
      })
    ).rejects.toThrow("Page draft is not structurally valid");

    await expect(
      applyPageDraft(fixture.context, {
        pages: [page({ templateId: "not-a-template" as Page["mechanism"]["templateId"] })],
      })
    ).rejects.toThrow("Project document is invalid");
  });

  it("rejects drafts with missing required template slots", async () => {
    const fixture = await createAppToolsFixture();
    const incompletePage = page();

    delete incompletePage.mechanism.content.photoCaption;

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });

    await expect(
      applyPageDraft(fixture.context, {
        pages: [incompletePage],
      })
    ).rejects.toThrow("page-1:slot.photoCaption");

    await expect(
      readProjectDocument(fixture.dataDirectory, fixture.projectId)
    ).resolves.toMatchObject({
      pages: [],
    });
  });

  it("rejects mismatched project ids and can fall back to structured visible text", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [page({ title: "真实可见标题" })],
    });

    await expect(
      getProjectSnapshot(fixture.context, { projectId: "other-project" })
    ).rejects.toThrow("does not match");

    await expect(getSelectedPageVisibleText(fixture.context, {})).resolves.toEqual(
      expect.objectContaining({
        pageId: "page-1",
        source: "project-document",
        visibleText: expect.arrayContaining(["真实可见标题", "这一刻先别褪色"]),
      })
    );
  });

  it("reads rendered visible text without invoking screenshot review rendering", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [page()],
    });

    await expect(
      getSelectedPageVisibleText(
        {
          ...fixture.context,
          readVisibleTextForReview: async (input) => ({
            pageId: input.pageId,
            visibleText: ["真实渲染文字"],
          }),
          renderPagesForReview: async () => {
            throw new Error("renderPagesForReview should not be called");
          },
        },
        {}
      )
    ).resolves.toEqual({
      pageId: "page-1",
      source: "electron-renderer",
      visibleText: ["真实渲染文字"],
    });
  });

  it("serves app tool calls through the local token-gated IPC service", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [page()],
    });

    const session = await createNepalAppToolsSession({
      dataDirectory: fixture.dataDirectory,
      projectId: fixture.projectId,
    });

    try {
      const rejected = await fetch(`${session.url}/tools/getProjectSnapshot`, {
        method: "POST",
      });
      const accepted = await fetch(`${session.url}/tools/getProjectSnapshot`, {
        body: "{}",
        headers: {
          Authorization: `Bearer ${session.token}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      });
      const acceptedBody = (await accepted.json()) as {
        result?: { project?: { id?: string } };
      };

      expect(rejected.status).toBe(401);
      expect(accepted.status).toBe(200);
      expect(acceptedBody.result?.project?.id).toBe(fixture.projectId);
    } finally {
      session.dispose();
    }
  });
});

async function createAppToolsFixture() {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-tools-"));
  const projectId = "app-tools-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "App Tools Test", projectId);

  const context: NepalAppToolsContext = {
    dataDirectory,
    defaultPageId: "page-1",
    projectId,
    turnId: "turn-test",
  };

  return { context, dataDirectory, projectDirectory, projectId };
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

function page({
  assetId = "asset-photo",
  id = "page-1",
  templateId = "polaroid",
  title = "京都桥上的合影",
}: {
  assetId?: string;
  id?: string;
  templateId?: Page["mechanism"]["templateId"];
  title?: string;
} = {}): Page {
  return {
    id,
    order: 0,
    title: field(title),
    chapter: field("章节"),
    story: field("故事"),
    mechanism: {
      content: {
        photoAsset: assetSlot(assetId),
        photoCaption: { type: "text", field: field("这一刻先别褪色") },
      },
      id: `${id}-mechanism`,
      skin: {
        id: "default",
      },
      templateId,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function assetSlot(assetId: string): Extract<SlotValue, { type: "asset" }> {
  return {
    asset: {
      ref: {
        assetId,
        source: "project",
      },
    },
    type: "asset",
  };
}

function asset(id: string): Asset {
  return {
    id,
    type: "photo",
    origin: "user",
    title: field("桥上的照片"),
    people: field([]),
    tags: field([]),
    suggestedUses: field(["polaroid"]),
    createdAt: now,
    updatedAt: now,
  };
}

function field<T>(value: T): Field<T> {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}
