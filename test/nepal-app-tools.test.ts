import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyAssetMetadata,
  applyPageDraft,
  applyPageLayoutPatch,
  applyProjectNotes,
  getMechanismCatalog,
  getPageLayoutSnapshot,
  getPagesSemanticSnapshot,
  getProjectSnapshot,
  renderPagesForReview,
  type NepalAppToolsContext,
} from "@main/app-tools/nepal-app-tools";
import { createNepalAppToolsSession } from "@main/app-tools/app-tools-http-server";
import {
  readProjectDocument,
  writeProjectDocument,
} from "@main/project/project-document-store";
import { collectReviewWarnings } from "@main/app-tools/review-warnings";
import { ensureProjectScaffold } from "@main/project/project-paths";
import {
  accordionPullTabAnchorOption,
  accordionTemplateId,
} from "@shared/mechanisms/accordion";
import {
  pullTabParts,
  pullTabTemplateId,
} from "@shared/mechanisms/pull-tab";
import {
  pocketParts,
  pocketTemplateId,
} from "@shared/mechanisms/pocket";
import type {
  Asset,
  Field,
  NepalProjectDocument,
  Page,
  PageDecoration,
  SlotValue,
} from "@shared/types";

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
    expect(snapshot.project.title).toBe("App Tools Test");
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

  it("returns full asset metadata when requested", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [
        asset("asset-photo", {
          file: {
            path: "assets/original/upload-test/01-photo.jpg",
            mimeType: "image/jpeg",
            width: 640,
            height: 480,
            sizeBytes: 1234,
            exif: {
              capturedAt: "2025-09-22T12:58:22+09:00",
              cameraMake: "Xiaomi",
              cameraModel: "Xiaomi 15 Ultra",
              gps: {
                latitude: 34.667966,
                longitude: 135.430435,
              },
            },
          },
          title: field("IMG_20250922", "ai", false, ["asset-photo"]),
        }),
      ],
      pages: [],
    });

    const slimSnapshot = await getProjectSnapshot(fixture.context, {});
    const fullSnapshot = await getProjectSnapshot(fixture.context, {
      assetIds: ["asset-photo"],
      includeAssetMetadata: true,
    });

    expect(slimSnapshot.assets[0]).not.toHaveProperty("file");
    expect(fullSnapshot.assets[0]).toMatchObject({
      file: {
        exif: {
          gps: {
            latitude: 34.667966,
            longitude: 135.430435,
          },
        },
        width: 640,
      },
      fields: {
        title: {
          confirmedByUser: false,
          origin: "ai",
          sourceIds: ["asset-photo"],
          value: "IMG_20250922",
        },
      },
      origin: "user",
    });
  });

  it("returns fixed project notes when requested", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });

    const snapshot = await getProjectSnapshot(fixture.context, {
      includeNotes: ["brief.md"],
    });

    expect(snapshot.notes).toEqual([
      expect.objectContaining({
        path: "brief.md",
        content: expect.stringContaining("# 礼物书创作底稿"),
      }),
    ]);
  });

  it("returns the mechanism catalog with slot contracts", () => {
    const catalog = getMechanismCatalog({ templateIds: ["open-window"] });

    expect(catalog.templates).toHaveLength(1);
    expect(catalog.templates[0]).toMatchObject({
      id: "open-window",
      description: expect.any(String),
      contentFields: expect.arrayContaining([
        expect.objectContaining({
          id: "windowImage",
          type: "asset",
          required: true,
        }),
      ]),
    });
    expect(catalog.templates[0]).not.toHaveProperty("directorGuidance");
    expect(catalog.templates[0]).not.toHaveProperty("aiEditingGuide");
    expect(() =>
      getMechanismCatalog({ templateIds: ["not-a-template"] })
    ).toThrow("Unknown mechanism template id");
  });

  it("returns pull-tab material and decoration design hints", () => {
    const catalog = getMechanismCatalog({ templateIds: [pullTabTemplateId] });

    expect(catalog.templates).toHaveLength(1);
    expect(catalog.templates[0]).toMatchObject({
      id: pullTabTemplateId,
      appearanceGuidance: {
        defaultMaterialPreset: "warm-paper",
        materialPresets: ["warm-paper", "soft-fiber", "printed-ticket"],
        recommendedDecorations: expect.arrayContaining([
          expect.objectContaining({
            anchor: pullTabParts.pocket.anchor,
            id: "pocket-stamp",
            kinds: ["postage-stamp", "postmark"],
          }),
          expect.objectContaining({
            anchor: pullTabParts.card.anchor,
            id: "card-sticker-tape",
            kinds: ["sticker", "tape"],
          }),
          expect.objectContaining({
            anchor: { type: "page" },
            id: "page-corner-tape",
            kinds: ["tape"],
          }),
        ]),
      },
      variants: expect.arrayContaining([
        expect.objectContaining({ id: "default" }),
        expect.objectContaining({ id: "soft-fiber" }),
        expect.objectContaining({ id: "printed-ticket" }),
      ]),
    });
  });

  it("returns accordion material design hints", () => {
    const catalog = getMechanismCatalog({ templateIds: [accordionTemplateId] });

    expect(catalog.templates).toHaveLength(1);
    expect(catalog.templates[0]).toMatchObject({
      id: accordionTemplateId,
      appearanceGuidance: {
        defaultMaterialPreset: "warm-paper",
        materialPresets: ["warm-paper", "soft-fiber", "printed-ticket"],
        recommendedDecorations: expect.arrayContaining([
          expect.objectContaining({
            anchor: accordionPullTabAnchorOption.anchor,
            id: "pull-tab-marker",
            kinds: ["sticker", "tape"],
          }),
        ]),
      },
      variants: expect.arrayContaining([
        expect.objectContaining({ id: "default" }),
        expect.objectContaining({ id: "soft-fiber" }),
        expect.objectContaining({ id: "printed-ticket" }),
      ]),
    });
  });

  it("returns pocket material and decoration design hints", () => {
    const catalog = getMechanismCatalog({ templateIds: [pocketTemplateId] });

    expect(catalog.templates).toHaveLength(1);
    expect(catalog.templates[0]).toMatchObject({
      id: pocketTemplateId,
      appearanceGuidance: {
        defaultMaterialPreset: "warm-paper",
        materialPresets: ["warm-paper", "soft-fiber", "printed-ticket"],
        recommendedDecorations: expect.arrayContaining([
          expect.objectContaining({
            anchor: pocketParts.front.anchor,
            id: "pocket-front-stamp",
            kinds: ["postage-stamp", "postmark"],
          }),
          expect.objectContaining({
            anchor: pocketParts.card.anchor,
            id: "card-corner-sticker",
            kinds: ["sticker", "tape"],
          }),
        ]),
      },
      variants: expect.arrayContaining([
        expect.objectContaining({ id: "default" }),
        expect.objectContaining({ id: "soft-fiber" }),
        expect.objectContaining({ id: "printed-ticket" }),
      ]),
    });
  });

  it("returns read-only semantic content snapshots for current and draft pages", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [
        asset("asset-photo", {
          title: field("京都桥上的合影", "metadata", true),
          description: field("两个人站在京都桥边合影。", "metadata", true),
          tags: field(["京都", "桥"], "metadata", true),
        }),
      ],
      pages: [page({ title: "京都桥上的合影" })],
    });

    const current = await getPagesSemanticSnapshot(fixture.context, {
      pageIds: ["page-1"],
      includeFieldAudit: true,
    });
    const draft = await getPagesSemanticSnapshot(fixture.context, {
      draftPages: [
        {
          ...page({ id: "page-draft", title: "桥上的照片集合" }),
          mechanism: {
            ...page({ id: "page-draft" }).mechanism,
            content: {
              photoAsset: assetSlot("asset-photo"),
              photoCaption: {
                type: "text",
                field: field("这一刻先别褪色", "ai", false),
              },
            },
          },
        },
      ],
    });
    const stored = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );

    expect(current.pages[0]).toMatchObject({
      pageId: "page-1",
      template: {
        id: "polaroid",
        name: "拍立得页",
      },
      content: {
        kind: "polaroid",
        photoAsset: {
          id: "asset-photo",
          source: "project",
          summary: "两个人站在京都桥边合影。",
          tags: ["京都", "桥"],
          title: "京都桥上的合影",
          type: "photo",
        },
      },
      validation: {
        pageId: "page-1",
      },
    });
    expect(current.fieldAudit).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ currentPath: "page.mechanism.content" }),
      ])
    );
    expect(draft.pages[0]).toMatchObject({
      pageId: "page-draft",
      warnings: expect.arrayContaining([
        expect.objectContaining({
          code: "copy.genericPhrase:page-draft,photoCaption",
          severity: "warning",
          target: "照片短句",
        }),
      ]),
    });
    expect(stored.pages.map((candidate) => candidate.id)).toEqual(["page-1"]);
  });

  it("returns lightweight page layout snapshots filtered by template and page id", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [
        page({ id: "page-photo", title: "照片页" }),
        emotionStaticPage({
          id: "page-emotion",
          title: "情绪页",
          textNodes: [
            {
              id: "text-mechanismSlot-headline",
              binding: { type: "mechanismSlot", slotId: "headline" },
              placement: {
                height: 48,
                rotation: 0,
                width: 260,
                x: 120,
                y: 240,
                zIndex: 55,
              },
              expression: {
                preset: "birthday-bright",
                emphasis: [{ text: "柔软", treatment: "warm-marker" }],
              },
            },
          ],
        }),
      ],
    });

    const byTemplate = await getPageLayoutSnapshot(fixture.context, {
      templateIds: ["emotion-static-letter"],
    });
    const byIntersection = await getPageLayoutSnapshot(fixture.context, {
      pageIds: ["page-photo", "page-emotion"],
      templateIds: ["polaroid"],
    });

    expect(byTemplate.pages).toEqual([
      expect.objectContaining({
        id: "page-emotion",
        title: "情绪页",
        templateId: "emotion-static-letter",
        contentText: {
          body: expect.objectContaining({ value: "让这一页停一下。" }),
          headline: expect.objectContaining({ value: "柔软存档点" }),
          tinyNote: expect.objectContaining({ value: "soft save" }),
        },
        layout: {
          textNodes: [
            expect.objectContaining({
              binding: { type: "mechanismSlot", slotId: "headline" },
              expression: expect.objectContaining({
                preset: "birthday-bright",
              }),
            }),
          ],
        },
      }),
    ]);
    expect(byIntersection.pages.map((candidate) => candidate.id)).toEqual([
      "page-photo",
    ]);
    await expect(
      getPageLayoutSnapshot(fixture.context, { templateIds: ["not-a-template"] })
    ).rejects.toThrow("Unknown mechanism template id");
  });

  it("patches page text layout nodes without rewriting notes or unrelated pages", async () => {
    const fixture = await createAppToolsFixture();
    const arrangementPath = path.join(
      fixture.projectDirectory,
      "notes",
      "arrangement.md"
    );
    const untouchedPage = page({ id: "page-photo", title: "照片页" });
    const targetPage = emotionStaticPage({
      id: "page-emotion",
      title: "情绪页",
      textNodes: [
        {
          id: "text-mechanismSlot-headline",
          binding: { type: "mechanismSlot", slotId: "headline" },
          placement: {
            height: 40,
            rotation: 0,
            width: 220,
            x: 20,
            y: 20,
            zIndex: 50,
          },
          style: { color: "#111111", fontSize: 20 },
        },
        {
          id: "text-mechanismSlot-headline-stale",
          binding: { type: "mechanismSlot", slotId: "headline" },
          placement: {
            height: 40,
            rotation: 0,
            width: 220,
            x: 24,
            y: 24,
            zIndex: 49,
          },
          style: { color: "#222222", fontSize: 21 },
        },
        {
          id: "text-pageField-story",
          binding: { type: "pageField", field: "story" },
          placement: {
            height: 40,
            rotation: 0,
            width: 220,
            x: 40,
            y: 120,
            zIndex: 20,
          },
        },
      ],
    });

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [untouchedPage, targetPage],
    });
    const arrangementBefore = await readFile(arrangementPath, "utf8");

    const result = await applyPageLayoutPatch(fixture.context, {
      patches: [
        {
          pageId: "page-emotion",
          textNodes: [
            {
              id: "text-mechanismSlot-headline",
              binding: { type: "mechanismSlot", slotId: "headline" },
              placement: {
                height: 56,
                rotation: -1,
                width: 300,
                x: 72,
                y: 306,
                zIndex: 55,
              },
              style: {
                color: "#3b3024",
                fontSize: 24,
                fontWeight: 600,
                lineHeight: 1.25,
                textAlign: "center",
              },
            },
            {
              id: "text-mechanismSlot-body",
              binding: { type: "mechanismSlot", slotId: "body" },
              placement: {
                height: 128,
                rotation: -0.2,
                width: 302,
                x: 318,
                y: 404,
                zIndex: 54,
              },
              style: {
                color: "#4c352d",
                fontSize: 18,
                lineHeight: 1.52,
                textAlign: "left",
              },
              expression: {
                preset: "quiet-confession",
                emphasis: [
                  { text: "让这一页", treatment: "warm-marker" },
                  { text: "停一下", treatment: "hero-underline" },
                ],
              },
            },
          ],
        },
      ],
    });
    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const patchedPage = document.pages.find((candidate) => candidate.id === "page-emotion");

    expect(result.patchedPageIds).toEqual(["page-emotion"]);
    expect(document.pages.find((candidate) => candidate.id === "page-photo")).toEqual(
      untouchedPage
    );
    expect(patchedPage?.updatedAt).not.toBe(now);
    expect(
      patchedPage?.layout?.textNodes?.filter(
        (node) =>
          node.binding.type === "mechanismSlot" &&
          node.binding.slotId === "headline"
      )
    ).toHaveLength(1);
    expect(patchedPage?.layout?.textNodes).toEqual([
      expect.objectContaining({
        binding: { type: "mechanismSlot", slotId: "headline" },
        placement: expect.objectContaining({ x: 72, y: 306 }),
        style: expect.objectContaining({ color: "#3b3024", fontSize: 24 }),
      }),
      expect.objectContaining({
        binding: { type: "pageField", field: "story" },
      }),
      expect.objectContaining({
        binding: { type: "mechanismSlot", slotId: "body" },
        expression: expect.objectContaining({
          emphasis: expect.arrayContaining([
            expect.objectContaining({ treatment: "hero-underline" }),
          ]),
        }),
        placement: expect.objectContaining({ x: 318, y: 404 }),
      }),
    ]);
    await expect(readFile(arrangementPath, "utf8")).resolves.toBe(
      arrangementBefore
    );
  });

  it("does not persist explicit page anchors on text layout nodes", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [emotionStaticPage({ id: "page-emotion" })],
    });

    await applyPageLayoutPatch(fixture.context, {
      patches: [
        {
          pageId: "page-emotion",
          textNodes: [
            {
              anchor: { type: "page" },
              binding: { type: "mechanismSlot", slotId: "headline" },
              id: "text-mechanismSlot-headline",
              placement: {
                height: 56,
                rotation: -1,
                width: 300,
                x: 72,
                y: 306,
                zIndex: 55,
              },
            },
          ],
        },
      ],
    });

    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const textNode = document.pages.find(
      (candidate) => candidate.id === "page-emotion"
    )?.layout?.textNodes?.[0];

    expect(textNode).toMatchObject({
      binding: { type: "mechanismSlot", slotId: "headline" },
      id: "text-mechanismSlot-headline",
      placement: expect.objectContaining({ x: 72, y: 306 }),
    });
    expect(textNode).not.toHaveProperty("anchor");
  });

  it("merges partial text layout patches with existing style and expression", async () => {
    const fixture = await createAppToolsFixture();
    const existingHeadlinePlacement = {
      height: 40,
      rotation: 0,
      width: 220,
      x: 20,
      y: 20,
      zIndex: 50,
    };
    const existingBodyPlacement = {
      height: 100,
      rotation: 0,
      width: 260,
      x: 24,
      y: 90,
      zIndex: 50,
    };

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [
        emotionStaticPage({
          id: "page-emotion",
          textNodes: [
            {
              id: "text-mechanismSlot-headline",
              binding: { type: "mechanismSlot", slotId: "headline" },
              expression: {
                preset: "birthday-bright",
              },
              placement: existingHeadlinePlacement,
              style: {
                color: "#111111",
                fontSize: 24,
                lineHeight: 1.3,
              },
            },
            {
              id: "text-mechanismSlot-body",
              binding: { type: "mechanismSlot", slotId: "body" },
              expression: {
                emphasis: [{ text: "停一下", treatment: "warm-marker" }],
                preset: "quiet-confession",
              },
              placement: existingBodyPlacement,
              style: {
                color: "#2f261f",
                fontSize: 28,
                lineHeight: 1.5,
              },
            },
          ],
        }),
      ],
    });

    await applyPageLayoutPatch(fixture.context, {
      patches: [
        {
          pageId: "page-emotion",
          textNodes: [
            {
              id: "text-mechanismSlot-headline",
              expression: {
                emphasis: [{ text: "柔软", treatment: "rough-circle" }],
              },
              placement: {
                x: 48,
              },
            },
            {
              id: "text-mechanismSlot-body",
              placement: {
                y: 120,
              },
              style: {
                color: "#2459bc",
              },
            },
          ],
        },
      ],
    });
    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const patchedPage = document.pages.find((candidate) => candidate.id === "page-emotion");
    const headlineNode = patchedPage?.layout?.textNodes?.find(
      (node) =>
        node.binding.type === "mechanismSlot" &&
        node.binding.slotId === "headline"
    );
    const bodyNode = patchedPage?.layout?.textNodes?.find(
      (node) =>
        node.binding.type === "mechanismSlot" && node.binding.slotId === "body"
    );

    expect(headlineNode).toMatchObject({
      binding: { type: "mechanismSlot", slotId: "headline" },
      expression: {
        emphasis: [{ text: "柔软", treatment: "rough-circle" }],
      },
      placement: {
        ...existingHeadlinePlacement,
        x: 48,
      },
      style: {
        color: "#111111",
        fontSize: 24,
        lineHeight: 1.3,
      },
    });
    expect(bodyNode).toMatchObject({
      binding: { type: "mechanismSlot", slotId: "body" },
      expression: {
        emphasis: [{ text: "停一下", treatment: "warm-marker" }],
        preset: "quiet-confession",
      },
      placement: {
        ...existingBodyPlacement,
        y: 120,
      },
      style: {
        color: "#2459bc",
        fontSize: 28,
        lineHeight: 1.5,
      },
    });
  });

  it("rejects invalid page layout patches without writing", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [emotionStaticPage({ id: "page-emotion" })],
    });
    const before = await readFile(
      path.join(fixture.projectDirectory, "project.json"),
      "utf8"
    );
    const validNode = {
      id: "text-mechanismSlot-headline",
      binding: { type: "mechanismSlot", slotId: "headline" },
      placement: {
        height: 56,
        rotation: 0,
        width: 300,
        x: 72,
        y: 306,
        zIndex: 55,
      },
    };

    await expect(
      applyPageLayoutPatch(fixture.context, {
        patches: [{ pageId: "page-missing", textNodes: [validNode] }],
      })
    ).rejects.toThrow("Unknown page id");
    await expect(
      applyPageLayoutPatch(fixture.context, {
        patches: [
          { pageId: "page-emotion", textNodes: [validNode] },
          { pageId: "page-emotion", textNodes: [validNode] },
        ],
      })
    ).rejects.toThrow("duplicate page ids");
    await expect(
      applyPageLayoutPatch(fixture.context, {
        patches: [
          {
            pageId: "page-emotion",
            textNodes: [validNode, { ...validNode, id: "duplicate-binding" }],
          },
        ],
      })
    ).rejects.toThrow("duplicate bindings");
    await expect(
      applyPageLayoutPatch(fixture.context, {
        patches: [
          {
            pageId: "page-emotion",
            textNodes: [{ id: "text-new-note", style: { color: "#222222" } }],
          },
        ],
      })
    ).rejects.toThrow("must include binding when adding a new text node");
    await expect(
      applyPageLayoutPatch(fixture.context, {
        patches: [
          {
            pageId: "page-emotion",
            textNodes: [
              {
                ...validNode,
                style: { color: "warm brown" },
              },
            ],
          },
        ],
      })
    ).rejects.toThrow("Page layout patch is not structurally valid");
    await expect(
      applyPageLayoutPatch(fixture.context, {
        patches: [
          {
            pageId: "page-emotion",
            textNodes: [
              {
                ...validNode,
                expression: {
                  emphasis: [{ text: "", treatment: "glow" }],
                  preset: "loud",
                },
              },
            ],
          },
        ],
      })
    ).rejects.toThrow("Page layout patch is not structurally valid");
    await expect(
      readFile(path.join(fixture.projectDirectory, "project.json"), "utf8")
    ).resolves.toBe(before);
  });

  it("updates fixed project notes through app validation context", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });

    const result = await applyProjectNotes(fixture.context, {
      notes: [
        {
          path: "brief.md",
          content: "# 礼物书创作底稿\n\n## 真实记忆\n\n- 用户确认：生日当天一起看海。\n",
        },
        {
          path: "arrangement.md",
          content: "# Arrangement\n\n- 下一步整理情绪弧线。\n",
        },
      ],
    });

    await expect(
      readFile(path.join(fixture.projectDirectory, "notes", "brief.md"), "utf8")
    ).resolves.toContain("生日当天一起看海");
    expect(result.updatedNotes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "arrangement.md",
          content: expect.stringContaining("情绪弧线"),
        }),
      ])
    );
    expect(result.validation.summary).toMatchObject({
      globalWarningCount: expect.any(Number),
    });
  });

  it("rejects unsafe project note updates without writing", async () => {
    const fixture = await createAppToolsFixture();
    const briefPath = path.join(fixture.projectDirectory, "notes", "brief.md");
    const before = await readFile(briefPath, "utf8");

    await expect(
      applyProjectNotes(fixture.context, {
        notes: [{ path: "../outside.md", content: "# Bad\n\n" }],
      })
    ).rejects.toThrow("supported note path");

    await expect(
      applyProjectNotes(fixture.context, {
        notes: [{ path: "brief.md", content: "   " }],
      })
    ).rejects.toThrow("must not be blank");

    await expect(
      applyProjectNotes(fixture.context, {
        notes: [
          { path: "brief.md", content: "# One\n\n" },
          { path: "brief.md", content: "# Two\n\n" },
        ],
      })
    ).rejects.toThrow("duplicate paths");

    await expect(readFile(briefPath, "utf8")).resolves.toBe(before);
  });

  it("applies asset metadata updates and optional asset index markdown", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });

    const result = await applyAssetMetadata(fixture.context, {
      assetIndexMarkdown: "# Asset Index\n\n- GPS is stored as metadata.\n",
      assetUpdates: [
        {
          id: "asset-photo",
          dateHint: field(
            "EXIF 拍摄时间：2025-09-22T12:58:22+09:00；GPS：34.667966,135.430435",
            "metadata",
            true,
            ["asset-photo"]
          ),
          suggestedUses: field(["polaroid"], "ai", false, ["asset-photo"]),
          tags: field(["GPS 坐标", "元数据事实"], "metadata", true, [
            "asset-photo",
          ]),
          title: field("image", "ai", false, ["asset-photo"]),
        },
      ],
    });
    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const assetIndex = await readFile(
      path.join(fixture.projectDirectory, "notes", "asset-index.md"),
      "utf8"
    );

    expect(result.appliedAssetCount).toBe(1);
    expect(result.validation.globalWarnings).toContain(
      "asset.asset-photo.title.generic"
    );
    expect(document.assets[0]?.dateHint).toMatchObject({
      origin: "metadata",
      confirmedByUser: true,
    });
    expect(document.assets[0]?.tags.value).toEqual(["GPS 坐标", "元数据事实"]);
    expect(assetIndex).toContain("GPS is stored as metadata.");
  });

  it("keeps the asset index when optional markdown is blank", async () => {
    const fixture = await createAppToolsFixture();
    const assetIndexPath = path.join(
      fixture.projectDirectory,
      "notes",
      "asset-index.md"
    );

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });
    await expect(readFile(assetIndexPath, "utf8")).resolves.toBe("# Asset Index\n\n");

    await applyAssetMetadata(fixture.context, {
      assetIndexMarkdown: "",
      assetUpdates: [
        {
          id: "asset-photo",
          title: field("桥边照片", "ai", false, ["asset-photo"]),
        },
      ],
    });

    await expect(readFile(assetIndexPath, "utf8")).resolves.toBe("# Asset Index\n\n");
  });

  it("rejects invalid asset metadata updates without writing", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });
    const before = await readFile(
      path.join(fixture.projectDirectory, "project.json"),
      "utf8"
    );

    await expect(
      applyAssetMetadata(fixture.context, {
        assetUpdates: [{ id: "asset-missing", title: field("新标题") }],
      })
    ).rejects.toThrow("Unknown asset id");

    await expect(
      applyAssetMetadata(fixture.context, {
        assetUpdates: [
          {
            id: "asset-photo",
            suggestedUses: field(["not-a-use"]),
          },
        ],
      })
    ).rejects.toThrow("unsupported asset uses");

    await expect(
      applyAssetMetadata(fixture.context, {
        assetUpdates: [
          { id: "asset-photo", title: field("第一版标题") },
          { id: "asset-photo", title: field("第二版标题") },
        ],
      })
    ).rejects.toThrow("duplicate asset ids");

    await expect(
      readFile(path.join(fixture.projectDirectory, "project.json"), "utf8")
    ).resolves.toBe(before);
  });

  it("validates draft pages through the semantic snapshot without writing them to project.json", async () => {
    const fixture = await createAppToolsFixture();
    const originalPage = page({ id: "page-original", title: "旧页面" });

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [originalPage],
    });

    const result = await getPagesSemanticSnapshot(fixture.context, {
      draftPages: [page({ id: "page-draft", title: "草稿页面" })],
    });
    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );

    expect(result.validation.pageResults[0]?.pageId).toBe("page-draft");
    expect(result.pages[0]?.pageId).toBe("page-draft");
    expect(document.pages.map((candidate) => candidate.id)).toEqual([
      "page-original",
    ]);
  });

  it("returns structured draft schema issues and fills boilerplate timestamps", async () => {
    const fixture = await createAppToolsFixture();
    const malformedPage = page({ id: "page-malformed" }) as Page & {
      unexpectedPageField?: string;
    };

    delete (malformedPage as Partial<Page>).createdAt;
    delete (malformedPage as Partial<Page>).updatedAt;
    malformedPage.unexpectedPageField = "not allowed";
    (malformedPage.mechanism as Page["mechanism"] & {
      misplacedSlot?: SlotValue;
    }).misplacedSlot = { type: "text", field: field("放错层级") };

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });

    const result = await getPagesSemanticSnapshot(fixture.context, {
      draftPages: [malformedPage],
    });

    expect(result.validation.schemaValid).toBe(false);
    expect(result.validation.schemaIssues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          additionalProperty: "unexpectedPageField",
          path: "/pages/0",
        }),
        expect.objectContaining({
          additionalProperty: "misplacedSlot",
          path: "/pages/0/mechanism",
        }),
      ])
    );
    expect(result.validation.schemaIssues).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ missingProperty: "createdAt" }),
        expect.objectContaining({ missingProperty: "updatedAt" }),
      ])
    );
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

  it("applies page drafts in order and fills missing system timestamps", async () => {
    const fixture = await createAppToolsFixture();
    const firstPage = page({ id: "page-first", title: "第一页" });
    const secondPage = page({ id: "page-second", title: "第二页" });
    const thirdPage = page({ id: "page-third", title: "第三页" });

    firstPage.order = 0;
    secondPage.order = 1;
    thirdPage.order = 2;
    delete (secondPage as Partial<Page>).createdAt;
    delete (secondPage as Partial<Page>).updatedAt;

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [],
    });

    await applyPageDraft(fixture.context, {
      pages: [thirdPage, firstPage, secondPage],
    });

    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );

    expect(document.pages.map((candidate) => candidate.id)).toEqual([
      "page-first",
      "page-second",
      "page-third",
    ]);
    expect(document.pages[1]?.createdAt).toEqual(expect.any(String));
    expect(document.pages[1]?.updatedAt).toEqual(expect.any(String));
  });

  it("replaces page decoration assets without rebuilding the page draft", async () => {
    const fixture = await createAppToolsFixture();
    const decoration = pageDecoration({
      assetId: "asset-old-sticker",
      id: "decoration-1",
    });

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [
        asset("asset-photo"),
        asset("asset-old-sticker", {
          title: field("旧贴纸"),
        }),
        asset("asset-new-sticker", {
          title: field("新透明贴纸"),
        }),
      ],
      pages: [
        {
          ...page(),
          layout: {
            decorations: [decoration],
          },
        },
      ],
    });

    const result = await applyPageLayoutPatch(fixture.context, {
      patches: [
        {
          pageId: "page-1",
          decorationReplacements: [
            {
              fromAssetId: "asset-old-sticker",
              toAssetId: "asset-new-sticker",
            },
          ],
        },
      ],
    });
    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const storedDecoration = document.pages[0]?.layout?.decorations?.[0];

    expect(result.replacedDecorationCount).toBe(1);
    expect(result.replacements).toEqual([
      {
        decorationId: "decoration-1",
        fromAssetId: "asset-old-sticker",
        pageId: "page-1",
        toAssetId: "asset-new-sticker",
      },
    ]);
    expect(storedDecoration).toMatchObject({
      anchor: decoration.anchor,
      assetRef: {
        assetId: "asset-new-sticker",
        source: "project",
      },
      id: "decoration-1",
      kind: "sticker",
      placement: decoration.placement,
      title: "新透明贴纸",
      decorationAssetId: "asset-new-sticker",
    });
    expect(document.pages[0]?.title.value).toBe("京都桥上的合影");
  });

  it("rebuilds postage stamp composition when replacing decoration assets", async () => {
    const fixture = await createAppToolsFixture();
    const decoration = pageDecoration({
      assetId: "asset-old-sticker",
      id: "decoration-1",
    });

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [
        asset("asset-photo"),
        asset("asset-old-sticker", {
          title: field("旧贴纸"),
        }),
        asset("asset-new-stamp", {
          capabilities: ["stamp"],
          file: {
            height: 600,
            mimeType: "image/png",
            path: "assets/generated/new-stamp.png",
            width: 800,
          },
          origin: "ai",
          title: field("新邮票内容", "ai", false),
          type: "decoration",
        }),
      ],
      pages: [
        {
          ...page(),
          layout: {
            decorations: [decoration],
          },
        },
      ],
    });

    await applyPageLayoutPatch(fixture.context, {
      patches: [
        {
          pageId: "page-1",
          decorationReplacements: [
            {
              decorationId: "decoration-1",
              kind: "postage-stamp",
              toAssetId: "asset-new-stamp",
            },
          ],
        },
      ],
    });
    const document = await readProjectDocument(
      fixture.dataDirectory,
      fixture.projectId
    );
    const storedDecoration = document.pages[0]?.layout?.decorations?.[0];

    expect(storedDecoration).toMatchObject({
      assetRef: {
        assetId: "asset-new-stamp",
        source: "project",
      },
      decorationAssetId: "landscape-classic",
      kind: "postage-stamp",
      stampComposition: {
        imageFit: "contain",
        templateId: "landscape-classic",
      },
    });
  });

  it("rejects ambiguous or missing page decoration asset replacements", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo"), asset("asset-old"), asset("asset-new")],
      pages: [
        {
          ...page(),
          layout: {
            decorations: [
              pageDecoration({ assetId: "asset-old", id: "decoration-1" }),
              pageDecoration({ assetId: "asset-old", id: "decoration-2" }),
            ],
          },
        },
      ],
    });

    await expect(
      applyPageLayoutPatch(fixture.context, {
        patches: [
          {
            pageId: "page-1",
            decorationReplacements: [
              { fromAssetId: "asset-old", toAssetId: "asset-new" },
            ],
          },
        ],
      })
    ).rejects.toThrow("Multiple page decorations are bound to asset asset-old");

    await expect(
      applyPageLayoutPatch(fixture.context, {
        patches: [
          {
            pageId: "page-1",
            decorationReplacements: [
              { decorationId: "decoration-1", toAssetId: "asset-missing" },
            ],
          },
        ],
      })
    ).rejects.toThrow("Unknown replacement asset id: asset-missing");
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

  it("rejects mismatched project ids", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [page({ title: "真实可见标题" })],
    });

    await expect(
      getProjectSnapshot(fixture.context, { projectId: "other-project" })
    ).rejects.toThrow("does not match");
  });

  it("returns review quality warnings when rendering pages for review", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [page({ templateId: "pocket" })],
    });

    await expect(
      renderPagesForReview(
        {
          ...fixture.context,
          renderPagesForReview: async (input) => {
            expect(input.includeThumbnail).toBe(true);
            expect(input.interactionState).toBe("default");

            return [
              {
                imagePath: path.join(fixture.projectDirectory, "runs", "fake.png"),
                interactionState: input.interactionState,
                pageId: "page-1",
                pageTitle: "口袋页",
                size: { height: 1120, width: 900 },
                thumbnailPath: path.join(
                  fixture.projectDirectory,
                  "runs",
                  "fake.thumbnail.png"
                ),
                visibleText: ["口袋页"],
                warnings: [],
              },
            ];
          },
        },
        { includeThumbnail: true }
      )
    ).resolves.toMatchObject({
      pages: [
        {
          thumbnailPath: expect.stringContaining("fake.thumbnail.png"),
          warnings: expect.arrayContaining([
            "review.interaction.requiresManualElectronCheck:pocket",
            "review.defaultState.primaryAssetMayBeHidden:pocket",
          ]),
        },
      ],
    });
  });

  it("can render supported mechanisms in their activated interaction state", async () => {
    const fixture = await createAppToolsFixture();

    await writeProjectDocument(fixture.dataDirectory, fixture.projectId, {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [page({ templateId: "open-window" })],
    });

    const result = await renderPagesForReview(
      {
        ...fixture.context,
        renderPagesForReview: async (input) => [
          {
            imagePath: path.join(
              fixture.projectDirectory,
              "runs",
              "fake.activated.png"
            ),
            interactionState: input.interactionState,
            pageId: "page-1",
            pageTitle: "开窗页",
            size: { height: 1120, width: 900 },
            visibleText: ["窗内短句"],
            warnings: [],
          },
        ],
      },
      { interactionState: "activated", pageIds: ["page-1"] }
    );

    expect(result).toMatchObject({
      pages: [
        {
          imagePath: expect.stringContaining("fake.activated.png"),
          interactionState: "activated",
        },
      ],
    });
    expect(result.pages[0]?.warnings).not.toContain(
      "review.interaction.requiresManualElectronCheck:open-window"
    );
    expect(result.pages[0]?.warnings).not.toContain(
      "review.defaultState.primaryAssetMayBeHidden:open-window"
    );
  });

  it("warns when a polaroid interaction hint is below the first-screen safe area", () => {
    expect(collectReviewWarnings(page())).toContain(
      "review.interaction.requiresManualElectronCheck:polaroid"
    );
    expect(collectReviewWarnings(page())).toContain(
      "review.defaultState.primaryAssetMayBeHidden:polaroid"
    );
    expect(
      collectReviewWarnings(page(), { interactionState: "activated" })
    ).not.toContain("review.interactionState.unsupported:polaroid");
    expect(
      collectReviewWarnings(page(), { interactionState: "activated" })
    ).not.toContain("review.interaction.requiresManualElectronCheck:polaroid");
    expect(
      collectReviewWarnings({
        ...page(),
        layout: {
          textNodes: [
            {
              id: "text-mechanismSlot-shutterHint",
              binding: { type: "mechanismSlot", slotId: "shutterHint" },
              placement: {
                height: 38,
                rotation: 0,
                width: 270,
                x: 225,
                y: 900,
                zIndex: 54,
              },
            },
          ],
        },
      })
    ).toContain("review.polaroid.shutterHint.belowFirstScreen");
  });

  it("treats activated accordion review as supported", () => {
    const accordionPage = page({
      templateId: "accordion",
    });

    expect(
      collectReviewWarnings(accordionPage, { interactionState: "activated" })
    ).not.toContain("review.interactionState.unsupported:accordion");
    expect(
      collectReviewWarnings(accordionPage, { interactionState: "activated" })
    ).not.toContain("review.interaction.requiresManualElectronCheck:accordion");
    expect(
      collectReviewWarnings(accordionPage, { interactionState: "activated" })
    ).not.toContain("review.defaultState.primaryAssetMayBeHidden:accordion");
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

  await ensureProjectScaffold(projectDirectory, "App Tools Test");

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
    schemaVersion: 2,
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
      templateId,
      variantId: "default",
    },
    createdAt: now,
    updatedAt: now,
  };
}

function emotionStaticPage({
  id = "page-emotion",
  textNodes = [],
  title = "柔软存档点",
}: {
  id?: string;
  textNodes?: NonNullable<Page["layout"]>["textNodes"];
  title?: string;
} = {}): Page {
  return {
    id,
    order: 1,
    title: field(title),
    chapter: field("Checkpoint"),
    story: field("作为中途停顿的静态页。"),
    mechanism: {
      content: {
        headline: { type: "text", field: field("柔软存档点", "ai", false) },
        body: { type: "text", field: field("让这一页停一下。", "ai", false) },
        tinyNote: { type: "text", field: field("soft save", "ai", false) },
      },
      id: `${id}-mechanism`,
      templateId: "emotion-static-letter",
      variantId: "default",
    },
    ...(textNodes.length > 0
      ? {
          layout: {
            textNodes,
          },
        }
      : {}),
    createdAt: now,
    updatedAt: now,
  };
}

function pageDecoration({
  assetId,
  id,
}: {
  assetId: string;
  id: string;
}): PageDecoration {
  return {
    anchor: { type: "page" },
    assetRef: {
      assetId,
      source: "project",
    },
    createdAt: now,
    id,
    kind: "sticker",
    placement: {
      height: 88,
      rotation: -4,
      width: 92,
      x: 120,
      y: 180,
      zIndex: 12,
    },
    title: "旧贴纸标题",
    updatedAt: now,
    decorationAssetId: assetId,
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

function asset(id: string, overrides: Partial<Asset> = {}): Asset {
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
    ...overrides,
  };
}

function field<T>(
  value: T,
  origin: Field<T>["origin"] = "user",
  confirmedByUser = origin !== "ai",
  sourceIds?: string[]
): Field<T> {
  return {
    value,
    origin,
    confirmedByUser,
    ...(sourceIds ? { sourceIds } : {}),
  };
}
