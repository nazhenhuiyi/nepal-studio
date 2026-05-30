import type { AssetCapability, AssetType } from "./asset";
import type { AssetRecipeId } from "../asset-recipes";
import type { Field } from "./field";
import type { BuiltinMechanismAssetId } from "../mechanisms/builtin-assets";

export const EMOTION_STATIC_VARIANT_IDS = [
  "apple-frame",
  "bandaged-heart",
  "hourglass-flower",
  "star-cat-cheer",
  "blue-night-wave",
  "butterfly-heart",
  "seaside-shell",
  "mountain-lake-dawn",
  "river-valley-trail",
  "seasonal-meal-grid",
  "kitchen-supper-window",
  "wind-flower-moon",
  "snow-moon-letter",
  "birthday-cake-wish",
  "birthday-marker-stars",
  "birthday-letter-paper",
] as const;
export type EmotionStaticVariantId =
  (typeof EMOTION_STATIC_VARIANT_IDS)[number];

export const MECHANISM_TEMPLATE_IDS = [
  "cover",
  "flip",
  "envelope",
  "pocket",
  "accordion",
  "pull-tab",
  "fortune-draw",
  "polaroid",
  "retro-gachapon",
  "scratch-card",
  "lucky-wheel",
  "like-button",
  "calendar-tear",
  "love-letter-mailbox",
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

export type MechanismDirectorGuidance = {
  pageRole: string;
  interactionPromise: string;
  selectionHeuristic: string;
  avoidWhen: string;
};

export type MechanismSlotRole = "content" | "skin" | "decoration";
export type MechanismSlotEditBounds = {
  height: number;
  rotation: number;
  width: number;
  x: number;
  y: number;
};

type MechanismSlotBase = {
  aiRules: string[];
  acceptedCapabilities?: AssetCapability[];
  editBounds?: MechanismSlotEditBounds;
  id: string;
  label: string;
  provenanceRequirement: "user" | "ai" | "any";
  purpose: string;
  recommendedRecipeIds?: AssetRecipeId[];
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

export type MechanismAiEditingGuide = {
  commonEdits: string[];
  contentRules: string[];
  skinRules: string[];
  whenToUse: string;
};

export type MechanismSkinDefinition = {
  defaultSlots: Record<string, AssetSlotValue>;
  id: string;
  name: string;
  preview?: AssetRef;
};

export type MechanismTemplate = {
  aiDescription: string;
  aiEditingGuide: MechanismAiEditingGuide;
  bestFor: string[];
  contentSlots: MechanismContentSlot[];
  decorationSlots: MechanismVisualSlot[];
  directorGuidance: MechanismDirectorGuidance;
  id: MechanismTemplateId;
  animationPattern:
    | "cover-open"
    | "flip-card"
    | "envelope-open"
    | "light-reveal"
    | "static";
  difficulty: 1 | 2 | 3;
  interactionMode: "click" | "drag" | "toggle" | "none";
  name: string;
  skinSlots: MechanismVisualSlot[];
  skins: MechanismSkinDefinition[];
};
