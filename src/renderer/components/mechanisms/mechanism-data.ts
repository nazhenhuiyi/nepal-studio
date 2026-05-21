import { resolveMechanismSlots } from "@shared/mechanisms/asset-slots";
import { builtinMechanismAssetSource } from "./builtin-mechanism-assets";
import type { Asset, AssetUse, Field, MechanismInstance, SlotValue } from "@shared/types";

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

  return findAssetForUse(assets, slot.asset);
}

export function slotAssetSource(
  assets: Asset[],
  slots: Record<string, SlotValue>,
  slotId: string
) {
  const slot = slots[slotId];

  if (slot?.type !== "asset") {
    return "";
  }

  return assetUseImageSource(assets, slot.asset);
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

  return slot.assets
    .map((assetUse) => findAssetForUse(assets, assetUse))
    .filter((asset): asset is Asset => Boolean(asset));
}

export function resolvedMechanismSlots(mechanism: MechanismInstance) {
  return resolveMechanismSlots(mechanism);
}

export function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

export function findAsset(assets: Asset[], assetId: string) {
  return assets.find((asset) => asset.id === assetId);
}

export function findAssetForUse(assets: Asset[], assetUse: AssetUse) {
  if (assetUse.ref.source !== "project") {
    return undefined;
  }

  return findAsset(assets, assetUse.ref.assetId);
}

export function assetUseImageSource(assets: Asset[], assetUse: AssetUse) {
  if (assetUse.ref.source === "builtin") {
    return builtinMechanismAssetSource(assetUse.ref.id);
  }

  return assetImageSource(findAsset(assets, assetUse.ref.assetId));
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
