import type { Asset } from "./asset";
import type { Field } from "./field";
import type { Page } from "./page";

export const PROJECT_SCHEMA_VERSION = 1;

export const BOOK_TONES = ["quiet", "warm", "playful", "ritual", "private"] as const;
export type BookTone = (typeof BOOK_TONES)[number];

export const CANVAS_PAPER_PRESET_IDS = ["clean", "warm", "aged", "plain"] as const;
export type CanvasPaperPresetId = (typeof CANVAS_PAPER_PRESET_IDS)[number];

export type ProjectTheme = {
  paperPresetId: CanvasPaperPresetId;
};

export type BookProject = {
  id: string;
  title: Field<string>;
  recipient: Field<string>;
  occasion: Field<string>;
  relationship: Field<string>;
  tone: Field<BookTone>;
  targetPageCount: number;
  creatorGoal: Field<string>;
  styleIntent: Field<string>;
};

export type NepalProjectDocument = {
  schemaVersion: typeof PROJECT_SCHEMA_VERSION;
  project?: BookProject;
  theme?: ProjectTheme;
  assets: Asset[];
  pages: Page[];
  createdAt: string;
  updatedAt: string;
};
