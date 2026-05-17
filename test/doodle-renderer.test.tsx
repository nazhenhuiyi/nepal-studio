import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MechanismPreview } from "../src/renderer/components/mechanisms/MechanismPreview";
import type { Page } from "../src/shared/types";

describe("doodle renderer smoke", () => {
  it("renders a page doodle overlay without breaking mechanism preview", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPageWithDoodle()} />
    );

    expect(html).toContain("canvas");
    expect(html).toContain("画布预览占位");
  });

  it("renders light reveal text doodles inside the reveal layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createLightRevealPageWithDoodle()} />
    );

    expect(html).toContain('data-doodle-layer="light-reveal"');
    expect(html).not.toContain('data-doodle-layer="page"');
  });

  it("keeps the visible caption when a hidden note doodle exists", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPageWithHiddenNoteDoodle()} />
    );

    expect(html).toContain(">可见短句</p>");
    expect(html).not.toContain("opacity-0\">可见短句</p>");
  });
});

function createPageWithDoodle(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-6",
    order: 5,
    title: { value: "第六页", origin: "user", confirmedByUser: true },
    chapter: { value: "手写测试", origin: "user", confirmedByUser: true },
    story: { value: "保留标准文本语义", origin: "user", confirmedByUser: true },
    assetIds: [],
    caption: { value: "这句会有手写覆盖", origin: "user", confirmedByUser: true },
    doodles: [
      {
        id: "doodle-1",
        title: "自由涂鸦",
        canvas: { width: 320, height: 160, preset: "landscape" },
        placement: {
          x: 96,
          y: 120,
          width: 300,
          height: 150,
          rotation: -2,
          zIndex: 1,
        },
        binding: { type: "freeform" },
        events: [
          {
            type: "stroke:start",
            id: "event-1",
            at: 1,
            strokeId: "stroke-1",
            tool: "pencil",
            color: "#2f261f",
            size: 4,
            point: { x: 10, y: 20, t: 1, pressure: 0.5 },
          },
          {
            type: "stroke:point",
            id: "event-2",
            at: 2,
            strokeId: "stroke-1",
            point: { x: 48, y: 54, t: 2, pressure: 0.5 },
          },
          {
            type: "stroke:end",
            id: "event-3",
            at: 3,
            strokeId: "stroke-1",
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
    ],
    mechanism: {
      id: "mechanism-1",
      templateId: "flip",
      slots: {},
    },
    status: "preview-ready",
    createdAt: now,
    updatedAt: now,
  };
}

function createLightRevealPageWithDoodle(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    ...createPageWithDoodle(),
    doodles: [
      {
        id: "doodle-reveal",
        title: "光照显露文字",
        canvas: { width: 560, height: 220, preset: "landscape" },
        placement: {
          x: 118,
          y: 360,
          width: 484,
          height: 150,
          rotation: -1,
          zIndex: 1,
        },
        binding: { type: "mechanismSlot", slotId: "revealText" },
        events: [
          {
            type: "stroke:start",
            id: "event-reveal-1",
            at: 1,
            strokeId: "stroke-reveal-1",
            tool: "pencil",
            color: "#2f261f",
            size: 4,
            point: { x: 20, y: 40, t: 1, pressure: 0.5 },
          },
          {
            type: "stroke:point",
            id: "event-reveal-2",
            at: 2,
            strokeId: "stroke-reveal-1",
            point: { x: 80, y: 70, t: 2, pressure: 0.5 },
          },
          {
            type: "stroke:end",
            id: "event-reveal-3",
            at: 3,
            strokeId: "stroke-reveal-1",
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
    ],
    mechanism: {
      id: "mechanism-light-reveal",
      templateId: "light-reveal",
      slots: {
        revealText: {
          type: "text",
          field: {
            value: "显露出来的字",
            origin: "user",
            confirmedByUser: true,
          },
        },
      },
    },
  };
}

function createPageWithHiddenNoteDoodle(): Page {
  const page = createPageWithDoodle();
  const doodle = page.doodles?.[0];

  if (!doodle) {
    throw new Error("Expected base doodle fixture.");
  }

  return {
    ...page,
    caption: { value: "可见短句", origin: "user", confirmedByUser: true },
    hiddenNote: { value: "隐藏文字", origin: "user", confirmedByUser: true },
    doodles: [
      {
        ...doodle,
        id: "doodle-hidden-note",
        title: "隐藏文字手写",
        binding: { type: "pageField", field: "hiddenNote" },
      },
    ],
  };
}
