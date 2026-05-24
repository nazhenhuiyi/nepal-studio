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
  "open-window",
  "light-reveal",
  "film-projector",
  "piano",
  "emotion-static",
  "stop-motion-fireworks",
  "ending",
  "decoration",
] as const;
export const ASSET_USES = ASSET_SUGGESTED_USES;
export type AssetSuggestedUse = (typeof ASSET_SUGGESTED_USES)[number];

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
  createdAt: string;
  updatedAt: string;
};
