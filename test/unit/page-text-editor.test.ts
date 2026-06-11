import { describe, expect, it } from "vitest";
import {
  collectPageTextEditorItems,
  commitPageTextEditorDraft,
  updatePageTextExpression,
  updatePageTextStyle,
  updatePageTextValue,
} from "@/components/workbench/page-text-editor-data";
import {
  defaultEmotionStaticTextStyle,
  getEmotionStaticTextPlacement,
} from "@shared/mechanisms/emotion-static";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import {
  pullTabParts,
  pullTabSlots,
  pullTabTemplateId,
} from "@shared/mechanisms/pull-tab";
import { pageDecorationAnchorKey } from "@shared/page-decoration-anchor";
import type { Page } from "@shared/types";
import { aiField, aiTextSlot, projectAssetSlot } from "../helpers/project-data";

const cardTextEditorKey = `mechanismSlot:${pullTabSlots.cardText.id}@${pageDecorationAnchorKey(
  pullTabParts.card.anchor
)}`;
const createdAt = "2026-05-17T00:00:00.000Z";
const updatedAt = "2026-05-17T00:00:01.000Z";

describe("page text editor data helpers", () => {
  it("collects the pull-tab ticket text slot", () => {
    const items = collectPageTextEditorItems(createPullTabPage());

    expect(
      items.find((item) => item.key === cardTextEditorKey)
    ).toMatchObject({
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

    if (!item) {
      throw new Error("Missing pull-tab card text editor item.");
    }

    const nextPage = updatePageTextStyle(
      page,
      item.target,
      { fontSize: 22 },
      updatedAt,
      item.placement
    );
    const textNode = nextPage.layout?.textNodes?.[0];

    expect(textNode).toMatchObject({
      anchor: pullTabParts.card.anchor,
      binding: { type: "mechanismSlot", slotId: pullTabSlots.cardText.id },
      placement: cardTextPlacement(),
      style: { fontSize: 22 },
    });
  });

  it("collects editable mechanism text slots without collection item fields", () => {
    expectCollectedMechanismText("polaroid", createPolaroidPage(), {
      photoCaption: { required: true, value: "这一刻先别褪色" },
      dateLabel: { required: false, value: "2026 夏天" },
      backNote: {
        required: false,
        value: "以后翻到这张，记得我们真的一起亮过。",
      },
      shutterHint: { required: false, value: "按下快门" },
    });
    expectCollectedMechanismText("open-window", createOpenWindowPage(), {
      windowTitle: { required: false, value: "打开心墙" },
      leftDoorText: { required: false, value: "想你" },
      rightDoorText: { required: false, value: "会亮" },
      insideNote: { required: false, value: "你会看到，我们还是亮着的。" },
      openHint: { required: false, value: "点一下开窗" },
    });
    expectCollectedMechanismText(
      "pocket",
      createPocketPage(),
      {
        pocketLabel: { required: false, value: "这一袋夏天" },
        pocketHint: { required: false, value: "翻一张看看" },
      },
      ["cardNotes"]
    );
    expectCollectedMechanismText(
      "accordion",
      createAccordionPage(),
      {
        closingNote: { required: false, value: "原来这一段一直都在。" },
        pullHint: { required: false, value: "拉开这一段" },
      },
      ["foldCaptions"]
    );
  });

  it("saves mechanism slot text", () => {
    const page = createOpenWindowPage();
    const nextPage = updatePageTextValue(
      page,
      { type: "mechanismSlot", slotId: "windowTitle" },
      "新的窗上标题",
      updatedAt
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
    expect(nextPage.updatedAt).toBe(updatedAt);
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
      updatedAt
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
    expect(nextPage.updatedAt).toBe(updatedAt);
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
      updatedAt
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
      updatedAt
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
    expect(nextPage.updatedAt).toBe(updatedAt);
  });

  it("reads emotion static default typography as the editor style", () => {
    const page = createEmotionStaticPage();
    const items = collectPageTextEditorItems(page);
    const headline = items.find((item) => item.key === "mechanismSlot:headline");
    const body = items.find((item) => item.key === "mechanismSlot:body");
    const headlineBinding = {
      type: "mechanismSlot" as const,
      slotId: "headline",
    };
    const bodyBinding = {
      type: "mechanismSlot" as const,
      slotId: "body",
    };

    expect(headline?.style).toEqual(
      defaultEmotionStaticTextStyle(page, headlineBinding)
    );
    expect(body?.style).toEqual(defaultEmotionStaticTextStyle(page, bodyBinding));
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
    const headlineBinding = {
      type: "mechanismSlot" as const,
      slotId: "headline",
    };

    expect(headline?.style).toEqual({
      ...defaultEmotionStaticTextStyle(page, headlineBinding),
      color: "#2459bc",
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

    if (!headline) {
      throw new Error("Missing emotion static headline editor item.");
    }

    const nextPage = commitPageTextEditorDraft(
      page,
      { type: "mechanismSlot", slotId: "headline" },
      {
        canEditExpression: true,
        expression: {
          emphasis: [{ text: "生日快乐", treatment: "warm-marker" }],
        },
        fallbackPlacement: headline.placement,
        style: headline.style,
        value: headline.value,
      },
      updatedAt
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
      updatedAt
    );

    expect(nextPage.layout?.textNodes?.[0]?.expression).toBeUndefined();
    expect(nextPage.updatedAt).toBe(updatedAt);
  });

  it("creates an optional mechanism text slot when saving", () => {
    const page = createPullTabPage();
    const nextPage = updatePageTextValue(
      page,
      { type: "mechanismSlot", slotId: pullTabSlots.hint.id },
      "拖出票根",
      updatedAt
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

function expectCollectedMechanismText(
  label: string,
  page: Page,
  expectedSlots: Record<string, { required: boolean; value: string }>,
  absentSlots: string[] = []
) {
  const items = new Map(
    collectPageTextEditorItems(page).map((item) => [item.key, item])
  );

  for (const [slotId, expected] of Object.entries(expectedSlots)) {
    const key = mechanismSlotKey(slotId);
    expect(items.get(key), `${label}:${key}`).toMatchObject(expected);
  }

  for (const slotId of absentSlots) {
    const key = mechanismSlotKey(slotId);
    expect(items.has(key), `${label}:${key}`).toBe(false);
  }
}

function mechanismSlotKey(slotId: string) {
  return `mechanismSlot:${slotId}`;
}

function createEmotionStaticPage(layout?: Page["layout"]): Page {
  return {
    id: "page-emotion-static",
    order: 0,
    title: aiField("生日信"),
    chapter: aiField("生日"),
    story: aiField("今天想认真写一句话。"),
    ...(layout ? { layout } : {}),
    mechanism: {
      id: "mechanism-emotion-static",
      templateId: "emotion-static-letter",
      variantId: "default",
      content: {
        body: aiTextSlot("今天不想只说祝你快乐。\n我很庆幸，这个世界有你。"),
        headline: aiTextSlot("宝子，生日快乐。"),
        tinyNote: aiTextSlot("写给我最爱的人"),
      },
    },
    createdAt,
    updatedAt: createdAt,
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
  return {
    id: "page-pull-tab",
    order: 0,
    title: aiField("标题"),
    chapter: aiField("章节"),
    story: aiField("故事"),
    mechanism: {
      id: "mechanism-pull-tab",
      templateId: pullTabTemplateId,
      variantId: "default",
      content: {},
    },
    createdAt,
    updatedAt: createdAt,
  };
}

function createPolaroidPage(): Page {
  return {
    id: "page-polaroid",
    order: 0,
    title: aiField("把今天洗出来"),
    chapter: aiField("毕业快照"),
    story: aiField("按下快门洗出毕业前的一张照片"),
    mechanism: {
      id: "mechanism-polaroid",
      templateId: "polaroid",
      variantId: "default",
      content: {
        photoAsset: projectAssetSlot("asset-polaroid-photo"),
        photoCaption: aiTextSlot("这一刻先别褪色"),
        dateLabel: aiTextSlot("2026 夏天"),
        backNote: aiTextSlot("以后翻到这张，记得我们真的一起亮过。"),
        shutterHint: aiTextSlot("按下快门"),
      },
    },
    createdAt,
    updatedAt: createdAt,
  };
}

function createOpenWindowPage(): Page {
  return {
    id: "page-open-window",
    order: 0,
    title: aiField("打开窗你会看到"),
    chapter: aiField("最后一次开窗"),
    story: aiField("打开窗以后，看见我们一起亮过。"),
    mechanism: {
      id: "mechanism-open-window",
      templateId: "open-window",
      variantId: "default",
      content: {
        insideNote: aiTextSlot("你会看到，我们还是亮着的。"),
        leftDoorText: aiTextSlot("想你"),
        openHint: aiTextSlot("点一下开窗"),
        rightDoorText: aiTextSlot("会亮"),
        windowImage: projectAssetSlot("asset-window-photo"),
        windowTitle: aiTextSlot("打开心墙"),
      },
    },
    createdAt,
    updatedAt: createdAt,
  };
}

function createPocketPage(): Page {
  return {
    id: "page-pocket",
    order: 0,
    title: aiField("把碎片收好"),
    chapter: aiField("夏天口袋"),
    story: aiField("把照片、截图和票根收进口袋里"),
    mechanism: {
      id: "mechanism-pocket",
      templateId: "pocket",
      variantId: "default",
      content: {
        pocketHint: aiTextSlot("翻一张看看"),
        pocketLabel: aiTextSlot("这一袋夏天"),
        pocketItems: {
          type: "assetCollection",
          items: [
            {
              asset: projectAssetSlot("asset-photo").asset,
              fields: {
                cardNote: aiField("第一张是操场边缘。"),
              },
              id: "item-asset-photo",
            },
            {
              asset: projectAssetSlot("asset-ticket").asset,
              fields: {
                cardNote: aiField("第二张藏着那张票根。"),
              },
              id: "item-asset-ticket",
            },
          ],
        },
      },
    },
    createdAt,
    updatedAt: createdAt,
  };
}

function createAccordionPage(): Page {
  return {
    id: "page-accordion",
    order: 0,
    title: aiField("把这一天展开"),
    chapter: aiField("一段路"),
    story: aiField("用五折风琴页展开连续记忆"),
    mechanism: {
      id: "mechanism-accordion",
      templateId: "accordion",
      variantId: "default",
      content: {
        accordionItems: {
          type: "assetCollection",
          items: [
            {
              asset: projectAssetSlot("asset-photo").asset,
              fields: {
                foldCaption: aiField("出发"),
              },
              id: "item-asset-photo",
            },
            {
              asset: projectAssetSlot("asset-ticket").asset,
              fields: {
                foldCaption: aiField("路上"),
              },
              id: "item-asset-ticket",
            },
          ],
        },
        closingNote: aiTextSlot("原来这一段一直都在。"),
        pullHint: aiTextSlot("拉开这一段"),
      },
    },
    createdAt,
    updatedAt: createdAt,
  };
}
