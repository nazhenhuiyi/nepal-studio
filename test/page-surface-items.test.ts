import { describe, expect, it } from "vitest";
import { buildPageSurfaceItems } from "@/components/mechanisms/canvas/page-surface-items";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import {
  pullTabParts,
  pullTabSlots,
  pullTabSurfaceItems,
  pullTabSurfacePlacements,
  pullTabTemplateId,
  pullTabTextBindings,
} from "@shared/mechanisms/pull-tab";
import {
  pocketParts,
  pocketSlots,
  pocketSurfacePlacements,
  pocketTemplateId,
} from "@shared/mechanisms/pocket";
import type {
  AssetCollectionSlotValue,
  AssetSlotValue,
  Field,
  Page,
  PageLayoutPlacement,
  SlotValue,
} from "@shared/types";

const now = "2026-06-05T00:00:00.000Z";

describe("page surface item builder", () => {
  it("uses template-declared card-local placement for pull-card text", () => {
    const textItem = buildPullTabPageSurfaceItems(createPullTabPage()).find(
      (item) => item.id === cardTextSurfaceItem()?.id
    );
    const templateItem = cardTextSurfaceItem();

    expect(textItem?.placement).toEqual(templateItem?.placement);
    expect(textItem?.placement).toEqual(
      pullTabSurfacePlacements.cardText
    );

    if (textItem?.renderAs.kind !== "text-content") {
      throw new Error("Expected pull-card text surface item.");
    }

    expect(textItem.anchor).toEqual(pullTabParts.card.anchor);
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
      createPullTabPage({ cardTextPlacement: savedPlacement })
    ).find((item) => item.id === cardTextSurfaceItem()?.id);

    expect(textItem?.placement).toEqual(savedPlacement);

    if (textItem?.renderAs.kind !== "text-content") {
      throw new Error("Expected pull-card text surface item.");
    }

    expect(textItem.renderAs.node.placement).toEqual(savedPlacement);
  });

  it("keeps a surface edit target item when card has no bound asset", () => {
    const item = buildPullTabPageSurfaceItems(
      createPullTabPage({ includeCard: false, variantId: "soft-fiber" })
    ).find((candidate) => candidate.id === cardSurfaceItem()?.id);

    expect(item).toMatchObject({
      anchor: pullTabParts.card.anchor,
      binding: { type: "mechanismSlot", slotId: pullTabSlots.card.id },
      placement: pullTabSurfacePlacements.card,
      role: "primary-content",
    });

    if (item?.renderAs.kind !== "edit-target") {
      throw new Error("Expected pull-card edit target item.");
    }

    expect(item.renderAs.hasContent).toBe(false);
  });

  it("uses a stack anchor for the pocket card array edit target", () => {
    const item = buildPageSurfaceItems(createPocketPage(), []).find(
      (candidate) =>
        candidate.binding.type === "mechanismSlot" &&
        candidate.binding.slotId === pocketSlots.pocketItems.id
    );
    const slot = getMechanismTemplate(pocketTemplateId)?.contentSlots.find(
      (candidate) => candidate.id === pocketSlots.pocketItems.id
    );

    expect(slot?.type).toBe("assetCollection");
    expect(item).toMatchObject({
      anchor: pocketParts.cardStack.anchor,
      binding: { type: "mechanismSlot", slotId: pocketSlots.pocketItems.id },
      placement: pocketSurfacePlacements.cardStack,
      role: "primary-content",
    });

    if (item?.renderAs.kind !== "edit-target") {
      throw new Error("Expected pocket card array edit target item.");
    }

    expect(item.renderAs.hasContent).toBe(true);
    expect(item.renderAs.slotType).toBe("assetCollection");
    expect(item.renderAs.assetIds).toEqual([
      "asset-warm-card",
      "asset-ticket-card",
    ]);
  });
});

function buildPullTabPageSurfaceItems(page: Page) {
  return buildPageSurfaceItems(page, []);
}

function cardSurfaceItem() {
  return getMechanismTemplate(pullTabTemplateId)?.surface?.items.find(
    (item) => "slotId" in item && item.slotId === pullTabSlots.card.id
  );
}

function cardTextSurfaceItem() {
  return pullTabSurfaceItems.find(
    (item) =>
      "binding" in item &&
      item.binding?.type === "mechanismSlot" &&
      item.binding.slotId === pullTabSlots.cardText.id
  );
}

function createPullTabPage({
  includeCard = true,
  cardTextPlacement,
  variantId = "default",
}: {
  includeCard?: boolean;
  cardTextPlacement?: PageLayoutPlacement;
  variantId?: string;
} = {}): Page {
  return {
    chapter: field("票根"),
    createdAt: now,
    id: "page-pull-tab",
    layout: cardTextPlacement
      ? {
          textNodes: [
            {
              anchor: pullTabParts.card.anchor,
              binding: pullTabTextBindings.cardText,
              id: "saved-pull-card-text-layout",
              placement: cardTextPlacement,
            },
          ],
        }
      : undefined,
    mechanism: {
      content: {
        ...(includeCard
          ? { [pullTabSlots.card.id]: assetSlot("asset-pull-card") }
          : {}),
        [pullTabSlots.cardText.id]: textSlot("悄悄把这句给你"),
        [pullTabSlots.hint.id]: textSlot("把票根抽出来"),
      },
      id: "mechanism-pull-tab",
      templateId: pullTabTemplateId,
      variantId,
    },
    order: 0,
    story: field("用一个抽拉票根藏起一句小惊喜。"),
    title: field("藏在口袋里"),
    updatedAt: now,
  };
}

function createPocketPage(): Page {
  return {
    chapter: field("口袋"),
    createdAt: now,
    id: "page-pocket",
    mechanism: {
      content: {
        [pocketSlots.pocketItems.id]: assetCollectionSlot([
          "asset-warm-card",
          "asset-ticket-card",
        ]),
        [pocketSlots.pocketLabel.id]: textSlot("小口袋"),
      },
      id: "mechanism-pocket",
      templateId: pocketTemplateId,
      variantId: "default",
    },
    order: 0,
    story: field("把几张卡片收进口袋里。"),
    title: field("口袋页"),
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

function assetCollectionSlot(assetIds: string[]): AssetCollectionSlotValue {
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
