import type {
  Asset,
  AssetCapability,
  AssetType,
} from "./types/asset";
import type { MechanismTemplateId } from "./types/mechanism";

export const ASSET_RECIPE_IDS = [
  "portrait-paper-doll",
  "portrait-paper-cut",
  "portrait-cute-character",
  "photo-window-scene",
  "photo-vintage-card",
  "object-stamp-card",
  "ticket-scrapbook-card",
] as const;
export type AssetRecipeId = (typeof ASSET_RECIPE_IDS)[number];

export type AssetRecipeOutput = {
  mimeType: "image/png";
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
  recommendedTemplateIds: MechanismTemplateId[];
  output: AssetRecipeOutput;
  promptTemplate: string;
};

export const assetRecipes: AssetRecipe[] = [
  {
    id: "portrait-paper-doll",
    label: "可拉出的小纸偶",
    description: "把人物照片变成适合抽拉机关登场的透明纸偶。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "paper-doll",
    recommendedTemplateIds: ["pull-tab", "pocket", "open-window"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Transform the uploaded portrait into a cute handmade paper doll for a digital pop-up memory book.",
      "Preserve the person's recognizable hairstyle, face shape, glasses, and outfit cues without making it photorealistic.",
      "Use a warm handcrafted illustration style with paper texture, clean contour, full body if possible, and a transparent background.",
      "Do not add any text, captions, dates, logos, or extra people.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "portrait-paper-cut",
    label: "剪纸角色",
    description: "把人物照片做成边缘清楚、适合纸本机关的剪纸形态。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "paper-cut-silhouette",
    recommendedTemplateIds: ["pull-tab", "pocket", "open-window"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Turn the uploaded portrait into a charming layered paper-cut character for a handmade mechanism page.",
      "Keep the key recognizable silhouette and outfit cues, with crisp cut-paper edges, subtle fiber texture, and a transparent background.",
      "Make the result easy to place on top of paper, with no surrounding scene.",
      "Do not add text, dates, logos, speech bubbles, or extra people.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "portrait-cute-character",
    label: "可爱动画角色",
    description: "把人物照片动画化，保留识别特征，适合做机关里的主角。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "portrait-character",
    recommendedTemplateIds: ["pull-tab", "pocket", "open-window"],
    output: transparentPngOutput(),
    promptTemplate: [
      "Create a cute animated character version of the uploaded portrait for a warm handmade memory book.",
      "Preserve the person's main identifying cues while simplifying into a friendly storybook style.",
      "Use a clean outline, soft paper texture, and transparent background so it can be inserted into an interactive paper mechanism.",
      "Do not include text, captions, dates, logos, or extra people.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "photo-window-scene",
    label: "窗后的纸剧场",
    description: "把照片变成开窗后出现的温柔场景。",
    inputAssetTypes: ["photo", "place", "other"],
    outputCapability: "background-scene",
    recommendedTemplateIds: ["open-window"],
    output: opaquePngOutput(),
    promptTemplate: [
      "Reimagine the uploaded image as a warm paper-theater scene seen through a small window in a handmade memory book.",
      "Keep the core mood and main visual subject, simplify clutter, and use layered paper, gentle lighting, and tactile scrapbook texture.",
      "The image should work as a background revealed behind opening window doors.",
      "Do not add text, labels, dates, logos, or readable signs.",
      "Source title: {{sourceTitle}}.",
      "Source notes: {{sourceDescription}}.",
    ].join(" "),
  },
  {
    id: "photo-vintage-card",
    label: "复古小卡片",
    description: "把照片做成口袋里可以抽出的复古记忆卡。",
    inputAssetTypes: ["photo", "place", "other"],
    outputCapability: "photo-card",
    recommendedTemplateIds: ["pocket", "pull-tab"],
    output: opaquePngOutput(),
    promptTemplate: [
      "Turn the uploaded image into a small vintage scrapbook memory card for a pocket mechanism.",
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
    description: "把票据素材整理成更适合抽出口袋的手帐卡片。",
    inputAssetTypes: ["ticket", "photo", "other"],
    outputCapability: "photo-card",
    recommendedTemplateIds: ["pocket"],
    output: opaquePngOutput(),
    promptTemplate: [
      "Turn the uploaded ticket or paper keepsake into a tidy scrapbook collection card for a pocket mechanism.",
      "Preserve the visual feeling of the ticket while simplifying it into a handmade memory card with paper texture and a quiet border.",
      "Do not create new readable text, dates, names, venues, logos, or prices; the app will overlay editable labels later.",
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
      fieldText(sourceAsset.description) ||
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
