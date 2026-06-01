import { projectAssetImageSource } from "@/lib/project-asset-source";
import type { AssetRecipe } from "@shared/asset-recipes";
import type { Asset } from "@shared/types";
import { fieldText } from "./workbench-metrics";

export function canUseAsProjectGenerationSource(
  asset: Asset,
  projectRootPath?: string
) {
  if (asset.origin !== "user") {
    return false;
  }

  const mimeType = asset.file?.mimeType ?? "";

  return (
    Boolean(projectAssetImageSource(asset, projectRootPath)) &&
    (mimeType === "image/jpeg" ||
      mimeType === "image/png" ||
      mimeType === "image/webp")
  );
}

export function projectGenerationSourceLabel(asset: Asset) {
  return fieldText(asset.title) || asset.id;
}

export function generationStyleLabel(recipe: AssetRecipe) {
  return recipe.label.replace(/^生日头像/u, "生日");
}

export function generationStyleDescription(recipe: AssetRecipe) {
  switch (recipe.id) {
    case "birthday-portrait-sticker":
      return "透明头像贴纸";
    case "birthday-portrait-stamp":
      return "纪念邮票边框";
    case "birthday-postmark":
      return "圆形生日邮戳";
    case "birthday-fridge-magnet":
      return "手绘相框磁贴";
    default:
      return recipe.description;
  }
}

export function generationDraftPlaceholder(selectedRecipe?: AssetRecipe) {
  if (selectedRecipe) {
    return `补充颜色、氛围或小细节；也可以留空，按“${generationStyleLabel(selectedRecipe)}”生成。`;
  }

  return "比如：手作生日贴纸、彩笔星星小卡片、生日冰箱贴...";
}

export function generationRequestText({
  draft,
  hasReferenceFiles,
  selectedRecipe,
  selectedSourceAsset,
}: {
  draft: string;
  hasReferenceFiles: boolean;
  selectedRecipe?: AssetRecipe;
  selectedSourceAsset?: Asset;
}) {
  const trimmedDraft = draft.trim();
  const requestParts: string[] = [];

  if (selectedRecipe) {
    requestParts.push(
      `生成类型：${selectedRecipe.label}。${selectedRecipe.description}`
    );
  }

  if (trimmedDraft) {
    requestParts.push(`用户补充：${trimmedDraft}`);
  }

  if (selectedSourceAsset) {
    requestParts.push(
      `项目源图：参考“${projectGenerationSourceLabel(selectedSourceAsset)}”。`
    );
  }

  if (hasReferenceFiles) {
    requestParts.push("参考图：使用本轮上传图片辅助头像、风格、材质或形状。");
  }

  if (requestParts.length > 0) {
    return requestParts.join("\n");
  }

  return "";
}

export function formatAssetGenerationError(error: unknown) {
  if (!(error instanceof Error) || !error.message.trim()) {
    return "生成项目素材失败。";
  }

  return error.message
    .trim()
    .replace(/^Error invoking remote method ['"][^'"]+['"]:\s*Error:\s*/u, "");
}

export function formatAssetDeleteError(error: unknown) {
  if (!(error instanceof Error) || !error.message.trim()) {
    return "素材删除失败。";
  }

  return error.message
    .trim()
    .replace(/^Error invoking remote method ['"][^'"]+['"]:\s*Error:\s*/u, "");
}
