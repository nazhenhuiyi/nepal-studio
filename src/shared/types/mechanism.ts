import type { AssetCapability, AssetType } from "./asset";
import type { Field } from "./field";
import type {
  PageDecorationAnchor,
  PageDecorationKind,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextRenderVariant,
} from "./layout";
import type { BuiltinMechanismAssetId } from "../mechanisms/builtin-assets";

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
  "fortune-draw",
  "polaroid",
  "retro-gachapon",
  "scratch-card",
  "lucky-wheel",
  "like-button",
  "wish-bottle",
  "birthday-cake",
  "open-window",
  "light-reveal",
  "film-projector",
  "piano",
  "starry-tunnel",
  "emotion-static",
  "stop-motion-fireworks",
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
export type AssetGroupSlotValue = {
  type: "assetGroup";
  assets: AssetUse[];
};

export type SlotValue =
  | TextSlotValue
  | AssetSlotValue
  | AssetGroupSlotValue;

export type MechanismSkinSelection = {
  id: string;
  overrides?: Record<string, AssetSlotValue>;
};

export type MechanismInstance = {
  content: Record<string, SlotValue>;
  id: string;
  skin: MechanismSkinSelection;
  settings?: MechanismSettings;
  templateId: MechanismTemplateId;
};

export type MechanismSettings = {
  emotionStaticVariant?: EmotionStaticVariantId;
  songId?: string;
};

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

export type MechanismDesignHint = {
  defaultMaterialPreset: MechanismMaterialPresetId;
  materialPresets: MechanismMaterialPresetId[];
  recommendedDecorationSlots: MechanismRecommendedDecorationSlot[];
};

export type MechanismSlotRole = "content" | "skin" | "decoration";
export type MechanismSurfaceBounds = {
  height: number;
  rotation: number;
  width: number;
  x: number;
  y: number;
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

export type MechanismAssetSlot = MechanismSlotBase & {
  acceptedAssetTypes?: AssetType[];
  role: "content";
  type: "asset" | "assetGroup";
} & (
    | { type: "asset" }
    | { type: "assetGroup"; maxItems?: number; minItems?: number }
  );

export type MechanismVisualSlot = MechanismSlotBase & {
  acceptedAssetTypes?: AssetType[];
  role: "skin" | "decoration";
  type: "asset";
};

export type MechanismContentSlot = MechanismTextSlot | MechanismAssetSlot;
export type MechanismSlot = MechanismContentSlot | MechanismVisualSlot;

export type MechanismSkinDefinition = {
  defaultSlots: Record<string, AssetSlotValue>;
  id: string;
  name: string;
  preview?: AssetRef;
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
  placement?: PageLayoutPlacement;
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
  includeLayoutDecorations?: boolean;
  items: MechanismSurfaceItem[];
};

export type MechanismTemplate = {
  bestFor: string[];
  description: string;
  contentSlots: MechanismContentSlot[];
  decorationSlots: MechanismVisualSlot[];
  id: MechanismTemplateId;
  surface?: MechanismSurfaceDefinition;
  animationPattern:
    | "cover-open"
    | "light-reveal"
    | "static";
  difficulty: 1 | 2 | 3;
  interactionMode: "click" | "drag" | "toggle" | "none";
  name: string;
  skinSlots: MechanismVisualSlot[];
  skins: MechanismSkinDefinition[];
};
