import type { AssetCapability, AssetType } from "./types/asset";
import type { PageDecorationKind } from "./types/layout";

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

export type AssetRecipe = {
  id: AssetRecipeId;
  label: string;
  description: string;
  inputAssetTypes: AssetType[];
  outputCapability: AssetCapability;
  recommendedDecorationKind?: PageDecorationKind;
  /**
   * Means the registered final asset must contain usable alpha.
   * Image generation prompts still use a #00ff00 chroma-key source,
   * then OpenCV produces the final alpha PNG.
   */
  transparentBackground: boolean;
};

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
    transparentBackground: true,
  },
  {
    id: "portrait-paper-cut",
    label: "剪纸角色",
    description: "把人物照片做成边缘清楚、方便页面摆放的剪纸形态。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "paper-cut-silhouette",
    transparentBackground: true,
  },
  {
    id: "portrait-cute-character",
    label: "可爱动画角色",
    description: "把人物照片动画化，保留识别特征，适合做页面里的主角素材。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "portrait-character",
    transparentBackground: true,
  },
  {
    id: "photo-window-scene",
    label: "照片风格化场景",
    description: "把照片变成温柔插画、纸艺或动漫化内容画面，适合放在窗后、星空或揭示槽位。",
    inputAssetTypes: ["photo", "place", "other"],
    outputCapability: "background-scene",
    transparentBackground: false,
  },
  {
    id: "photo-vintage-card",
    label: "复古小卡片",
    description: "把照片做成复古记忆卡，适合页面摆放、收纳或抽出查看。",
    inputAssetTypes: ["photo", "place", "other"],
    outputCapability: "photo-card",
    transparentBackground: false,
  },
  {
    id: "object-stamp-card",
    label: "纪念邮票卡",
    description: "把物件或普通照片变成适合口袋页收藏的邮票/纪念章。",
    inputAssetTypes: ["photo", "ticket", "other"],
    outputCapability: "stamp",
    transparentBackground: false,
  },
  {
    id: "ticket-scrapbook-card",
    label: "票根收藏卡",
    description: "把票据素材整理成更适合页面收藏和翻看的手帐卡片。",
    inputAssetTypes: ["ticket", "photo", "other"],
    outputCapability: "photo-card",
    transparentBackground: false,
  },
  {
    id: "birthday-portrait-sticker",
    label: "生日头像贴纸",
    description: "把头像做成手作生日贴纸，可贴在封面、拍立得或祝福页上。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "transparent-cutout",
    recommendedDecorationKind: "sticker",
    transparentBackground: true,
  },
  {
    id: "birthday-portrait-stamp",
    label: "生日头像邮票",
    description: "把头像做成生日纪念邮票风小物，适合贴到页面角落。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "stamp",
    recommendedDecorationKind: "postage-stamp",
    transparentBackground: true,
  },
  {
    id: "birthday-postmark",
    label: "生日纪念邮戳",
    description: "把头像或生日元素做成手作纪念邮戳，不伪装真实凭证。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "stamp",
    recommendedDecorationKind: "postmark",
    transparentBackground: true,
  },
  {
    id: "birthday-fridge-magnet",
    label: "生日头像冰箱贴",
    description: "把头像做成手绘相框冰箱贴，适合作为生日小物主角。",
    inputAssetTypes: ["photo", "other"],
    outputCapability: "magnet-card",
    recommendedDecorationKind: "sticker",
    transparentBackground: true,
  },
];

const assetRecipeById = new Map(assetRecipes.map((recipe) => [recipe.id, recipe]));

export function getAssetRecipe(recipeId: string) {
  return assetRecipeById.get(recipeId as AssetRecipeId);
}
