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
  fontFamily?: PageTextFontFamily;
  fontSize?: number;
};

export type PageTextLayoutNode = {
  id: string;
  binding: PageTextBinding;
  placement: PageLayoutPlacement;
  style?: PageTextStyle;
};

export type PageLayout = {
  textNodes?: PageTextLayoutNode[];
};
