import { describe, expect, it } from "vitest";
import {
  getPagePaperPresetId,
  resolveCanvasPaperPreset,
} from "../src/renderer/components/mechanisms/canvas/canvas-paper";
import type {
  CanvasPaperPresetId,
  NepalProjectDocument,
  Page,
} from "../src/shared/types";

describe("canvas paper helpers", () => {
  it("uses page paper before project paper", () => {
    expect(
      resolveCanvasPaperPreset(
        {
          ...createPage(),
          layout: { paperPresetId: "aged" },
        },
        createProject("clean")
      ).id
    ).toBe("aged");
  });

  it("falls back to project paper and then warm", () => {
    expect(resolveCanvasPaperPreset(createPage(), createProject("plain")).id).toBe(
      "plain"
    );
    expect(resolveCanvasPaperPreset(createPage(), null).id).toBe("warm");
  });

  it("reports inherited page paper state", () => {
    expect(getPagePaperPresetId(createPage())).toBe("inherit");
    expect(
      getPagePaperPresetId({
        ...createPage(),
        layout: { paperPresetId: "clean" },
      })
    ).toBe("clean");
  });
});

function createProject(paperPresetId: CanvasPaperPresetId): NepalProjectDocument {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    schemaVersion: 2,
    theme: { paperPresetId },
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function createPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-paper",
    order: 0,
    title: { value: "标题", origin: "user", confirmedByUser: true },
    chapter: { value: "章节", origin: "user", confirmedByUser: true },
    story: { value: "故事", origin: "user", confirmedByUser: true },
    mechanism: {
      id: "mechanism-paper",
      templateId: "emotion-static-letter",
      variantId: "default",
content: {},
    },
    createdAt: now,
    updatedAt: now,
  };
}
