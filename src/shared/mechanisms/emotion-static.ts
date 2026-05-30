import type {
  EmotionStaticVariantId,
  MechanismSettings,
  PageLayoutPlacement,
  PageTextStyle,
} from "../types";

export const emotionStaticTextSlots = [
  {
    id: "headline",
    label: "醒目短句",
    textLayerVariant: "emotion-static-headline",
  },
  {
    id: "body",
    label: "情绪正文",
    textLayerVariant: "emotion-static-body",
  },
  {
    id: "tinyNote",
    label: "角落小字",
    textLayerVariant: "emotion-static-note",
  },
] as const;

export type EmotionStaticTextSlotId = (typeof emotionStaticTextSlots)[number]["id"];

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
  "blankAreas" | "textStyles"
> & {
  textStyles?: Partial<Record<EmotionStaticTextSlotId, PageTextStyle>>;
};

const defaultEmotionStaticTextStyles = {
  body: { color: "#35281d", textAlign: "left" },
  headline: { color: "#2f251b", textAlign: "center" },
  tinyNote: { color: "#5d4632", textAlign: "center" },
} satisfies Record<EmotionStaticTextSlotId, PageTextStyle>;

const quietBlueTextStyles = {
  body: { color: "#25304c", textAlign: "left" },
  headline: { color: "#182646", textAlign: "center" },
  tinyNote: { color: "#405070", textAlign: "center" },
} satisfies Record<EmotionStaticTextSlotId, PageTextStyle>;

const lakeGreenTextStyles = {
  body: { color: "#243f34", textAlign: "left" },
  headline: { color: "#19372f", textAlign: "center" },
  tinyNote: { color: "#426451", textAlign: "center" },
} satisfies Record<EmotionStaticTextSlotId, PageTextStyle>;

export const defaultEmotionStaticVariantId: EmotionStaticVariantId =
  "apple-frame";

export const emotionStaticVariants: EmotionStaticVariant[] = [
  defineVariant({
    description: "苹果圆框和星星贴纸，中间留大块空白。",
    id: "apple-frame",
    label: "苹果礼物页",
    swatch: "#e4534f",
    textPlacements: {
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
  }),
  defineVariant({
    description: "创可贴爱心贴在便签旁，适合温柔短句。",
    id: "bandaged-heart",
    label: "创可贴爱心页",
    swatch: "#ef7771",
    textPlacements: {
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
  }),
  defineVariant({
    description: "蓝色沙漏和紫色小花，右侧留信纸空白。",
    id: "hourglass-flower",
    label: "蓝色沙漏花页",
    swatch: "#2f78c9",
    textPlacements: {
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
    textStyles: quietBlueTextStyles,
  }),
  defineVariant({
    description: "蓝色星形线条和举手小猫，适合加油打气。",
    id: "star-cat-cheer",
    label: "星星加油页",
    swatch: "#1f75c8",
    textPlacements: {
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
    textStyles: quietBlueTextStyles,
  }),
  defineVariant({
    description: "深蓝夜色和探头小猫，中间保留安静留白。",
    id: "blue-night-wave",
    label: "蓝夜想念页",
    swatch: "#183f82",
    textPlacements: {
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
    textStyles: quietBlueTextStyles,
  }),
  defineVariant({
    description: "线绕爱心和蓝紫蝴蝶，适合心愿和陪伴。",
    id: "butterfly-heart",
    label: "蝴蝶心愿页",
    swatch: "#7b61c7",
    textPlacements: {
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
    textStyles: quietBlueTextStyles,
  }),
  defineVariant({
    description: "蓝色海浪、贝壳和海玻璃，留出沙色文字区。",
    id: "seaside-shell",
    label: "海边留白页",
    swatch: "#1c8ccd",
    textPlacements: {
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
    textStyles: quietBlueTextStyles,
  }),
  defineVariant({
    description: "远山湖面和晨光小纸船，适合安静补能。",
    id: "mountain-lake-dawn",
    label: "山湖晨雾页",
    swatch: "#2d86a0",
    textPlacements: {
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
    textStyles: lakeGreenTextStyles,
  }),
  defineVariant({
    description: "溪流山路和小旗贴纸，适合把心带出去走走。",
    id: "river-valley-trail",
    label: "溪谷远山页",
    swatch: "#3b8b57",
    textPlacements: {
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
    textStyles: lakeGreenTextStyles,
  }),
  defineVariant({
    description: "四季餐食围绕便签，适合温暖日常。",
    id: "seasonal-meal-grid",
    label: "四季三餐页",
    swatch: "#e07d3c",
    textPlacements: {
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
  }),
  defineVariant({
    description: "窗边四季和热汤餐桌，适合家常陪伴。",
    id: "kitchen-supper-window",
    label: "暖窗饭香页",
    swatch: "#d78332",
    textPlacements: {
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
  }),
  defineVariant({
    description: "风线花枝和弯月星点，适合轻柔想念。",
    id: "wind-flower-moon",
    label: "风花月夜页",
    swatch: "#7368b8",
    textPlacements: {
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
    textStyles: quietBlueTextStyles,
  }),
  defineVariant({
    description: "雪夜窗格和月光信纸，适合慢慢写心事。",
    id: "snow-moon-letter",
    label: "雪月信笺页",
    swatch: "#466ca3",
    textPlacements: {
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
    textStyles: quietBlueTextStyles,
  }),
  defineVariant({
    description: "手绘蛋糕和生日彩点，适合一句郑重祝福。",
    id: "birthday-cake-wish",
    label: "生日蛋糕祝福页",
    swatch: "#f29ab0",
    textPlacements: {
      body: {
        height: 300,
        rotation: -0.4,
        width: 348,
        x: 132,
        y: 356,
        zIndex: 54,
      },
      headline: {
        height: 78,
        rotation: -0.8,
        width: 400,
        x: 112,
        y: 258,
        zIndex: 55,
      },
      tinyNote: {
        height: 58,
        rotation: 1.2,
        width: 300,
        x: 210,
        y: 762,
        zIndex: 55,
      },
    },
  }),
  defineVariant({
    description: "彩笔星星和虚线手帐框，适合轻快生日短句。",
    id: "birthday-marker-stars",
    label: "彩笔星星页",
    swatch: "#f5c34e",
    textPlacements: {
      body: {
        height: 320,
        rotation: -0.2,
        width: 410,
        x: 155,
        y: 372,
        zIndex: 54,
      },
      headline: {
        height: 80,
        rotation: 0.3,
        width: 414,
        x: 153,
        y: 274,
        zIndex: 55,
      },
      tinyNote: {
        height: 58,
        rotation: -1.2,
        width: 302,
        x: 210,
        y: 744,
        zIndex: 55,
      },
    },
  }),
  defineVariant({
    description: "生日信纸和角落小邮票，适合温柔一点的生日留言。",
    id: "birthday-letter-paper",
    label: "生日信纸页",
    swatch: "#d7a873",
    textPlacements: {
      body: {
        height: 352,
        rotation: -0.1,
        width: 398,
        x: 162,
        y: 288,
        zIndex: 54,
      },
      headline: {
        height: 70,
        rotation: -0.4,
        width: 382,
        x: 170,
        y: 170,
        zIndex: 55,
      },
      tinyNote: {
        height: 58,
        rotation: 1.4,
        width: 280,
        x: 172,
        y: 724,
        zIndex: 55,
      },
    },
  }),
];

const emotionStaticVariantIds = new Set<EmotionStaticVariantId>(
  emotionStaticVariants.map((variant) => variant.id)
);

const emotionStaticTextSlotIdSet = new Set<string>(
  emotionStaticTextSlots.map((slot) => slot.id)
);

export function isEmotionStaticVariantId(
  value: string | undefined
): value is EmotionStaticVariantId {
  return Boolean(value && emotionStaticVariantIds.has(value as EmotionStaticVariantId));
}

export function isEmotionStaticTextSlotId(
  value: string | undefined
): value is EmotionStaticTextSlotId {
  return Boolean(value && emotionStaticTextSlotIdSet.has(value));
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

export function getEmotionStaticTextPlacement(
  variantId: EmotionStaticVariantId,
  slotId: EmotionStaticTextSlotId
): PageLayoutPlacement {
  return { ...getEmotionStaticVariant(variantId).textPlacements[slotId] };
}

export function getEmotionStaticTextStyle(
  variantId: EmotionStaticVariantId,
  slotId: EmotionStaticTextSlotId
): PageTextStyle {
  return { ...getEmotionStaticVariant(variantId).textStyles[slotId] };
}

function defineVariant(input: EmotionStaticVariantInput): EmotionStaticVariant {
  const textStyles = {
    ...defaultEmotionStaticTextStyles,
    ...(input.textStyles ?? {}),
  };

  return {
    ...input,
    blankAreas: createBlankAreas(input.textPlacements),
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
