import { describe, expect, it } from "vitest";
import {
  collectPageTextEditorItems,
  updatePageTextStyle,
  updatePageTextValue,
} from "../src/renderer/components/workbench/page-text-editor-data";
import type { Page } from "../src/shared/types";

describe("page text editor data helpers", () => {
  it("collects page fields and editable mechanism text slots", () => {
    const items = collectPageTextEditorItems(createLightRevealPage());

    expect(items.map((item) => item.key)).toContain("pageField:caption");
    expect(items.map((item) => item.key)).toContain("mechanismSlot:revealText");
    expect(
      items.find((item) => item.key === "mechanismSlot:revealText")
    ).toMatchObject({
      group: "机关文字",
      label: "光照显露文字",
      required: true,
      value: "显露文字",
    });
  });

  it("collects the pull-tab card text slot", () => {
    const items = collectPageTextEditorItems(createPullTabPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:pullCardText")
    ).toMatchObject({
      group: "机关文字",
      label: "卡片竖排文字",
      required: false,
      value: "",
    });
  });

  it("saves page field text without touching layout", () => {
    const page = createLightRevealPage();
    const nextPage = updatePageTextValue(
      page,
      { type: "pageField", field: "caption" },
      "新的明面短句",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.caption).toMatchObject({
      confirmedByUser: true,
      origin: "user",
      sourceIds: ["asset-1"],
      value: "新的明面短句",
    });
    expect(nextPage.layout).toBe(page.layout);
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
  });

  it("saves font family and font size on the text layout node", () => {
    const page = createLightRevealPage();
    const nextPage = updatePageTextStyle(
      page,
      { type: "pageField", field: "caption" },
      { fontFamily: "kaiti", fontSize: 26 },
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.layout?.textNodes?.[0]).toMatchObject({
      binding: { type: "pageField", field: "caption" },
      placement: page.layout?.textNodes?.[0]?.placement,
      style: { fontFamily: "kaiti", fontSize: 26 },
    });
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
  });

  it("creates an optional mechanism text slot when saving", () => {
    const page = createLightRevealPage();
    const nextPage = updatePageTextValue(
      page,
      { type: "mechanismSlot", slotId: "revealHint" },
      "拖动光片",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.slots.revealHint).toEqual({
      type: "text",
      field: {
        confirmedByUser: true,
        origin: "user",
        value: "拖动光片",
      },
    });
    expect(nextPage.layout).toBe(page.layout);
  });
});

function createLightRevealPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-text",
    order: 0,
    title: { value: "标题", origin: "ai", confirmedByUser: false },
    chapter: { value: "章节", origin: "ai", confirmedByUser: false },
    story: { value: "故事", origin: "ai", confirmedByUser: false },
    assetIds: [],
    caption: {
      value: "明面短句",
      origin: "ai",
      confirmedByUser: false,
      sourceIds: ["asset-1"],
    },
    layout: {
      textNodes: [
        {
          id: "text-pageField-caption",
          binding: { type: "pageField", field: "caption" },
          placement: {
            height: 100,
            rotation: 0,
            width: 320,
            x: 120,
            y: 240,
            zIndex: 4,
          },
        },
      ],
    },
    mechanism: {
      id: "mechanism-light",
      templateId: "light-reveal",
      slots: {
        revealText: {
          type: "text",
          field: {
            value: "显露文字",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
    status: "preview-ready",
    createdAt: now,
    updatedAt: now,
  };
}

function createPullTabPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-pull-tab",
    order: 0,
    title: { value: "标题", origin: "ai", confirmedByUser: false },
    chapter: { value: "章节", origin: "ai", confirmedByUser: false },
    story: { value: "故事", origin: "ai", confirmedByUser: false },
    assetIds: [],
    mechanism: {
      id: "mechanism-pull-tab",
      templateId: "pull-tab",
      slots: {},
    },
    status: "preview-ready",
    createdAt: now,
    updatedAt: now,
  };
}
