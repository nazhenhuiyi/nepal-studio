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
            hint: { type: "text", field: field("背面", "ai", false) },
          },
          templateId: "pull-tab",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      computedStatus: "needs-confirmation",
      unconfirmedFields: ["slot.hint"],
    });
  });

  it("requires required text slots instead of falling back to page fields", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          content: {},
          templateId: "polaroid",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      canPreview: false,
      computedStatus: "missing-assets",
      missingSlots: ["slot.photoAsset", "slot.photoCaption"],
    });
  });

  it("treats asset type preferences as guidance for content slots", () => {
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
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      canPreview: true,
      missingSlots: [],
    });
  });

  it("rejects content assets with visual sources", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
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

    expect(result.pageResults[0].missingSlots).toEqual(["slot.coverImage.source"]);
  });

  it("enforces asset collection item bounds from template definitions", () => {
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
            accordionItems: assetCollectionSlot(["asset-1"]),
          },
          templateId: "accordion",
        }),
        page({
          content: {
            pocketItems: assetCollectionSlot([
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

  it("accepts supported accordion material variants and rejects unknown variants", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          content: {
            accordionItems: assetCollectionSlot(["asset-1", "asset-2"]),
          },
          variantId: "soft-fiber",
          templateId: "accordion",
        }),
        page({
          content: {
            accordionItems: assetCollectionSlot(["asset-1", "asset-2"]),
          },
          variantId: "missing-variant",
          templateId: "accordion",
        }),
      ],
      assets: [asset("asset-1"), asset("asset-2")],
    });

    expect(result.pageResults[0].missingSlots).not.toContain("mechanism.variantId");
    expect(result.pageResults[1].missingSlots).toContain("mechanism.variantId");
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
          windowTitle: { type: "text", field: field("同一句话") },
          insideNote: { type: "text", field: field("同一句话") },
        },
        templateId: "open-window",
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
              accordionItems: assetCollectionSlotWithFields(
                ["asset-generic", "asset-good"],
                "foldCaption",
                ["第一折"]
              ),
            },
            templateId: "accordion",
          }),
          id: "page-accordion",
        },
        {
          ...page({
            content: {
              pocketItems: assetCollectionSlotWithFields(
                ["asset-generic", "asset-good"],
                "cardNote",
                ["第一张卡片说明", "第二张卡片说明"]
              ),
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
      ])
    );
    expect(result.pageResults[2].semanticWarnings).toContain(
      "text.duplicate:slot.windowTitle,slot.insideNote"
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
    schemaVersion: 2,
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function page({
  content,
  variantId = "default",
  templateId,
}: {
  content: Record<string, SlotValue>;
  variantId?: string;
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
      templateId,
      variantId,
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

function assetCollectionSlot(assetIds: string[]): SlotValue {
  return {
    items: assetIds.map((assetId) => ({
      asset: {
        ref: {
          assetId,
          source: "project",
        },
      },
      id: `item-${assetId}`,
    })),
    type: "assetCollection",
  };
}

function assetCollectionSlotWithFields(
  assetIds: string[],
  fieldId: string,
  values: string[]
): SlotValue {
  return {
    items: assetIds.map((assetId, index) => ({
      asset: {
        ref: {
          assetId,
          source: "project",
        },
      },
      fields: values[index]
        ? {
            [fieldId]: field(values[index]),
          }
        : undefined,
      id: `item-${assetId}`,
    })),
    type: "assetCollection",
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
