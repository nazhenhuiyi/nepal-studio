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
import type { Page, PageDecoration } from "@shared/types";
import { aiField, aiTextSlot, projectAssetSlot } from "../../helpers/project-data";

const now = "2026-06-05T00:00:00.000Z";
const pullTabCardAnchorKey = pageDecorationAnchorKey(pullTabParts.card.anchor);
const pullTabPocketAnchorKey = pageDecorationAnchorKey(pullTabParts.pocket.anchor);

describe("pull-tab mechanism v2 renderer", () => {
  it("renders the closed state through the v2 DOM/SVG path", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPullTabPage()} />
    );

    expect(html).toContain('data-pull-tab-state="closed"');
    expect(html).toContain('data-pull-tab-structure="dom-svg"');
  });

  it("renders the activated review state as open", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        interactionState="activated"
        page={createPullTabPage()}
      />
    );

    expect(html).toContain('data-pull-tab-state="open"');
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
  });

  it("renders page decoration and surface edit affordances in edit mode", () => {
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

    expect(html).toContain('data-pull-tab-state="open"');
    expect(html).toContain('data-decoration-layer-mode="editOverlays"');
    expect(html).toContain('data-surface-edit-handle="true"');
    expect(html).toContain(
      `data-surface-edit-item="${cardSurfaceItem()?.id}"`
    );
    expect(html).toContain(
      `data-surface-edit-item="${cardTextSurfaceItem()?.id}"`
    );
    expect(html).toContain('data-decoration-anchor-highlight="true"');
    expect(html).toContain('data-decoration-tape-roll-tool="true"');
  });
});

function createPullTabPage({
  decorations = [],
}: {
  decorations?: PageDecoration[];
} = {}): Page {
  return {
    chapter: aiField("票根"),
    createdAt: now,
    id: "page-pull-tab",
    layout: decorations.length > 0 ? { decorations } : undefined,
    mechanism: {
      content: {
        [pullTabSlots.card.id]: projectAssetSlot("asset-pull-card"),
        [pullTabSlots.cardText.id]: aiTextSlot("悄悄把这句给你"),
        [pullTabSlots.hint.id]: aiTextSlot("把票根抽出来"),
      },
      id: "mechanism-pull-tab",
      templateId: pullTabTemplateId,
      variantId: "default",
    },
    order: 0,
    story: aiField("用一个抽拉票根藏起一句小惊喜。"),
    title: aiField("藏在口袋里"),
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
