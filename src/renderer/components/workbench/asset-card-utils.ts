import type { Asset } from "@shared/types";
import {
  arrayFieldValues,
  assetCapabilityLabels,
  assetUseLabels,
  fieldText,
} from "./workbench-metrics";

export function assetDetailText(asset: Asset) {
  return (
    fieldText(asset.description) ||
    fieldText(asset.text) ||
    arrayFieldValues(asset.tags).slice(0, 3).join(" / ") ||
    "等待补充描述"
  );
}

export function assetCardElementId(assetId: string) {
  return `project-asset-card-${assetId}`;
}

export function assetCardChips(asset: Asset) {
  return arrayFieldValues(asset.suggestedUses)
    .slice(0, 3)
    .map((use) => assetUseLabels[use]);
}

export function generatedAssetChips(asset: Asset) {
  const capabilityChips = (asset.capabilities ?? [])
    .slice(0, 2)
    .map((capability) => assetCapabilityLabels[capability]);
  const useChips = arrayFieldValues(asset.suggestedUses)
    .slice(0, 2)
    .map((use) => assetUseLabels[use]);

  return [...capabilityChips, ...useChips].filter(Boolean).slice(0, 3);
}

export function generatedAssetDetail(asset: Asset, allAssets: Asset[]) {
  const sourceText = generatedAssetSourceText(asset, allAssets);
  const detail = assetDetailText(asset);

  return sourceText ? `${sourceText}。${detail}` : detail;
}

export function generatedAssetOriginText(asset: Asset) {
  if (asset.derivation?.sourceAssetIds.length) {
    return `AI 派生自 ${asset.derivation.sourceAssetIds.length} 个项目素材`;
  }

  return "AI 根据描述或参考图生成";
}

export function generatedAssetSourceText(asset: Asset, allAssets: Asset[]) {
  const sourceAssetIds = asset.derivation?.sourceAssetIds ?? [];

  if (sourceAssetIds.length === 0) {
    return "描述/参考图生成";
  }

  const sourceTitles = sourceAssetIds
    .map((assetId) => allAssets.find((candidate) => candidate.id === assetId))
    .filter((sourceAsset): sourceAsset is Asset => Boolean(sourceAsset))
    .map((sourceAsset) => fieldText(sourceAsset.title) || sourceAsset.id)
    .slice(0, 2);

  if (sourceTitles.length === 0) {
    return `源自 ${sourceAssetIds.length} 个项目素材`;
  }

  return `源自 ${sourceTitles.join("、")}`;
}
