import type { Field, Origin } from "./field";

export type AssetType =
  | "photo"
  | "chat"
  | "ticket"
  | "text"
  | "place"
  | "voice-note"
  | "decoration"
  | "other";

export type AssetUse =
  | "cover"
  | "timeline"
  | "pocket"
  | "flip"
  | "accordion"
  | "envelope"
  | "ending"
  | "decoration";

export type AssetFile = {
  path: string;
  mimeType: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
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
  suggestedUses: Field<AssetUse[]>;
  linkedPageIds: string[];
  createdAt: string;
  updatedAt: string;
};

