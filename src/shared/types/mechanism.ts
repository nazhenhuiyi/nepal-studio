import type { Field } from "./field";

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
  "open-window",
  "light-reveal",
  "piano",
  "emotion-static",
  "stop-motion-fireworks",
] as const;
export type MechanismTemplateId = (typeof MECHANISM_TEMPLATE_IDS)[number];

export type SlotValue =
  | { type: "text"; field: Field<string> }
  | { type: "asset"; assetId: string }
  | { type: "assetGroup"; assetIds: string[] };

export type MechanismInstance = {
  id: string;
  settings?: MechanismSettings;
  templateId: MechanismTemplateId;
  slots: Record<string, SlotValue>;
};

export type MechanismSettings = {
  emotionStaticVariant?: EmotionStaticVariantId;
  songId?: string;
};

export type MechanismSlot = {
  id: string;
  label: string;
  type: "text" | "asset" | "assetGroup";
  required: boolean;
  originRequirement: "user" | "ai" | "any";
};

export type MechanismDirectorGuidance = {
  pageRole: string;
  interactionPromise: string;
  selectionHeuristic: string;
  avoidWhen: string;
};

export type MechanismTemplate = {
  id: MechanismTemplateId;
  name: string;
  bestFor: string[];
  directorGuidance: MechanismDirectorGuidance;
  requiredSlots: MechanismSlot[];
  interactionMode: "click" | "drag" | "toggle" | "none";
  animationPattern:
    | "cover-open"
    | "flip-card"
    | "envelope-open"
    | "light-reveal"
    | "static";
  difficulty: 1 | 2 | 3;
};
