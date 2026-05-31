import { describe, expect, it } from "vitest";
import {
  applyCanvasNodePlacement,
  clampPlacementToCanvas,
  defaultEmotionStaticTextStyle,
  deletePageDecoration,
  normalizePlacementRotation,
  resolveCurrentPageTextPlacement,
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

  it("commits doodle placement without creating text layout", () => {
    const placement: PageLayoutPlacement = {
      height: 120,
      rotation: 1,
      width: 220,
      x: 88,
      y: 144,
      zIndex: 4,
    };
    const nextPage = applyCanvasNodePlacement(
      createPage(),
      { type: "doodle", doodleId: "doodle-1" },
      placement,
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.layout).toBeUndefined();
    expect(nextPage.doodles?.[0]?.placement).toEqual(placement);
    expect(nextPage.doodles?.[0]?.updatedAt).toBe("2026-05-17T00:00:01.000Z");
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
      variantId: "sticker-01",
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

  it("uses generic preview defaults for bound text placement", () => {
    expect(
      resolveCurrentPageTextPlacement(createPage(), {
        type: "pageField",
        field: "title",
      })
    ).toMatchObject({ height: 82, width: 560, x: 80, y: 292, zIndex: 24 });
  });

  it("uses light reveal layer defaults for reveal text bindings", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-light-reveal",
        templateId: "light-reveal" as const,
        skin: { id: "default" },
content: {
          revealText: {
            type: "text" as const,
            field: {
              value: "显露文字",
              origin: "user" as const,
              confirmedByUser: true,
            },
          },
        },
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "revealText",
      })
    ).toMatchObject({ height: 170, width: 300, x: 256, y: 236, zIndex: 62 });
  });

  it("uses pull-tab card text defaults for vertical card copy", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-pull-tab",
        templateId: "pull-tab" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "pullCardText",
      })
    ).toMatchObject({ height: 148, width: 112, x: 306, y: 346, zIndex: 42 });
  });

  it("uses fortune draw defaults for the fortune text and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-fortune-draw",
        templateId: "fortune-draw" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "fortuneText",
      })
    ).toMatchObject({ height: 286, width: 58, x: 331, y: 48, zIndex: 34 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "drawHint",
      })
    ).toMatchObject({ height: 40, width: 286, x: 217, y: 820, zIndex: 49 });
  });

  it("uses polaroid defaults for caption, date, back note, and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-polaroid",
        templateId: "polaroid" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "photoCaption",
      })
    ).toMatchObject({ height: 58, width: 154, x: 239, y: 696, zIndex: 47 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "dateLabel",
      })
    ).toMatchObject({ height: 34, width: 86, x: 405, y: 750, zIndex: 47 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "backNote",
      })
    ).toMatchObject({ height: 140, width: 202, x: 266, y: 570, zIndex: 47 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "shutterHint",
      })
    ).toMatchObject({ height: 38, width: 270, x: 225, y: 812, zIndex: 54 });
  });

  it("uses retro gachapon defaults for label, hint, and capsule text", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-retro-gachapon",
        templateId: "retro-gachapon" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "machineLabel",
      })
    ).toMatchObject({ height: 48, width: 172, x: 274, y: 463, zIndex: 76 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "pullHint",
      })
    ).toMatchObject({ height: 38, width: 256, x: 232, y: 840, zIndex: 78 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "capsuleText",
      })
    ).toMatchObject({ height: 86, width: 250, x: 235, y: 690, zIndex: 61 });
  });

  it("uses scratch card defaults for title, hidden text, date, prize, and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-scratch-card",
        templateId: "scratch-card" as const,
        skin: { id: "default" },
        content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "scratchTitle",
      })
    ).toMatchObject({ height: 66, width: 444, x: 138, y: 274, zIndex: 74 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "hiddenText",
      })
    ).toMatchObject({ height: 96, width: 404, x: 158, y: 425, zIndex: 52 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "dateLabel",
      })
    ).toMatchObject({ height: 34, width: 150, x: 180, y: 535, zIndex: 52 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "prizeText",
      })
    ).toMatchObject({ height: 36, width: 188, x: 354, y: 535, zIndex: 52 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "scratchHint",
      })
    ).toMatchObject({ height: 38, width: 250, x: 235, y: 706, zIndex: 78 });
  });

  it("uses lucky wheel defaults for title, options, result, and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-lucky-wheel",
        templateId: "lucky-wheel" as const,
        skin: { id: "default" },
        content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "wheelTitle",
      })
    ).toMatchObject({ height: 66, width: 500, x: 110, y: 118, zIndex: 74 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "wheelOptions",
      })
    ).toMatchObject({ height: 280, width: 376, x: 172, y: 336, zIndex: 50 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "resultText",
      })
    ).toMatchObject({ height: 76, width: 332, x: 194, y: 532, zIndex: 70 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "spinHint",
      })
    ).toMatchObject({ height: 38, width: 256, x: 232, y: 780, zIndex: 78 });
  });

  it("uses like button defaults for title, prompt, response, and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-like-button",
        templateId: "like-button" as const,
        skin: { id: "default" },
        content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "likeTitle",
      })
    ).toMatchObject({ height: 58, width: 500, x: 110, y: 124, zIndex: 74 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "likePrompt",
      })
    ).toMatchObject({ height: 44, width: 304, x: 116, y: 292, zIndex: 76 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "likeResponse",
      })
    ).toMatchObject({ height: 58, width: 416, x: 152, y: 644, zIndex: 82 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "likeHint",
      })
    ).toMatchObject({ height: 38, width: 260, x: 230, y: 788, zIndex: 78 });
  });

  it("uses love letter mailbox defaults for label, hint, and letter text", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-love-letter-mailbox",
        templateId: "love-letter-mailbox" as const,
        skin: { id: "default" },
        content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "mailboxLabel",
      })
    ).toMatchObject({ height: 34, width: 158, x: 227, y: 273, zIndex: 78 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "openHint",
      })
    ).toMatchObject({ height: 38, width: 286, x: 217, y: 846, zIndex: 78 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "letterTitle",
      })
    ).toMatchObject({ height: 48, width: 336, x: 192, y: 424, zIndex: 86 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "letterBody",
      })
    ).toMatchObject({ height: 150, width: 360, x: 180, y: 498, zIndex: 86 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "signature",
      })
    ).toMatchObject({ height: 34, width: 148, x: 392, y: 654, zIndex: 86 });
  });

  it("uses pocket defaults for label, card note, and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-pocket",
        templateId: "pocket" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "pocketLabel",
      })
    ).toMatchObject({ height: 46, width: 254, x: 233, y: 724, zIndex: 58 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "cardNote",
      })
    ).toMatchObject({ height: 62, width: 288, x: 216, y: 716, zIndex: 56 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "pocketHint",
      })
    ).toMatchObject({ height: 34, width: 236, x: 242, y: 906, zIndex: 62 });
  });

  it("uses accordion defaults for title, fold captions, closing note, and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-accordion",
        templateId: "accordion" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "pageField",
        field: "title",
      })
    ).toMatchObject({ height: 68, width: 540, x: 90, y: 192, zIndex: 70 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "foldCaptions",
      })
    ).toMatchObject({ height: 76, width: 586, x: 67, y: 612, zIndex: 66 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "closingNote",
      })
    ).toMatchObject({ height: 76, width: 92, x: 548, y: 576, zIndex: 66 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "pullHint",
      })
    ).toMatchObject({ height: 54, width: 178, x: 502, y: 708, zIndex: 78 });
  });

  it("uses stop-motion fireworks defaults for summary text", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-stop-motion-fireworks",
        templateId: "stop-motion-fireworks" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "summaryIntro",
      })
    ).toMatchObject({ height: 86, width: 580, x: 70, y: 82, zIndex: 72 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "freezeNote",
      })
    ).toMatchObject({ height: 76, width: 408, x: 156, y: 668, zIndex: 74 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "launchHint",
      })
    ).toMatchObject({ height: 40, width: 228, x: 246, y: 792, zIndex: 82 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "finalSealText",
      })
    ).toMatchObject({ height: 48, width: 128, x: 296, y: 497, zIndex: 84 });
  });

  it("uses film projector defaults for projected line and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-film-projector",
        templateId: "film-projector" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "filmLines",
      })
    ).toMatchObject({ height: 112, width: 390, x: 258, y: 526, zIndex: 92 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "playHint",
      })
    ).toMatchObject({ height: 40, width: 198, x: 68, y: 818, zIndex: 90 });
  });

  it("uses open window defaults for title, doors, inside note, and hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-open-window",
        templateId: "open-window" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "windowTitle",
      })
    ).toMatchObject({ height: 72, width: 480, x: 120, y: 128, zIndex: 78 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "leftDoorText",
      })
    ).toMatchObject({ height: 136, width: 64, x: 216, y: 390, zIndex: 82 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "rightDoorText",
      })
    ).toMatchObject({ height: 136, width: 64, x: 441, y: 390, zIndex: 82 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "insideNote",
      })
    ).toMatchObject({ height: 52, width: 340, x: 190, y: 699, zIndex: 72 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "openHint",
      })
    ).toMatchObject({ height: 40, width: 230, x: 245, y: 815, zIndex: 78 });
  });

  it("uses piano defaults for title, song title, caption, and play hint", () => {
    const page = {
      ...createPage(),
      mechanism: {
        id: "mechanism-piano",
        templateId: "piano" as const,
        skin: { id: "default" },
content: {},
      },
    };

    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "pageField",
        field: "title",
      })
    ).toMatchObject({ height: 78, width: 520, x: 100, y: 112, zIndex: 74 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "songTitle",
      })
    ).toMatchObject({ height: 48, width: 250, x: 235, y: 532, zIndex: 80 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "captionText",
      })
    ).toMatchObject({ height: 36, width: 300, x: 210, y: 464, zIndex: 86 });
    expect(
      resolveCurrentPageTextPlacement(page, {
        type: "mechanismSlot",
        slotId: "playHint",
      })
    ).toMatchObject({ height: 38, width: 142, x: 488, y: 330, zIndex: 86 });
  });

  it.each([
    [
      "apple-frame",
      {
        body: { height: 250, width: 420, x: 150, y: 360, zIndex: 54 },
        headline: { height: 74, width: 404, x: 158, y: 278, zIndex: 55 },
        tinyNote: { height: 58, width: 260, x: 230, y: 626, zIndex: 55 },
      },
    ],
    [
      "bandaged-heart",
      {
        body: { height: 336, width: 318, x: 306, y: 292, zIndex: 54 },
        headline: { height: 74, width: 286, x: 326, y: 202, zIndex: 55 },
        tinyNote: { height: 58, width: 340, x: 188, y: 816, zIndex: 55 },
      },
    ],
    [
      "hourglass-flower",
      {
        body: { height: 360, width: 286, x: 336, y: 254, zIndex: 54 },
        headline: { height: 76, width: 274, x: 342, y: 164, zIndex: 55 },
        tinyNote: { height: 58, width: 334, x: 194, y: 806, zIndex: 55 },
      },
    ],
    [
      "star-cat-cheer",
      {
        body: { height: 300, width: 472, x: 124, y: 326, zIndex: 54 },
        headline: { height: 80, width: 456, x: 132, y: 226, zIndex: 55 },
        tinyNote: { height: 62, width: 320, x: 202, y: 720, zIndex: 55 },
      },
    ],
    [
      "blue-night-wave",
      {
        body: { height: 260, width: 424, x: 148, y: 366, zIndex: 54 },
        headline: { height: 78, width: 416, x: 152, y: 282, zIndex: 55 },
        tinyNote: { height: 68, width: 388, x: 166, y: 714, zIndex: 55 },
      },
    ],
    [
      "butterfly-heart",
      {
        body: { height: 350, width: 312, x: 276, y: 306, zIndex: 54 },
        headline: { height: 74, width: 324, x: 268, y: 218, zIndex: 55 },
        tinyNote: { height: 60, width: 400, x: 160, y: 746, zIndex: 55 },
      },
    ],
    [
      "seaside-shell",
      {
        body: { height: 300, width: 430, x: 150, y: 320, zIndex: 54 },
        headline: { height: 78, width: 380, x: 184, y: 226, zIndex: 55 },
        tinyNote: { height: 62, width: 300, x: 218, y: 704, zIndex: 55 },
      },
    ],
    [
      "mountain-lake-dawn",
      {
        body: { height: 274, width: 468, x: 126, y: 340, zIndex: 54 },
        headline: { height: 78, width: 436, x: 142, y: 246, zIndex: 55 },
        tinyNote: { height: 62, width: 332, x: 196, y: 704, zIndex: 55 },
      },
    ],
    [
      "river-valley-trail",
      {
        body: { height: 326, width: 334, x: 250, y: 298, zIndex: 54 },
        headline: { height: 74, width: 340, x: 252, y: 206, zIndex: 55 },
        tinyNote: { height: 62, width: 402, x: 112, y: 730, zIndex: 55 },
      },
    ],
    [
      "seasonal-meal-grid",
      {
        body: { height: 306, width: 456, x: 132, y: 326, zIndex: 54 },
        headline: { height: 76, width: 436, x: 142, y: 228, zIndex: 55 },
        tinyNote: { height: 60, width: 340, x: 192, y: 720, zIndex: 55 },
      },
    ],
    [
      "kitchen-supper-window",
      {
        body: { height: 322, width: 404, x: 132, y: 284, zIndex: 54 },
        headline: { height: 76, width: 384, x: 138, y: 190, zIndex: 55 },
        tinyNote: { height: 62, width: 320, x: 250, y: 684, zIndex: 55 },
      },
    ],
    [
      "wind-flower-moon",
      {
        body: { height: 312, width: 406, x: 104, y: 322, zIndex: 54 },
        headline: { height: 78, width: 382, x: 116, y: 228, zIndex: 55 },
        tinyNote: { height: 62, width: 340, x: 184, y: 732, zIndex: 55 },
      },
    ],
    [
      "snow-moon-letter",
      {
        body: { height: 300, width: 400, x: 160, y: 340, zIndex: 54 },
        headline: { height: 76, width: 372, x: 174, y: 250, zIndex: 55 },
        tinyNote: { height: 62, width: 330, x: 204, y: 706, zIndex: 55 },
      },
    ],
  ] as const)(
    "uses emotion static defaults for %s",
    (emotionStaticVariant, expected) => {
      const page = {
        ...createPage(),
        mechanism: {
          id: "mechanism-emotion-static",
          templateId: "emotion-static" as const,
          skin: { id: "default" },
settings: { emotionStaticVariant },
          content: {},
        },
      };

      expect(
        resolveCurrentPageTextPlacement(page, {
          type: "mechanismSlot",
          slotId: "headline",
        })
      ).toMatchObject(expected.headline);
      expect(
        resolveCurrentPageTextPlacement(page, {
          type: "mechanismSlot",
          slotId: "body",
        })
      ).toMatchObject(expected.body);
      expect(
        resolveCurrentPageTextPlacement(page, {
          type: "mechanismSlot",
          slotId: "tinyNote",
        })
      ).toMatchObject(expected.tinyNote);
      expect(
        resolveCurrentPageTextPlacement(page, {
          type: "mechanismSlot",
          slotId: "headline",
        })
      ).toEqual(getEmotionStaticTextPlacement(emotionStaticVariant, "headline"));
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
        skin: { id: "default" },
        settings: { emotionStaticVariant: "blue-night-wave" },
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
            placement: getEmotionStaticTextPlacement("blue-night-wave", "headline"),
            style: { color: "#123456" },
          },
        ],
      },
    };

    expect(
      resolvePageTextStyle(page, binding, defaultEmotionStaticTextStyle(page, binding))
    ).toEqual({ color: "#182646", textAlign: "center" });
    expect(
      resolvePageTextStyle(
        customStyledPage,
        binding,
        defaultEmotionStaticTextStyle(customStyledPage, binding)
      )
    ).toEqual({ color: "#123456" });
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
        skin: { id: "default" },
settings: { emotionStaticVariant: "apple-frame" },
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
      "hourglass-flower",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.settings?.emotionStaticVariant).toBe(
      "hourglass-flower"
    );
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
    expect(placementForSlot(nextPage, "headline")).toMatchObject({
      height: 76,
      width: 274,
      x: 342,
      y: 164,
      zIndex: 55,
    });
    expect(placementForSlot(nextPage, "body")).toMatchObject({
      height: 360,
      width: 286,
      x: 336,
      y: 254,
      zIndex: 54,
    });
    expect(placementForSlot(nextPage, "tinyNote")).toMatchObject({
      height: 58,
      width: 334,
      x: 194,
      y: 806,
      zIndex: 55,
    });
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
    doodles: [
      {
        id: "doodle-1",
        binding: { type: "freeform" },
        canvas: { width: 320, height: 160 },
        createdAt: now,
        events: [],
        placement: {
          height: 100,
          rotation: 0,
          width: 200,
          x: 40,
          y: 60,
          zIndex: 1,
        },
        updatedAt: now,
      },
    ],
    mechanism: {
      id: "mechanism-1",
      templateId: "emotion-static",
      skin: { id: "default" },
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
