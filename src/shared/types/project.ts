import type { Asset } from "./asset";
import type { Page } from "./page";

export const PROJECT_SCHEMA_VERSION = 2;

export const CANVAS_PAPER_PRESET_IDS = ["clean", "warm", "aged", "plain"] as const;
export type CanvasPaperPresetId = (typeof CANVAS_PAPER_PRESET_IDS)[number];

export type ProjectTheme = {
  paperPresetId: CanvasPaperPresetId;
};

export type NepalProjectDocument = {
  schemaVersion: typeof PROJECT_SCHEMA_VERSION;
  theme?: ProjectTheme;
  assets: Asset[];
  pages: Page[];
  createdAt: string;
  updatedAt: string;
};
