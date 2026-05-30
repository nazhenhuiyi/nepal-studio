import type {
  Asset,
  AssetCapability,
  AssetType,
} from "./types/asset";
import type { PageDecorationKind } from "./types/layout";
import type { MechanismTemplateId } from "./types/mechanism";

export const ASSET_RECIPE_IDS = [
  "portrait-paper-doll",
  "portrait-paper-cut",
  "portrait-cute-character",
  "photo-window-scene",
  "photo-vintage-card",
  "object-stamp-card",
  "ticket-scrapbook-card",
  "birthday-portrait-sticker",
  "birthday-portrait-stamp",
  "birthday-postmark",
  "birthday-fridge-magnet",
] as const;
export type AssetRecipeId = (typeof ASSET_RECIPE_IDS)[number];

export type AssetRecipeOutput = {
  mimeType: "image/png";
  /**
   * Means the registered final asset must contain usable alpha.
   * Image generation prompts still use a #00ff00 chroma-key source,
   * then OpenCV produces the final alpha PNG.
   */
  transparentBackground: boolean;
};

export type AssetRecipePromptContext = {
  sourceTitle: string;
  sourceDescription: string;
};

export type AssetRecipe = {
  id: AssetRecipeId;
  label: string;
  description: string;
  inputAssetTypes: AssetType[];
  outputCapability: AssetCapability;
  recommendedDecorationKind?: PageDecorationKind;
  recommendedTemplateIds: MechanismTemplateId[];
  output: AssetRecipeOutput;
  promptTemplate: string;
};

export const CHROMA_KEY_COLOR = "#00ff00";
export const CHROMA_KEY_CUTOUT_PROMPT =
  `Use a perfectly flat solid ${CHROMA_KEY_COLOR} chroma-key background for later OpenCV cutout.`;
export const CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT =
  `Do not use ${CHROMA_KEY_COLOR} or similar green inside the subject, sticker edge, stamp perforation, or decoration.`;
export const CHROMA_KEY_NO_ALPHA_PROMPT =
  "Do not rely on true transparency from image generation; Nepal Studio will remove the chroma-key background with OpenCV and register the final alpha PNG.";
export const ALPHA_OUTPUT_ASSET_CAPABILITIES = [
  "magnet-card",
  "paper-cut-silhouette",
  "paper-doll",
  "portrait-character",
  "stamp",
  "transparent-cutout",
] as const satisfies readonly AssetCapability[];
const alphaOutputAssetCapabilitySet = new Set<AssetCapability>(
  ALPHA_OUTPUT_ASSET_CAPABILITIES
);

export function assetCapabilityDefaultsToAlphaOutput(
  capability: AssetCapability
) {
  return alphaOutputAssetCapabilitySet.has(capability);
}

export const assetRecipes: AssetRecipe[] = [
  {
    id: "portrait-paper-doll",
    label: "可拉出的小纸偶",
    description: "把人物照片变成可叠放、收纳或登场的透明纸偶角色。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "paper-doll",
    recommendedTemplateIds: ["pull-tab", "pocket", "open-window", "starry-tunnel"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Transform the uploaded portrait into a cute standalone handmade paper doll for a digital memory book.",
      "Preserve the person's recognizable hairstyle, face shape, glasses, and outfit cues without making it photorealistic.",
      "Use a warm handcrafted illustration style with paper texture, clean contour, and full body if possible.",
      CHROMA_KEY_CUTOUT_PROMPT,
      CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
      CHROMA_KEY_NO_ALPHA_PROMPT,
      "Do not add page hardware, text, captions, dates, logos, or extra people.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "portrait-paper-cut",
    label: "剪纸角色",
    description: "把人物照片做成边缘清楚、方便页面摆放的剪纸形态。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "paper-cut-silhouette",
    recommendedTemplateIds: ["pull-tab", "pocket", "open-window", "starry-tunnel"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Turn the uploaded portrait into a charming standalone layered paper-cut character for a handmade memory book.",
      "Keep the key recognizable silhouette and outfit cues, with crisp cut-paper edges and subtle fiber texture.",
      CHROMA_KEY_CUTOUT_PROMPT,
      CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
      CHROMA_KEY_NO_ALPHA_PROMPT,
      "Make the result easy to place on top of paper, with no surrounding scene.",
      "Do not add page hardware, text, dates, logos, speech bubbles, or extra people.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "portrait-cute-character",
    label: "可爱动画角色",
    description: "把人物照片动画化，保留识别特征，适合做页面里的主角素材。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "portrait-character",
    recommendedTemplateIds: ["pull-tab", "pocket", "open-window", "starry-tunnel"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Create a cute animated character version of the uploaded portrait for a warm handmade memory book.",
      "Preserve the person's main identifying cues while simplifying into a friendly storybook style.",
      "Use a clean outline and soft paper texture.",
      CHROMA_KEY_CUTOUT_PROMPT,
      CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
      CHROMA_KEY_NO_ALPHA_PROMPT,
      "Do not include page hardware, text, captions, dates, logos, or extra people.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "photo-window-scene",
    label: "照片风格化场景",
    description: "把照片变成温柔插画、纸艺或动漫化场景，可被不同页面裁切或遮罩使用。",
    inputAssetTypes: ["photo", "place", "other"],
    outputCapability: "background-scene",
    recommendedTemplateIds: ["open-window", "starry-tunnel"],
    output: opaquePngOutput(),
    promptTemplate: [
      "Reimagine the uploaded image as a standalone stylized scene for a handmade memory book.",
      "Keep the core mood and main visual subject, simplify clutter, and use warm illustration, layered paper, gentle lighting, and tactile scrapbook texture.",
      "The result should be a complete rectangular visual that the app can crop, mask, place, or reveal in different page layouts.",
      "Do not include page-specific hardware such as window frames, doors, hinges, pull tabs, pockets, buttons, UI, or decorative borders.",
      "Do not add text, labels, dates, logos, watermarks, or readable signs.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "photo-vintage-card",
    label: "复古小卡片",
    description: "把照片做成复古记忆卡，适合页面摆放、收纳或抽出查看。",
    inputAssetTypes: ["photo", "place", "other"],
    outputCapability: "photo-card",
    recommendedTemplateIds: ["pocket", "pull-tab"],
    output: opaquePngOutput(),
    promptTemplate: [
      "Turn the uploaded image into a small vintage scrapbook memory card for a handmade memory book.",
      "Use soft film grain, handmade paper border, subtle tape or corner wear, and preserve the main subject clearly.",
      "Leave enough quiet space for the app to overlay editable text later.",
      "Do not add text, dates, names, captions, logos, or watermarks.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "object-stamp-card",
    label: "纪念邮票卡",
    description: "把物件或普通照片变成适合口袋页收藏的邮票/纪念章。",
    inputAssetTypes: ["photo", "ticket", "other"],
    outputCapability: "stamp",
    recommendedTemplateIds: ["pocket"],
    output: opaquePngOutput(),
    promptTemplate: [
      "Transform the uploaded object or image into a commemorative stamp-style scrapbook card.",
      "Use a handmade paper stamp border, soft ink texture, and a clear central subject suitable for a memory book pocket.",
      "Keep it decorative and personal-feeling, but do not invent facts.",
      "Do not add text, dates, names, prices, logos, or readable captions.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "ticket-scrapbook-card",
    label: "票根收藏卡",
    description: "把票据素材整理成更适合页面收藏和翻看的手帐卡片。",
    inputAssetTypes: ["ticket", "photo", "other"],
    outputCapability: "photo-card",
    recommendedTemplateIds: ["pocket"],
    output: opaquePngOutput(),
    promptTemplate: [
      "Turn the uploaded ticket or paper keepsake into a tidy scrapbook collection card for a handmade memory book.",
      "Preserve the visual feeling of the ticket while simplifying it into a handmade memory card with paper texture and a quiet border.",
      "Do not create new readable text, dates, names, venues, logos, or prices; the app will overlay editable labels later.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "birthday-portrait-sticker",
    label: "生日头像贴纸",
    description: "把头像做成手作生日贴纸，可贴在封面、拍立得或祝福页上。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "transparent-cutout",
    recommendedDecorationKind: "sticker",
    recommendedTemplateIds: [
      "cover",
      "emotion-static",
      "polaroid",
      "scratch-card",
      "pull-tab",
    ],
    output: transparentPngOutput(),
    promptTemplate: [
      "Transform the uploaded portrait into a cute handmade birthday sticker for a digital memory book.",
      "Preserve recognizable hairstyle, face shape, glasses, and outfit cues while simplifying into warm marker-doodle art.",
      "Add birthday accents such as a tiny party hat, candle, star confetti, bow, or cake crumb, but keep the person as the clear subject.",
      "Use tactile paper texture, clean sticker contour, soft hand-colored marker strokes, and generous padding.",
      CHROMA_KEY_CUTOUT_PROMPT,
      CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
      CHROMA_KEY_NO_ALPHA_PROMPT,
      "Do not add readable text, dates, logos, watermarks, extra people, page hardware, or fake memory details.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "birthday-portrait-stamp",
    label: "生日头像邮票",
    description: "把头像做成生日纪念邮票风小物，适合贴到页面角落。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "stamp",
    recommendedDecorationKind: "postage-stamp",
    recommendedTemplateIds: ["cover", "emotion-static", "pocket", "polaroid"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Turn the uploaded portrait into a personal birthday commemorative stamp-style decoration for a handmade memory book.",
      "Keep the person recognizable in a small central portrait, with a playful perforated paper edge, soft ink texture, and marker-doodle birthday accents.",
      "Make it clearly fictional and decorative, not an official postage stamp or usable document.",
      "Use clean paper edges and enough padding for page placement.",
      CHROMA_KEY_CUTOUT_PROMPT,
      CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
      CHROMA_KEY_NO_ALPHA_PROMPT,
      "Do not include readable postage values, official marks, real barcodes, long text, dates, logos, watermarks, or extra people.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "birthday-postmark",
    label: "生日纪念邮戳",
    description: "把头像或生日元素做成手作纪念邮戳，不伪装真实凭证。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "stamp",
    recommendedDecorationKind: "postmark",
    recommendedTemplateIds: ["cover", "emotion-static", "polaroid", "pocket"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Create a fictional birthday postmark decoration inspired by the uploaded portrait or object for a handmade memory book.",
      "Use a round or oval stamped-ink shape, soft uneven edges, tiny cake/candle/star motifs, and an optional simplified portrait silhouette.",
      "Keep it decorative and personal-feeling, clearly not an official postal cancellation.",
      "Use single-color or two-color ink, clean edges, and readable shape at small size.",
      CHROMA_KEY_CUTOUT_PROMPT,
      CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
      CHROMA_KEY_NO_ALPHA_PROMPT,
      "Do not add official symbols, real locations, real postal values, barcodes, long readable text, dates, logos, watermarks, or fake facts.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "birthday-fridge-magnet",
    label: "生日头像冰箱贴",
    description: "把头像做成手绘相框冰箱贴，适合作为生日小物主角。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "magnet-card",
    recommendedDecorationKind: "sticker",
    recommendedTemplateIds: ["cover", "emotion-static", "pull-tab", "polaroid"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Transform the uploaded portrait into a cute handmade birthday fridge magnet for a digital memory book decoration.",
      "Use a small chunky hand-painted frame, colorful marker doodles, hearts, stars, candle or cake accents, and a playful tactile clay or plastic magnet feel.",
      "Preserve recognizable facial and hairstyle cues in the portrait inside the frame, but keep it illustrated and giftable.",
      "Use a clean silhouette, gentle shadow baked only inside the magnet shape, and generous padding.",
      CHROMA_KEY_CUTOUT_PROMPT,
      CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
      CHROMA_KEY_NO_ALPHA_PROMPT,
      "Do not include readable text, dates, logos, watermarks, official marks, extra people, or invented memory details.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
];

const assetRecipeById = new Map(assetRecipes.map((recipe) => [recipe.id, recipe]));

export function getAssetRecipe(recipeId: string) {
  return assetRecipeById.get(recipeId as AssetRecipeId);
}

export function renderAssetRecipePrompt(
  recipe: AssetRecipe,
  sourceAsset: Asset
) {
  const context: AssetRecipePromptContext = {
    sourceTitle: fieldText(sourceAsset.title) || sourceAsset.id,
    sourceDescription:
      sourcePromptDescription(sourceAsset) ||
      fieldText(sourceAsset.text) ||
      sourceAsset.type,
  };

  return recipe.promptTemplate
    .replaceAll("{{sourceTitle}}", context.sourceTitle)
    .replaceAll("{{sourceDescription}}", context.sourceDescription);
}

function transparentPngOutput(): AssetRecipeOutput {
  return {
    mimeType: "image/png",
    transparentBackground: true,
  };
}

function opaquePngOutput(): AssetRecipeOutput {
  return {
    mimeType: "image/png",
    transparentBackground: false,
  };
}

function fieldText(field?: { value: string }) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function sourcePromptDescription(sourceAsset: Asset) {
  const description = stripTechnicalMetadata(fieldText(sourceAsset.description));

  if (!description) {
    return "";
  }

  const sentences = description.match(/[^。！？.!?]+[。！？.!?]?/gu) ?? [
    description,
  ];
  const creativeSentences = sentences
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence && !isTechnicalMetadataSentence(sentence));

  return creativeSentences.join(" ").trim();
}

function stripTechnicalMetadata(description: string) {
  return description
    .replace(/\b-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}\b/gu, " ")
    .replace(
      /\b\d{4}-\d{2}-\d{2}(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?\b/gu,
      " "
    )
    .replace(
      /(?:文件元数据|exif|gps|capturedAt|camera|orientation|altitude|坐标|相机|海拔)[^。！？!?]*(?:[。！？!?]|$)/giu,
      " "
    )
    .replace(/\s+/gu, " ")
    .trim();
}

function isTechnicalMetadataSentence(sentence: string) {
  return [
    /文件元数据/u,
    /\bexif\b/iu,
    /\bgps\b/iu,
    /\bcapturedAt\b/iu,
    /\bcamera\b/iu,
    /\borientation\b/iu,
    /\baltitude\b/iu,
    /坐标/u,
    /相机/u,
    /海拔/u,
  ].some((pattern) => pattern.test(sentence));
}
