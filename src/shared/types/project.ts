import type { Asset } from "./asset";
import type { Field } from "./field";
import type { Page } from "./page";

export type BookTone = "quiet" | "warm" | "playful" | "ritual" | "private";
export type CanvasPaperPresetId = "clean" | "warm" | "aged" | "plain";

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
  schemaVersion: 1;
  project?: BookProject;
  theme?: ProjectTheme;
  assets: Asset[];
  pages: Page[];
  createdAt: string;
  updatedAt: string;
};
