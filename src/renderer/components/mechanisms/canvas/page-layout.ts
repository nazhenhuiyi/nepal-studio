import type {
  EmotionStaticVariantId,
  MechanismTemplateId,
  Page,
  PageDecoration,
  PageDecorationAnchor,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextExpression,
  PageTextLayoutNode,
  PageTextStyle,
  PageTextTarget,
} from "@shared/types";
import {
  getEmotionStaticTextPlacement,
  getEmotionStaticTextStyle,
  isEmotionStaticTextSlotId,
  resolveEmotionStaticVariantId,
  type EmotionStaticTextSlotId,
} from "@shared/mechanisms/emotion-static";
import { normalizePageTextExpression } from "@shared/page-text-expression";
import { clamp } from "@/lib/math";
import { getAccordionTextPlacement } from "../presets/accordion-skins";
import {
  MECHANISM_CANVAS_HEIGHT,
  MECHANISM_CANVAS_WIDTH,
} from "./MechanismCanvasFrame";
import {
  isSamePageDecorationAnchor as isSameDecorationAnchor,
  persistedPageDecorationAnchor,
  pageDecorationAnchorKey as decorationAnchorKey,
} from "@shared/page-decoration-anchor";

export type CanvasNodeRef =
  | ({ type: "text" } & PageTextTarget)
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

const coverTextPlacements = {
  bookTitle: {
    height: 126,
    rotation: 0,
    width: 568,
    x: 76,
    y: 598,
    zIndex: 44,
  },
  openingHint: {
    height: 42,
    rotation: 0,
    width: 260,
    x: 230,
    y: 842,
    zIndex: 46,
  },
  subtitle: {
    height: 76,
    rotation: 0,
    width: 520,
    x: 100,
    y: 742,
    zIndex: 45,
  },
} satisfies Record<string, PageLayoutPlacement>;

const lightRevealTextPlacements = {
  darkLayerText: {
    height: 154,
    rotation: 0,
    width: 310,
    x: 132,
    y: 614,
    zIndex: 38,
  },
  revealHint: {
    height: 48,
    rotation: 0,
    width: 230,
    x: 16,
    y: 894,
    zIndex: 44,
  },
  revealText: {
    height: 170,
    rotation: 0,
    width: 300,
    x: 256,
    y: 236,
    zIndex: 62,
  },
} satisfies Record<string, PageLayoutPlacement>;

const pullTabTextPlacements = {
  pullCardText: {
    height: 154,
    rotation: -1,
    width: 118,
    x: 310,
    y: 318,
    zIndex: 42,
  },
  pullHint: {
    height: 64,
    rotation: -1,
    width: 300,
    x: 210,
    y: 806,
    zIndex: 48,
  },
} satisfies Record<string, PageLayoutPlacement>;

const fortuneDrawTextPlacements = {
  drawHint: {
    height: 40,
    rotation: 0,
    width: 286,
    x: 217,
    y: 820,
    zIndex: 49,
  },
  fortuneText: {
    height: 340,
    rotation: 0,
    width: 64,
    x: 328,
    y: 112,
    zIndex: 34,
  },
} satisfies Record<string, PageLayoutPlacement>;

const polaroidTextPlacements = {
  backNote: {
    height: 160,
    rotation: -0.8,
    width: 268,
    x: 246,
    y: 542,
    zIndex: 47,
  },
  dateLabel: {
    height: 34,
    rotation: 2.5,
    width: 90,
    x: 445,
    y: 845,
    zIndex: 47,
  },
  photoCaption: {
    height: 52,
    rotation: -1.2,
    width: 206,
    x: 235,
    y: 790,
    zIndex: 47,
  },
  shutterHint: {
    height: 38,
    rotation: -1,
    width: 270,
    x: 225,
    y: 812,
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
  machineLabel: {
    height: 48,
    rotation: -0.8,
    width: 172,
    x: 274,
    y: 463,
    zIndex: 76,
  },
  pullHint: {
    height: 38,
    rotation: -1,
    width: 256,
    x: 232,
    y: 840,
    zIndex: 78,
  },
} satisfies Record<string, PageLayoutPlacement>;

const scratchCardTextPlacements = {
  dateLabel: {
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
  scratchHint: {
    height: 38,
    rotation: -1,
    width: 250,
    x: 235,
    y: 706,
    zIndex: 78,
  },
  prizeText: {
    height: 36,
    rotation: 1.2,
    width: 188,
    x: 354,
    y: 535,
    zIndex: 52,
  },
  scratchTitle: {
    height: 66,
    rotation: -0.8,
    width: 444,
    x: 138,
    y: 274,
    zIndex: 74,
  },
} satisfies Record<string, PageLayoutPlacement>;

const luckyWheelTextPlacements = {
  resultText: {
    height: 76,
    rotation: -0.8,
    width: 332,
    x: 194,
    y: 532,
    zIndex: 70,
  },
  spinHint: {
    height: 38,
    rotation: -1,
    width: 256,
    x: 232,
    y: 780,
    zIndex: 78,
  },
  wheelOptions: {
    height: 280,
    rotation: 0,
    width: 376,
    x: 172,
    y: 336,
    zIndex: 50,
  },
  wheelTitle: {
    height: 66,
    rotation: -0.8,
    width: 500,
    x: 110,
    y: 118,
    zIndex: 74,
  },
} satisfies Record<string, PageLayoutPlacement>;

const likeButtonTextPlacements = {
  likeHint: {
    height: 38,
    rotation: -1,
    width: 260,
    x: 230,
    y: 788,
    zIndex: 78,
  },
  likePrompt: {
    height: 44,
    rotation: -1.2,
    width: 304,
    x: 116,
    y: 292,
    zIndex: 76,
  },
  likeResponse: {
    height: 58,
    rotation: -0.8,
    width: 416,
    x: 152,
    y: 644,
    zIndex: 82,
  },
  likeTitle: {
    height: 58,
    rotation: -0.8,
    width: 500,
    x: 110,
    y: 124,
    zIndex: 74,
  },
} satisfies Record<string, PageLayoutPlacement>;

const wishBottleTextPlacements = {
  bottleLabel: {
    height: 40,
    rotation: -0.8,
    width: 172,
    x: 274,
    y: 642,
    zIndex: 78,
  },
  openHint: {
    height: 34,
    rotation: -0.6,
    width: 252,
    x: 234,
    y: 846,
    zIndex: 82,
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

const birthdayCakeTextPlacements = {
  cakeHint: {
    height: 38,
    rotation: -1,
    width: 276,
    x: 222,
    y: 808,
    zIndex: 82,
  },
  cakeTitle: {
    height: 78,
    rotation: -1.2,
    width: 420,
    x: 150,
    y: 142,
    zIndex: 72,
  },
  wishText: {
    height: 112,
    rotation: -0.8,
    width: 390,
    x: 165,
    y: 630,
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
  pocketHint: {
    height: 34,
    rotation: 0,
    width: 236,
    x: 242,
    y: 906,
    zIndex: 62,
  },
  pocketLabel: {
    height: 46,
    rotation: -1.4,
    width: 254,
    x: 233,
    y: 724,
    zIndex: 58,
  },
} satisfies Record<string, PageLayoutPlacement>;

const stopMotionFireworksTextPlacements = {
  finalSealText: {
    height: 48,
    rotation: -2,
    width: 128,
    x: 296,
    y: 497,
    zIndex: 84,
  },
  freezeNote: {
    height: 76,
    rotation: 0.7,
    width: 408,
    x: 156,
    y: 668,
    zIndex: 74,
  },
  launchHint: {
    height: 40,
    rotation: -1,
    width: 228,
    x: 246,
    y: 792,
    zIndex: 82,
  },
  summaryIntro: {
    height: 86,
    rotation: -0.5,
    width: 580,
    x: 70,
    y: 82,
    zIndex: 72,
  },
} satisfies Record<string, PageLayoutPlacement>;

const filmProjectorTextPlacements = {
  filmLines: {
    height: 112,
    rotation: -0.4,
    width: 390,
    x: 258,
    y: 526,
    zIndex: 92,
  },
  playHint: {
    height: 40,
    rotation: -2,
    width: 198,
    x: 68,
    y: 818,
    zIndex: 90,
  },
} satisfies Record<string, PageLayoutPlacement>;

const openWindowTextPlacements = {
  insideNote: {
    height: 52,
    rotation: -0.8,
    width: 340,
    x: 190,
    y: 699,
    zIndex: 72,
  },
  leftDoorText: {
    height: 136,
    rotation: -1,
    width: 64,
    x: 216,
    y: 390,
    zIndex: 82,
  },
  openHint: {
    height: 40,
    rotation: -1,
    width: 230,
    x: 245,
    y: 815,
    zIndex: 78,
  },
  rightDoorText: {
    height: 136,
    rotation: 1,
    width: 64,
    x: 441,
    y: 390,
    zIndex: 82,
  },
  windowTitle: {
    height: 72,
    rotation: -0.7,
    width: 480,
    x: 120,
    y: 128,
    zIndex: 78,
  },
} satisfies Record<string, PageLayoutPlacement>;

const pianoTextPlacements = {
  captionText: {
    height: 36,
    rotation: -1.2,
    width: 300,
    x: 210,
    y: 464,
    zIndex: 86,
  },
  playHint: {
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

type PageTextField = Extract<
  PageTextBinding,
  { type: "pageField" }
>["field"];

const fixedMechanismTextPlacements: Partial<
  Record<MechanismTemplateId, Record<string, PageLayoutPlacement>>
> = {
  "birthday-cake": birthdayCakeTextPlacements,
  cover: coverTextPlacements,
  "film-projector": filmProjectorTextPlacements,
  "fortune-draw": fortuneDrawTextPlacements,
  "light-reveal": lightRevealTextPlacements,
  "like-button": likeButtonTextPlacements,
  "lucky-wheel": luckyWheelTextPlacements,
  "open-window": openWindowTextPlacements,
  piano: {
    captionText: pianoTextPlacements.captionText,
    playHint: pianoTextPlacements.playHint,
    songTitle: pianoTextPlacements.songTitle,
  },
  pocket: pocketTextPlacements,
  polaroid: polaroidTextPlacements,
  "pull-tab": pullTabTextPlacements,
  "retro-gachapon": retroGachaponTextPlacements,
  "scratch-card": scratchCardTextPlacements,
  "stop-motion-fireworks": stopMotionFireworksTextPlacements,
  "wish-bottle": wishBottleTextPlacements,
};

const fixedPageFieldTextPlacements: Partial<
  Record<MechanismTemplateId, Partial<Record<PageTextField, PageLayoutPlacement>>>
> = {
  "open-window": {
    title: openWindowTextPlacements.windowTitle,
  },
  piano: {
    title: pianoTextPlacements.title,
  },
};

export function applyCanvasNodePlacement(
  page: Page,
  node: CanvasNodeRef,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  if (node.type === "text") {
    return upsertPageTextPlacement(
      page,
      node.binding,
      placement,
      updatedAt,
      node.anchor
    );
  }

  if (node.type === "decoration") {
    return updatePageDecorationPlacement(
      page,
      node.decorationId,
      placement,
      updatedAt
    );
  }

  return page;
}

export function resolvePageTextPlacement(
  page: Page,
  binding: PageTextBinding,
  fallbackPlacement: PageLayoutPlacement,
  anchor?: PageDecorationAnchor
) {
  return (
    findPageTextLayoutNode(page, binding, anchor)?.placement ?? fallbackPlacement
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
  binding: PageTextBinding,
  fallbackStyle: PageTextStyle = {},
  anchor?: PageDecorationAnchor
): PageTextStyle {
  const savedStyle = findPageTextLayoutNode(page, binding, anchor)?.style;

  return savedStyle ? { ...fallbackStyle, ...savedStyle } : fallbackStyle;
}

export function resolvePageTextExpression(
  page: Page,
  binding: PageTextBinding,
  fallbackExpression: PageTextExpression = {},
  anchor?: PageDecorationAnchor
): PageTextExpression {
  const savedExpression = findPageTextLayoutNode(
    page,
    binding,
    anchor
  )?.expression;
  const normalizedFallback = normalizePageTextExpression(fallbackExpression);
  const normalizedSaved = normalizePageTextExpression(savedExpression);

  return {
    ...normalizedFallback,
    ...normalizedSaved,
    emphasis: normalizedSaved.emphasis ?? normalizedFallback.emphasis,
  };
}

export function defaultPageTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement {
  const fixedPlacement = defaultFixedTextPlacement(page, binding);

  if (fixedPlacement) {
    return clonePlacement(fixedPlacement);
  }

  const dynamicPlacement = defaultDynamicTextPlacement(page, binding);

  if (dynamicPlacement) {
    return clonePlacement(dynamicPlacement);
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
  updatedAt?: string,
  anchor?: PageDecorationAnchor
): Page {
  const persistedAnchor = persistedPageDecorationAnchor(anchor);
  const textNodes = page.layout?.textNodes ?? [];
  let didReplace = false;
  const nextNode: PageTextLayoutNode = {
    ...(persistedAnchor ? { anchor: persistedAnchor } : {}),
    id: textNodeId(binding, persistedAnchor),
    binding,
    placement,
  };
  const nextTextNodes = textNodes.map((node) => {
    if (!isSameTextLayoutTarget(node, binding, persistedAnchor)) {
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

  let didRetarget = false;
  const nextTextNodes = textNodes.map((node) => {
    const slotId = emotionStaticTextSlotId(node.binding);

    if (!slotId) {
      return node;
    }

    didRetarget = true;

    return {
      ...node,
      placement: getEmotionStaticTextPlacement(variantId, slotId),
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

export function textTargetKey(target: PageTextTarget) {
  const persistedAnchor = persistedPageDecorationAnchor(target.anchor);

  if (!persistedAnchor) {
    return textBindingKey(target.binding);
  }

  return `${textBindingKey(target.binding)}@${decorationAnchorKey(persistedAnchor)}`;
}

export function isSameTextTarget(first: PageTextTarget, second: PageTextTarget) {
  return (
    isSameTextBinding(first.binding, second.binding) &&
    isSameDecorationAnchor(first.anchor, second.anchor)
  );
}

export function textNodeId(
  binding: PageTextBinding,
  anchor?: PageDecorationAnchor
) {
  const persistedAnchor = persistedPageDecorationAnchor(anchor);
  const bindingId = textBindingKey(binding).replace(":", "-");

  if (!persistedAnchor) {
    return `text-${bindingId}`;
  }

  return `text-${bindingId}-${decorationAnchorKey(persistedAnchor).replace(/:/g, "-")}`;
}

function findPageTextLayoutNode(
  page: Page,
  binding: PageTextBinding,
  anchor?: PageDecorationAnchor
) {
  const matchingNodes =
    page.layout?.textNodes?.filter((node) => isSameTextBinding(node.binding, binding)) ??
    [];

  return matchingNodes.find((node) => isSameDecorationAnchor(node.anchor, anchor));
}

function isSameTextLayoutTarget(
  node: PageTextLayoutNode,
  binding: PageTextBinding,
  anchor?: PageDecorationAnchor
) {
  return (
    isSameTextBinding(node.binding, binding) &&
    isSameDecorationAnchor(node.anchor, anchor)
  );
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

function defaultFixedTextPlacement(page: Page, binding: PageTextBinding) {
  const templateId = page.mechanism.templateId;

  if (binding.type === "pageField") {
    return fixedPageFieldTextPlacements[templateId]?.[binding.field];
  }

  return fixedMechanismTextPlacements[templateId]?.[binding.slotId];
}

function defaultDynamicTextPlacement(page: Page, binding: PageTextBinding) {
  if (page.mechanism.templateId === "accordion") {
    return defaultAccordionTextPlacement(page, binding);
  }

  if (page.mechanism.templateId === "emotion-static") {
    return defaultEmotionStaticTextPlacement(page, binding);
  }

  return null;
}

function defaultAccordionTextPlacement(page: Page, binding: PageTextBinding) {
  if (binding.type === "pageField" && binding.field === "title") {
    return getAccordionTextPlacement(page.mechanism.skin.id, "title");
  }

  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "foldCaptions") {
    return getAccordionTextPlacement(page.mechanism.skin.id, "foldCaptions");
  }

  if (binding.slotId === "closingNote") {
    return getAccordionTextPlacement(page.mechanism.skin.id, "closingNote");
  }

  if (binding.slotId === "pullHint") {
    return getAccordionTextPlacement(page.mechanism.skin.id, "hint");
  }

  return null;
}

function defaultEmotionStaticTextPlacement(page: Page, binding: PageTextBinding) {
  const slotId = emotionStaticTextSlotId(binding);

  if (!slotId) {
    return null;
  }

  const variantId = resolveEmotionStaticVariantId(page.mechanism.settings);

  return getEmotionStaticTextPlacement(variantId, slotId);
}

export function defaultEmotionStaticTextStyle(
  page: Page,
  binding: PageTextBinding
): PageTextStyle {
  const slotId = emotionStaticTextSlotId(binding);

  if (!slotId) {
    return {};
  }

  const variantId = resolveEmotionStaticVariantId(page.mechanism.settings);

  return getEmotionStaticTextStyle(variantId, slotId);
}

export function defaultEmotionStaticTextExpression(
  page: Page,
  binding: PageTextBinding
): PageTextExpression {
  const slotId = emotionStaticTextSlotId(binding);

  if (!slotId) {
    return {};
  }

  const variantId = resolveEmotionStaticVariantId(page.mechanism.settings);

  return {
    preset: variantId === "quote" ? "quiet-confession" : "soft-letter",
  };
}

function clonePlacement(placement: PageLayoutPlacement): PageLayoutPlacement {
  return { ...placement };
}

function emotionStaticTextSlotId(
  binding: PageTextBinding
): EmotionStaticTextSlotId | null {
  if (
    binding.type !== "mechanismSlot" ||
    !isEmotionStaticTextSlotId(binding.slotId)
  ) {
    return null;
  }

  return binding.slotId;
}
