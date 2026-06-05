import { describe, expect, it } from "vitest";
import { buildPageSurfaceItems } from "../src/renderer/components/mechanisms/canvas/page-surface-items";
import type {
  AssetSlotValue,
  Field,
  Page,
  PageDecorationAnchor,
  PageLayoutPlacement,
  SlotValue,
} from "../src/shared/types";

const now = "2026-06-05T00:00:00.000Z";
const pullCardTextBinding = {
  type: "mechanismSlot" as const,
  slotId: "pullCardText",
};
const pullCardAnchor = {
  type: "mechanismPart",
  partId: "pull-tab-card",
} satisfies PageDecorationAnchor;

describe("page surface item builder", () => {
  it("uses template-declared card-local placement for pull-card text", () => {
    const textItem = buildPullTabPageSurfaceItems(createPullTabPage()).find(
      (item) => item.id === "surface-item-pull-card-text"
    );

    expect(textItem?.placement).toMatchObject({
      height: 154,
      rotation: -1,
      width: 118,
      x: 58,
      y: 130,
      zIndex: 42,
    });

    if (textItem?.renderAs.kind !== "text-content") {
      throw new Error("Expected pull-card text surface item.");
    }

    expect(textItem.anchor).toEqual(pullCardAnchor);
  });

  it("uses saved anchor-local pull-card text placement directly", () => {
    const savedPlacement: PageLayoutPlacement = {
      height: 130,
      rotation: 4,
      width: 96,
      x: 48,
      y: 102,
      zIndex: 51,
    };
    const textItem = buildPullTabPageSurfaceItems(
      createPullTabPage({ pullCardTextPlacement: savedPlacement })
    ).find((item) => item.id === "surface-item-pull-card-text");

    expect(textItem?.placement).toEqual(savedPlacement);

    if (textItem?.renderAs.kind !== "text-content") {
      throw new Error("Expected pull-card text surface item.");
    }

    expect(textItem.renderAs.node.placement).toEqual(savedPlacement);
  });

  it("keeps a surface asset-content item when pullCard has no bound asset", () => {
    const item = buildPullTabPageSurfaceItems(
      createPullTabPage({ includePullCard: false, skinId: "soft-fiber" })
    ).find((candidate) => candidate.id === "surface-item-pull-card");

    expect(item).toMatchObject({
      anchor: { type: "mechanismPart", partId: "pull-tab-card" },
      binding: { type: "mechanismSlot", slotId: "pullCard" },
      placement: { height: 178, width: 180, x: 18, y: 76 },
      role: "primary-content",
    });

    if (item?.renderAs.kind !== "asset-content") {
      throw new Error("Expected pull-card asset-content item.");
    }

    expect(item.renderAs.source).toBe("");
    expect(item.renderAs.materialPresetId).toBe("soft-fiber");
    expect(item.renderAs.placeholderLayerName).toBe("card-placeholder");
  });
});

function buildPullTabPageSurfaceItems(page: Page) {
  return buildPageSurfaceItems(page, []);
}

function createPullTabPage({
  includePullCard = true,
  pullCardTextPlacement,
  skinId = "default",
}: {
  includePullCard?: boolean;
  pullCardTextPlacement?: PageLayoutPlacement;
  skinId?: string;
} = {}): Page {
  return {
    chapter: field("票根"),
    createdAt: now,
    id: "page-pull-tab",
    layout: pullCardTextPlacement
      ? {
          textNodes: [
            {
              anchor: pullCardAnchor,
              binding: pullCardTextBinding,
              id: "text-mechanismSlot-pullCardText-mechanismPart-pull-tab-card--",
              placement: pullCardTextPlacement,
            },
          ],
        }
      : undefined,
    mechanism: {
      content: {
        ...(includePullCard ? { pullCard: assetSlot("asset-pull-card") } : {}),
        pullCardText: textSlot("悄悄把这句给你"),
        pullHint: textSlot("把票根抽出来"),
      },
      id: "mechanism-pull-tab",
      skin: { id: skinId },
      templateId: "pull-tab",
    },
    order: 0,
    story: field("用一个抽拉票根藏起一句小惊喜。"),
    title: field("藏在口袋里"),
    updatedAt: now,
  };
}

function assetSlot(assetId: string): AssetSlotValue {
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

function textSlot(value: string): SlotValue {
  return {
    field: field(value),
    type: "text",
  };
}

function field<T>(value: T): Field<T> {
  return {
    confirmedByUser: true,
    origin: "ai",
    value,
  };
}
