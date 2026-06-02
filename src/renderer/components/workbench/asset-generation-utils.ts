import { projectAssetImageSource } from "@/lib/project-asset-source";
import type { Asset, AssetCapability } from "@shared/types";
import { fieldText } from "./workbench-metrics";

export type ProjectGenerationQuickOption = {
  description: string;
  id: string;
  label: string;
  outputCapability: AssetCapability;
  requiresImage?: boolean;
  userRequest: string;
};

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

export function generationTypeLabel(option: ProjectGenerationQuickOption) {
  return option.label;
}

export function generationTypeDescription(option: ProjectGenerationQuickOption) {
  return option.description;
}

export function generationDraftPlaceholder(
  selectedOption?: ProjectGenerationQuickOption
) {
  if (selectedOption) {
    return `补充颜色、氛围或小细节；也可以留空，按“${generationTypeLabel(selectedOption)}”生成。`;
  }

  return "比如：手作生日贴纸、彩笔星星小卡片、生日冰箱贴...";
}

export function generationRequestText({
  draft,
  hasReferenceFiles,
  selectedOption,
  selectedSourceAsset,
}: {
  draft: string;
  hasReferenceFiles: boolean;
  selectedOption?: ProjectGenerationQuickOption;
  selectedSourceAsset?: Asset;
}) {
  const trimmedDraft = draft.trim();
  const requestParts: string[] = [];

  if (selectedOption) {
    requestParts.push(`生成类型：${selectedOption.userRequest}`);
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
