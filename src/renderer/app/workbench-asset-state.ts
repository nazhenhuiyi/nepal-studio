import type { Asset, NepalProjectDocument } from "@shared/types";
import type { ChatImageAttachment } from "@shared/types/chat";

export function currentAssetIds(projectDocument: NepalProjectDocument | null) {
  return new Set((projectDocument?.assets ?? []).map((asset) => asset.id));
}

export function findNewestGeneratedVisualAsset(
  assets: Asset[],
  previousAssetIds: Set<string>
) {
  return [...assets]
    .reverse()
    .find(
      (asset) =>
        asset.origin === "ai" &&
        Boolean(asset.file?.path) &&
        !previousAssetIds.has(asset.id)
    );
}

export function projectAssetAttachmentForImageGeneration(
  projectDocument: NepalProjectDocument | null,
  sourceAssetId: string
): ChatImageAttachment {
  const sourceAsset = projectDocument?.assets.find(
    (asset) => asset.id === sourceAssetId
  );

  if (!sourceAsset?.file) {
    throw new Error("找不到用于生成的源图片素材。");
  }

  return {
    id: `asset-variant-source-${sourceAsset.id}`,
    type: "image",
    mode: "project-asset",
    assetId: sourceAsset.id,
    name: assetAttachmentName(sourceAsset),
    mimeType: sourceAsset.file.mimeType,
    size: sourceAsset.file.sizeBytes ?? 0,
    path: sourceAsset.file.path,
    ...(sourceAsset.file.exif ? { exif: sourceAsset.file.exif } : {}),
  };
}

function assetAttachmentName(asset: Asset) {
  const pathName = asset.file?.path.split("/").pop();

  return pathName || `${asset.id}.png`;
}
