import { describe, expect, it } from "vitest";
import {
  collectPageTextEditorItems,
  commitPageTextEditorDraft,
  updatePageTextExpression,
  updatePageTextStyle,
  updatePageTextValue,
} from "@/components/workbench/page-text-editor-data";
import { getEmotionStaticTextPlacement } from "@shared/mechanisms/emotion-static/variants";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import {
  pullTabParts,
  pullTabSlots,
  pullTabTemplateId,
} from "@shared/mechanisms/pull-tab";
import { pageDecorationAnchorKey } from "@shared/page-decoration-anchor";
import type { Page } from "@shared/types";

const cardTextEditorKey = `mechanismSlot:${pullTabSlots.cardText.id}@${pageDecorationAnchorKey(
  pullTabParts.card.anchor
)}`;

describe("page text editor data helpers", () => {
  it("collects the pull-tab ticket text slot", () => {
    const items = collectPageTextEditorItems(createPullTabPage());

    expect(
      items.find((item) => item.key === cardTextEditorKey)
    ).toMatchObject({
      group: "机关文字",
      label: "票根竖排文字",
      placement: cardTextPlacement(),
      required: false,
      target: {
        anchor: pullTabParts.card.anchor,
        binding: { type: "mechanismSlot", slotId: pullTabSlots.cardText.id },
      },
      value: "",
    });
  });

  it("saves pull-tab surface text style on the card-local text node", () => {
    const page = createPullTabPage();
    const item = collectPageTextEditorItems(page).find(
      (candidate) => candidate.key === cardTextEditorKey
    );

    expect(item).toBeDefined();

    const nextPage = updatePageTextStyle(
      page,
      item?.target ?? {
        type: "mechanismSlot",
        slotId: pullTabSlots.cardText.id,
      },
      { fontSize: 22 },
      "2026-05-17T00:00:01.000Z",
      item?.placement
    );
    const textNode = nextPage.layout?.textNodes?.[0];

    expect(textNode).toMatchObject({
      anchor: pullTabParts.card.anchor,
      binding: { type: "mechanismSlot", slotId: pullTabSlots.cardText.id },
      placement: cardTextPlacement(),
      style: { fontSize: 22 },
    });
  });

  it("collects polaroid text slots", () => {
    const items = collectPageTextEditorItems(createPolaroidPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:photoCaption")
    ).toMatchObject({
      group: "机关文字",
      label: "照片短句",
      required: true,
      value: "这一刻先别褪色",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:dateLabel")
    ).toMatchObject({
      group: "机关文字",
      label: "日期标签",
      required: false,
      value: "2026 夏天",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:backNote")
    ).toMatchObject({
      group: "机关文字",
      label: "背面隐藏话",
      required: false,
      value: "以后翻到这张，记得我们真的一起亮过。",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:shutterHint")
    ).toMatchObject({
      group: "机关文字",
      label: "快门提示",
      required: false,
      value: "按下快门",
    });
  });

  it("collects open window text slots", () => {
    const items = collectPageTextEditorItems(createOpenWindowPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:windowTitle")
    ).toMatchObject({
      group: "机关文字",
      label: "窗上标题",
      required: false,
      value: "打开心墙",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:leftDoorText")
    ).toMatchObject({
      group: "机关文字",
      label: "左窗扇文字",
      required: false,
      value: "想你",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:rightDoorText")
    ).toMatchObject({
      group: "机关文字",
      label: "右窗扇文字",
      required: false,
      value: "会亮",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:insideNote")
    ).toMatchObject({
      group: "机关文字",
      label: "窗内短句",
      required: false,
      value: "你会看到，我们还是亮着的。",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:openHint")
    ).toMatchObject({
      group: "机关文字",
      label: "开窗提示",
      required: false,
      value: "点一下开窗",
    });
  });

  it("collects pocket text slots", () => {
    const items = collectPageTextEditorItems(createPocketPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:pocketLabel")
    ).toMatchObject({
      group: "机关文字",
      label: "口袋标签",
      required: false,
      value: "这一袋夏天",
    });
    expect(items.some((item) => item.key === "mechanismSlot:cardNotes")).toBe(
      false
    );
    expect(
      items.find((item) => item.key === "mechanismSlot:pocketHint")
    ).toMatchObject({
      group: "机关文字",
      label: "抽卡提示",
      required: false,
      value: "翻一张看看",
    });
  });

  it("collects accordion text slots", () => {
    const items = collectPageTextEditorItems(createAccordionPage());

    expect(items.some((item) => item.key === "mechanismSlot:foldCaptions")).toBe(
      false
    );
    expect(
      items.find((item) => item.key === "mechanismSlot:closingNote")
    ).toMatchObject({
      group: "机关文字",
      label: "最后一折隐藏话",
      required: false,
      value: "原来这一段一直都在。",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:pullHint")
    ).toMatchObject({
      group: "机关文字",
      label: "展开提示",
      required: false,
      value: "拉开这一段",
    });
  });

  it("saves mechanism slot text", () => {
    const page = createOpenWindowPage();
    const nextPage = updatePageTextValue(
      page,
      { type: "mechanismSlot", slotId: "windowTitle" },
      "新的窗上标题",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.content.windowTitle).toEqual({
      type: "text",
      field: {
        confirmedByUser: true,
        origin: "user",
        value: "新的窗上标题",
      },
    });
    expect(nextPage.layout).toBe(page.layout);
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
  });

  it("saves core typography style on the text layout node", () => {
    const page = createOpenWindowPage();
    const nextPage = updatePageTextStyle(
      page,
      { type: "mechanismSlot", slotId: "windowTitle" },
      {
        color: "#2459bc",
        fontFamily: "kaiti",
        fontSize: 26,
        fontWeight: 600,
        lineHeight: 1.45,
        textAlign: "left",
      },
      "2026-05-17T00:00:01.000Z"
    );
    const textNode = nextPage.layout?.textNodes?.find(
      (node) =>
        node.binding.type === "mechanismSlot" &&
        node.binding.slotId === "windowTitle"
    );

    expect(textNode).toMatchObject({
      binding: { type: "mechanismSlot", slotId: "windowTitle" },
      style: {
        color: "#2459bc",
        fontFamily: "kaiti",
        fontSize: 26,
        fontWeight: 600,
        lineHeight: 1.45,
        textAlign: "left",
      },
    });
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
  });

  it("normalizes unsafe text style values before saving", () => {
    const page = createOpenWindowPage();
    const nextPage = updatePageTextStyle(
      page,
      { type: "mechanismSlot", slotId: "windowTitle" },
      {
        color: "blue",
        fontSize: 300,
        fontWeight: 900,
        lineHeight: 4,
        textAlign: "middle",
      } as never,
      "2026-05-17T00:00:01.000Z"
    );
    const textNode = nextPage.layout?.textNodes?.find(
      (node) =>
        node.binding.type === "mechanismSlot" &&
        node.binding.slotId === "windowTitle"
    );

    expect(textNode?.style).toEqual({
      fontSize: 96,
      lineHeight: 2.4,
    });
  });

  it("saves text expression on the text layout node", () => {
    const page = createOpenWindowPage();
    const nextPage = updatePageTextExpression(
      page,
      { type: "mechanismSlot", slotId: "windowTitle" },
      {
        emphasis: [
          { text: "明面", treatment: "warm-marker" },
          { occurrence: 2, text: "短句", treatment: "hero-underline" },
        ],
        preset: "quiet-confession",
      },
      "2026-05-17T00:00:01.000Z"
    );
    const textNode = nextPage.layout?.textNodes?.find(
      (node) =>
        node.binding.type === "mechanismSlot" &&
        node.binding.slotId === "windowTitle"
    );

    expect(textNode).toMatchObject({
      expression: {
        emphasis: [
          { text: "明面", treatment: "warm-marker" },
          { occurrence: 2, text: "短句", treatment: "hero-underline" },
        ],
        preset: "quiet-confession",
      },
    });
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
  });

  it("reads emotion static default typography as the editor style", () => {
    const items = collectPageTextEditorItems(createEmotionStaticPage());
    const headline = items.find((item) => item.key === "mechanismSlot:headline");
    const body = items.find((item) => item.key === "mechanismSlot:body");

    expect(headline?.style).toMatchObject({
      color: "#2f251d",
      fontFamily: "xiaolai",
      fontSize: 34,
      lineHeight: 1.28,
      textAlign: "center",
    });
    expect(body?.style).toMatchObject({
      color: "#3d3026",
      fontSize: 28,
      lineHeight: 1.52,
      textAlign: "left",
    });
  });

  it("merges saved emotion static color with default typography in the editor", () => {
    const page = createEmotionStaticPage({
      textNodes: [
        {
          id: "text-mechanismSlot-headline",
          binding: { type: "mechanismSlot", slotId: "headline" },
          placement: getEmotionStaticTextPlacement("letter", "headline"),
          style: { color: "#2459bc" },
        },
      ],
    });
    const headline = collectPageTextEditorItems(page).find(
      (item) => item.key === "mechanismSlot:headline"
    );

    expect(headline?.style).toMatchObject({
      color: "#2459bc",
      fontFamily: "xiaolai",
      fontSize: 34,
      lineHeight: 1.28,
      textAlign: "center",
    });
  });

  it("commits expression changes without clearing saved static typography", () => {
    const page = createEmotionStaticPage({
      textNodes: [
        {
          id: "text-mechanismSlot-headline",
          binding: { type: "mechanismSlot", slotId: "headline" },
          placement: getEmotionStaticTextPlacement("letter", "headline"),
          style: { color: "#2459bc" },
        },
      ],
    });
    const headline = collectPageTextEditorItems(page).find(
      (item) => item.key === "mechanismSlot:headline"
    );

    expect(headline).toBeDefined();

    const nextPage = commitPageTextEditorDraft(
      page,
      { type: "mechanismSlot", slotId: "headline" },
      {
        canEditExpression: true,
        expression: {
          emphasis: [{ text: "生日快乐", treatment: "warm-marker" }],
        },
        fallbackPlacement:
          headline?.placement ?? getEmotionStaticTextPlacement("letter", "headline"),
        style: headline?.style ?? {},
        value: headline?.value ?? "",
      },
      "2026-05-17T00:00:01.000Z"
    );
    const textNode = nextPage.layout?.textNodes?.find(
      (node) =>
        node.binding.type === "mechanismSlot" && node.binding.slotId === "headline"
    );

    expect(textNode?.style).toEqual({ color: "#2459bc" });
    expect(textNode?.expression).toEqual({
      emphasis: [{ text: "生日快乐", treatment: "warm-marker" }],
    });
  });

  it("normalizes empty text expression values before saving", () => {
    const page = createOpenWindowPage();
    const nextPage = updatePageTextExpression(
      page,
      { type: "mechanismSlot", slotId: "windowTitle" },
      {
        emphasis: [{ text: " ", treatment: "warm-marker" }],
        preset: "unknown",
      } as never,
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.layout?.textNodes?.[0]?.expression).toBeUndefined();
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
  });

  it("creates an optional mechanism text slot when saving", () => {
    const page = createPullTabPage();
    const nextPage = updatePageTextValue(
      page,
      { type: "mechanismSlot", slotId: pullTabSlots.hint.id },
      "拖出票根",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.content[pullTabSlots.hint.id]).toEqual({
      type: "text",
      field: {
        confirmedByUser: true,
        origin: "user",
        value: "拖出票根",
      },
    });
    expect(nextPage.layout).toBe(page.layout);
  });
});

function createEmotionStaticPage(layout?: Page["layout"]): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-emotion-static",
    order: 0,
    title: { value: "生日信", origin: "ai", confirmedByUser: false },
    chapter: { value: "生日", origin: "ai", confirmedByUser: false },
    story: { value: "今天想认真写一句话。", origin: "ai", confirmedByUser: false },
    ...(layout ? { layout } : {}),
    mechanism: {
      id: "mechanism-emotion-static",
      templateId: "emotion-static-letter",
      variantId: "default",
      content: {
        body: {
          type: "text",
          field: {
            value: "今天不想只说祝你快乐。\n我很庆幸，这个世界有你。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        headline: {
          type: "text",
          field: {
            value: "宝子，生日快乐。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        tinyNote: {
          type: "text",
          field: {
            value: "写给我最爱的人",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function cardTextPlacement() {
  const item = getMechanismTemplate(pullTabTemplateId)?.surface?.items.find(
    (candidate) =>
      "binding" in candidate &&
      candidate.binding.type === "mechanismSlot" &&
      candidate.binding.slotId === pullTabSlots.cardText.id
  );

  if (!item) {
    throw new Error("Missing pull-card text surface item.");
  }

  return item.placement;
}

function createPullTabPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-pull-tab",
    order: 0,
    title: { value: "标题", origin: "ai", confirmedByUser: false },
    chapter: { value: "章节", origin: "ai", confirmedByUser: false },
    story: { value: "故事", origin: "ai", confirmedByUser: false },
    mechanism: {
      id: "mechanism-pull-tab",
      templateId: pullTabTemplateId,
      variantId: "default",
      content: {},
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createPolaroidPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-polaroid",
    order: 0,
    title: { value: "把今天洗出来", origin: "ai", confirmedByUser: false },
    chapter: { value: "毕业快照", origin: "ai", confirmedByUser: false },
    story: {
      value: "按下快门洗出毕业前的一张照片",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-polaroid",
      templateId: "polaroid",
      variantId: "default",
content: {
        photoAsset: {
          type: "asset",
          asset: { ref: { source: "project", assetId: "asset-polaroid-photo" } },
        },
        photoCaption: {
          type: "text",
          field: {
            value: "这一刻先别褪色",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        dateLabel: {
          type: "text",
          field: {
            value: "2026 夏天",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        backNote: {
          type: "text",
          field: {
            value: "以后翻到这张，记得我们真的一起亮过。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        shutterHint: {
          type: "text",
          field: {
            value: "按下快门",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createOpenWindowPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-open-window",
    order: 0,
    title: { value: "打开窗你会看到", origin: "ai", confirmedByUser: false },
    chapter: { value: "最后一次开窗", origin: "ai", confirmedByUser: false },
    story: {
      value: "打开窗以后，看见我们一起亮过。",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-open-window",
      templateId: "open-window",
      variantId: "default",
content: {
        insideNote: {
          type: "text",
          field: {
            value: "你会看到，我们还是亮着的。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        leftDoorText: {
          type: "text",
          field: {
            value: "想你",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        openHint: {
          type: "text",
          field: {
            value: "点一下开窗",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        rightDoorText: {
          type: "text",
          field: {
            value: "会亮",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        windowImage: {
          type: "asset",
          asset: { ref: { source: "project", assetId: "asset-window-photo" } },
        },
        windowTitle: {
          type: "text",
          field: {
            value: "打开心墙",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createPocketPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-pocket",
    order: 0,
    title: { value: "把碎片收好", origin: "ai", confirmedByUser: false },
    chapter: { value: "夏天口袋", origin: "ai", confirmedByUser: false },
    story: {
      value: "把照片、截图和票根收进口袋里",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-pocket",
      templateId: "pocket",
      variantId: "default",
      content: {
        pocketHint: {
          type: "text",
          field: {
            value: "翻一张看看",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        pocketLabel: {
          type: "text",
          field: {
            value: "这一袋夏天",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        pocketItems: {
          type: "assetCollection",
          items: [
            {
              asset: { ref: { source: "project" as const, assetId: "asset-photo" } },
              fields: {
                cardNote: {
                  value: "第一张是操场边缘。",
                  origin: "ai",
                  confirmedByUser: false,
                },
              },
              id: "item-asset-photo",
            },
            {
              asset: { ref: { source: "project" as const, assetId: "asset-ticket" } },
              fields: {
                cardNote: {
                  value: "第二张藏着那张票根。",
                  origin: "ai",
                  confirmedByUser: false,
                },
              },
              id: "item-asset-ticket",
            },
          ],
        },
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createAccordionPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-accordion",
    order: 0,
    title: { value: "把这一天展开", origin: "ai", confirmedByUser: false },
    chapter: { value: "一段路", origin: "ai", confirmedByUser: false },
    story: {
      value: "用五折风琴页展开连续记忆",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-accordion",
      templateId: "accordion",
      variantId: "default",
      content: {
        accordionItems: {
          type: "assetCollection",
          items: [
            {
              asset: { ref: { source: "project" as const, assetId: "asset-photo" } },
              fields: {
                foldCaption: {
                  value: "出发",
                  origin: "ai",
                  confirmedByUser: false,
                },
              },
              id: "item-asset-photo",
            },
            {
              asset: { ref: { source: "project" as const, assetId: "asset-ticket" } },
              fields: {
                foldCaption: {
                  value: "路上",
                  origin: "ai",
                  confirmedByUser: false,
                },
              },
              id: "item-asset-ticket",
            },
          ],
        },
        closingNote: {
          type: "text",
          field: {
            value: "原来这一段一直都在。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        pullHint: {
          type: "text",
          field: {
            value: "拉开这一段",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}
