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
  {
    description: "蓝色星形线条和举手小猫，适合加油打气。",
    id: "star-cat-cheer",
    label: "星星加油页",
    swatch: "#1f75c8",
  },
  {
    description: "深蓝夜色和探头小猫，中间保留安静留白。",
    id: "blue-night-wave",
    label: "蓝夜想念页",
    swatch: "#183f82",
  },
  {
    description: "线绕爱心和蓝紫蝴蝶，适合心愿和陪伴。",
    id: "butterfly-heart",
    label: "蝴蝶心愿页",
    swatch: "#7b61c7",
  },
  {
    description: "蓝色海浪、贝壳和海玻璃，留出沙色文字区。",
    id: "seaside-shell",
    label: "海边留白页",
    swatch: "#1c8ccd",
  },
  {
    description: "远山湖面和晨光小纸船，适合安静补能。",
    id: "mountain-lake-dawn",
    label: "山湖晨雾页",
    swatch: "#2d86a0",
  },
  {
    description: "溪流山路和小旗贴纸，适合把心带出去走走。",
    id: "river-valley-trail",
    label: "溪谷远山页",
    swatch: "#3b8b57",
  },
  {
    description: "四季餐食围绕便签，适合温暖日常。",
    id: "seasonal-meal-grid",
    label: "四季三餐页",
    swatch: "#e07d3c",
  },
  {
    description: "窗边四季和热汤餐桌，适合家常陪伴。",
    id: "kitchen-supper-window",
    label: "暖窗饭香页",
    swatch: "#d78332",
  },
  {
    description: "风线花枝和弯月星点，适合轻柔想念。",
    id: "wind-flower-moon",
    label: "风花月夜页",
    swatch: "#7368b8",
  },
  {
    description: "雪夜窗格和月光信纸，适合慢慢写心事。",
    id: "snow-moon-letter",
    label: "雪月信笺页",
    swatch: "#466ca3",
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
