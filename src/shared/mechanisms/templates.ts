import type {
  AssetType,
  AssetCapability,
  AssetSlotValue,
  MechanismAssetSlot,
  MechanismTemplate,
  MechanismTemplateId,
  MechanismTextSlot,
  MechanismVariantDefinition,
  MechanismVisualPartCategory,
  MechanismVisualSlot,
} from "../types";
import type { BuiltinMechanismAssetId } from "./builtin-assets";
import {
  emotionStaticVariants,
  materialNoteFeatureAssetPlacement,
} from "./emotion-static";

type TextSlotInput = {
  id: string;
  label: string;
  purpose: string;
  required?: boolean;
  provenanceRequirement?: MechanismTextSlot["provenanceRequirement"];
};

type AssetSlotInput = {
  acceptedAssetTypes?: AssetType[];
  id: string;
  label: string;
  purpose: string;
  acceptedCapabilities?: AssetCapability[];
  required?: boolean;
  minItems?: number;
  maxItems?: number;
  provenanceRequirement?: MechanismAssetSlot["provenanceRequirement"];
};

export const mechanismTemplates: MechanismTemplate[] = [
  {
    id: "cover",
    name: "封面页",
    description: "整本记忆书的礼物入口页，用封面视觉、书名和短句建立第一眼气质。",
    bestFor: ["入口", "对象", "整体语气"],
    contentSlots: [
      contentAsset("coverImage", "封面图", "封面的礼物化主视觉素材。", {
        acceptedAssetTypes: ["decoration", "photo", "ticket", "chat", "text", "place", "other"],
        required: true,
      }),
      text("bookTitle", "书名", "封面上最主要的书名。", { required: true }),
      text("subtitle", "副标题", "封面辅助短句。"),
      text("openingHint", "进入提示", "提示用户打开或进入记忆书。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-cover-image",
          label: "封面图",
          placement: {
            height: 960,
            rotation: 0,
            width: 720,
            x: 0,
            y: 0,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "coverImage",
        },
      ],
    },
    visualParts: [],
    variants: [defaultVariant(), namedVariant("birthday-handmade", "生日手作封面")],
    interactionMode: "click",
    animationPattern: "cover-open",
    difficulty: 1,
  },
  {
    id: "pocket",
    name: "口袋页",
    description: "把多张照片、票根或碎片记忆收进一个可抽取口袋。",
    bestFor: ["照片组", "票据", "截图", "碎片记忆"],
    contentSlots: [
      contentAssetGroup("pocketItems", "口袋里的小卡片", "放进口袋里的真实素材或由真实素材派生的小卡片，顺序就是卡片抽出顺序。", {
        acceptedCapabilities: [
          "photo-card",
          "stamp",
          "transparent-cutout",
          "original-photo",
        ],
        maxItems: 5,
        minItems: 1,
      }),
      text("pocketLabel", "口袋标签", "口袋正面的短标签，例如地点、日期或事件名。"),
      text("cardNote", "抽出卡片文字", "抽出卡片后显示的一句话。"),
      text("pocketHint", "抽卡提示", "提示用户点击或抽出口袋卡片。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "mechanismPart", partId: "pocket-card" },
          id: "surface-item-pocket-items",
          label: "口袋里的小卡片",
          placement: {
            height: 266,
            rotation: 0,
            width: 228,
            x: 62,
            y: 66,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "pocketItems",
        },
      ],
    },
    visualParts: [
      visualPart("backgroundAsset", "纸页背景", "口袋页的背景纸。", "structure"),
      visualPart("pocketBack", "口袋后片", "口袋结构后片。", "structure"),
      visualPart("pocketFront", "口袋前片", "口袋正面外观。", "structure"),
      visualPart("cardFrame", "卡片框", "卡片上的装饰边框，不改变卡片内容。", "decoration"),
    ],
    variants: [
      defaultVariant({
        backgroundAsset: builtin("pocket-paper-page"),
        pocketFront: builtin("pocket-front"),
      }),
    ],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "accordion",
    name: "风琴展开页",
    description: "把一段连续经历展开成几个折面，适合有顺序的素材组。",
    bestFor: ["连续记忆", "旅行片段", "关系时间线", "照片组"],
    contentSlots: [
      contentAssetGroup("accordionItems", "风琴素材组", "按展开顺序展示的一组真实素材。", {
        maxItems: 5,
        minItems: 2,
      }),
      text("foldCaptions", "每折短句", "每一折上使用的短句，可以用换行分隔。"),
      text("closingNote", "最后一折隐藏话", "风琴末尾的收束短句。"),
      text("pullHint", "展开提示", "提示用户拖动展开风琴。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-accordion-items",
          label: "风琴素材组",
          placement: {
            height: 166,
            rotation: 0,
            width: 568,
            x: 72,
            y: 340,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "accordionItems",
        },
      ],
    },
    visualParts: [
      visualPart("backgroundAsset", "纸页背景", "风琴页的背景纸。", "structure"),
    ],
    variants: [
      defaultVariant({ backgroundAsset: builtin("accordion-paper-page") }),
      namedVariant("botanical", "植物手帐", {
        backgroundAsset: builtin("accordion-paper-page"),
      }),
      namedVariant("blueprint", "蓝图纸带", {
        backgroundAsset: builtin("accordion-paper-page"),
      }),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "pull-tab",
    name: "票根抽拉页",
    description: "把照片、剪纸或一句话藏进口袋套筒里，拉出票根时露出隐藏内容。",
    bestFor: ["惊喜", "票根", "隐藏短句"],
    contentSlots: [
      text("pullHint", "抽拉提示", "提示用户拖动抽拉机关。"),
      contentAsset("pullCard", "抽出的票根内容", "贴在抽拉票根上的真实照片、角色纸偶、剪纸或小卡片。", {
        acceptedCapabilities: [
          "paper-doll",
          "paper-cut-silhouette",
          "portrait-character",
          "transparent-cutout",
          "photo-card",
        ],
      }),
      text("pullCardText", "票根竖排文字", "抽拉票根上显示的竖排短句。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "mechanismPart", partId: "pull-tab-card" },
          id: "surface-item-pull-card",
          imageFit: "contain",
          label: "抽出的票根内容",
          materialPreset: "current",
          placement: {
            height: 178,
            rotation: 0,
            width: 180,
            x: 18,
            y: 76,
            zIndex: 32,
          },
          placeholderLayerName: "card-placeholder",
          renderAs: "asset-content",
          slotId: "pullCard",
        },
        {
          anchor: { type: "mechanismPart", partId: "pull-tab-card" },
          binding: { type: "mechanismSlot", slotId: "pullCardText" },
          format: "pull-card-vertical-columns",
          id: "surface-item-pull-card-text",
          label: "票根竖排文字",
          placement: {
            height: 154,
            rotation: -1,
            width: 118,
            x: 58,
            y: 130,
            zIndex: 42,
          },
          renderAs: "text-content",
          variant: "pull-card-vertical",
        },
        {
          anchor: { type: "page" },
          binding: { type: "mechanismSlot", slotId: "pullHint" },
          id: "surface-item-pull-hint",
          label: "抽拉提示",
          placement: {
            height: 64,
            rotation: -1,
            width: 300,
            x: 210,
            y: 806,
            zIndex: 48,
          },
          renderAs: "text-content",
          variant: "gift-hint",
        },
      ],
    },
    visualParts: [],
    variants: [
      defaultVariant(),
      namedVariant("soft-fiber", "柔纤纸票根"),
      namedVariant("printed-ticket", "印刷票根"),
    ],
    interactionMode: "drag",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "polaroid",
    name: "拍立得页",
    description: "让一张关键照片成为记忆锚点，点击洗出相片并可翻看背面留言。",
    bestFor: ["照片", "毕业瞬间", "背面留言"],
    contentSlots: [
      contentAsset("photoAsset", "拍立得照片", "拍立得相纸中展示的真实照片。", { required: true }),
      text("photoCaption", "照片短句", "相纸正面的短句。", { required: true }),
      text("dateLabel", "日期标签", "相纸上的日期或地点标签。"),
      text("backNote", "背面隐藏话", "翻到背面后看到的短留言。"),
      text("shutterHint", "快门提示", "提示用户点击快门。"),
    ],
    surface: {
      items: [
        {
          anchor: {
            type: "mechanismPart",
            partId: "polaroid-paper",
            side: "front",
          },
          id: "surface-item-polaroid-photo",
          label: "拍立得照片",
          placement: {
            height: 292,
            rotation: 0,
            width: 304,
            x: 18,
            y: 18,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "photoAsset",
        },
      ],
    },
    visualParts: [
      visualPart("backgroundAsset", "纸页背景", "拍立得页背景纸。", "structure"),
    ],
    variants: [defaultVariant({ backgroundAsset: builtin("polaroid-paper-page") })],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "open-window",
    name: "开窗页",
    description: "把一张想看见的图片藏在窗后，点击打开后显露。",
    bestFor: ["隐藏风景", "想念", "毕业分别", "看见对方"],
    contentSlots: [
      contentAsset("windowImage", "窗后画面", "窗户打开后露出的真实图片或由真实图片派生的纸剧场场景。", {
        acceptedCapabilities: [
          "background-scene",
          "comic-panel",
          "photo-card",
          "original-photo",
        ],
        required: true,
      }),
      text("windowTitle", "窗上标题", "窗框上方的短标题。"),
      text("leftDoorText", "左窗扇文字", "左窗扇上的短字。"),
      text("rightDoorText", "右窗扇文字", "右窗扇上的短字。"),
      text("insideNote", "窗内短句", "打开窗后配合图片出现的短句。"),
      text("openHint", "开窗提示", "提示用户点击打开窗。"),
    ],
    surface: {
      items: [
        {
          anchor: { type: "mechanismPart", partId: "open-window-inside" },
          id: "surface-item-open-window-image",
          label: "窗后画面",
          placement: {
            height: 354,
            rotation: 0,
            width: 354,
            x: 0,
            y: 0,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "windowImage",
        },
      ],
    },
    visualParts: [
      visualPart("backgroundAsset", "纸页背景", "开窗页背景纸。", "structure"),
      visualPart("windowFrame", "窗框", "窗户外框。", "structure"),
      visualPart("windowLeftDoor", "左窗扇", "左侧可开启窗扇。", "structure"),
      visualPart("windowRightDoor", "右窗扇", "右侧可开启窗扇。", "structure"),
      visualPart("noteStrip", "便签条", "窗下方承载短句的装饰便签。", "decoration"),
    ],
    variants: [
      defaultVariant({
        backgroundAsset: builtin("open-window-paper-page"),
        windowFrame: builtin("open-window-frame"),
        windowLeftDoor: builtin("open-window-left-door"),
        windowRightDoor: builtin("open-window-right-door"),
        noteStrip: builtin("open-window-note-strip"),
      }),
    ],
    interactionMode: "click",
    animationPattern: "static",
    difficulty: 2,
  },
  {
    id: "emotion-static",
    name: "情绪静态页",
    description:
      "作为呼吸页或情绪停顿页，使用统一暖白纸面、固定文字区和少量装饰承接前后节奏。",
    bestFor: ["短句", "情绪", "留白", "信纸", "素材承接"],
    contentSlots: [
      text("headline", "醒目短句", "静态页最醒目的短句。"),
      text("body", "情绪正文", "静态页正文或情绪说明。"),
      text("tinyNote", "角落小字", "角落里的补充小字。"),
      contentAsset("featureAsset", "小照片/卡片", "素材承接页里的小照片、卡片或贴纸锚点，不作为页面背景。", {
        acceptedAssetTypes: ["photo", "ticket", "chat", "text", "place", "decoration", "other"],
        acceptedCapabilities: [
          "original-photo",
          "photo-card",
          "label-card",
          "magnet-card",
          "stamp",
          "transparent-cutout",
        ],
      }),
    ],
    surface: {
      items: [
        {
          anchor: { type: "page" },
          id: "surface-item-emotion-feature-asset",
          label: "小照片/卡片",
          placement: {
            ...materialNoteFeatureAssetPlacement,
            zIndex: 900,
          },
          renderAs: "edit-target",
          slotId: "featureAsset",
        },
      ],
    },
    visualParts: [],
    variants: emotionStaticVariants.map((variant) => ({
      defaultSlots: {},
      description: variant.description,
      id: variant.id,
      name: variant.label,
      swatch: variant.swatch,
    })),
    interactionMode: "none",
    animationPattern: "static",
    difficulty: 1,
  },
];

export function getMechanismTemplate(templateId: MechanismTemplateId) {
  return mechanismTemplates.find((template) => template.id === templateId);
}

export function getMechanismTemplateSlots(template: MechanismTemplate) {
  return [
    ...template.contentSlots,
    ...template.visualParts,
  ];
}

function text(
  id: string,
  label: string,
  purpose: string,
  options: Omit<TextSlotInput, "id" | "label" | "purpose"> = {}
): MechanismTextSlot {
  return {
    id,
    label,
    provenanceRequirement: options.provenanceRequirement ?? "any",
    purpose,
    required: options.required ?? false,
    role: "content",
    type: "text",
  };
}

function contentAsset(
  id: string,
  label: string,
  purpose: string,
  options: Omit<AssetSlotInput, "id" | "label" | "purpose"> = {}
): MechanismAssetSlot {
  return {
    acceptedAssetTypes:
      options.acceptedAssetTypes ?? ["photo", "ticket", "chat", "text", "place", "other"],
    acceptedCapabilities: options.acceptedCapabilities,
    id,
    label,
    provenanceRequirement: options.provenanceRequirement ?? "any",
    purpose,
    required: options.required ?? false,
    role: "content",
    type: "asset",
  };
}

function contentAssetGroup(
  id: string,
  label: string,
  purpose: string,
  options: Omit<AssetSlotInput, "id" | "label" | "purpose"> = {}
): MechanismAssetSlot {
  return {
    acceptedAssetTypes: ["photo", "ticket", "chat", "text", "place", "other"],
    acceptedCapabilities: options.acceptedCapabilities,
    id,
    label,
    maxItems: options.maxItems,
    minItems: options.minItems,
    provenanceRequirement: options.provenanceRequirement ?? "any",
    purpose,
    required: options.required ?? false,
    role: "content",
    type: "assetGroup",
  };
}

function visualPart(
  id: string,
  label: string,
  purpose: string,
  category: MechanismVisualPartCategory
): MechanismVisualSlot {
  return {
    acceptedAssetTypes: ["decoration", "photo", "other"],
    category,
    id,
    label,
    provenanceRequirement: "any",
    purpose,
    required: false,
    role: "visual",
    type: "asset",
  };
}

function defaultVariant(
  defaultSlots: Record<string, AssetSlotValue> = {}
): MechanismVariantDefinition {
  return {
    defaultSlots,
    id: "default",
    name: "默认变体",
  };
}

function namedVariant(
  id: string,
  name: string,
  defaultSlots: Record<string, AssetSlotValue> = {}
): MechanismVariantDefinition {
  return {
    defaultSlots,
    id,
    name,
  };
}

function builtin(id: BuiltinMechanismAssetId): AssetSlotValue {
  return {
    asset: {
      ref: {
        id,
        source: "builtin",
      },
    },
    type: "asset",
  };
}
