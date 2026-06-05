import { describe, expect, it } from "vitest";
import {
  applyCanvasNodePlacement,
  clampPlacementToCanvas,
  defaultEmotionStaticTextExpression,
  defaultEmotionStaticTextStyle,
  deletePageDecoration,
  normalizePlacementRotation,
  resolveCurrentPageTextPlacement,
  resolvePageTextExpression,
  resolvePageTextStyle,
  scalePlacementFromCorner,
  updateEmotionStaticVariantForPage,
  upsertPageDecoration,
} from "../src/renderer/components/mechanisms/canvas/page-layout";
import { clamp, clamp01, interpolate } from "../src/renderer/lib/math";
import { getEmotionStaticTextPlacement } from "../src/shared/mechanisms/emotion-static";
import type { Page, PageDecoration, PageLayoutPlacement } from "../src/shared/types";

describe("page canvas layout helpers", () => {
  it("uses shared math helpers for bounded interpolation", () => {
    expect(clamp(12, 0, 10)).toBe(10);
    expect(clamp(-2, 0, 10)).toBe(0);
    expect(clamp01(1.8)).toBe(1);
    expect(interpolate(20, 40, 0.25)).toBe(25);
  });

  it("commits text node placement into page layout", () => {
    const placement: PageLayoutPlacement = {
      height: 72,
      rotation: -2,
      width: 320,
      x: 144,
      y: 288,
      zIndex: 7,
    };
    const nextPage = applyCanvasNodePlacement(
      createPage(),
      { type: "text", binding: { type: "pageField", field: "title" } },
      placement,
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.layout?.textNodes).toEqual([
      {
        id: "text-pageField-title",
        binding: { type: "pageField", field: "title" },
        placement,
      },
    ]);
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
  });

  it("adds, moves, and deletes page decorations without losing anchors", () => {
    const decoration: PageDecoration = {
      anchor: { type: "mechanismPart", partId: "pocket-card" },
      assetRef: { source: "project", assetId: "asset-birthday-sticker" },
      createdAt: "2026-05-17T00:00:00.000Z",
      id: "decoration-1",
      kind: "sticker",
      placement: {
        height: 88,
        rotation: -4,
        width: 88,
        x: 132,
        y: 92,
        zIndex: 12,
      },
      title: "贴纸",
      updatedAt: "2026-05-17T00:00:00.000Z",
      decorationAssetId: "sticker-01",
    };
    const addedPage = upsertPageDecoration(
      createPage(),
      decoration,
      "2026-05-17T00:00:01.000Z"
    );
    const movedPlacement: PageLayoutPlacement = {
      height: 96,
      rotation: 8,
      width: 120,
      x: 72,
      y: 112,
      zIndex: 16,
    };
    const movedPage = applyCanvasNodePlacement(
      addedPage,
      { type: "decoration", decorationId: "decoration-1" },
      movedPlacement,
      "2026-05-17T00:00:02.000Z"
    );
    const movedDecoration = movedPage.layout?.decorations?.[0];

    expect(addedPage.layout?.decorations).toHaveLength(1);
    expect(addedPage.layout?.decorations?.[0]?.anchor).toEqual({
      type: "mechanismPart",
      partId: "pocket-card",
    });
    expect(movedDecoration?.placement).toEqual(movedPlacement);
    expect(movedDecoration?.anchor).toEqual(decoration.anchor);
    expect(movedDecoration?.assetRef).toEqual(decoration.assetRef);
    expect(movedDecoration?.updatedAt).toBe("2026-05-17T00:00:02.000Z");
    expect(
      deletePageDecoration(
        movedPage,
        "decoration-1",
        "2026-05-17T00:00:03.000Z"
      ).layout?.decorations
    ).toBeUndefined();
  });

  it("keeps dragged nodes inside the page canvas", () => {
    expect(
      clampPlacementToCanvas({
        height: 120,
        rotation: 0,
        width: 220,
        x: 650,
        y: -40,
        zIndex: 1,
      })
    ).toMatchObject({ x: 500, y: 0 });
  });

  it("scales a placement from the corner and keeps it in bounds", () => {
    const placement = scalePlacementFromCorner(
      {
        height: 120,
        rotation: 0,
        width: 220,
        x: 520,
        y: 820,
        zIndex: 1,
      },
      1.5
    );

    expect(placement).toMatchObject({
      height: 180,
      width: 330,
      x: 390,
      y: 780,
    });
  });

  it("normalizes rotation values for canvas controls", () => {
    expect(normalizePlacementRotation(185)).toBe(-175);
    expect(normalizePlacementRotation(-540.25)).toBe(179.8);
  });

  it("provides polaroid default placements for editable text slots", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-polaroid",
        templateId: "polaroid" as const,
        variantId: "default",
        content: {},
      },
    };

    for (const slotId of [
      "photoCaption",
      "dateLabel",
      "backNote",
      "shutterHint",
    ]) {
      const placement = resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId,
      });

      expect(placement.width).toBeGreaterThan(0);
      expect(placement.height).toBeGreaterThan(0);
      expect(Number.isFinite(placement.x)).toBe(true);
      expect(Number.isFinite(placement.y)).toBe(true);
    }
  });

  it.each(["letter", "quote", "material-note"] as const)(
    "uses emotion static defaults for %s",
    (emotionStaticVariant) => {
      const page = {
        ...createPage(),
        mechanism: {
          id: "mechanism-emotion-static",
          templateId: "emotion-static" as const,
          variantId: emotionStaticVariant,
          content: {},
        },
      };

      for (const slotId of ["headline", "body", "tinyNote"] as const) {
        expect(
          resolveCurrentPageTextPlacement(page, {
            type: "mechanismSlot",
            slotId,
          })
        ).toEqual(getEmotionStaticTextPlacement(emotionStaticVariant, slotId));
      }
    }
  );

  it("uses emotion static manifest styles unless the user saved a style", () => {
    const binding = {
      type: "mechanismSlot" as const,
      slotId: "headline",
    };
    const page: Page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-emotion-static",
        templateId: "emotion-static",
        variantId: "letter",
        content: {},
      },
    };
    const customStyledPage: Page = {
      ...page,
      layout: {
        textNodes: [
          {
            id: "text-mechanismSlot-headline",
            binding,
            placement: getEmotionStaticTextPlacement("letter", "headline"),
            style: { color: "#123456" },
          },
        ],
      },
    };
    const quotePage: Page = {
      ...page,
      mechanism: {
        ...page.mechanism,
        variantId: "quote",
      },
    };
    const bodyBinding = { type: "mechanismSlot" as const, slotId: "body" };

    expect(
      resolvePageTextStyle(page, binding, defaultEmotionStaticTextStyle(page, binding))
    ).toEqual({
      color: "#2f251d",
      fontFamily: "xiaolai",
      fontSize: 34,
      fontWeight: 600,
      lineHeight: 1.28,
      textAlign: "center",
    });
    expect(
      resolvePageTextStyle(
        quotePage,
        bodyBinding,
        defaultEmotionStaticTextStyle(quotePage, bodyBinding)
      )
    ).toEqual({
      color: "#3d3026",
      fontFamily: "xiaolai",
      fontSize: 28,
      lineHeight: 1.52,
      textAlign: "center",
    });
    expect(
      resolvePageTextStyle(
        customStyledPage,
        binding,
        defaultEmotionStaticTextStyle(customStyledPage, binding)
      )
    ).toEqual({
      color: "#123456",
      fontFamily: "xiaolai",
      fontSize: 34,
      fontWeight: 600,
      lineHeight: 1.28,
      textAlign: "center",
      });
  });

  it("merges saved emotion static emphasis with the default expression preset", () => {
    const binding = { type: "mechanismSlot" as const, slotId: "body" };
    const page: Page = {
      ...createPage(),
      layout: {
        textNodes: [
          {
            id: "text-mechanismSlot-body",
            binding,
            expression: {
              emphasis: [{ text: "世界有你", treatment: "hero-underline" }],
            },
            placement: getEmotionStaticTextPlacement("letter", "body"),
          },
        ],
      },
      mechanism: {
        id: "mechanism-emotion-static",
        templateId: "emotion-static",
        variantId: "letter",
        content: {},
      },
    };

    expect(
      resolvePageTextExpression(
        page,
        binding,
        defaultEmotionStaticTextExpression(page, binding)
      )
    ).toEqual({
      emphasis: [{ text: "世界有你", treatment: "hero-underline" }],
      preset: "soft-letter",
    });
  });

  it("retargets saved emotion static text placements when changing variants", () => {
    const stalePlacement: PageLayoutPlacement = {
      height: 44,
      rotation: 8,
      width: 180,
      x: 24,
      y: 42,
      zIndex: 9,
    };
    const titlePlacement: PageLayoutPlacement = {
      height: 60,
      rotation: 0,
      width: 300,
      x: 80,
      y: 90,
      zIndex: 12,
    };
    const page: Page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-emotion-static",
        templateId: "emotion-static",
        variantId: "letter",
        content: {},
      },
      layout: {
        textNodes: [
          {
            id: "text-mechanismSlot-headline",
            binding: { type: "mechanismSlot", slotId: "headline" },
            placement: stalePlacement,
            style: { color: "#123456" },
          },
          {
            id: "text-mechanismSlot-body",
            binding: { type: "mechanismSlot", slotId: "body" },
            placement: stalePlacement,
            style: { fontWeight: 700 },
          },
          {
            id: "text-mechanismSlot-tinyNote",
            binding: { type: "mechanismSlot", slotId: "tinyNote" },
            placement: stalePlacement,
          },
          {
            id: "text-pageField-title",
            binding: { type: "pageField", field: "title" },
            placement: titlePlacement,
          },
        ],
      },
    };

    const nextPage = updateEmotionStaticVariantForPage(
      page,
      "material-note",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.variantId).toBe("material-note");
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
    expect(placementForSlot(nextPage, "headline")).toEqual(
      getEmotionStaticTextPlacement("material-note", "headline")
    );
    expect(placementForSlot(nextPage, "body")).toEqual(
      getEmotionStaticTextPlacement("material-note", "body")
    );
    expect(placementForSlot(nextPage, "tinyNote")).toEqual(
      getEmotionStaticTextPlacement("material-note", "tinyNote")
    );
    expect(styleForSlot(nextPage, "headline")).toEqual({ color: "#123456" });
    expect(styleForSlot(nextPage, "body")).toEqual({ fontWeight: 700 });
    expect(
      nextPage.layout?.textNodes?.find(
        (node) => node.binding.type === "pageField" && node.binding.field === "title"
      )?.placement
    ).toEqual(titlePlacement);
  });
});

function createPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-1",
    order: 0,
    title: { value: "标题", origin: "user", confirmedByUser: true },
    chapter: { value: "章节", origin: "user", confirmedByUser: true },
    story: { value: "故事", origin: "user", confirmedByUser: true },
    mechanism: {
      id: "mechanism-1",
      templateId: "emotion-static",
      variantId: "default",
content: {},
    },
    createdAt: now,
    updatedAt: now,
  };
}

function placementForSlot(page: Page, slotId: string) {
  return page.layout?.textNodes?.find(
    (node) => node.binding.type === "mechanismSlot" && node.binding.slotId === slotId
  )?.placement;
}

function styleForSlot(page: Page, slotId: string) {
  return page.layout?.textNodes?.find(
    (node) => node.binding.type === "mechanismSlot" && node.binding.slotId === slotId
  )?.style;
}
