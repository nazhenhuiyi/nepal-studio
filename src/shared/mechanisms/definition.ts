import type {
  AssetCapability,
  AssetSlotValue,
  AssetType,
  MechanismAssetCollectionField,
  MechanismAssetSlot,
  MechanismContentSlot,
  MechanismDecorationAnchorOption,
  MechanismReviewBehavior,
  MechanismTextSlot,
  MechanismVariantDefinition,
  PageDecorationAnchor,
  PageTextBinding,
} from "@shared/types";
import type { BuiltinMechanismAssetId } from "@shared/mechanisms/builtin-assets";

export type { MechanismDecorationAnchorOption } from "@shared/types";

type WithoutId<T> = T extends { id: string } ? Omit<T, "id"> : never;

type MechanismSlotInput = WithoutId<MechanismContentSlot>;
type TextSlotInput = Omit<
  WithoutId<MechanismTextSlot>,
  "provenanceRequirement" | "required" | "role" | "type"
> & {
  provenanceRequirement?: MechanismTextSlot["provenanceRequirement"];
  required?: boolean;
};
type AssetSlotInput = Omit<
  WithoutId<MechanismAssetSlot>,
  | "acceptedAssetTypes"
  | "itemFields"
  | "provenanceRequirement"
  | "required"
  | "role"
  | "type"
> & {
  acceptedAssetTypes?: AssetType[];
  acceptedCapabilities?: AssetCapability[];
  maxItems?: number;
  minItems?: number;
  provenanceRequirement?: MechanismAssetSlot["provenanceRequirement"];
  required?: boolean;
};
type AssetCollectionFieldInput = Omit<
  MechanismAssetCollectionField,
  "required" | "type"
> & {
  required?: boolean;
};
type AssetCollectionSlotInput = AssetSlotInput & {
  itemFields?: AssetCollectionFieldInput[];
};

type MechanismPartInput = {
  height: number;
  label: string;
  width: number;
};

type MechanismPartAnchor = Extract<
  PageDecorationAnchor,
  { type: "mechanismPart" }
>;

export const hiddenAssetActivatedReview = {
  primaryAssetHiddenByDefault: true,
  supportsActivatedState: true,
} satisfies MechanismReviewBehavior;

export function textSlot({
  label,
  purpose,
  provenanceRequirement = "any",
  required = false,
}: TextSlotInput): WithoutId<MechanismTextSlot> {
  return {
    label,
    provenanceRequirement,
    purpose,
    required,
    role: "content",
    type: "text",
  };
}

export function assetSlot({
  acceptedAssetTypes = ["photo", "ticket", "chat", "text", "place", "other"],
  acceptedCapabilities,
  label,
  provenanceRequirement = "any",
  purpose,
  required = false,
}: AssetSlotInput): WithoutId<MechanismAssetSlot> {
  return {
    acceptedAssetTypes,
    acceptedCapabilities,
    label,
    provenanceRequirement,
    purpose,
    required,
    role: "content",
    type: "asset",
  };
}

export function assetCollectionSlot({
  acceptedAssetTypes = ["photo", "ticket", "chat", "text", "place", "other"],
  acceptedCapabilities,
  itemFields = [],
  label,
  maxItems,
  minItems,
  provenanceRequirement = "any",
  purpose,
  required = false,
}: AssetCollectionSlotInput): WithoutId<
  Extract<MechanismAssetSlot, { type: "assetCollection" }>
> {
  return {
    acceptedAssetTypes,
    acceptedCapabilities,
    itemFields: itemFields.map((field) => ({
      ...field,
      required: field.required ?? false,
      type: "text",
    })),
    label,
    maxItems,
    minItems,
    provenanceRequirement,
    purpose,
    required,
    role: "content",
    type: "assetCollection",
  };
}

export function defineMechanismSlots<
  const Slots extends Record<string, MechanismSlotInput>,
>(slots: Slots) {
  return Object.fromEntries(
    Object.entries(slots).map(([id, slot]) => [id, { ...slot, id }])
  ) as unknown as {
    [Key in keyof Slots]: Slots[Key] & { id: Key & string };
  };
}

export function defineMechanismParts<
  const Parts extends Record<string, MechanismPartInput>,
>(parts: Parts) {
  return Object.fromEntries(
    Object.entries(parts).map(([partId, part]) => [
      partId,
      {
        ...part,
        anchor: {
          type: "mechanismPart",
          partId,
        },
      },
    ])
  ) as {
    [Key in keyof Parts]: Parts[Key] & {
      anchor: MechanismPartAnchor & { partId: Key & string };
    };
  };
}

export function mechanismPartAnchorOption(
  partId: string,
  label: string,
  width: number,
  height: number,
  extra?: Pick<MechanismPartAnchor, "side">
): MechanismDecorationAnchorOption {
  return {
    anchor: {
      type: "mechanismPart",
      partId,
      ...extra,
    },
    height,
    label,
    width,
  };
}

export function mechanismSlotBinding(
  slot: Pick<MechanismContentSlot, "id">
): PageTextBinding {
  return {
    type: "mechanismSlot",
    slotId: slot.id,
  };
}

export function mechanismCollectionFieldBinding(
  slot: Pick<MechanismContentSlot, "id">,
  field: Pick<MechanismAssetCollectionField, "id">
): PageTextBinding {
  return {
    fieldId: field.id,
    slotId: slot.id,
    type: "mechanismCollectionField",
  };
}

export function surfaceItemIdForSlot(slot: Pick<MechanismContentSlot, "id">) {
  return `surface-item-${kebabIdentifier(slot.id)}`;
}

export function defaultVariant(
  defaultSlots: Record<string, AssetSlotValue> = {}
): MechanismVariantDefinition {
  return {
    defaultSlots,
    id: "default",
    name: "默认变体",
  };
}

export function namedVariant(
  id: string,
  name: string,
  defaultSlots: Record<string, AssetSlotValue> = {}
): MechanismVariantDefinition {
  return {
    defaultSlots,
    id,
    name,
  };
}

export function builtinAsset(id: BuiltinMechanismAssetId): AssetSlotValue {
  return {
    asset: {
      ref: {
        id,
        source: "builtin",
      },
    },
    type: "asset",
  };
}

function kebabIdentifier(identifier: string) {
  return identifier
    .replace(/([a-z0-9])([A-Z])/gu, "$1-$2")
    .replace(/[\s_]+/gu, "-")
    .toLowerCase();
}
