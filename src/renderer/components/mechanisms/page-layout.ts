import type {
  EmotionStaticVariantId,
  Page,
  PageDecoration,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextLayoutNode,
  PageTextStyle,
} from "@shared/types";
import { resolveEmotionStaticVariantId } from "@shared/mechanisms/emotion-static";
import {
  MECHANISM_CANVAS_HEIGHT,
  MECHANISM_CANVAS_WIDTH,
} from "./MechanismCanvasFrame";

export type CanvasNodeRef =
  | { type: "text"; binding: PageTextBinding }
  | { type: "doodle"; doodleId: string }
  | { type: "decoration"; decorationId: string };

const genericTextPlacements = {
  body: {
    height: 112,
    rotation: 0,
    width: 500,
    x: 110,
    y: 374,
    zIndex: 25,
  },
  story: {
    height: 176,
    rotation: 0,
    width: 548,
    x: 86,
    y: 244,
    zIndex: 26,
  },
  title: {
    height: 82,
    rotation: 0,
    width: 560,
    x: 80,
    y: 292,
    zIndex: 24,
  },
} satisfies Record<string, PageLayoutPlacement>;

const lightRevealTextPlacements = {
  hint: {
    height: 48,
    rotation: 0,
    width: 230,
    x: 16,
    y: 894,
    zIndex: 44,
  },
  reveal: {
    height: 170,
    rotation: 0,
    width: 300,
    x: 256,
    y: 236,
    zIndex: 62,
  },
  surface: {
    height: 154,
    rotation: 0,
    width: 310,
    x: 132,
    y: 614,
    zIndex: 38,
  },
} satisfies Record<string, PageLayoutPlacement>;

const pullTabTextPlacements = {
  card: {
    height: 148,
    rotation: -1,
    width: 112,
    x: 306,
    y: 346,
    zIndex: 42,
  },
  hint: {
    height: 64,
    rotation: -1,
    width: 300,
    x: 210,
    y: 764,
    zIndex: 48,
  },
} satisfies Record<string, PageLayoutPlacement>;

const fortuneDrawTextPlacements = {
  caption: {
    height: 58,
    rotation: -1,
    width: 300,
    x: 210,
    y: 770,
    zIndex: 48,
  },
  fortune: {
    height: 270,
    rotation: 0,
    width: 56,
    x: 332,
    y: 176,
    zIndex: 34,
  },
  hint: {
    height: 34,
    rotation: 0,
    width: 260,
    x: 230,
    y: 838,
    zIndex: 49,
  },
} satisfies Record<string, PageLayoutPlacement>;

const polaroidTextPlacements = {
  backNote: {
    height: 140,
    rotation: -0.8,
    width: 202,
    x: 266,
    y: 570,
    zIndex: 47,
  },
  caption: {
    height: 44,
    rotation: -1.2,
    width: 168,
    x: 239,
    y: 712,
    zIndex: 47,
  },
  date: {
    height: 34,
    rotation: 2.5,
    width: 86,
    x: 405,
    y: 750,
    zIndex: 47,
  },
  hint: {
    height: 38,
    rotation: -1,
    width: 270,
    x: 225,
    y: 900,
    zIndex: 54,
  },
} satisfies Record<string, PageLayoutPlacement>;

const retroGachaponTextPlacements = {
  capsuleText: {
    height: 86,
    rotation: -1.2,
    width: 250,
    x: 235,
    y: 690,
    zIndex: 61,
  },
  hint: {
    height: 38,
    rotation: -1,
    width: 256,
    x: 232,
    y: 840,
    zIndex: 78,
  },
  label: {
    height: 48,
    rotation: -0.8,
    width: 172,
    x: 274,
    y: 463,
    zIndex: 76,
  },
} satisfies Record<string, PageLayoutPlacement>;

const scratchCardTextPlacements = {
  date: {
    height: 34,
    rotation: -1.2,
    width: 150,
    x: 180,
    y: 535,
    zIndex: 52,
  },
  hiddenText: {
    height: 96,
    rotation: -0.8,
    width: 404,
    x: 158,
    y: 425,
    zIndex: 52,
  },
  hint: {
    height: 38,
    rotation: -1,
    width: 250,
    x: 235,
    y: 706,
    zIndex: 78,
  },
  prize: {
    height: 36,
    rotation: 1.2,
    width: 188,
    x: 354,
    y: 535,
    zIndex: 52,
  },
  title: {
    height: 66,
    rotation: -0.8,
    width: 444,
    x: 138,
    y: 274,
    zIndex: 74,
  },
} satisfies Record<string, PageLayoutPlacement>;

const luckyWheelTextPlacements = {
  hint: {
    height: 38,
    rotation: -1,
    width: 256,
    x: 232,
    y: 780,
    zIndex: 78,
  },
  options: {
    height: 280,
    rotation: 0,
    width: 376,
    x: 172,
    y: 336,
    zIndex: 50,
  },
  result: {
    height: 76,
    rotation: -0.8,
    width: 332,
    x: 194,
    y: 532,
    zIndex: 70,
  },
  title: {
    height: 66,
    rotation: -0.8,
    width: 500,
    x: 110,
    y: 118,
    zIndex: 74,
  },
} satisfies Record<string, PageLayoutPlacement>;

const likeButtonTextPlacements = {
  hint: {
    height: 38,
    rotation: -1,
    width: 260,
    x: 230,
    y: 788,
    zIndex: 78,
  },
  prompt: {
    height: 44,
    rotation: -1.2,
    width: 304,
    x: 116,
    y: 292,
    zIndex: 76,
  },
  response: {
    height: 58,
    rotation: -0.8,
    width: 416,
    x: 152,
    y: 644,
    zIndex: 82,
  },
  title: {
    height: 58,
    rotation: -0.8,
    width: 500,
    x: 110,
    y: 124,
    zIndex: 74,
  },
} satisfies Record<string, PageLayoutPlacement>;

const calendarTearTextPlacements = {
  date: {
    height: 110,
    rotation: -0.8,
    width: 328,
    x: 196,
    y: 298,
    zIndex: 74,
  },
  hint: {
    height: 38,
    rotation: -1,
    width: 286,
    x: 217,
    y: 786,
    zIndex: 82,
  },
  reveal: {
    height: 156,
    rotation: -0.8,
    width: 388,
    x: 166,
    y: 374,
    zIndex: 70,
  },
} satisfies Record<string, PageLayoutPlacement>;

const loveLetterMailboxTextPlacements = {
  hint: {
    height: 38,
    rotation: -1,
    width: 286,
    x: 217,
    y: 846,
    zIndex: 78,
  },
  label: {
    height: 34,
    rotation: -1.1,
    width: 158,
    x: 227,
    y: 273,
    zIndex: 78,
  },
  letterBody: {
    height: 150,
    rotation: -0.8,
    width: 360,
    x: 180,
    y: 498,
    zIndex: 86,
  },
  letterTitle: {
    height: 48,
    rotation: -0.8,
    width: 336,
    x: 192,
    y: 424,
    zIndex: 86,
  },
  signature: {
    height: 34,
    rotation: -0.8,
    width: 148,
    x: 392,
    y: 654,
    zIndex: 86,
  },
} satisfies Record<string, PageLayoutPlacement>;

const wishBottleTextPlacements = {
  hint: {
    height: 34,
    rotation: -0.6,
    width: 252,
    x: 234,
    y: 846,
    zIndex: 82,
  },
  label: {
    height: 40,
    rotation: -0.8,
    width: 172,
    x: 274,
    y: 642,
    zIndex: 78,
  },
  signature: {
    height: 34,
    rotation: -1.1,
    width: 152,
    x: 396,
    y: 402,
    zIndex: 84,
  },
  wishText: {
    height: 126,
    rotation: -1.1,
    width: 366,
    x: 178,
    y: 250,
    zIndex: 84,
  },
} satisfies Record<string, PageLayoutPlacement>;

const pocketTextPlacements = {
  cardNote: {
    height: 62,
    rotation: -2.1,
    width: 288,
    x: 216,
    y: 716,
    zIndex: 56,
  },
  hint: {
    height: 34,
    rotation: 0,
    width: 236,
    x: 242,
    y: 906,
    zIndex: 62,
  },
  label: {
    height: 46,
    rotation: -1.4,
    width: 254,
    x: 233,
    y: 724,
    zIndex: 58,
  },
} satisfies Record<string, PageLayoutPlacement>;

const accordionTextPlacements = {
  closingNote: {
    height: 76,
    rotation: 0,
    width: 92,
    x: 548,
    y: 576,
    zIndex: 66,
  },
  foldCaptions: {
    height: 76,
    rotation: 0,
    width: 586,
    x: 67,
    y: 612,
    zIndex: 66,
  },
  hint: {
    height: 54,
    rotation: 0,
    width: 178,
    x: 502,
    y: 708,
    zIndex: 78,
  },
  title: {
    height: 68,
    rotation: -0.5,
    width: 540,
    x: 90,
    y: 192,
    zIndex: 70,
  },
} satisfies Record<string, PageLayoutPlacement>;

const stopMotionFireworksTextPlacements = {
  finalSeal: {
    height: 48,
    rotation: -2,
    width: 128,
    x: 296,
    y: 497,
    zIndex: 84,
  },
  hint: {
    height: 40,
    rotation: -1,
    width: 228,
    x: 246,
    y: 792,
    zIndex: 82,
  },
  intro: {
    height: 86,
    rotation: -0.5,
    width: 580,
    x: 70,
    y: 82,
    zIndex: 72,
  },
  note: {
    height: 76,
    rotation: 0.7,
    width: 408,
    x: 156,
    y: 668,
    zIndex: 74,
  },
} satisfies Record<string, PageLayoutPlacement>;

const filmProjectorTextPlacements = {
  hint: {
    height: 40,
    rotation: -2,
    width: 198,
    x: 68,
    y: 818,
    zIndex: 90,
  },
  line: {
    height: 112,
    rotation: -0.4,
    width: 390,
    x: 258,
    y: 526,
    zIndex: 92,
  },
} satisfies Record<string, PageLayoutPlacement>;

const openWindowTextPlacements = {
  hint: {
    height: 40,
    rotation: -1,
    width: 230,
    x: 245,
    y: 815,
    zIndex: 78,
  },
  insideNote: {
    height: 52,
    rotation: -0.8,
    width: 340,
    x: 190,
    y: 699,
    zIndex: 72,
  },
  leftDoor: {
    height: 136,
    rotation: -1,
    width: 64,
    x: 216,
    y: 390,
    zIndex: 82,
  },
  rightDoor: {
    height: 136,
    rotation: 1,
    width: 64,
    x: 441,
    y: 390,
    zIndex: 82,
  },
  title: {
    height: 72,
    rotation: -0.7,
    width: 480,
    x: 120,
    y: 128,
    zIndex: 78,
  },
} satisfies Record<string, PageLayoutPlacement>;

const pianoTextPlacements = {
  caption: {
    height: 36,
    rotation: -1.2,
    width: 300,
    x: 210,
    y: 464,
    zIndex: 86,
  },
  hint: {
    height: 38,
    rotation: -2,
    width: 142,
    x: 488,
    y: 330,
    zIndex: 86,
  },
  songTitle: {
    height: 48,
    rotation: -0.4,
    width: 250,
    x: 235,
    y: 532,
    zIndex: 80,
  },
  title: {
    height: 78,
    rotation: -0.7,
    width: 520,
    x: 100,
    y: 112,
    zIndex: 74,
  },
} satisfies Record<string, PageLayoutPlacement>;

const emotionStaticTextSlotIds = ["body", "headline", "tinyNote"] as const;
type EmotionStaticTextSlotId = (typeof emotionStaticTextSlotIds)[number];
const emotionStaticTextSlotIdSet = new Set<string>(emotionStaticTextSlotIds);

const emotionStaticTextPlacements = {
  "apple-frame": {
    body: {
      height: 250,
      rotation: -0.2,
      width: 420,
      x: 150,
      y: 360,
      zIndex: 54,
    },
    headline: {
      height: 74,
      rotation: -0.5,
      width: 404,
      x: 158,
      y: 278,
      zIndex: 55,
    },
    tinyNote: {
      height: 58,
      rotation: -1.4,
      width: 260,
      x: 230,
      y: 626,
      zIndex: 55,
    },
  },
  "bandaged-heart": {
    body: {
      height: 336,
      rotation: -0.2,
      width: 318,
      x: 306,
      y: 292,
      zIndex: 54,
    },
    headline: {
      height: 74,
      rotation: -0.6,
      width: 286,
      x: 326,
      y: 202,
      zIndex: 55,
    },
    tinyNote: {
      height: 58,
      rotation: -1.2,
      width: 340,
      x: 188,
      y: 816,
      zIndex: 55,
    },
  },
  "hourglass-flower": {
    body: {
      height: 360,
      rotation: 0.2,
      width: 286,
      x: 336,
      y: 254,
      zIndex: 54,
    },
    headline: {
      height: 76,
      rotation: 0.3,
      width: 274,
      x: 342,
      y: 164,
      zIndex: 55,
    },
    tinyNote: {
      height: 58,
      rotation: -1.1,
      width: 334,
      x: 194,
      y: 806,
      zIndex: 55,
    },
  },
  "star-cat-cheer": {
    body: {
      height: 300,
      rotation: -0.8,
      width: 472,
      x: 124,
      y: 326,
      zIndex: 54,
    },
    headline: {
      height: 80,
      rotation: -1.2,
      width: 456,
      x: 132,
      y: 226,
      zIndex: 55,
    },
    tinyNote: {
      height: 62,
      rotation: 1.2,
      width: 320,
      x: 202,
      y: 720,
      zIndex: 55,
    },
  },
  "blue-night-wave": {
    body: {
      height: 260,
      rotation: -1.4,
      width: 424,
      x: 148,
      y: 366,
      zIndex: 54,
    },
    headline: {
      height: 78,
      rotation: -2,
      width: 416,
      x: 152,
      y: 282,
      zIndex: 55,
    },
    tinyNote: {
      height: 68,
      rotation: -1,
      width: 388,
      x: 166,
      y: 714,
      zIndex: 55,
    },
  },
  "butterfly-heart": {
    body: {
      height: 350,
      rotation: 0.3,
      width: 312,
      x: 276,
      y: 306,
      zIndex: 54,
    },
    headline: {
      height: 74,
      rotation: 0.5,
      width: 324,
      x: 268,
      y: 218,
      zIndex: 55,
    },
    tinyNote: {
      height: 60,
      rotation: -0.8,
      width: 400,
      x: 160,
      y: 746,
      zIndex: 55,
    },
  },
  "seaside-shell": {
    body: {
      height: 300,
      rotation: -1.2,
      width: 430,
      x: 150,
      y: 320,
      zIndex: 54,
    },
    headline: {
      height: 78,
      rotation: -2.5,
      width: 380,
      x: 184,
      y: 226,
      zIndex: 55,
    },
    tinyNote: {
      height: 62,
      rotation: 1.4,
      width: 300,
      x: 218,
      y: 704,
      zIndex: 55,
    },
  },
  "mountain-lake-dawn": {
    body: {
      height: 274,
      rotation: -0.9,
      width: 468,
      x: 126,
      y: 340,
      zIndex: 54,
    },
    headline: {
      height: 78,
      rotation: -1.4,
      width: 436,
      x: 142,
      y: 246,
      zIndex: 55,
    },
    tinyNote: {
      height: 62,
      rotation: 1.1,
      width: 332,
      x: 196,
      y: 704,
      zIndex: 55,
    },
  },
  "river-valley-trail": {
    body: {
      height: 326,
      rotation: 0.7,
      width: 334,
      x: 250,
      y: 298,
      zIndex: 54,
    },
    headline: {
      height: 74,
      rotation: 1.2,
      width: 340,
      x: 252,
      y: 206,
      zIndex: 55,
    },
    tinyNote: {
      height: 62,
      rotation: -1.2,
      width: 402,
      x: 112,
      y: 730,
      zIndex: 55,
    },
  },
  "seasonal-meal-grid": {
    body: {
      height: 306,
      rotation: -0.4,
      width: 456,
      x: 132,
      y: 326,
      zIndex: 54,
    },
    headline: {
      height: 76,
      rotation: -0.8,
      width: 436,
      x: 142,
      y: 228,
      zIndex: 55,
    },
    tinyNote: {
      height: 60,
      rotation: 0.9,
      width: 340,
      x: 192,
      y: 720,
      zIndex: 55,
    },
  },
  "kitchen-supper-window": {
    body: {
      height: 322,
      rotation: -1.2,
      width: 404,
      x: 132,
      y: 284,
      zIndex: 54,
    },
    headline: {
      height: 76,
      rotation: -2,
      width: 384,
      x: 138,
      y: 190,
      zIndex: 55,
    },
    tinyNote: {
      height: 62,
      rotation: 1.8,
      width: 320,
      x: 250,
      y: 684,
      zIndex: 55,
    },
  },
  "wind-flower-moon": {
    body: {
      height: 312,
      rotation: -1.1,
      width: 406,
      x: 104,
      y: 322,
      zIndex: 54,
    },
    headline: {
      height: 78,
      rotation: -1.6,
      width: 382,
      x: 116,
      y: 228,
      zIndex: 55,
    },
    tinyNote: {
      height: 62,
      rotation: 1.3,
      width: 340,
      x: 184,
      y: 732,
      zIndex: 55,
    },
  },
  "snow-moon-letter": {
    body: {
      height: 300,
      rotation: 0.4,
      width: 400,
      x: 160,
      y: 340,
      zIndex: 54,
    },
    headline: {
      height: 76,
      rotation: 0.8,
      width: 372,
      x: 174,
      y: 250,
      zIndex: 55,
    },
    tinyNote: {
      height: 62,
      rotation: -1.5,
      width: 330,
      x: 204,
      y: 706,
      zIndex: 55,
    },
  },
} satisfies Record<
  EmotionStaticVariantId,
  Record<EmotionStaticTextSlotId, PageLayoutPlacement>
>;

export function applyCanvasNodePlacement(
  page: Page,
  node: CanvasNodeRef,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  if (node.type === "text") {
    return upsertPageTextPlacement(page, node.binding, placement, updatedAt);
  }

  if (node.type === "decoration") {
    return updatePageDecorationPlacement(
      page,
      node.decorationId,
      placement,
      updatedAt
    );
  }

  return updatePageDoodlePlacement(page, node.doodleId, placement, updatedAt);
}

export function resolvePageTextPlacement(
  page: Page,
  binding: PageTextBinding,
  fallbackPlacement: PageLayoutPlacement
) {
  return (
    page.layout?.textNodes?.find((node) => isSameTextBinding(node.binding, binding))
      ?.placement ?? fallbackPlacement
  );
}

export function resolveCurrentPageTextPlacement(
  page: Page,
  binding: PageTextBinding
) {
  return resolvePageTextPlacement(
    page,
    binding,
    defaultPageTextPlacement(page, binding)
  );
}

export function resolvePageTextStyle(
  page: Page,
  binding: PageTextBinding
): PageTextStyle {
  return (
    page.layout?.textNodes?.find((node) => isSameTextBinding(node.binding, binding))
      ?.style ?? {}
  );
}

export function defaultPageTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement {
  if (page.mechanism.templateId === "light-reveal") {
    const lightRevealPlacement = defaultLightRevealTextPlacement(binding);

    if (lightRevealPlacement) {
      return clonePlacement(lightRevealPlacement);
    }
  }

  if (page.mechanism.templateId === "pull-tab") {
    const pullTabPlacement = defaultPullTabTextPlacement(binding);

    if (pullTabPlacement) {
      return clonePlacement(pullTabPlacement);
    }
  }

  if (page.mechanism.templateId === "fortune-draw") {
    const fortuneDrawPlacement = defaultFortuneDrawTextPlacement(binding);

    if (fortuneDrawPlacement) {
      return clonePlacement(fortuneDrawPlacement);
    }
  }

  if (page.mechanism.templateId === "polaroid") {
    const polaroidPlacement = defaultPolaroidTextPlacement(binding);

    if (polaroidPlacement) {
      return clonePlacement(polaroidPlacement);
    }
  }

  if (page.mechanism.templateId === "retro-gachapon") {
    const retroGachaponPlacement = defaultRetroGachaponTextPlacement(binding);

    if (retroGachaponPlacement) {
      return clonePlacement(retroGachaponPlacement);
    }
  }

  if (page.mechanism.templateId === "scratch-card") {
    const scratchCardPlacement = defaultScratchCardTextPlacement(binding);

    if (scratchCardPlacement) {
      return clonePlacement(scratchCardPlacement);
    }
  }

  if (page.mechanism.templateId === "lucky-wheel") {
    const luckyWheelPlacement = defaultLuckyWheelTextPlacement(binding);

    if (luckyWheelPlacement) {
      return clonePlacement(luckyWheelPlacement);
    }
  }

  if (page.mechanism.templateId === "like-button") {
    const likeButtonPlacement = defaultLikeButtonTextPlacement(binding);

    if (likeButtonPlacement) {
      return clonePlacement(likeButtonPlacement);
    }
  }

  if (page.mechanism.templateId === "calendar-tear") {
    const calendarTearPlacement = defaultCalendarTearTextPlacement(binding);

    if (calendarTearPlacement) {
      return clonePlacement(calendarTearPlacement);
    }
  }

  if (page.mechanism.templateId === "love-letter-mailbox") {
    const loveLetterMailboxPlacement =
      defaultLoveLetterMailboxTextPlacement(binding);

    if (loveLetterMailboxPlacement) {
      return clonePlacement(loveLetterMailboxPlacement);
    }
  }

  if (page.mechanism.templateId === "wish-bottle") {
    const wishBottlePlacement = defaultWishBottleTextPlacement(binding);

    if (wishBottlePlacement) {
      return clonePlacement(wishBottlePlacement);
    }
  }

  if (page.mechanism.templateId === "pocket") {
    const pocketPlacement = defaultPocketTextPlacement(binding);

    if (pocketPlacement) {
      return clonePlacement(pocketPlacement);
    }
  }

  if (page.mechanism.templateId === "accordion") {
    const accordionPlacement = defaultAccordionTextPlacement(binding);

    if (accordionPlacement) {
      return clonePlacement(accordionPlacement);
    }
  }

  if (page.mechanism.templateId === "stop-motion-fireworks") {
    const fireworksPlacement = defaultStopMotionFireworksTextPlacement(binding);

    if (fireworksPlacement) {
      return clonePlacement(fireworksPlacement);
    }
  }

  if (page.mechanism.templateId === "film-projector") {
    const filmProjectorPlacement = defaultFilmProjectorTextPlacement(binding);

    if (filmProjectorPlacement) {
      return clonePlacement(filmProjectorPlacement);
    }
  }

  if (page.mechanism.templateId === "open-window") {
    const openWindowPlacement = defaultOpenWindowTextPlacement(page, binding);

    if (openWindowPlacement) {
      return clonePlacement(openWindowPlacement);
    }
  }

  if (page.mechanism.templateId === "piano") {
    const pianoPlacement = defaultPianoTextPlacement(binding);

    if (pianoPlacement) {
      return clonePlacement(pianoPlacement);
    }
  }

  if (page.mechanism.templateId === "emotion-static") {
    const emotionStaticPlacement = defaultEmotionStaticTextPlacement(page, binding);

    if (emotionStaticPlacement) {
      return clonePlacement(emotionStaticPlacement);
    }
  }

  if (binding.type === "pageField") {
    if (binding.field === "title") {
      return clonePlacement(genericTextPlacements.title);
    }

    if (binding.field === "story") {
      return clonePlacement(genericTextPlacements.story);
    }

    return clonePlacement(genericTextPlacements.body);
  }

  return {
    height: 150,
    rotation: 0,
    width: 484,
    x: 118,
    y: 360,
    zIndex: 30,
  };
}

export function upsertPageTextPlacement(
  page: Page,
  binding: PageTextBinding,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  const textNodes = page.layout?.textNodes ?? [];
  let didReplace = false;
  const nextNode: PageTextLayoutNode = {
    id: textNodeId(binding),
    binding,
    placement,
  };
  const nextTextNodes = textNodes.map((node) => {
    if (!isSameTextBinding(node.binding, binding)) {
      return node;
    }

    didReplace = true;
    return { ...node, placement };
  });

  if (!didReplace) {
    nextTextNodes.push(nextNode);
  }

  return withOptionalUpdatedAt(
    {
      ...page,
      layout: {
        ...page.layout,
        textNodes: nextTextNodes,
      },
    },
    updatedAt
  );
}

export function updatePageDoodlePlacement(
  page: Page,
  doodleId: string,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  return withOptionalUpdatedAt(
    {
      ...page,
      doodles: (page.doodles ?? []).map((doodle) =>
        doodle.id === doodleId
          ? {
              ...doodle,
              placement,
              updatedAt: updatedAt ?? doodle.updatedAt,
            }
          : doodle
      ),
    },
    updatedAt
  );
}

export function updatePageDecorationPlacement(
  page: Page,
  decorationId: string,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  const decorations = page.layout?.decorations ?? [];
  const nextDecorations = decorations.map((decoration) =>
    decoration.id === decorationId
      ? {
          ...decoration,
          placement,
          updatedAt: updatedAt ?? decoration.updatedAt,
        }
      : decoration
  );

  return withOptionalUpdatedAt(
    {
      ...page,
      layout: {
        ...page.layout,
        decorations: nextDecorations,
      },
    },
    updatedAt
  );
}

export function upsertPageDecoration(
  page: Page,
  decoration: PageDecoration,
  updatedAt?: string
): Page {
  const decorations = page.layout?.decorations ?? [];
  const didReplace = decorations.some(
    (candidate) => candidate.id === decoration.id
  );
  const nextDecorations = didReplace
    ? decorations.map((candidate) =>
        candidate.id === decoration.id ? decoration : candidate
      )
    : [...decorations, decoration];

  return withOptionalUpdatedAt(
    {
      ...page,
      layout: {
        ...page.layout,
        decorations: nextDecorations,
      },
    },
    updatedAt
  );
}

export function deletePageDecoration(
  page: Page,
  decorationId: string,
  updatedAt?: string
): Page {
  const nextDecorations = (page.layout?.decorations ?? []).filter(
    (decoration) => decoration.id !== decorationId
  );
  const nextLayout = {
    ...page.layout,
    decorations: nextDecorations,
  };

  return withOptionalUpdatedAt(
    {
      ...page,
      layout: compactPageLayout(nextLayout),
    },
    updatedAt
  );
}

export function updateEmotionStaticVariantForPage(
  page: Page,
  variantId: EmotionStaticVariantId,
  updatedAt?: string
): Page {
  if (page.mechanism.templateId !== "emotion-static") {
    return withOptionalUpdatedAt(page, updatedAt);
  }

  const nextPage: Page = {
    ...page,
    mechanism: {
      ...page.mechanism,
      settings: {
        ...page.mechanism.settings,
        emotionStaticVariant: variantId,
      },
    },
  };
  const textNodes = nextPage.layout?.textNodes;

  if (!textNodes?.length) {
    return withOptionalUpdatedAt(nextPage, updatedAt);
  }

  const placements = emotionStaticTextPlacements[variantId];
  let didRetarget = false;
  const nextTextNodes = textNodes.map((node) => {
    const slotId = emotionStaticTextSlotId(node.binding);

    if (!slotId) {
      return node;
    }

    didRetarget = true;

    return {
      ...node,
      placement: clonePlacement(placements[slotId]),
    };
  });

  if (!didRetarget) {
    return withOptionalUpdatedAt(nextPage, updatedAt);
  }

  return withOptionalUpdatedAt(
    {
      ...nextPage,
      layout: {
        ...(nextPage.layout ?? {}),
        textNodes: nextTextNodes,
      },
    },
    updatedAt
  );
}

export function clampPlacementToCanvas(
  placement: PageLayoutPlacement
): PageLayoutPlacement {
  const width = Math.max(1, placement.width);
  const height = Math.max(1, placement.height);

  return {
    ...placement,
    height,
    width,
    x: clamp(placement.x, 0, MECHANISM_CANVAS_WIDTH - width),
    y: clamp(placement.y, 0, MECHANISM_CANVAS_HEIGHT - height),
  };
}

export function scalePlacementFromCorner(
  placement: PageLayoutPlacement,
  scale: number,
  minSize = 40
): PageLayoutPlacement {
  const nextScale = Number.isFinite(scale) ? Math.max(scale, 0.05) : 1;

  return clampPlacementToCanvas({
    ...placement,
    height: Math.max(minSize, placement.height * nextScale),
    width: Math.max(minSize, placement.width * nextScale),
  });
}

export function normalizePlacementRotation(rotation: number) {
  if (!Number.isFinite(rotation)) {
    return 0;
  }

  const normalized = ((((rotation + 180) % 360) + 360) % 360) - 180;

  return Number(normalized.toFixed(1));
}

export function isSameTextBinding(
  first: PageTextBinding,
  second: PageTextBinding
) {
  if (first.type !== second.type) {
    return false;
  }

  if (first.type === "pageField" && second.type === "pageField") {
    return first.field === second.field;
  }

  return (
    first.type === "mechanismSlot" &&
    second.type === "mechanismSlot" &&
    first.slotId === second.slotId
  );
}

export function textBindingKey(binding: PageTextBinding) {
  if (binding.type === "pageField") {
    return `pageField:${binding.field}`;
  }

  return `mechanismSlot:${binding.slotId}`;
}

export function textNodeId(binding: PageTextBinding) {
  return `text-${textBindingKey(binding).replace(":", "-")}`;
}

function compactPageLayout(layout: Page["layout"]): Page["layout"] {
  if (
    !layout?.paperPresetId &&
    !layout?.textNodes?.length &&
    !layout?.decorations?.length
  ) {
    return undefined;
  }

  return {
    ...layout,
    decorations: layout.decorations?.length ? layout.decorations : undefined,
    textNodes: layout.textNodes?.length ? layout.textNodes : undefined,
  };
}

function withOptionalUpdatedAt(page: Page, updatedAt?: string) {
  return updatedAt ? { ...page, updatedAt } : page;
}

function defaultLightRevealTextPlacement(binding: PageTextBinding) {
  if (
    binding.type === "mechanismSlot" &&
    binding.slotId === "darkLayerText"
  ) {
    return lightRevealTextPlacements.surface;
  }

  if (binding.type === "mechanismSlot" && binding.slotId === "revealText") {
    return lightRevealTextPlacements.reveal;
  }

  if (binding.type === "mechanismSlot" && binding.slotId === "revealHint") {
    return lightRevealTextPlacements.hint;
  }

  return null;
}

function defaultOpenWindowTextPlacement(
  page: Page,
  binding: PageTextBinding
) {
  if (binding.type === "pageField" && binding.field === "title") {
    return openWindowTextPlacements.title;
  }

  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "windowTitle") {
    return openWindowTextPlacements.title;
  }

  if (binding.slotId === "leftDoorText") {
    return openWindowTextPlacements.leftDoor;
  }

  if (binding.slotId === "rightDoorText") {
    return openWindowTextPlacements.rightDoor;
  }

  if (binding.slotId === "insideNote") {
    return openWindowTextPlacements.insideNote;
  }

  if (binding.slotId === "openHint") {
    return openWindowTextPlacements.hint;
  }

  return null;
}

function defaultPullTabTextPlacement(binding: PageTextBinding) {
  if (binding.type === "mechanismSlot" && binding.slotId === "pullCardText") {
    return pullTabTextPlacements.card;
  }

  if (binding.type === "mechanismSlot" && binding.slotId === "pullHint") {
    return pullTabTextPlacements.hint;
  }

  return null;
}

function defaultFortuneDrawTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "fortuneText") {
    return fortuneDrawTextPlacements.fortune;
  }

  if (binding.slotId === "drawHint") {
    return fortuneDrawTextPlacements.hint;
  }

  return null;
}

function defaultPolaroidTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "photoCaption") {
    return polaroidTextPlacements.caption;
  }

  if (binding.slotId === "dateLabel") {
    return polaroidTextPlacements.date;
  }

  if (binding.slotId === "backNote") {
    return polaroidTextPlacements.backNote;
  }

  if (binding.slotId === "shutterHint") {
    return polaroidTextPlacements.hint;
  }

  return null;
}

function defaultRetroGachaponTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "machineLabel") {
    return retroGachaponTextPlacements.label;
  }

  if (binding.slotId === "pullHint") {
    return retroGachaponTextPlacements.hint;
  }

  if (binding.slotId === "capsuleText") {
    return retroGachaponTextPlacements.capsuleText;
  }

  return null;
}

function defaultScratchCardTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "scratchTitle") {
    return scratchCardTextPlacements.title;
  }

  if (binding.slotId === "scratchHint") {
    return scratchCardTextPlacements.hint;
  }

  if (binding.slotId === "hiddenText") {
    return scratchCardTextPlacements.hiddenText;
  }

  if (binding.slotId === "dateLabel") {
    return scratchCardTextPlacements.date;
  }

  if (binding.slotId === "prizeText") {
    return scratchCardTextPlacements.prize;
  }

  return null;
}

function defaultLuckyWheelTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "wheelTitle") {
    return luckyWheelTextPlacements.title;
  }

  if (binding.slotId === "spinHint") {
    return luckyWheelTextPlacements.hint;
  }

  if (binding.slotId === "wheelOptions") {
    return luckyWheelTextPlacements.options;
  }

  if (binding.slotId === "resultText") {
    return luckyWheelTextPlacements.result;
  }

  return null;
}

function defaultLikeButtonTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "likeTitle") {
    return likeButtonTextPlacements.title;
  }

  if (binding.slotId === "likePrompt") {
    return likeButtonTextPlacements.prompt;
  }

  if (binding.slotId === "likeResponse") {
    return likeButtonTextPlacements.response;
  }

  if (binding.slotId === "likeHint") {
    return likeButtonTextPlacements.hint;
  }

  return null;
}

function defaultCalendarTearTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "dateLabel") {
    return calendarTearTextPlacements.date;
  }

  if (binding.slotId === "revealText") {
    return calendarTearTextPlacements.reveal;
  }

  if (binding.slotId === "tearHint") {
    return calendarTearTextPlacements.hint;
  }

  return null;
}

function defaultLoveLetterMailboxTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "mailboxLabel") {
    return loveLetterMailboxTextPlacements.label;
  }

  if (binding.slotId === "openHint") {
    return loveLetterMailboxTextPlacements.hint;
  }

  if (binding.slotId === "letterTitle") {
    return loveLetterMailboxTextPlacements.letterTitle;
  }

  if (binding.slotId === "letterBody") {
    return loveLetterMailboxTextPlacements.letterBody;
  }

  if (binding.slotId === "signature") {
    return loveLetterMailboxTextPlacements.signature;
  }

  return null;
}

function defaultWishBottleTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "wishText") {
    return wishBottleTextPlacements.wishText;
  }

  if (binding.slotId === "bottleLabel") {
    return wishBottleTextPlacements.label;
  }

  if (binding.slotId === "openHint") {
    return wishBottleTextPlacements.hint;
  }

  if (binding.slotId === "signature") {
    return wishBottleTextPlacements.signature;
  }

  return null;
}

function defaultPocketTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "pocketLabel") {
    return pocketTextPlacements.label;
  }

  if (binding.slotId === "cardNote") {
    return pocketTextPlacements.cardNote;
  }

  if (binding.slotId === "pocketHint") {
    return pocketTextPlacements.hint;
  }

  return null;
}

function defaultAccordionTextPlacement(binding: PageTextBinding) {
  if (binding.type === "pageField" && binding.field === "title") {
    return accordionTextPlacements.title;
  }

  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "foldCaptions") {
    return accordionTextPlacements.foldCaptions;
  }

  if (binding.slotId === "closingNote") {
    return accordionTextPlacements.closingNote;
  }

  if (binding.slotId === "pullHint") {
    return accordionTextPlacements.hint;
  }

  return null;
}

function defaultStopMotionFireworksTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "summaryIntro") {
    return stopMotionFireworksTextPlacements.intro;
  }

  if (binding.slotId === "freezeNote") {
    return stopMotionFireworksTextPlacements.note;
  }

  if (binding.slotId === "launchHint") {
    return stopMotionFireworksTextPlacements.hint;
  }

  if (binding.slotId === "finalSealText") {
    return stopMotionFireworksTextPlacements.finalSeal;
  }

  return null;
}

function defaultFilmProjectorTextPlacement(binding: PageTextBinding) {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "filmLines") {
    return filmProjectorTextPlacements.line;
  }

  if (binding.slotId === "playHint") {
    return filmProjectorTextPlacements.hint;
  }

  return null;
}

function defaultPianoTextPlacement(binding: PageTextBinding) {
  if (binding.type === "pageField" && binding.field === "title") {
    return pianoTextPlacements.title;
  }

  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "captionText") {
    return pianoTextPlacements.caption;
  }

  if (binding.slotId === "songTitle") {
    return pianoTextPlacements.songTitle;
  }

  if (binding.slotId === "playHint") {
    return pianoTextPlacements.hint;
  }

  return null;
}

function defaultEmotionStaticTextPlacement(page: Page, binding: PageTextBinding) {
  const slotId = emotionStaticTextSlotId(binding);

  if (!slotId) {
    return null;
  }

  const variantId = resolveEmotionStaticVariantId(page.mechanism.settings);
  const placements = emotionStaticTextPlacements[variantId];

  return placements[slotId];
}

function clonePlacement(placement: PageLayoutPlacement): PageLayoutPlacement {
  return { ...placement };
}

function emotionStaticTextSlotId(
  binding: PageTextBinding
): EmotionStaticTextSlotId | null {
  if (
    binding.type !== "mechanismSlot" ||
    !emotionStaticTextSlotIdSet.has(binding.slotId)
  ) {
    return null;
  }

  return binding.slotId as EmotionStaticTextSlotId;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
