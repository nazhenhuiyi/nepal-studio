import type { AssetRef } from "./mechanism";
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

export type PageDecorationAnchor =
  | { type: "page" }
  | {
      type: "mechanismPart";
      partId: string;
      itemId?: string;
      side?: "front" | "back";
    };

export const PAGE_DECORATION_KINDS = [
  "postmark",
  "postage-stamp",
  "sticker",
  "tape",
] as const;
export type PageDecorationKind = (typeof PAGE_DECORATION_KINDS)[number];

export type PageDecoration = {
  anchor?: PageDecorationAnchor;
  assetRef?: AssetRef;
  id: string;
  kind: PageDecorationKind;
  variantId: string;
  placement: PageLayoutPlacement;
  title?: string;
  text?: string;
  tint?: string;
  maskId?: string;
  createdAt: string;
  updatedAt: string;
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
  decorations?: PageDecoration[];
  paperPresetId?: CanvasPaperPresetId;
  textNodes?: PageTextLayoutNode[];
};
