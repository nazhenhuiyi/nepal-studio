import { describe, expect, it } from "vitest";
import { validateProjectDocument } from "../src/shared/validation/project-document";
import type {
  Asset,
  Field,
  NepalProjectDocument,
  Page,
  SlotValue,
} from "../src/shared/types";

const now = "2026-05-17T00:00:00.000Z";

describe("project document validation", () => {
  it("marks a complete page as preview-ready", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [
        page({
          content: {
            photoAsset: assetSlot("asset-photo"),
            photoCaption: { type: "text", field: field("这一刻先别褪色") },
          },
          templateId: "polaroid",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      canPreview: true,
      computedStatus: "preview-ready",
      missingAssets: [],
      missingSlots: [],
      truthWarnings: [],
      unconfirmedFields: [],
    });
    expect(result.canPreview).toBe(true);
  });

  it("reports missing required slots and missing asset references", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          content: {
            photoAsset: assetSlot("asset-missing"),
          },
          templateId: "polaroid",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      canPreview: false,
      computedStatus: "missing-assets",
      missingAssets: ["asset-missing"],
      missingSlots: ["slot.photoCaption"],
    });
  });

  it("reports unconfirmed AI fields", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          content: {
            frontContent: { type: "text", field: field("表面", "user", true) },
            backContent: { type: "text", field: field("背面", "ai", false) },
          },
          templateId: "flip",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      computedStatus: "needs-confirmation",
      unconfirmedFields: ["slot.backContent"],
    });
  });

  it("warns when a user-origin slot is filled by unconfirmed AI text", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          content: {
            envelopeLabel: { type: "text", field: field("给你") },
            letterTitle: { type: "text", field: field("一封信") },
            letterBody: { type: "text", field: field("AI 代写的信", "ai", false) },
          },
          templateId: "envelope",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      computedStatus: "needs-confirmation",
      truthWarnings: ["slot.letterBody"],
      unconfirmedFields: ["slot.letterBody"],
    });
  });

  it("does not treat metadata fields as confirmed user-origin slot text", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          content: {
            envelopeLabel: { type: "text", field: field("给你") },
            letterTitle: { type: "text", field: field("一封信") },
            letterBody: {
              type: "text",
              field: field("EXIF GPS：34.667966,135.430435", "metadata", true),
            },
          },
          templateId: "envelope",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      computedStatus: "needs-confirmation",
      truthWarnings: ["slot.letterBody"],
      unconfirmedFields: [],
    });
  });

  it("requires required text slots instead of falling back to page fields", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          content: {},
          templateId: "flip",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      canPreview: false,
      computedStatus: "missing-assets",
      missingSlots: ["slot.frontContent", "slot.backContent"],
    });
  });

  it("rejects content assets with skin sources or incompatible asset types", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      assets: [asset("asset-decoration", "user", "decoration")],
      pages: [
        page({
          content: {
            photoAsset: assetSlot("asset-decoration"),
            photoCaption: { type: "text", field: field("这张照片不该是装饰") },
          },
          templateId: "polaroid",
        }),
        page({
          content: {
            coverImage: {
              asset: {
                ref: {
                  id: "polaroid-paper-page",
                  source: "builtin",
                },
              },
              type: "asset",
            },
            bookTitle: { type: "text", field: field("内置资源不能当内容") },
          },
          templateId: "cover",
        }),
      ],
    });

    expect(result.pageResults[0].missingSlots).toEqual([
      "slot.photoAsset.assetType",
    ]);
    expect(result.pageResults[1].missingSlots).toEqual([
      "slot.coverImage.source",
    ]);
  });

  it("enforces asset group item bounds from template definitions", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      assets: [
        asset("asset-1"),
        asset("asset-2"),
        asset("asset-3"),
        asset("asset-4"),
        asset("asset-5"),
        asset("asset-6"),
      ],
      pages: [
        page({
          content: {
            accordionItems: assetGroupSlot(["asset-1"]),
          },
          templateId: "accordion",
        }),
        page({
          content: {
            pocketItems: assetGroupSlot([
              "asset-1",
              "asset-2",
              "asset-3",
              "asset-4",
              "asset-5",
              "asset-6",
            ]),
          },
          templateId: "pocket",
        }),
      ],
    });

    expect(result.pageResults[0].missingSlots).toEqual([
      "slot.accordionItems.minItems",
    ]);
    expect(result.pageResults[1].missingSlots).toEqual([
      "slot.pocketItems.maxItems",
    ]);
  });

  it("rejects skin overrides that bind content-only asset types", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      assets: [asset("asset-chat", "user", "chat")],
      pages: [
        page({
          content: {},
          skinOverrides: {
            pocketFront: assetSlot("asset-chat"),
          },
          templateId: "pocket",
        }),
      ],
    });

    expect(result.pageResults[0].missingSlots).toEqual([
      "skin.overrides.pocketFront.assetType",
    ]);
  });

  it("accepts supported accordion skins and rejects unknown skins", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          content: {
            accordionItems: assetGroupSlot(["asset-1", "asset-2"]),
          },
          skinId: "botanical",
          templateId: "accordion",
        }),
        page({
          content: {
            accordionItems: assetGroupSlot(["asset-1", "asset-2"]),
          },
          skinId: "missing-skin",
          templateId: "accordion",
        }),
      ],
      assets: [asset("asset-1"), asset("asset-2")],
    });

    expect(result.pageResults[0].missingSlots).not.toContain("mechanism.skin.id");
    expect(result.pageResults[1].missingSlots).toContain("mechanism.skin.id");
  });

  it("reports semantic warnings for empty folds, repeated notes, generic titles, and duplicate text", () => {
    const genericAsset = {
      ...asset("asset-generic"),
      title: field("大阪城前的女性"),
    };
    const goodAsset = {
      ...asset("asset-good"),
      title: field("桥上的 TNT"),
    };
    const duplicateTextPage = {
      ...page({
        content: {
          frontContent: { type: "text", field: field("同一句话") },
          backContent: { type: "text", field: field("同一句话") },
        },
        templateId: "flip",
      }),
      id: "page-duplicate",
    };
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      assets: [genericAsset, goodAsset],
      pages: [
        {
          ...page({
            content: {
              accordionItems: assetGroupSlot(["asset-generic", "asset-good"]),
              foldCaptions: {
                type: "text",
                field: field("第一折"),
              },
            },
            templateId: "accordion",
          }),
          id: "page-accordion",
        },
        {
          ...page({
            content: {
              pocketItems: assetGroupSlot(["asset-generic", "asset-good"]),
              cardNote: {
                type: "text",
                field: field("同一张卡片说明"),
              },
            },
            templateId: "pocket",
          }),
          id: "page-pocket",
          title: field("照片1"),
        },
        duplicateTextPage,
      ],
    });

    expect(result.globalWarnings).toContain("asset.asset-generic.title.generic");
    expect(result.pageResults[0].semanticWarnings).toEqual(
      expect.arrayContaining([
        "asset.asset-generic.title.generic",
        "slot.accordionItems.emptyFolds",
      ])
    );
    expect(result.pageResults[1].semanticWarnings).toEqual(
      expect.arrayContaining([
        "page.title.generic",
        "asset.asset-generic.title.generic",
        "slot.cardNote.repeatedAcrossPocketItems",
      ])
    );
    expect(result.pageResults[2].semanticWarnings).toContain(
      "text.duplicate:slot.frontContent,slot.backContent"
    );
  });

  it("warns when referenced asset descriptions are copied into visible page text", () => {
    const copiedDescription =
      "出镜者在色彩鲜明的主题园区布景前举起手，背景有游戏风格的山体、树和道具。";
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      assets: [
        {
          ...asset("asset-described"),
          description: field(copiedDescription),
        },
      ],
      pages: [
        {
          ...page({
            content: {
              photoAsset: assetSlot("asset-described"),
              photoCaption: { type: "text", field: field(copiedDescription) },
            },
            templateId: "polaroid",
          }),
          title: field(copiedDescription),
        },
      ],
    });

    expect(result.pageResults[0].semanticWarnings).toEqual(
      expect.arrayContaining([
        "text.assetDescriptionLeak:page.title,asset.asset-described.description",
        "text.assetDescriptionLeak:slot.photoCaption,asset.asset-described.description",
      ])
    );
  });

  it("does not warn for short descriptions or descriptions from unreferenced assets", () => {
    const unreferencedDescription =
      "出镜者在色彩鲜明的主题园区布景前举起手，背景有游戏风格的山体、树和道具。";
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      assets: [
        {
          ...asset("asset-short"),
          description: field("桥上的合影"),
        },
        {
          ...asset("asset-unreferenced"),
          description: field(unreferencedDescription),
        },
      ],
      pages: [
        page({
          content: {
            photoAsset: assetSlot("asset-short"),
            photoCaption: { type: "text", field: field(unreferencedDescription) },
          },
          templateId: "polaroid",
        }),
      ],
    });

    expect(
      result.pageResults[0].semanticWarnings.some((warning) =>
        warning.startsWith("text.assetDescriptionLeak:")
      )
    ).toBe(false);
  });
});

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
  content,
  skinId = "default",
  skinOverrides,
  templateId,
}: {
  content: Record<string, SlotValue>;
  skinId?: string;
  skinOverrides?: Record<string, Extract<SlotValue, { type: "asset" }>>;
  templateId: Page["mechanism"]["templateId"];
}): Page {
  return {
    id: "page-1",
    order: 0,
    title: field("标题"),
    chapter: field("章节"),
    story: field("故事"),
    mechanism: {
      content,
      id: "mechanism-1",
      skin: {
        id: skinId,
        ...(skinOverrides ? { overrides: skinOverrides } : {}),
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

function assetGroupSlot(assetIds: string[]): SlotValue {
  return {
    assets: assetIds.map((assetId) => ({
      ref: {
        assetId,
        source: "project",
      },
    })),
    type: "assetGroup",
  };
}

function asset(
  id: string,
  origin: Asset["origin"] = "user",
  type: Asset["type"] = "photo"
): Asset {
  return {
    id,
    type,
    origin,
    title: field("照片"),
    people: field([]),
    tags: field([]),
    suggestedUses: field(["decoration"]),
    createdAt: now,
    updatedAt: now,
  };
}

function field<T>(
  value: T,
  origin: Field<T>["origin"] = "user",
  confirmedByUser = true
): Field<T> {
  return {
    value,
    origin,
    confirmedByUser,
  };
}
