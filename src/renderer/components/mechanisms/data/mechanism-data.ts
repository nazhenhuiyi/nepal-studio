import { resolveMechanismSlots } from "@shared/mechanisms/asset-slots";
import { projectAssetImageSource } from "@/lib/project-asset-source";
import { builtinMechanismAssetSource } from "./builtin-mechanism-assets";
import type {
  Asset,
  AssetCollectionItemValue,
  AssetUse,
  Field,
  MechanismInstance,
  SlotValue,
} from "@shared/types";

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

export function slotAssetCollection(
  assets: Asset[],
  slots: Record<string, SlotValue>,
  slotId: string
) {
  const slot = slots[slotId];

  if (slot?.type !== "assetCollection") {
    return [] satisfies Array<{
      asset?: Asset;
      item: AssetCollectionItemValue;
    }>;
  }

  return slot.items.map((item) => ({
    ...(item.asset
      ? { asset: findAssetForUse(assets, item.asset) }
      : {}),
    item,
  }));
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
  return projectAssetImageSource(asset);
}
