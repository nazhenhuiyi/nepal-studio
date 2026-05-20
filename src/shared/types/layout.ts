import type { CanvasPaperPresetId } from "./project";

export type PageTextBinding =
  | { type: "pageField"; field: "title" | "story" }
  | { type: "mechanismSlot"; slotId: string };

export type PageLayoutPlacement = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
};

export const PAGE_TEXT_FONT_FAMILIES = [
  "default",
  "xiaolai",
  "ma-shan-zheng",
  "long-cang",
  "caveat",
  "kalam",
  "patrick-hand",
  "songti",
  "kaiti",
  "heiti",
  "mono",
] as const;
export type PageTextFontFamily = (typeof PAGE_TEXT_FONT_FAMILIES)[number];

export const PAGE_TEXT_FONT_WEIGHTS = [400, 500, 600, 700] as const;
export type PageTextFontWeight = (typeof PAGE_TEXT_FONT_WEIGHTS)[number];

export const PAGE_TEXT_ALIGNMENTS = ["left", "center", "right"] as const;
export type PageTextAlignment = (typeof PAGE_TEXT_ALIGNMENTS)[number];

export type PageTextStyle = {
  color?: string;
  fontFamily?: PageTextFontFamily;
  fontSize?: number;
  fontWeight?: PageTextFontWeight;
  lineHeight?: number;
  textAlign?: PageTextAlignment;
};

export type PageTextLayoutNode = {
  id: string;
  binding: PageTextBinding;
  placement: PageLayoutPlacement;
  style?: PageTextStyle;
};

export type PageLayout = {
  paperPresetId?: CanvasPaperPresetId;
  textNodes?: PageTextLayoutNode[];
};
