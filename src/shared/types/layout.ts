import type { AssetRef } from "./mechanism";
import type { CanvasPaperPresetId } from "./project";

export type PageTextBinding =
  | { type: "pageField"; field: "title" | "story" }
  | { type: "mechanismSlot"; slotId: string };

export type PageTextRenderVariant =
  | "accordion-closing-note"
  | "accordion-hint"
  | "accordion-title"
  | "title"
  | "body"
  | "birthday-cake-hint"
  | "birthday-cake-title"
  | "birthday-cake-wish"
  | "cover-hint"
  | "cover-subtitle"
  | "cover-title"
  | "emotion-static-body"
  | "emotion-static-headline"
  | "emotion-static-note"
  | "fortune-caption"
  | "fortune-hint"
  | "fortune-stick-vertical"
  | "fireworks-hint"
  | "fireworks-intro"
  | "fireworks-note"
  | "fireworks-seal"
  | "film-projector-hint"
  | "film-projector-line"
  | "gachapon-capsule-note"
  | "gachapon-hint"
  | "gachapon-label"
  | "gift-hint"
  | "scratch-date"
  | "scratch-hidden-text"
  | "scratch-hint"
  | "scratch-prize"
  | "scratch-title"
  | "wheel-hint"
  | "wheel-options"
  | "wheel-result"
  | "wheel-title"
  | "like-hint"
  | "like-prompt"
  | "like-response"
  | "like-title"
  | "wish-bottle-hint"
  | "wish-bottle-label"
  | "wish-bottle-signature"
  | "wish-bottle-text"
  | "pull-card-vertical"
  | "light-surface"
  | "light-reveal"
  | "hint"
  | "open-window-door"
  | "open-window-hint"
  | "open-window-inside-note"
  | "open-window-title"
  | "piano-caption"
  | "piano-hint"
  | "piano-song-title"
  | "piano-title"
  | "starry-tunnel-caption"
  | "starry-tunnel-hint"
  | "starry-tunnel-title"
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
