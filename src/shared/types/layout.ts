import type { CanvasPaperPresetId } from "./project";

export type PageTextBinding =
  | { type: "pageField"; field: "title" | "caption" | "hiddenNote" | "story" }
  | { type: "mechanismSlot"; slotId: string };

export type PageLayoutPlacement = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
};

export type PageTextFontFamily =
  | "default"
  | "songti"
  | "kaiti"
  | "heiti"
  | "mono";

export type PageTextStyle = {
  color?: string;
  fontFamily?: PageTextFontFamily;
  fontSize?: number;
  fontWeight?: 400 | 500 | 600 | 700;
  lineHeight?: number;
  textAlign?: "left" | "center" | "right";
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
