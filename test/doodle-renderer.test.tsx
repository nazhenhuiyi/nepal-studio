import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MechanismPreview } from "../src/renderer/components/mechanisms/MechanismPreview";
import type { Asset, Page } from "../src/shared/types";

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
    const captionStart = html.indexOf('data-text-binding="pageField:caption"');

    expect(captionStart).toBeGreaterThan(-1);
    expect(html.slice(captionStart, captionStart + 300)).toContain("可见短句");
    expect(html.slice(captionStart, captionStart + 300)).not.toContain("opacity-0");
  });

  it("uses saved page text layout for preview text", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPageWithTextLayout()} />
    );
    const titleStart = html.indexOf('data-text-binding="pageField:title"');

    expect(titleStart).toBeGreaterThan(-1);
    expect(html.slice(titleStart, titleStart + 300)).toContain("left:123px");
    expect(html.slice(titleStart, titleStart + 300)).toContain("top:234px");
    expect(html.slice(titleStart, titleStart + 300)).toContain("rotate(-3deg)");
  });

  it("renders saved page text font choices", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPageWithTextLayout()} />
    );
    const titleStart = html.indexOf('data-text-binding="pageField:title"');

    expect(titleStart).toBeGreaterThan(-1);
    expect(html.slice(titleStart, titleStart + 600)).toContain("font-size:30px");
    expect(html.slice(titleStart, titleStart + 600)).toContain("Kaiti SC");
  });

  it("renders default preview text without a tilt", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={{ ...createPageWithDoodle(), doodles: [] }} />
    );
    const titleStart = html.indexOf('data-text-binding="pageField:title"');

    expect(titleStart).toBeGreaterThan(-1);
    expect(html.slice(titleStart, titleStart + 300)).toContain("rotate(0deg)");
  });

  it("puts text and doodles in the same visual z-index range", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPageWithDoodle()} />
    );
    const titleStart = html.indexOf('data-text-binding="pageField:title"');
    const doodleStart = html.indexOf("left:96px");

    expect(titleStart).toBeGreaterThan(-1);
    expect(doodleStart).toBeGreaterThan(-1);
    expect(html.slice(titleStart, titleStart + 320)).toContain("z-index:124");
    expect(html.slice(doodleStart, doodleStart + 260)).toContain("z-index:101");
  });

  it("renders light reveal text layout inside the reveal text layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createLightRevealPageWithTextLayout()} />
    );
    const revealLayerStart = html.indexOf('data-text-layer="light-reveal"');
    const revealTextStart = html.indexOf('data-text-binding="mechanismSlot:revealText"');

    expect(revealLayerStart).toBeGreaterThan(-1);
    expect(revealTextStart).toBeGreaterThan(revealLayerStart);
    expect(html.slice(revealTextStart, revealTextStart + 320)).toContain("left:321px");
  });

  it("renders pull-tab card text vertically in the moving card layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPullTabPageWithCardText()} />
    );
    const cardLayerStart = html.indexOf('data-text-layer="pull-tab-card"');
    const cardTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:pullCardText"'
    );

    expect(cardLayerStart).toBeGreaterThan(-1);
    expect(cardTextStart).toBeGreaterThan(cardLayerStart);
    expect(html.slice(cardTextStart, cardTextStart + 420)).toContain(
      "writing-mode:vertical-rl"
    );
    expect(html).toContain("1234567890");
    expect(html).not.toContain("XYZ");
  });

  it("falls back to hidden note text for pull-tab card copy", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPullTabPageWithHiddenNote()} />
    );
    const cardLayerStart = html.indexOf('data-text-layer="pull-tab-card"');
    const cardTextStart = html.indexOf('data-text-binding="pageField:hiddenNote"');

    expect(cardLayerStart).toBeGreaterThan(-1);
    expect(cardTextStart).toBeGreaterThan(cardLayerStart);
    expect(html.slice(cardTextStart, cardTextStart + 420)).toContain(
      "writing-mode:vertical-rl"
    );
    expect(html).toContain(
      "所以我一直偷偷觉得，\n认识你是一件\n很幸运的事。"
    );
  });

  it("renders fortune draw stick text vertically in the moving stick layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createFortuneDrawPage()} />
    );
    const boxBackStart = html.indexOf('data-fortune-box-layer="back"');
    const stickLayerStart = html.indexOf('data-text-layer="fortune-draw-stick"');
    const fortuneTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:fortuneText"'
    );
    const boxFrontStart = html.indexOf('data-fortune-box-layer="front"');
    const boxLidStart = html.indexOf('data-fortune-box-layer="lid"');

    expect(boxBackStart).toBeGreaterThan(-1);
    expect(stickLayerStart).toBeGreaterThan(-1);
    expect(stickLayerStart).toBeGreaterThan(boxBackStart);
    expect(fortuneTextStart).toBeGreaterThan(stickLayerStart);
    expect(boxFrontStart).toBeGreaterThan(fortuneTextStart);
    expect(boxLidStart).toBeGreaterThan(boxFrontStart);
    expect(html.slice(fortuneTextStart, fortuneTextStart + 420)).toContain(
      "writing-mode:vertical-rl"
    );
    expect(html).toContain("上上签一切都顺顺顺");
    expect(html).toContain('data-text-layer="fortune-draw"');
  });

  it("renders polaroid front and back text layers", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPolaroidPage()} />
    );
    const frontLayerStart = html.indexOf('data-text-layer="polaroid-front"');
    const backLayerStart = html.indexOf('data-text-layer="polaroid-back"');
    const captionTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:photoCaption"'
    );
    const backTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:backNote"'
    );

    expect(frontLayerStart).toBeGreaterThan(-1);
    expect(backLayerStart).toBeGreaterThan(-1);
    expect(captionTextStart).toBeGreaterThan(frontLayerStart);
    expect(backTextStart).toBeGreaterThan(backLayerStart);
    expect(html).toContain("这一刻先别褪色");
    expect(html).toContain("以后翻到这张，记得我们真的一起亮过。");
    expect(html).toContain('data-text-layer="polaroid"');
  });

  it("stacks the polaroid slot lips, camera, and paper by visual z-index", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPolaroidPage()} />
    );
    const shadowCardStart = html.indexOf('data-polaroid-layer="camera-shadow-card"');
    const upperLipStart = html.indexOf('data-polaroid-layer="slot-upper-lip"');
    const cameraStart = html.indexOf('data-polaroid-layer="camera"');
    const paperStart = html.indexOf('data-polaroid-layer="paper"');
    const lowerLipStart = html.indexOf('data-polaroid-layer="slot-lower-lip"');
    const flashStart = html.indexOf('data-polaroid-layer="flash"');

    expect(shadowCardStart).toBeGreaterThan(-1);
    expect(upperLipStart).toBeGreaterThan(-1);
    expect(cameraStart).toBeGreaterThan(-1);
    expect(paperStart).toBeGreaterThan(-1);
    expect(lowerLipStart).toBeGreaterThan(-1);
    expect(flashStart).toBeGreaterThan(-1);
    expect(shadowCardStart).toBeLessThan(upperLipStart);
    expect(lowerLipStart).toBeLessThan(flashStart);
    expect(html).toContain(
      'class="pointer-events-none absolute z-10 select-none" data-polaroid-layer="camera-shadow-card"'
    );
    expect(html).toContain(
      'class="pointer-events-none absolute z-[75] select-none" data-polaroid-layer="slot-upper-lip"'
    );
    expect(html).toContain(
      'class="absolute z-[60] grid place-items-center border-0 bg-transparent p-0 outline-none" data-polaroid-layer="camera"'
    );
    expect(html).toContain(
      'class="absolute z-50 border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#2459bc]/45" data-polaroid-layer="paper"'
    );
    expect(html).toContain(
      'class="pointer-events-none absolute z-[40] select-none" data-polaroid-layer="slot-lower-lip"'
    );
    expect(html).toContain(
      'class="pointer-events-none absolute inset-0 z-[90] overflow-hidden" data-polaroid-layer="flash"'
    );
    expect(html).toContain('data-polaroid-layer="flash-bulb"');
    expect(html.slice(paperStart, paperStart + 520)).toContain("top:458px");
    expect(html.slice(upperLipStart, upperLipStart + 360)).toContain("height:382px");
    expect(html.slice(lowerLipStart, lowerLipStart + 360)).toContain("height:382px");
    expect(html).toContain('viewBox="0 0 460 382"');
  });

  it("renders open window doors, inside image, and editable text layers", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createOpenWindowAssets()}
        canvasMode="edit"
        page={createOpenWindowPage()}
      />
    );
    const imageStart = html.indexOf('data-open-window-layer="inside-image"');
    const leftDoorStart = html.indexOf('data-open-window-layer="left-door"');
    const rightDoorStart = html.indexOf('data-open-window-layer="right-door"');
    const stageTextLayerStart = html.indexOf('data-text-layer="open-window"');
    const leftDoorTextLayerStart = html.indexOf(
      'data-text-layer="open-window-left-door"'
    );
    const rightDoorTextLayerStart = html.indexOf(
      'data-text-layer="open-window-right-door"'
    );

    expect(html).toContain('data-open-window-layer="paper-panel"');
    expect(imageStart).toBeGreaterThan(-1);
    expect(leftDoorStart).toBeGreaterThan(imageStart);
    expect(rightDoorStart).toBeGreaterThan(leftDoorStart);
    expect(stageTextLayerStart).toBeGreaterThan(rightDoorStart);
    expect(leftDoorTextLayerStart).toBeGreaterThan(leftDoorStart);
    expect(rightDoorTextLayerStart).toBeGreaterThan(rightDoorStart);
    expect(html).toContain("打开心墙");
    expect(html).toContain("想你");
    expect(html).toContain("会亮");
    expect(html).toContain("你会看到，我们还是亮着的。");
    expect(html.slice(leftDoorTextLayerStart, leftDoorTextLayerStart + 520)).toContain(
      "writing-mode:vertical-rl"
    );
  });

  it("hides open window reveal text from the accessibility tree while closed", () => {
    const html = renderToString(
      <MechanismPreview assets={createOpenWindowAssets()} page={createOpenWindowPage()} />
    );
    const revealStart = html.indexOf('data-open-window-layer="reveal-text"');

    expect(revealStart).toBeGreaterThan(-1);
    expect(html.slice(revealStart - 160, revealStart + 240)).toContain(
      'aria-hidden="true"'
    );
  });

  it("renders pocket cards and pocket text layers", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        canvasMode="edit"
        page={createPocketPage()}
      />
    );
    const activeCardStart = html.indexOf('data-pocket-layer="active-card"');
    const pocketFrontStart = html.indexOf('data-pocket-layer="pocket-front"');
    const cardTextLayerStart = html.indexOf('data-text-layer="pocket-card"');
    const cardNoteStart = html.indexOf('data-text-binding="mechanismSlot:cardNote"');

    expect(html).toContain('data-pocket-layer="fan-cards"');
    expect(html).toContain('data-pocket-layer="inner-shadow"');
    expect(activeCardStart).toBeGreaterThan(-1);
    expect(pocketFrontStart).toBeGreaterThan(activeCardStart);
    expect(cardTextLayerStart).toBeGreaterThan(activeCardStart);
    expect(cardNoteStart).toBeGreaterThan(cardTextLayerStart);
    expect(html).toContain('data-pocket-card="asset-pocket-photo"');
    expect(html).toContain('data-pocket-card="fallback-sticker"');
    expect(html).toContain("这一袋夏天");
    expect(html).toContain("每一张都是当时没有说完的事。");
  });

  it("renders accordion folds, fallback panels, and text layers", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createAccordionAssets()}
        canvasMode="edit"
        page={createAccordionPage()}
      />
    );
    const foldsStart = html.indexOf('data-accordion-layer="folds"');

    expect(html).toContain('data-accordion-layer="background-decor"');
    expect(html).not.toContain('data-accordion-layer="paper-strip"');
    expect(html).toContain('data-accordion-layer="pull-tab-cord"');
    expect(html).toContain('data-accordion-layer="pull-tab-paper"');
    expect(html).toContain('data-accordion-layer="pull-tab-label"');
    expect(html).not.toContain('data-accordion-layer="tape-pieces"');
    expect(html).not.toContain('data-text-layer="accordion-note"');
    expect(foldsStart).toBeGreaterThan(-1);
    expect(html.match(/data-accordion-fold=/g)?.length).toBe(5);
    expect(html).toContain('data-accordion-fold="asset-accordion-photo"');
    expect(html).toContain('data-accordion-fold="fallback-3"');
    expect(html).toContain("出发");
    expect(html).toContain("回头");
    expect(html).toContain("原来这一段一直都在。");
    expect(html).toContain("拉开这一段");
  });

  it("renders stop-motion fireworks fallback particles without summary assets", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} canvasMode="edit" page={createFireworksPage()} />
    );

    expect(html).toContain('data-fireworks-layer="background"');
    expect(html).toContain('data-fireworks-layer="fuse"');
    expect(html).toContain('data-fireworks-layer="ignition"');
    expect(html).toContain('data-fireworks-layer="launch-trails"');
    expect(html).toContain('data-fireworks-layer="particles"');
    expect(html).not.toContain('data-fireworks-layer="burst-streaks"');
    expect(html).toContain('data-fireworks-layer="timeline"');
    expect(html).toContain('data-text-layer="stop-motion-fireworks"');
    expect(html).toContain("点燃引线");
    expect(html).toContain("阶段完成");
  });

  it("renders stop-motion fireworks with one summary asset", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createFireworksAssets(1)}
        canvasMode="edit"
        page={createFireworksPage(["asset-firework-1"])}
      />
    );

    expect(html).toContain("拍立得机关 1");
    expect(html).toContain("这一朵记录第 1 个机关");
    expect(html).toContain('data-text-binding="mechanismSlot:summaryIntro"');
    expect(html).toContain('data-text-binding="mechanismSlot:freezeNote"');
  });

  it("caps stop-motion fireworks summary assets at eight", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createFireworksAssets(10)}
        canvasMode="edit"
        page={createFireworksPage(
          Array.from({ length: 10 }, (_, index) => `asset-firework-${index + 1}`)
        )}
      />
    );

    expect(html).toContain("拍立得机关 8");
    expect(html).not.toContain("拍立得机关 9");
    expect(html.match(/data-fireworks-layer="summary-card"/g)?.length).toBe(8);
  });

  it("renders piano mechanism keys, controls, particles, and editable text", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} canvasMode="edit" page={createPianoPage()} />
    );

    expect(html).toContain('data-piano-layer="background"');
    expect(html).toContain('data-piano-layer="score-sheet"');
    expect(html).toContain('data-piano-layer="score-note"');
    expect(html).toContain('data-piano-layer="keyboard"');
    expect(html).toContain('data-piano-layer="play-button"');
    expect(html).toContain('data-piano-layer="handdrawn-play-mark"');
    expect(html).toContain('data-piano-layer="floating-notes"');
    expect(html).toContain('data-text-layer="piano"');
    expect(html.match(/data-piano-key=/g)?.length).toBe(13);
    expect(html).toContain('data-text-binding="mechanismSlot:songTitle"');
    expect(html).toContain('data-text-binding="mechanismSlot:playHint"');
    expect(html).toContain("两只老虎");
    expect(html).toContain("播放两只老虎");
  });

  it("renders the selected piano song from mechanism settings", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        canvasMode="edit"
        page={{
          ...createPianoPage(),
          mechanism: {
            ...createPianoPage().mechanism,
            settings: { songId: "birthday" },
            slots: {},
          },
        }}
      />
    );

    expect(html).toContain("生日快乐");
    expect(html).toContain("播放生日快乐");
    expect(html).toContain("b7");
    expect(html).not.toContain("播放两只老虎");
  });

  it("renders emotion static background while empty slots stay visually blank", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createEmotionStaticPage(false)} />
    );

    expect(html).toContain('data-emotion-static-variant="bandaged-heart"');
    expect(html).toContain('data-emotion-static-layer="background"');
    expect(html).not.toContain('data-text-binding="mechanismSlot:headline"');
    expect(html).not.toContain('data-text-binding="mechanismSlot:body"');
    expect(html).not.toContain('data-text-binding="mechanismSlot:tinyNote"');
  });

  it("shows editable handles for empty emotion static text slots in edit mode", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        canvasMode="edit"
        page={createEmotionStaticPage(false)}
        onPageChange={() => undefined}
      />
    );

    expect(html).toContain('data-canvas-mode="edit"');
    expect(html).toContain("文字：醒目短句");
    expect(html).toContain("文字：情绪正文");
    expect(html).toContain("文字：角落小字");
    expect(html).not.toContain('data-text-binding="mechanismSlot:headline"');
  });

  it("renders emotion static text when the editable slots are filled", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createEmotionStaticPage(true)} />
    );

    expect(html).toContain('data-text-layer="emotion-static"');
    expect(html).toContain('data-text-binding="mechanismSlot:headline"');
    expect(html).toContain('data-text-binding="mechanismSlot:body"');
    expect(html).toContain('data-text-binding="mechanismSlot:tinyNote"');
    expect(html).toContain("慢慢来");
    expect(html).toContain("今天也有被温柔接住");
    expect(html).toContain("留在这里");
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

function createPageWithTextLayout(): Page {
  return {
    ...createPageWithDoodle(),
    layout: {
      textNodes: [
        {
          id: "text-pageField-title",
          binding: { type: "pageField", field: "title" },
          placement: {
            x: 123,
            y: 234,
            width: 410,
            height: 88,
            rotation: -3,
            zIndex: 12,
          },
          style: {
            fontFamily: "kaiti",
            fontSize: 30,
          },
        },
      ],
    },
  };
}

function createLightRevealPageWithTextLayout(): Page {
  return {
    ...createLightRevealPageWithDoodle(),
    doodles: [],
    layout: {
      textNodes: [
        {
          id: "text-mechanismSlot-revealText",
          binding: { type: "mechanismSlot", slotId: "revealText" },
          placement: {
            x: 321,
            y: 222,
            width: 260,
            height: 150,
            rotation: 1,
            zIndex: 9,
          },
        },
      ],
    },
  };
}

function createPullTabPageWithCardText(): Page {
  return {
    ...createPageWithDoodle(),
    doodles: [],
    mechanism: {
      id: "mechanism-pull-tab",
      templateId: "pull-tab",
      slots: {
        pullCardText: {
          type: "text",
          field: {
            value: "123456789012345678901234567890XYZ",
            origin: "user",
            confirmedByUser: true,
          },
        },
      },
    },
  };
}

function createPullTabPageWithHiddenNote(): Page {
  return {
    ...createPageWithDoodle(),
    doodles: [],
    hiddenNote: {
      value: "所以我一直偷偷觉得，认识你是一件很幸运的事。",
      origin: "user",
      confirmedByUser: true,
    },
    mechanism: {
      id: "mechanism-pull-tab",
      templateId: "pull-tab",
      slots: {},
    },
  };
}

function createFortuneDrawPage(): Page {
  return {
    ...createPageWithDoodle(),
    caption: {
      value: "我的幸运签",
      origin: "user",
      confirmedByUser: true,
    },
    doodles: [],
    mechanism: {
      id: "mechanism-fortune-draw",
      templateId: "fortune-draw",
      slots: {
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
  };
}

function createPolaroidPage(): Page {
  return {
    ...createPageWithDoodle(),
    caption: {
      value: "这一刻先别褪色",
      origin: "user",
      confirmedByUser: true,
    },
    hiddenNote: {
      value: "以后翻到这张，记得我们真的一起亮过。",
      origin: "user",
      confirmedByUser: true,
    },
    doodles: [],
    mechanism: {
      id: "mechanism-polaroid",
      templateId: "polaroid",
      slots: {
        photoAsset: {
          type: "asset",
          assetId: "asset-polaroid-photo",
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
  };
}

function createOpenWindowPage(): Page {
  return {
    ...createPageWithDoodle(),
    assetIds: ["asset-open-window-photo"],
    caption: {
      value: "点一下开窗",
      origin: "user",
      confirmedByUser: true,
    },
    hiddenNote: {
      value: "你会看到，我们还是亮着的。",
      origin: "user",
      confirmedByUser: true,
    },
    doodles: [],
    mechanism: {
      id: "mechanism-open-window",
      templateId: "open-window",
      slots: {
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
          assetId: "asset-open-window-photo",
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
  };
}

function createOpenWindowAssets(): Asset[] {
  const now = "2026-05-17T00:00:00.000Z";

  return [
    {
      id: "asset-open-window-photo",
      type: "photo",
      origin: "ai",
      title: {
        value: "窗内占位照片",
        origin: "ai",
        confirmedByUser: false,
      },
      file: {
        path: "/tmp/open-window-photo.jpg",
        mimeType: "image/jpeg",
      },
      people: { value: [], origin: "ai", confirmedByUser: false },
      tags: {
        value: ["开窗", "毕业"],
        origin: "ai",
        confirmedByUser: false,
      },
      suggestedUses: {
        value: ["decoration"],
        origin: "ai",
        confirmedByUser: false,
      },
      linkedPageIds: ["page-open-window"],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createPocketPage(): Page {
  return {
    ...createPageWithDoodle(),
    assetIds: ["asset-pocket-photo", "asset-pocket-ticket"],
    caption: {
      value: "这一袋夏天",
      origin: "user",
      confirmedByUser: true,
    },
    hiddenNote: {
      value: "每一张都是当时没有说完的事。",
      origin: "user",
      confirmedByUser: true,
    },
    doodles: [],
    mechanism: {
      id: "mechanism-pocket",
      templateId: "pocket",
      slots: {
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
        pocketItems: {
          type: "assetGroup",
          assetIds: ["asset-pocket-photo", "asset-pocket-ticket"],
        },
        pocketLabel: {
          type: "text",
          field: {
            value: "这一袋夏天",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
  };
}

function createAccordionPage(): Page {
  return {
    ...createPageWithDoodle(),
    assetIds: ["asset-accordion-photo", "asset-accordion-ticket"],
    caption: {
      value: "出发｜路上｜傍晚｜回头｜后来",
      origin: "user",
      confirmedByUser: true,
    },
    hiddenNote: {
      value: "原来这一段一直都在。",
      origin: "user",
      confirmedByUser: true,
    },
    doodles: [],
    mechanism: {
      id: "mechanism-accordion",
      templateId: "accordion",
      slots: {
        accordionItems: {
          type: "assetGroup",
          assetIds: ["asset-accordion-photo", "asset-accordion-ticket"],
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
  };
}

function createFireworksPage(summaryAssetIds: string[] = []): Page {
  return {
    ...createPageWithDoodle(),
    assetIds: summaryAssetIds,
    caption: {
      value: "我们把这些机关做完了",
      origin: "user",
      confirmedByUser: true,
    },
    hiddenNote: {
      value: "每一朵都留在这一帧。",
      origin: "user",
      confirmedByUser: true,
    },
    doodles: [],
    mechanism: {
      id: "mechanism-stop-motion-fireworks",
      templateId: "stop-motion-fireworks",
      slots: {
        finalSealText: {
          type: "text",
          field: {
            value: "阶段完成",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        freezeNote: {
          type: "text",
          field: {
            value: "每一朵都留在这一帧。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        launchHint: {
          type: "text",
          field: {
            value: "点燃引线",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        summaryIntro: {
          type: "text",
          field: {
            value: "我们把这些机关做完了",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        ...(summaryAssetIds.length > 0
          ? {
              summaryItems: {
                type: "assetGroup" as const,
                assetIds: summaryAssetIds,
              },
            }
          : {}),
      },
    },
  };
}

function createPianoPage(): Page {
  return {
    ...createPageWithDoodle(),
    assetIds: [],
    caption: {
      value: "每个音符都会飘出来。",
      origin: "user",
      confirmedByUser: true,
    },
    doodles: [],
    mechanism: {
      id: "mechanism-piano",
      templateId: "piano",
      slots: {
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
  };
}

function createEmotionStaticPage(withText: boolean): Page {
  return {
    ...createPageWithDoodle(),
    assetIds: [],
    doodles: [],
    mechanism: {
      id: "mechanism-emotion-static",
      templateId: "emotion-static",
      settings: {
        emotionStaticVariant: "bandaged-heart",
      },
      slots: {
        body: {
          type: "text",
          field: {
            value: withText ? "今天也有被温柔接住" : "",
            origin: "user",
            confirmedByUser: true,
          },
        },
        headline: {
          type: "text",
          field: {
            value: withText ? "慢慢来" : "",
            origin: "user",
            confirmedByUser: true,
          },
        },
        tinyNote: {
          type: "text",
          field: {
            value: withText ? "留在这里" : "",
            origin: "user",
            confirmedByUser: true,
          },
        },
      },
    },
  };
}

function createPocketAssets(): Asset[] {
  const now = "2026-05-17T00:00:00.000Z";

  return [
    {
      id: "asset-pocket-photo",
      type: "photo",
      origin: "user",
      title: { value: "操场照片", origin: "user", confirmedByUser: true },
      description: {
        value: "光落在操场边缘的那一张",
        origin: "user",
        confirmedByUser: true,
      },
      file: {
        path: "/tmp/pocket-photo.jpg",
        mimeType: "image/jpeg",
      },
      people: { value: [], origin: "user", confirmedByUser: true },
      tags: { value: ["照片"], origin: "user", confirmedByUser: true },
      suggestedUses: {
        value: ["pocket"],
        origin: "user",
        confirmedByUser: true,
      },
      linkedPageIds: ["page-pocket"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "asset-pocket-ticket",
      type: "ticket",
      origin: "user",
      title: { value: "展览票根", origin: "user", confirmedByUser: true },
      people: { value: [], origin: "user", confirmedByUser: true },
      tags: { value: ["票根"], origin: "user", confirmedByUser: true },
      suggestedUses: {
        value: ["pocket"],
        origin: "user",
        confirmedByUser: true,
      },
      linkedPageIds: ["page-pocket"],
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createFireworksAssets(count: number): Asset[] {
  const now = "2026-05-17T00:00:00.000Z";

  return Array.from({ length: count }, (_, index) => {
    const assetNumber = index + 1;

    return {
      id: `asset-firework-${assetNumber}`,
      type: "photo",
      origin: "user",
      title: {
        value: `拍立得机关 ${assetNumber}`,
        origin: "user",
        confirmedByUser: true,
      },
      description: {
        value: `这一朵记录第 ${assetNumber} 个机关`,
        origin: "user",
        confirmedByUser: true,
      },
      file: {
        path: `/tmp/firework-${assetNumber}.jpg`,
        mimeType: "image/jpeg",
      },
      people: { value: [], origin: "user", confirmedByUser: true },
      tags: { value: ["机关"], origin: "user", confirmedByUser: true },
      suggestedUses: {
        value: ["ending"],
        origin: "user",
        confirmedByUser: true,
      },
      linkedPageIds: ["page-fireworks"],
      createdAt: now,
      updatedAt: now,
    };
  });
}

function createAccordionAssets(): Asset[] {
  const now = "2026-05-17T00:00:00.000Z";

  return [
    {
      id: "asset-accordion-photo",
      type: "photo",
      origin: "user",
      title: { value: "路上的照片", origin: "user", confirmedByUser: true },
      description: {
        value: "午后经过桥边的那一张",
        origin: "user",
        confirmedByUser: true,
      },
      file: {
        path: "/tmp/accordion-photo.jpg",
        mimeType: "image/jpeg",
      },
      people: { value: [], origin: "user", confirmedByUser: true },
      tags: { value: ["照片"], origin: "user", confirmedByUser: true },
      suggestedUses: {
        value: ["accordion"],
        origin: "user",
        confirmedByUser: true,
      },
      linkedPageIds: ["page-accordion"],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "asset-accordion-ticket",
      type: "ticket",
      origin: "user",
      title: { value: "车票", origin: "user", confirmedByUser: true },
      people: { value: [], origin: "user", confirmedByUser: true },
      tags: { value: ["票根"], origin: "user", confirmedByUser: true },
      suggestedUses: {
        value: ["accordion"],
        origin: "user",
        confirmedByUser: true,
      },
      linkedPageIds: ["page-accordion"],
      createdAt: now,
      updatedAt: now,
    },
  ];
}
