import type { EmotionStaticVariantId, MechanismSettings } from "../types";

export type EmotionStaticVariant = {
  description: string;
  id: EmotionStaticVariantId;
  label: string;
  swatch: string;
};

export const defaultEmotionStaticVariantId: EmotionStaticVariantId =
  "apple-frame";

export const emotionStaticVariants: EmotionStaticVariant[] = [
  {
    description: "苹果圆框和星星贴纸，中间留大块空白。",
    id: "apple-frame",
    label: "苹果礼物页",
    swatch: "#e4534f",
  },
  {
    description: "创可贴爱心贴在便签旁，适合温柔短句。",
    id: "bandaged-heart",
    label: "创可贴爱心页",
    swatch: "#ef7771",
  },
  {
    description: "蓝色沙漏和紫色小花，右侧留信纸空白。",
    id: "hourglass-flower",
    label: "蓝色沙漏花页",
    swatch: "#2f78c9",
  },
];

const emotionStaticVariantIds = new Set<EmotionStaticVariantId>(
  emotionStaticVariants.map((variant) => variant.id)
);

export function isEmotionStaticVariantId(
  value: string | undefined
): value is EmotionStaticVariantId {
  return Boolean(value && emotionStaticVariantIds.has(value as EmotionStaticVariantId));
}

export function resolveEmotionStaticVariantId(
  settings?: MechanismSettings
): EmotionStaticVariantId {
  return isEmotionStaticVariantId(settings?.emotionStaticVariant)
    ? settings.emotionStaticVariant
    : defaultEmotionStaticVariantId;
}

export function getEmotionStaticVariant(id?: string) {
  return (
    emotionStaticVariants.find((variant) => variant.id === id) ??
    emotionStaticVariants[0]
  );
}
