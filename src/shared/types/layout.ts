import type { AssetRef } from "./mechanism";
import type { CanvasPaperPresetId } from "./project";

export type PageTextBinding =
  | { type: "pageField"; field: "title" | "story" }
  | { type: "mechanismSlot"; slotId: string }
  | {
      type: "mechanismCollectionField";
      slotId: string;
      fieldId: string;
    };

export type PageTextRenderVariant =
  | "accordion-closing-note"
  | "accordion-hint"
  | "accordion-title"
  | "title"
  | "body"
  | "cover-hint"
  | "cover-subtitle"
  | "cover-title"
  | "emotion-static-body"
  | "emotion-static-headline"
  | "emotion-static-note"
  | "gift-hint"
  | "pull-card-vertical"
  | "hint"
  | "open-window-door"
  | "open-window-hint"
  | "open-window-inside-note"
  | "open-window-title"
  | "pocket-card-note"
  | "pocket-hint"
  | "pocket-label"
  | "polaroid-back-note"
  | "polaroid-caption"
  | "polaroid-date"
  | "polaroid-hint";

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
export type PageMechanismPartAnchor = Extract<
  PageDecorationAnchor,
  { type: "mechanismPart" }
>;
export type PageTextAnchor = PageMechanismPartAnchor;

export type PageTextTarget = {
  anchor?: PageTextAnchor;
  binding: PageTextBinding;
};

export const PAGE_DECORATION_KINDS = [
  "postmark",
  "postage-stamp",
  "sticker",
  "tape",
] as const;
export type PageDecorationKind = (typeof PAGE_DECORATION_KINDS)[number];

export type StampTemplateId =
  | "square-commemorative"
  | "landscape-classic"
  | "portrait-classic"
  | "wide-ticket"
  | "narrow-portrait";

export type StampImageFit = "contain" | "cover";

export type StampComposition = {
  backgroundColor?: string;
  imageFit?: StampImageFit;
  imagePosition?: {
    x: number;
    y: number;
  };
  seed?: number;
  templateId: StampTemplateId;
};

export type PageDecoration = {
  anchor?: PageDecorationAnchor;
  assetRef?: AssetRef;
  id: string;
  kind: PageDecorationKind;
  decorationAssetId: string;
  placement: PageLayoutPlacement;
  title?: string;
  text?: string;
  tint?: string;
  maskId?: string;
  stampComposition?: StampComposition;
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

export const PAGE_TEXT_EXPRESSION_PRESETS = [
  "soft-letter",
  "birthday-bright",
  "quiet-confession",
  "farewell-muted",
  "playful-note",
] as const;
export type PageTextExpressionPreset =
  (typeof PAGE_TEXT_EXPRESSION_PRESETS)[number];

export const PAGE_TEXT_EMPHASIS_TREATMENTS = [
  "warm-marker",
  "coral-strong",
  "hero-underline",
  "rough-underline",
  "rough-circle",
  "quiet-aside",
  "soft-label",
] as const;
export type PageTextEmphasisTreatment =
  (typeof PAGE_TEXT_EMPHASIS_TREATMENTS)[number];

export type PageTextStyle = {
  color?: string;
  fontFamily?: PageTextFontFamily;
  fontSize?: number;
  fontWeight?: PageTextFontWeight;
  lineHeight?: number;
  textAlign?: PageTextAlignment;
};

export type PageTextEmphasis = {
  text: string;
  treatment: PageTextEmphasisTreatment;
  occurrence?: number;
};

export type PageTextExpression = {
  preset?: PageTextExpressionPreset;
  emphasis?: PageTextEmphasis[];
};

export type PageTextLayoutNode = {
  anchor?: PageTextAnchor;
  id: string;
  binding: PageTextBinding;
  placement: PageLayoutPlacement;
  style?: PageTextStyle;
  expression?: PageTextExpression;
};

export type PageLayout = {
  decorations?: PageDecoration[];
  paperPresetId?: CanvasPaperPresetId;
  textNodes?: PageTextLayoutNode[];
};
