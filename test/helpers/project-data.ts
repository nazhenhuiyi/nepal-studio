import type {
  AssetCollectionSlotValue,
  AssetSlotValue,
  AssetUse,
  Field,
  SlotValue,
} from "@shared/types";

type FieldOptions<T> = {
  confirmedByUser?: boolean;
  origin?: Field<T>["origin"];
  sourceIds?: string[];
};

export function field<T>(
  value: T,
  { confirmedByUser = true, origin = "user", sourceIds }: FieldOptions<T> = {}
): Field<T> {
  return {
    confirmedByUser,
    origin,
    ...(sourceIds ? { sourceIds } : {}),
    value,
  };
}

export function aiField<T>(
  value: T,
  options: Omit<FieldOptions<T>, "origin"> = {}
): Field<T> {
  return field(value, { ...options, origin: "ai" });
}

export function textSlot(
  value: string,
  options?: FieldOptions<string>
): Extract<SlotValue, { type: "text" }> {
  return {
    field: field(value, options),
    type: "text",
  };
}

export function aiTextSlot(
  value: string,
  options: Omit<FieldOptions<string>, "origin"> = {}
): Extract<SlotValue, { type: "text" }> {
  return textSlot(value, { ...options, origin: "ai" });
}

export function projectAssetSlot(
  assetId: string,
  assetUse: Omit<AssetUse, "ref"> = {}
): AssetSlotValue {
  return {
    asset: {
      ...assetUse,
      ref: {
        assetId,
        source: "project",
      },
    },
    type: "asset",
  };
}

export function projectAssetCollectionSlot(
  assetIds: string[]
): AssetCollectionSlotValue {
  return {
    items: assetIds.map((assetId) => ({
      asset: projectAssetSlot(assetId).asset,
      id: `item-${assetId}`,
    })),
    type: "assetCollection",
  };
}
