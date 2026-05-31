import type { Field, Origin } from "./field";

export const ASSET_TYPES = [
  "photo",
  "chat",
  "ticket",
  "text",
  "place",
  "voice-note",
  "decoration",
  "other",
] as const;
export type AssetType = (typeof ASSET_TYPES)[number];

export const ASSET_SUGGESTED_USES = [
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
  "ending",
  "decoration",
] as const;
export const ASSET_USES = ASSET_SUGGESTED_USES;
export type AssetSuggestedUse = (typeof ASSET_SUGGESTED_USES)[number];

export const ASSET_CAPABILITIES = [
  "original-photo",
  "transparent-cutout",
  "portrait-character",
  "paper-doll",
  "paper-cut-silhouette",
  "stamp",
  "comic-panel",
  "photo-card",
  "label-card",
  "magnet-card",
  "background-scene",
  "mechanism-skin",
] as const;
export type AssetCapability = (typeof ASSET_CAPABILITIES)[number];

export type AssetFile = {
  path: string;
  mimeType: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  exif?: AssetFileExif;
};

export type AssetFileExif = {
  capturedAt?: string;
  cameraMake?: string;
  cameraModel?: string;
  orientation?: number;
  gps?: AssetFileGps;
};

export type AssetFileGps = {
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
};

export type AssetDerivation = {
  sourceAssetIds: string[];
  recipeId: string;
  model: string;
  /**
   * Legacy debug metadata. New generated project assets do not persist full
   * image prompts in project.json; the prompt stays in the execution turn.
   */
  prompt?: string;
  outputCapability: AssetCapability;
  createdAt: string;
};

export type Asset = {
  id: string;
  type: AssetType;
  origin: Origin;
  title: Field<string>;
  description?: Field<string>;
  file?: AssetFile;
  text?: Field<string>;
  dateHint?: Field<string>;
  people: Field<string[]>;
  tags: Field<string[]>;
  suggestedUses: Field<AssetSuggestedUse[]>;
  capabilities?: AssetCapability[];
  derivation?: AssetDerivation;
  createdAt: string;
  updatedAt: string;
};
