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

export type PageTextLayoutNode = {
  id: string;
  binding: PageTextBinding;
  placement: PageLayoutPlacement;
};

export type PageLayout = {
  textNodes?: PageTextLayoutNode[];
};
