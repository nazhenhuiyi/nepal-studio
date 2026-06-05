import { describe, expect, it } from "vitest";
import {
  createInitialSketchState,
  deriveSketchState,
  sketchReducer,
} from "../src/shared/sketch/reducer";
import type { SketchEvent } from "../src/shared/types/doodle";

describe("doodle sketch reducer", () => {
  it("records pencil strokes with points", () => {
    const events = createStrokeEvents("stroke-1", "pencil");
    const state = deriveSketchState(events);

    expect(state.strokes).toHaveLength(1);
    expect(state.strokes[0]).toMatchObject({
      id: "stroke-1",
      tool: "pencil",
      color: "#2f261f",
      size: 4,
    });
    expect(state.strokes[0].points).toHaveLength(2);
  });

  it("keeps eraser strokes as editable history", () => {
    const state = deriveSketchState(createStrokeEvents("stroke-1", "eraser"));

    expect(state.strokes).toHaveLength(1);
    expect(state.strokes[0].tool).toBe("eraser");
  });

  it("supports undo, redo, and clear", () => {
    let state = createInitialSketchState();

    for (const event of createStrokeEvents("stroke-1", "pencil")) {
      state = sketchReducer(state, event);
    }
    for (const event of createStrokeEvents("stroke-2", "pencil", 20)) {
      state = sketchReducer(state, event);
    }

    state = sketchReducer(state, {
      type: "undo",
      id: "event-undo",
      at: 30,
    });
    expect(state.strokes.map((stroke) => stroke.id)).toEqual(["stroke-1"]);
    expect(state.undoneStrokes.map((stroke) => stroke.id)).toEqual(["stroke-2"]);

    state = sketchReducer(state, {
      type: "redo",
      id: "event-redo",
      at: 31,
    });
    expect(state.strokes.map((stroke) => stroke.id)).toEqual([
      "stroke-1",
      "stroke-2",
    ]);

    state = sketchReducer(state, {
      type: "clear",
      id: "event-clear",
      at: 32,
    });
    expect(state.strokes).toHaveLength(0);
    expect(state.undoneStrokes).toHaveLength(0);
  });
});

function createStrokeEvents(
  strokeId: string,
  tool: "pencil" | "eraser",
  offset = 0
): SketchEvent[] {
  return [
    {
      type: "stroke:start",
      id: `${strokeId}-start`,
      at: offset + 1,
      strokeId,
      tool,
      color: "#2f261f",
      size: tool === "pencil" ? 4 : 24,
      point: { x: 12, y: 18, t: offset + 1, pressure: 0.5 },
    },
    {
      type: "stroke:point",
      id: `${strokeId}-point`,
      at: offset + 2,
      strokeId,
      point: { x: 24, y: 30, t: offset + 2, pressure: 0.6 },
    },
    {
      type: "stroke:end",
      id: `${strokeId}-end`,
      at: offset + 3,
      strokeId,
    },
  ];
}
