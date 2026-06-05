import { describe, expect, it } from "vitest";
import {
  collectPageTextEditorItems,
  commitPageTextEditorDraft,
  updatePageTextExpression,
  updatePageTextStyle,
  updatePageTextValue,
} from "../src/renderer/components/workbench/page-text-editor-data";
import type { Page } from "../src/shared/types";

describe("page text editor data helpers", () => {
  it("collects editable mechanism text slots without page metadata fields", () => {
    const items = collectPageTextEditorItems(createLightRevealPage());

    expect(items.map((item) => item.key)).not.toContain("pageField:title");
    expect(items.map((item) => item.key)).not.toContain("pageField:story");
    expect(items.map((item) => item.key)).not.toContain("pageField:caption");
    expect(
      items.find((item) => item.key === "mechanismSlot:darkLayerText")
    ).toMatchObject({
      group: "机关文字",
      label: "明面短句",
      required: true,
      value: "明面短句",
    });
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

  it("collects film projector text slots", () => {
    const items = collectPageTextEditorItems(createFilmProjectorPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:filmLines")
    ).toMatchObject({
      group: "机关文字",
      label: "胶片短句",
      required: true,
      value: "那天风很轻。\n光落在你肩上。",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:playHint")
    ).toMatchObject({
      group: "机关文字",
      label: "播放提示",
      required: false,
      value: "按下播放键",
    });
  });

  it("collects the pull-tab ticket text slot", () => {
    const items = collectPageTextEditorItems(createPullTabPage());

    expect(
      items.find(
        (item) =>
          item.key ===
          "mechanismSlot:pullCardText@mechanismPart:pull-tab-card::"
      )
    ).toMatchObject({
      group: "机关文字",
      label: "票根竖排文字",
      placement: {
        height: 154,
        rotation: -1,
        width: 118,
        x: 58,
        y: 130,
        zIndex: 42,
      },
      required: false,
      target: {
        anchor: { type: "mechanismPart", partId: "pull-tab-card" },
        binding: { type: "mechanismSlot", slotId: "pullCardText" },
      },
      value: "",
    });
  });

  it("saves pull-tab surface text style on the card-local text node", () => {
    const page = createPullTabPage();
    const item = collectPageTextEditorItems(page).find(
      (candidate) =>
        candidate.key ===
        "mechanismSlot:pullCardText@mechanismPart:pull-tab-card::"
    );

    expect(item).toBeDefined();

    const nextPage = updatePageTextStyle(
      page,
      item?.target ?? { type: "mechanismSlot", slotId: "pullCardText" },
      { fontSize: 22 },
      "2026-05-17T00:00:01.000Z",
      item?.placement
    );
    const textNode = nextPage.layout?.textNodes?.[0];

    expect(textNode).toMatchObject({
      anchor: { type: "mechanismPart", partId: "pull-tab-card" },
      binding: { type: "mechanismSlot", slotId: "pullCardText" },
      placement: {
        height: 154,
        rotation: -1,
        width: 118,
        x: 58,
        y: 130,
        zIndex: 42,
      },
      style: { fontSize: 22 },
    });
  });

  it("collects fortune draw text slots", () => {
    const items = collectPageTextEditorItems(createFortuneDrawPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:fortuneText")
    ).toMatchObject({
      group: "机关文字",
      label: "签文",
      required: true,
      value: "上上签一切都顺顺顺",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:drawHint")
    ).toMatchObject({
      group: "机关文字",
      label: "抽签提示",
      required: false,
      value: "抽一支看看",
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

  it("collects retro gachapon text slots", () => {
    const items = collectPageTextEditorItems(createRetroGachaponPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:capsuleText")
    ).toMatchObject({
      group: "机关文字",
      label: "胶囊纸条",
      required: true,
      value: "你今天也被认真喜欢着。",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:machineLabel")
    ).toMatchObject({
      group: "机关文字",
      label: "机器标签",
      required: false,
      value: "今日扭蛋",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:pullHint")
    ).toMatchObject({
      group: "机关文字",
      label: "拉杆提示",
      required: false,
      value: "拉下拉杆",
    });
  });

  it("collects scratch card text slots", () => {
    const items = collectPageTextEditorItems(createScratchCardPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:hiddenText")
    ).toMatchObject({
      group: "机关文字",
      label: "隐藏短句",
      required: true,
      value: "你拥有一整天的偏爱。",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:dateLabel")
    ).toMatchObject({
      group: "机关文字",
      label: "日期标签",
      required: false,
      value: "2026.05.20",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:prizeText")
    ).toMatchObject({
      group: "机关文字",
      label: "奖品文案",
      required: false,
      value: "奖励：一个拥抱",
    });
  });

  it("collects lucky wheel text slots", () => {
    const items = collectPageTextEditorItems(createLuckyWheelPage());

    expect(
      items.find((item) => item.key === "mechanismSlot:wheelOptions")
    ).toMatchObject({
      group: "机关文字",
      label: "转盘选项",
      required: true,
      value: "拥抱券\n奶茶券\n散步券\n电影夜",
    });
    expect(
      items.find((item) => item.key === "mechanismSlot:resultText")
    ).toMatchObject({
      group: "机关文字",
      label: "中奖纸条",
      required: true,
      value: "中奖：今晚一起散步。",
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
    expect(
      items.find((item) => item.key === "mechanismSlot:cardNote")
    ).toMatchObject({
      group: "机关文字",
      label: "抽出卡片文字",
      required: false,
      value: "每一张都是当时没有说完的事。",
    });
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

    expect(
      items.find((item) => item.key === "mechanismSlot:foldCaptions")
    ).toMatchObject({
      group: "机关文字",
      label: "每折短句",
      required: false,
      value: "出发｜路上｜傍晚｜回头｜后来",
    });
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

  it("collects piano text slots without exposing song settings", () => {
    const items = collectPageTextEditorItems(createPianoPage());

    expect(items.map((item) => item.key)).toContain("mechanismSlot:songTitle");
    expect(items.map((item) => item.key)).toContain("mechanismSlot:playHint");
    expect(items.map((item) => item.key)).not.toContain("mechanismSlot:songId");
    expect(
      items.find((item) => item.key === "mechanismSlot:songTitle")
    ).toMatchObject({
      group: "机关文字",
      label: "曲名",
      required: false,
      value: "两只老虎",
    });
  });

  it("saves mechanism slot text", () => {
    const page = createLightRevealPage();
    const nextPage = updatePageTextValue(
      page,
      { type: "mechanismSlot", slotId: "darkLayerText" },
      "新的明面短句",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.content.darkLayerText).toEqual({
      type: "text",
      field: {
        confirmedByUser: true,
        origin: "user",
        sourceIds: ["asset-1"],
        value: "新的明面短句",
      },
    });
    expect(nextPage.layout).toBe(page.layout);
    expect(nextPage.updatedAt).toBe("2026-05-17T00:00:01.000Z");
  });

  it("saves core typography style on the text layout node", () => {
    const page = createLightRevealPage();
    const nextPage = updatePageTextStyle(
      page,
      { type: "mechanismSlot", slotId: "darkLayerText" },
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
        node.binding.slotId === "darkLayerText"
    );

    expect(textNode).toMatchObject({
      binding: { type: "mechanismSlot", slotId: "darkLayerText" },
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
    const page = createLightRevealPage();
    const nextPage = updatePageTextStyle(
      page,
      { type: "mechanismSlot", slotId: "darkLayerText" },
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
        node.binding.slotId === "darkLayerText"
    );

    expect(textNode?.style).toEqual({
      fontSize: 96,
      lineHeight: 2.4,
    });
  });

  it("saves text expression on the text layout node", () => {
    const page = createLightRevealPage();
    const nextPage = updatePageTextExpression(
      page,
      { type: "mechanismSlot", slotId: "darkLayerText" },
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
        node.binding.slotId === "darkLayerText"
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
          placement: {
            height: 86,
            rotation: 0,
            width: 460,
            x: 130,
            y: 248,
            zIndex: 55,
          },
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
          placement: {
            height: 86,
            rotation: 0,
            width: 460,
            x: 130,
            y: 248,
            zIndex: 55,
          },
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
        fallbackPlacement: headline?.placement ?? {
          height: 86,
          rotation: 0,
          width: 460,
          x: 130,
          y: 248,
          zIndex: 55,
        },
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
    const page = createLightRevealPage();
    const nextPage = updatePageTextExpression(
      page,
      { type: "mechanismSlot", slotId: "darkLayerText" },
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
    const page = createLightRevealPage();
    const nextPage = updatePageTextValue(
      page,
      { type: "mechanismSlot", slotId: "revealHint" },
      "拖动光片",
      "2026-05-17T00:00:01.000Z"
    );

    expect(nextPage.mechanism.content.revealHint).toEqual({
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
    layout: {
      textNodes: [
        {
          id: "text-mechanismSlot-darkLayerText",
          binding: { type: "mechanismSlot", slotId: "darkLayerText" },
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
      skin: { id: "default" },
content: {
        darkLayerText: {
          type: "text",
          field: {
            value: "明面短句",
            origin: "ai",
            confirmedByUser: false,
            sourceIds: ["asset-1"],
          },
        },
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
    createdAt: now,
    updatedAt: now,
  };
}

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
      templateId: "emotion-static",
      skin: { id: "default" },
      settings: { emotionStaticVariant: "letter" },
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

function createFilmProjectorPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-film-projector",
    order: 0,
    title: { value: "旧电影", origin: "ai", confirmedByUser: false },
    chapter: { value: "放映室", origin: "ai", confirmedByUser: false },
    story: { value: "点击播放键，把照片投到幕布上。", origin: "ai", confirmedByUser: false },
    mechanism: {
      id: "mechanism-film-projector",
      templateId: "film-projector",
      skin: { id: "default" },
content: {
        filmLines: {
          type: "text",
          field: {
            value: "那天风很轻。\n光落在你肩上。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        playHint: {
          type: "text",
          field: {
            value: "按下播放键",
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
      templateId: "pull-tab",
      skin: { id: "default" },
content: {},
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createFortuneDrawPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-fortune-draw",
    order: 0,
    title: { value: "标题", origin: "ai", confirmedByUser: false },
    chapter: { value: "章节", origin: "ai", confirmedByUser: false },
    story: { value: "故事", origin: "ai", confirmedByUser: false },
    mechanism: {
      id: "mechanism-fortune-draw",
      templateId: "fortune-draw",
      skin: { id: "default" },
content: {
        drawHint: {
          type: "text",
          field: {
            value: "抽一支看看",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        fortuneText: {
          type: "text",
          field: {
            value: "上上签一切都顺顺顺",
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
      skin: { id: "default" },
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

function createRetroGachaponPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-retro-gachapon",
    order: 0,
    title: { value: "抽到今天的小惊喜", origin: "ai", confirmedByUser: false },
    chapter: { value: "扭蛋时间", origin: "ai", confirmedByUser: false },
    story: {
      value: "拉下拉杆，让胶囊掉出一句小纸条。",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-retro-gachapon",
      templateId: "retro-gachapon",
      skin: { id: "default" },
content: {
        capsuleText: {
          type: "text",
          field: {
            value: "你今天也被认真喜欢着。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        machineLabel: {
          type: "text",
          field: {
            value: "今日扭蛋",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        pullHint: {
          type: "text",
          field: {
            value: "拉下拉杆",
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

function createScratchCardPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-scratch-card",
    order: 0,
    title: { value: "刮开今天的奖励", origin: "ai", confirmedByUser: false },
    chapter: { value: "幸运刮刮卡", origin: "ai", confirmedByUser: false },
    story: {
      value: "拖动刮开银色涂层，看看藏着什么。",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-scratch-card",
      templateId: "scratch-card",
      skin: { id: "default" },
      content: {
        scratchTitle: {
          type: "text",
          field: {
            value: "今日兑奖",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        scratchHint: {
          type: "text",
          field: {
            value: "刮开这里",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        hiddenText: {
          type: "text",
          field: {
            value: "你拥有一整天的偏爱。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        dateLabel: {
          type: "text",
          field: {
            value: "2026.05.20",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        prizeText: {
          type: "text",
          field: {
            value: "奖励：一个拥抱",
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

function createLuckyWheelPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-lucky-wheel",
    order: 0,
    title: { value: "转到今天的幸运", origin: "ai", confirmedByUser: false },
    chapter: { value: "幸运转盘", origin: "ai", confirmedByUser: false },
    story: {
      value: "点击或拖动转盘，等指针停下。",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-lucky-wheel",
      templateId: "lucky-wheel",
      skin: { id: "default" },
      content: {
        wheelTitle: {
          type: "text",
          field: {
            value: "今日幸运盘",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        spinHint: {
          type: "text",
          field: {
            value: "转一下",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        wheelOptions: {
          type: "text",
          field: {
            value: "拥抱券\n奶茶券\n散步券\n电影夜",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        resultText: {
          type: "text",
          field: {
            value: "中奖：今晚一起散步。",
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
      skin: { id: "default" },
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
      skin: { id: "default" },
content: {
        cardNote: {
          type: "text",
          field: {
            value: "每一张都是当时没有说完的事。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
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
          type: "assetGroup",
          assets: ["asset-photo", "asset-ticket"].map((assetId) => ({ ref: { source: "project" as const, assetId } })),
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
      skin: { id: "default" },
content: {
        accordionItems: {
          type: "assetGroup",
          assets: ["asset-photo", "asset-ticket"].map((assetId) => ({ ref: { source: "project" as const, assetId } })),
        },
        closingNote: {
          type: "text",
          field: {
            value: "原来这一段一直都在。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        foldCaptions: {
          type: "text",
          field: {
            value: "出发｜路上｜傍晚｜回头｜后来",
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

function createPianoPage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-piano",
    order: 0,
    title: { value: "最后弹一遍", origin: "ai", confirmedByUser: false },
    chapter: { value: "下课铃前", origin: "ai", confirmedByUser: false },
    story: {
      value: "点开钢琴机关播放最后一首歌。",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-piano",
      settings: { songId: "two-tigers" },
      templateId: "piano",
      skin: { id: "default" },
content: {
        playHint: {
          type: "text",
          field: {
            value: "播放两只老虎",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        songTitle: {
          type: "text",
          field: {
            value: "两只老虎",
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
