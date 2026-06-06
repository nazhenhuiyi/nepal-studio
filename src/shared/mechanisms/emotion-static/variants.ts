import {
  emotionStaticTextSlots,
  isEmotionStaticTextSlotId,
  type EmotionStaticTextSlotId,
} from "@shared/mechanisms/emotion-static/content";
import type {
  EmotionStaticVariantId,
  MechanismDefaultTextPlacementContext,
  Page,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextExpression,
  PageTextStyle,
} from "@shared/types";

export type EmotionStaticBlankArea = {
  id: string;
  label: string;
  placement: PageLayoutPlacement;
};

export type EmotionStaticVariant = {
  blankAreas: EmotionStaticBlankArea[];
  description: string;
  id: EmotionStaticVariantId;
  label: string;
  swatch: string;
  textPlacements: Record<EmotionStaticTextSlotId, PageLayoutPlacement>;
  textStyles: Record<EmotionStaticTextSlotId, PageTextStyle>;
};

type EmotionStaticVariantInput = Omit<
  EmotionStaticVariant,
  "blankAreas" | "textPlacements" | "textStyles"
> & {
  textPlacements?: Partial<Record<EmotionStaticTextSlotId, PageLayoutPlacement>>;
  textStyles?: Partial<Record<EmotionStaticTextSlotId, PageTextStyle>>;
};

const sharedTextPlacements = {
  body: {
    height: 232,
    rotation: 0,
    width: 430,
    x: 145,
    y: 384,
    zIndex: 54,
  },
  headline: {
    height: 86,
    rotation: 0,
    width: 460,
    x: 130,
    y: 248,
    zIndex: 55,
  },
  tinyNote: {
    height: 58,
    rotation: 0,
    width: 300,
    x: 210,
    y: 790,
    zIndex: 55,
  },
} satisfies Record<EmotionStaticTextSlotId, PageLayoutPlacement>;

const defaultEmotionStaticTextStyles = {
  body: {
    color: "#3d3026",
    fontFamily: "xiaolai",
    fontSize: 28,
    lineHeight: 1.52,
    textAlign: "left",
  },
  headline: {
    color: "#2f251d",
    fontFamily: "xiaolai",
    fontSize: 34,
    fontWeight: 600,
    lineHeight: 1.28,
    textAlign: "center",
  },
  tinyNote: {
    color: "#6e5944",
    fontFamily: "xiaolai",
    fontSize: 19,
    lineHeight: 1.35,
    textAlign: "center",
  },
} satisfies Record<EmotionStaticTextSlotId, PageTextStyle>;

export const emotionStaticVariants: EmotionStaticVariant[] = [
  defineVariant({
    description: "统一暖白信纸、标题区、正文线和落款区，适合安静写一句认真话。",
    id: "letter",
    label: "信纸页",
    swatch: "#f8f3e8",
  }),
  defineVariant({
    description: "大留白短句页，只放一句主文案和一行小注释，适合停顿和收束。",
    id: "quote",
    label: "留白短句页",
    swatch: "#fbf7ee",
    textStyles: {
      body: {
        textAlign: "center",
      },
    },
  }),
  defineVariant({
    description: "保留同一套纸面和文字区，额外提供小照片/卡片锚点承接素材。",
    id: "material-note",
    label: "素材承接页",
    swatch: "#f5efe3",
    textPlacements: {
      tinyNote: {
        height: 64,
        rotation: -1.4,
        width: 300,
        x: 102,
        y: 780,
        zIndex: 55,
      },
    },
    textStyles: {
      tinyNote: {
        fontSize: 20,
        textAlign: "left",
      },
    },
  }),
];

const emotionStaticVariantIds = new Set<EmotionStaticVariantId>(
  emotionStaticVariants.map((variant) => variant.id)
);

export function isEmotionStaticVariantId(
  value: string | undefined
): value is EmotionStaticVariantId {
  return Boolean(value && emotionStaticVariantIds.has(value as EmotionStaticVariantId));
}

export function emotionStaticTemplateIdForLayout(
  layoutId: EmotionStaticVariantId
) {
  return `emotion-static-${layoutId}` as const;
}

export function emotionStaticLayoutIdForTemplateId(
  templateId: string
): EmotionStaticVariantId | null {
  const layoutId = templateId.replace(
    /^emotion-static-/u,
    ""
  ) as EmotionStaticVariantId;

  return isEmotionStaticVariantId(layoutId) ? layoutId : null;
}

export function resolveEmotionStaticLayoutIdForPage(
  page: Pick<Page, "mechanism">
): EmotionStaticVariantId {
  const layoutId = emotionStaticLayoutIdForTemplateId(page.mechanism.templateId);

  if (!layoutId) {
    throw new Error(
      `Unsupported emotion-static template: ${page.mechanism.templateId}`
    );
  }

  return layoutId;
}

export function getEmotionStaticVariant(id?: string) {
  return (
    emotionStaticVariants.find((variant) => variant.id === id) ??
    emotionStaticVariants[0]
  );
}

export function getEmotionStaticTextPlacement(
  variantId: EmotionStaticVariantId,
  slotId: EmotionStaticTextSlotId
): PageLayoutPlacement {
  return { ...getEmotionStaticVariant(variantId).textPlacements[slotId] };
}

export function getEmotionStaticDefaultTextPlacement(
  binding: PageTextBinding,
  context: MechanismDefaultTextPlacementContext
): PageLayoutPlacement | null {
  const slotId = emotionStaticTextSlotId(binding);

  if (!slotId) {
    return null;
  }

  return getEmotionStaticTextPlacement(
    resolveEmotionStaticLayoutIdForPage(context),
    slotId
  );
}

export function getEmotionStaticTextStyle(
  variantId: EmotionStaticVariantId,
  slotId: EmotionStaticTextSlotId
): PageTextStyle {
  return { ...getEmotionStaticVariant(variantId).textStyles[slotId] };
}

export function defaultEmotionStaticTextStyle(
  page: Pick<Page, "mechanism">,
  binding: PageTextBinding
): PageTextStyle {
  const slotId = emotionStaticTextSlotId(binding);

  if (!slotId) {
    return {};
  }

  const layoutId = resolveEmotionStaticLayoutIdForPage(page);

  return getEmotionStaticTextStyle(layoutId, slotId);
}

export function defaultEmotionStaticTextExpression(
  page: Pick<Page, "mechanism">,
  binding: PageTextBinding
): PageTextExpression {
  const slotId = emotionStaticTextSlotId(binding);

  if (!slotId) {
    return {};
  }

  const layoutId = resolveEmotionStaticLayoutIdForPage(page);

  return {
    preset: layoutId === "quote" ? "quiet-confession" : "soft-letter",
  };
}

function defineVariant(input: EmotionStaticVariantInput): EmotionStaticVariant {
  const textPlacements = {
    ...sharedTextPlacements,
    ...(input.textPlacements ?? {}),
  };
  const textStyles = {
    body: {
      ...defaultEmotionStaticTextStyles.body,
      ...(input.textStyles?.body ?? {}),
    },
    headline: {
      ...defaultEmotionStaticTextStyles.headline,
      ...(input.textStyles?.headline ?? {}),
    },
    tinyNote: {
      ...defaultEmotionStaticTextStyles.tinyNote,
      ...(input.textStyles?.tinyNote ?? {}),
    },
  };

  return {
    ...input,
    blankAreas: createBlankAreas(textPlacements),
    textPlacements,
    textStyles,
  };
}

function createBlankAreas(
  textPlacements: Record<EmotionStaticTextSlotId, PageLayoutPlacement>
): EmotionStaticBlankArea[] {
  return emotionStaticTextSlots.map((slot) => ({
    id: slot.id,
    label: slot.label,
    placement: { ...textPlacements[slot.id] },
  }));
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
