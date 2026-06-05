import { describe, expect, it } from "vitest";
import { buildPageSurfaceItems } from "../src/renderer/components/mechanisms/canvas/page-surface-items";
import {
  canvasPlacementToPullTabCardLocal,
  createPullTabSurfaceContract,
  pullTabCardLocalPlacementToCanvas,
} from "../src/renderer/components/mechanisms/renderers/pull-tab-surface-contract";
import type {
  AssetSlotValue,
  Field,
  Page,
  PageLayoutPlacement,
  SlotValue,
} from "../src/shared/types";

const now = "2026-06-05T00:00:00.000Z";
const pullCardTextBinding = {
  type: "mechanismSlot" as const,
  slotId: "pullCardText",
};

describe("page surface item builder", () => {
  it("converts default pull-card text placement into card-local coordinates from contract", () => {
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

    if (textItem?.renderAs.kind !== "text") {
      throw new Error("Expected pull-card text surface item.");
    }

    expect(textItem.renderAs.toPagePlacement?.(textItem.placement)).toMatchObject({
      height: 154,
      rotation: -1,
      width: 118,
      x: 310,
      y: 318,
      zIndex: 42,
    });
  });

  it("round-trips saved pull-card text placement between canvas and local space", () => {
    const savedPlacement: PageLayoutPlacement = {
      height: 130,
      rotation: 4,
      width: 96,
      x: 300,
      y: 290,
      zIndex: 51,
    };
    const textItem = buildPullTabPageSurfaceItems(
      createPullTabPage({ pullCardTextPlacement: savedPlacement })
    ).find((item) => item.id === "surface-item-pull-card-text");

    expect(canvasPlacementToPullTabCardLocal(savedPlacement)).toEqual({
      ...savedPlacement,
      x: 48,
      y: 102,
    });
    expect(textItem?.placement).toMatchObject({ x: 48, y: 102 });

    if (textItem?.renderAs.kind !== "text") {
      throw new Error("Expected pull-card text surface item.");
    }

    expect(textItem.renderAs.toPagePlacement?.(textItem.placement)).toEqual(
      savedPlacement
    );
    expect(pullTabCardLocalPlacementToCanvas(textItem.placement)).toEqual(
      savedPlacement
    );
  });

  it("keeps a surface asset-window item when pullCard has no bound asset", () => {
    const item = buildPullTabPageSurfaceItems(
      createPullTabPage({ includePullCard: false }),
      "soft-fiber"
    ).find((candidate) => candidate.id === "surface-item-pull-card");

    expect(item).toMatchObject({
      anchor: { type: "mechanismPart", partId: "pull-tab-card" },
      binding: { type: "mechanismSlot", slotId: "pullCard" },
      placement: { height: 178, width: 180, x: 18, y: 76 },
      role: "primary-content",
    });

    if (item?.renderAs.kind !== "asset-window") {
      throw new Error("Expected pull-card asset-window item.");
    }

    expect(item.renderAs.source).toBe("");
    expect(item.renderAs.placeholderLayerName).toBe("card-placeholder");
  });
});

function buildPullTabPageSurfaceItems(
  page: Page,
  materialPresetId: "soft-fiber" | "warm-paper" = "warm-paper"
) {
  return buildPageSurfaceItems(
    page,
    [],
    createPullTabSurfaceContract({ materialPresetId })
  );
}

function createPullTabPage({
  includePullCard = true,
  pullCardTextPlacement,
}: {
  includePullCard?: boolean;
  pullCardTextPlacement?: PageLayoutPlacement;
} = {}): Page {
  return {
    chapter: field("票根"),
    createdAt: now,
    id: "page-pull-tab",
    layout: pullCardTextPlacement
      ? {
          textNodes: [
            {
              binding: pullCardTextBinding,
              id: "text-mechanismSlot-pullCardText",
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
      skin: { id: "default" },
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
