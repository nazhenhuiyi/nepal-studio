export const SKETCH_TOOLS = ["pencil", "eraser"] as const;
export type SketchTool = (typeof SKETCH_TOOLS)[number];

export type SketchPoint = {
  x: number;
  y: number;
  t: number;
  pressure?: number;
};

export type Stroke = {
  id: string;
  tool: SketchTool;
  color: string;
  size: number;
  points: SketchPoint[];
};

export type StrokeStartEvent = {
  type: "stroke:start";
  id: string;
  at: number;
  strokeId: string;
  tool: SketchTool;
  color: string;
  size: number;
  point: SketchPoint;
};

export type StrokePointEvent = {
  type: "stroke:point";
  id: string;
  at: number;
  strokeId: string;
  point: SketchPoint;
};

export type StrokeEndEvent = {
  type: "stroke:end";
  id: string;
  at: number;
  strokeId: string;
};

export type SketchHistoryEvent = {
  type: "undo" | "redo" | "clear";
  id: string;
  at: number;
};

export type SketchEvent =
  | StrokeStartEvent
  | StrokePointEvent
  | StrokeEndEvent
  | SketchHistoryEvent;

export type SketchState = {
  events: SketchEvent[];
  strokes: Stroke[];
  undoneStrokes: Stroke[];
  activeStroke: Stroke | null;
};

export type PageDoodleCanvas = {
  width: number;
  height: number;
  preset?: PageDoodleCanvasPreset;
};

export const PAGE_DOODLE_CANVAS_PRESETS = [
  "landscape",
  "wide",
  "square",
  "portrait",
  "custom",
] as const;
export type PageDoodleCanvasPreset =
  (typeof PAGE_DOODLE_CANVAS_PRESETS)[number];

export type PageDoodlePlacement = {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  zIndex: number;
};

export type PageDoodleBinding =
  | { type: "freeform" }
  | { type: "pageField"; field: "title" | "story" }
  | { type: "mechanismSlot"; slotId: string };

export type PageDoodle = {
  id: string;
  title?: string;
  canvas: PageDoodleCanvas;
  placement: PageDoodlePlacement;
  binding: PageDoodleBinding;
  events: SketchEvent[];
  createdAt: string;
  updatedAt: string;
};
