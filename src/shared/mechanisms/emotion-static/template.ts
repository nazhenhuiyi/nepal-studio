import {
  emotionStaticContentSlots,
  emotionStaticTextContentSlots,
} from "@shared/mechanisms/emotion-static/content";
import { emotionStaticSurfaceItems } from "@shared/mechanisms/emotion-static/surface";
import {
  getEmotionStaticDefaultTextPlacement,
  emotionStaticTemplateIdForLayout,
  emotionStaticVariants,
} from "@shared/mechanisms/emotion-static/variants";
import { defaultVariant } from "@shared/mechanisms/definition";
import type { EmotionStaticVariantId, MechanismTemplate } from "@shared/types";

export const emotionStaticTemplateIds = {
  letter: "emotion-static-letter",
  materialNote: "emotion-static-material-note",
  quote: "emotion-static-quote",
} as const;

export type EmotionStaticTemplateId =
  (typeof emotionStaticTemplateIds)[keyof typeof emotionStaticTemplateIds];

const emotionStaticTemplateIdSet = new Set<string>(
  Object.values(emotionStaticTemplateIds)
);

export const emotionStaticTemplates = emotionStaticVariants.map((layout) =>
  createEmotionStaticTemplate(layout.id)
) satisfies MechanismTemplate[];

export function isEmotionStaticTemplateId(
  templateId: string
): templateId is EmotionStaticTemplateId {
  return emotionStaticTemplateIdSet.has(templateId);
}

function createEmotionStaticTemplate(
  layoutId: EmotionStaticVariantId
): MechanismTemplate {
  const layout = emotionStaticVariants.find((variant) => variant.id === layoutId);
  const isMaterialNote = layoutId === "material-note";

  return {
    id: emotionStaticTemplateIdForLayout(layoutId),
    name: layout?.label ?? "情绪静态页",
    description:
      layout?.description ??
      "作为呼吸页或情绪停顿页，使用统一暖白纸面、固定文字区和少量装饰承接前后节奏。",
    bestFor: emotionStaticBestFor(layoutId),
    defaultTextPlacement: getEmotionStaticDefaultTextPlacement,
    contentSlots: isMaterialNote
      ? emotionStaticContentSlots
      : emotionStaticTextContentSlots,
    surface: {
      items: isMaterialNote ? emotionStaticSurfaceItems : [],
    },
    variants: [defaultVariant()],
    interactionMode: "none",
    animationPattern: "static",
    difficulty: 1,
  };
}

function emotionStaticBestFor(layoutId: EmotionStaticVariantId) {
  if (layoutId === "quote") {
    return ["短句", "情绪", "留白", "收束"];
  }

  if (layoutId === "material-note") {
    return ["素材承接", "短句", "卡片", "停顿"];
  }

  return ["信纸", "短句", "情绪", "留白"];
}
