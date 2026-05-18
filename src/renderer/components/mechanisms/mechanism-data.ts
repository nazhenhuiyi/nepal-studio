import type { Asset, Field, SlotValue } from "@shared/types";

const localFileProtocol = "nepal-local";

export function slotText(slots: Record<string, SlotValue>, slotId: string) {
  const slot = slots[slotId];

  if (slot?.type !== "text") {
    return "";
  }

  return fieldText(slot.field);
}

export function slotAsset(
  assets: Asset[],
  slots: Record<string, SlotValue>,
  slotId: string
) {
  const slot = slots[slotId];

  if (slot?.type !== "asset") {
    return undefined;
  }

  return findAsset(assets, slot.assetId);
}

export function slotAssetGroup(
  assets: Asset[],
  slots: Record<string, SlotValue>,
  slotId: string
) {
  const slot = slots[slotId];

  if (slot?.type !== "assetGroup") {
    return [];
  }

  return slot.assetIds
    .map((assetId) => findAsset(assets, assetId))
    .filter((asset): asset is Asset => Boolean(asset));
}

export function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

export function findAsset(assets: Asset[], assetId: string) {
  return assets.find((asset) => asset.id === assetId);
}

export function assetDescription(asset?: Asset) {
  return (
    fieldText(asset?.description) ||
    fieldText(asset?.text) ||
    fieldText(asset?.title)
  );
}

export function assetImageSource(asset?: Asset) {
  const path = asset?.file?.path.trim();

  if (!path) {
    return "";
  }

  if (/^(data:|https?:)/.test(path)) {
    return path;
  }

  if (path.startsWith("file:")) {
    return localFileSource(fileUrlPath(path));
  }

  if (path.startsWith("/")) {
    return localFileSource(path);
  }

  return path;
}

function localFileSource(path: string) {
  return `${localFileProtocol}://asset?path=${encodeURIComponent(path)}`;
}

function fileUrlPath(path: string) {
  try {
    return decodeURIComponent(new URL(path).pathname);
  } catch {
    return path;
  }
}
