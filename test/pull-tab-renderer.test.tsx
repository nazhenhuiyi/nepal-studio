import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MechanismPreview } from "@/components/mechanisms/preview/MechanismPreview";
import { pageDecorationAnchorKey } from "@shared/page-decoration-anchor";
import {
  pullTabParts,
  pullTabSlots,
  pullTabSurfaceItems,
  pullTabTemplateId,
} from "@shared/mechanisms/pull-tab";
import type {
  AssetSlotValue,
  Field,
  Page,
  PageDecoration,
  SlotValue,
} from "@shared/types";

const now = "2026-06-05T00:00:00.000Z";
const pullTabCardAnchorKey = pageDecorationAnchorKey(pullTabParts.card.anchor);
const pullTabPocketAnchorKey = pageDecorationAnchorKey(pullTabParts.pocket.anchor);

describe("pull-tab mechanism v2 renderer", () => {
  it("renders the default warm-paper material in the closed state", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPullTabPage()} />
    );

    expect(html).toContain('data-pull-tab-material="warm-paper"');
    expect(html).toContain('data-pull-tab-state="closed"');
    expect(html).toContain('data-pull-tab-structure="dom-svg"');
    expect(html).toContain('data-mechanism-material-layer="stage"');
    expect(html).toContain('data-mechanism-material-edge="soft"');
    expect(html).toContain('data-pull-tab-layer="slot-shadow"');
    expect(html).toContain('data-pull-tab-layer="card-shadow"');
    expect(html).toContain('data-pull-tab-layer="card-surface"');
    expect(html).toContain('data-pull-tab-layer="ticket-asset-window"');
    expect(html).toContain('data-pull-tab-layer="ticket-print-border"');
    expect(html).toContain('data-pull-tab-layer="pocket-surface"');
    expect(html).toContain('data-pull-tab-layer="pocket-mouth-highlight"');
    expect(html).toContain('data-pull-tab-layer="box-lid"');
    expect(html).toContain('data-pull-tab-layer="box-lid-pull-slot"');
    expect(html).toContain('data-pull-tab-layer="box-lid-shadow"');
    expect(html).not.toContain('data-pull-tab-layer="guide-surface"');
    expect(html).not.toContain('data-pull-tab-layer="handle-ribbon"');
  });

  it("maps pull-tab variants to material presets for activated review state", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        interactionState="activated"
        page={createPullTabPage({ variantId: "printed-ticket" })}
      />
    );

    expect(html).toContain('data-pull-tab-material="printed-ticket"');
    expect(html).toContain('data-pull-tab-state="open"');
    expect(html).toContain('data-mechanism-material-edge="ticket"');
    expect(html).toContain('data-mechanism-material-layer="ticket-perforation"');
    expect(html).toContain('data-mechanism-material-layer="print-grain"');
    expect(html).toContain('data-pull-tab-layer="pocket-shadow"');
    expect(html).toContain('data-pull-tab-layer="pocket-inner-slot"');
    expect(html).toContain('data-pull-tab-layer="ticket-print-lines"');
  });

  it("renders page and mechanism-part decoration anchor layers", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        page={createPullTabPage({
          decorations: [
            decoration("decoration-page-tape", "tape", "tape-pattern-08", {
              type: "page",
            }),
            decoration(
              "decoration-pocket-stamp",
              "postage-stamp",
              "postage-stamp-01",
              pullTabParts.pocket.anchor
            ),
            decoration(
              "decoration-card-sticker",
              "sticker",
              "sticker-02",
              pullTabParts.card.anchor
            ),
          ],
        })}
      />
    );

    expect(html).toContain('data-decoration-layer="page"');
    expect(html).toContain('data-decoration-layer-mode="decorations"');
    expect(html).toContain(
      `data-surface-anchor-slot="${pullTabCardAnchorKey}"`
    );
    expect(html).toContain(
      `data-surface-layer="${pullTabCardAnchorKey}"`
    );
    expect(html).toContain('data-surface-layer-pass="content"');
    expect(html).toContain('data-pull-tab-layer="card-placeholder"');
    expect(html).toContain(
      `data-text-layer="surface:${pullTabCardAnchorKey}"`
    );
    expect(html).toContain(
      `data-text-binding="mechanismSlot:${pullTabSlots.cardText.id}"`
    );
    expect(html).toContain(
      `data-decoration-layer="${pullTabPocketAnchorKey}"`
    );
    expect(html).toContain(
      `data-decoration-layer="${pullTabCardAnchorKey}"`
    );
    expect(html).toContain('data-page-decoration="decoration-card-sticker"');

    const pageDecorationLayerStart = html.indexOf(
      'data-decoration-layer="page"'
    );
    const mechanismContentStart = html.indexOf(
      'data-mechanism-canvas-layer="mechanism-content"'
    );
    const pocketDecorationLayerStart = html.indexOf(
      `data-decoration-layer="${pullTabPocketAnchorKey}"`
    );

    expect(pageDecorationLayerStart).toBeGreaterThan(-1);
    expect(mechanismContentStart).toBeGreaterThan(-1);
    expect(pocketDecorationLayerStart).toBeGreaterThan(-1);
    expect(pageDecorationLayerStart).toBeLessThan(mechanismContentStart);
    expect(pocketDecorationLayerStart).toBeGreaterThan(mechanismContentStart);
  });

  it("keeps page decoration edit affordances above mechanism content", () => {
    const html = renderToString(
      <MechanismPreview
        activeTapeTool={{
          anchor: { type: "page" },
          height: 46,
          maskId: "tape-mask-01",
          title: "页面胶带",
          decorationAssetId: "tape-pattern-08",
        }}
        assets={[]}
        canvasMode="edit"
        highlightDecorationAnchor={{ type: "page" }}
        page={createPullTabPage({
          decorations: [
            decoration("decoration-page-tape", "tape", "tape-pattern-08", {
              type: "page",
            }),
          ],
        })}
        onPageChange={() => undefined}
      />
    );

    const mechanismContentStart = html.indexOf(
      'data-mechanism-canvas-layer="mechanism-content"'
    );
    const pageEditLayerStart = html.indexOf(
      'data-decoration-layer-mode="editOverlays"'
    );
    const pocketAnchorStart = html.indexOf(
      'data-pull-tab-layer="pocket-anchor"'
    );
    const cardEditOverlayStart = html.indexOf(
      'data-pull-tab-layer="card-edit-overlay-anchor"'
    );

    expect(html).toContain('data-pull-tab-state="open"');
    expect(mechanismContentStart).toBeGreaterThan(-1);
    expect(pageEditLayerStart).toBeGreaterThan(mechanismContentStart);
    expect(pocketAnchorStart).toBeGreaterThan(mechanismContentStart);
    expect(cardEditOverlayStart).toBeGreaterThan(pocketAnchorStart);
    expect(html).toContain('data-surface-edit-handle="true"');
    expect(html).toContain(
      `data-surface-edit-item="${cardSurfaceItem()?.id}"`
    );
    expect(html).toContain(
      `data-surface-edit-item="${cardTextSurfaceItem()?.id}"`
    );
    expect(html).toContain('data-decoration-anchor-highlight="true"');
    expect(html).toContain('data-decoration-tape-roll-tool="true"');
    expect(html).toContain("拖拽铺胶带");
  });
});

function createPullTabPage({
  decorations = [],
  variantId = "default",
}: {
  decorations?: PageDecoration[];
  variantId?: string;
} = {}): Page {
  return {
    chapter: field("票根"),
    createdAt: now,
    id: "page-pull-tab",
    layout: decorations.length > 0 ? { decorations } : undefined,
    mechanism: {
      content: {
        [pullTabSlots.card.id]: assetSlot("asset-pull-card"),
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

function cardSurfaceItem() {
  return pullTabSurfaceItems.find(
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

function decoration(
  id: string,
  kind: PageDecoration["kind"],
  decorationAssetId: string,
  anchor: NonNullable<PageDecoration["anchor"]>
): PageDecoration {
  return {
    anchor,
    createdAt: now,
    id,
    kind,
    maskId: kind === "tape" ? "tape-mask-01" : undefined,
    placement: {
      height: kind === "tape" ? 46 : 88,
      rotation: 0,
      width: kind === "tape" ? 180 : 88,
      x: 12,
      y: 12,
      zIndex: 1,
    },
    updatedAt: now,
    decorationAssetId,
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
