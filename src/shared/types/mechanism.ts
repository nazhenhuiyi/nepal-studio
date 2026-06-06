import type { AssetCapability, AssetType } from "@shared/types/asset";
import type { Field } from "@shared/types/field";
import type {
  PageDecorationAnchor,
  PageDecorationKind,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextRenderVariant,
} from "@shared/types/layout";
import type { BuiltinMechanismAssetId } from "@shared/mechanisms/builtin-assets";

export const EMOTION_STATIC_VARIANT_IDS = [
  "letter",
  "quote",
  "material-note",
] as const;
export type EmotionStaticVariantId =
  (typeof EMOTION_STATIC_VARIANT_IDS)[number];

export const MECHANISM_TEMPLATE_IDS = [
  "cover",
  "pocket",
  "accordion",
  "pull-tab",
  "polaroid",
  "open-window",
  "emotion-static-letter",
  "emotion-static-quote",
  "emotion-static-material-note",
] as const;
export type MechanismTemplateId = (typeof MECHANISM_TEMPLATE_IDS)[number];

export type AssetRef =
  | { source: "project"; assetId: string }
  | { source: "builtin"; id: BuiltinMechanismAssetId };

export type AssetUse = {
  ref: AssetRef;
  crop?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  focus?: {
    x: number;
    y: number;
  };
};

export type TextSlotValue = { type: "text"; field: Field<string> };
export type AssetSlotValue = { type: "asset"; asset: AssetUse };
export type AssetCollectionItemValue = {
  id: string;
  asset?: AssetUse;
  fields?: Record<string, Field<string>>;
};
export type AssetCollectionSlotValue = {
  type: "assetCollection";
  items: AssetCollectionItemValue[];
};

export type SlotValue =
  | TextSlotValue
  | AssetSlotValue
  | AssetCollectionSlotValue;

export type MechanismInstance = {
  content: Record<string, SlotValue>;
  id: string;
  templateId: MechanismTemplateId;
  variantId: string;
};

export type MechanismDefaultTextPlacementContext = {
  mechanism: MechanismInstance;
};

export type MechanismDefaultTextPlacementResolver = (
  binding: PageTextBinding,
  context: MechanismDefaultTextPlacementContext
) => PageLayoutPlacement | null;

export const MECHANISM_MATERIAL_PRESET_IDS = [
  "warm-paper",
  "soft-fiber",
  "printed-ticket",
] as const;
export type MechanismMaterialPresetId =
  (typeof MECHANISM_MATERIAL_PRESET_IDS)[number];

export type MechanismRecommendedDecorationSlot = {
  anchor: PageDecorationAnchor;
  id: string;
  kinds: PageDecorationKind[];
  label: string;
  purpose: string;
};

export type MechanismAppearanceGuidance = {
  defaultMaterialPreset: MechanismMaterialPresetId;
  materialPresets: MechanismMaterialPresetId[];
  recommendedDecorationSlots: MechanismRecommendedDecorationSlot[];
};

export type MechanismSurfaceBounds = {
  height: number;
  rotation: number;
  width: number;
  x: number;
  y: number;
};

export type MechanismDecorationAnchorOption = {
  anchor: PageDecorationAnchor;
  height: number;
  label: string;
  width: number;
};

type MechanismSlotBase = {
  acceptedCapabilities?: AssetCapability[];
  id: string;
  label: string;
  provenanceRequirement: "user" | "ai" | "any";
  purpose: string;
  required: boolean;
};

export type MechanismTextSlot = MechanismSlotBase & {
  role: "content";
  type: "text";
};

export type MechanismAssetCollectionField = {
  id: string;
  label: string;
  purpose: string;
  required: boolean;
  type: "text";
};

export type MechanismAssetSlot = MechanismSlotBase & {
  acceptedAssetTypes?: AssetType[];
  role: "content";
  type: "asset" | "assetCollection";
} & (
    | { type: "asset" }
    | {
        type: "assetCollection";
        itemFields?: MechanismAssetCollectionField[];
        maxItems?: number;
        minItems?: number;
      }
  );

export type MechanismContentSlot = MechanismTextSlot | MechanismAssetSlot;

export type MechanismVariantDefinition = {
  defaultSlots: Record<string, AssetSlotValue>;
  description?: string;
  id: string;
  name: string;
  preview?: AssetRef;
  swatch?: string;
};

export type MechanismSurfaceTextFormat = "pull-card-vertical-columns";

export type MechanismSurfaceAssetContentItem = {
  anchor: PageDecorationAnchor;
  imageFit?: "contain" | "cover";
  id: string;
  label: string;
  materialPreset?: "current" | MechanismMaterialPresetId;
  placement: PageLayoutPlacement;
  placeholderLayerName?: string;
  renderAs: "asset-content";
  slotId: string;
};

export type MechanismSurfaceTextContentItem = {
  anchor: PageDecorationAnchor;
  binding: PageTextBinding;
  format?: MechanismSurfaceTextFormat;
  id: string;
  label: string;
  placement: PageLayoutPlacement;
  renderAs: "text-content";
  variant: PageTextRenderVariant;
};

export type MechanismSurfaceEditTargetItem = {
  anchor: PageDecorationAnchor;
  id: string;
  label: string;
  placement: PageLayoutPlacement;
  renderAs: "edit-target";
  slotId: string;
};

export type MechanismSurfaceItem =
  | MechanismSurfaceAssetContentItem
  | MechanismSurfaceTextContentItem
  | MechanismSurfaceEditTargetItem;

export type MechanismSurfaceDefinition = {
  items: MechanismSurfaceItem[];
};

export type MechanismContentGroupField =
  | {
      kind: "slot";
      slotId: string;
    }
  | {
      kind: "decorations";
      anchorScope?: "all";
      anchors: PageDecorationAnchor[];
      label?: string;
    };

export type MechanismContentGroupDefinition = {
  id: string;
  label: string;
  primarySlotId?: string;
  purpose?: string;
  fields: MechanismContentGroupField[];
};

export type MechanismReviewBehavior = {
  primaryAssetHiddenByDefault?: boolean;
  supportsActivatedState?: boolean;
};

export type MechanismTemplate = {
  appearanceGuidance?: MechanismAppearanceGuidance;
  bestFor: string[];
  contentGroups?: MechanismContentGroupDefinition[];
  description: string;
  decorationAnchors?: MechanismDecorationAnchorOption[];
  defaultTextPlacement?: MechanismDefaultTextPlacementResolver;
  contentSlots: MechanismContentSlot[];
  id: MechanismTemplateId;
  surface?: MechanismSurfaceDefinition;
  review?: MechanismReviewBehavior;
  animationPattern:
    | "cover-open"
    | "static";
  difficulty: 1 | 2 | 3;
  interactionMode: "click" | "drag" | "toggle" | "none";
  name: string;
  variants: MechanismVariantDefinition[];
};
