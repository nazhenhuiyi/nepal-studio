import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MechanismPreview } from "../src/renderer/components/mechanisms/preview/MechanismPreview";
import type {
  Asset,
  Page,
  PageDecoration,
  PageDecorationAnchor,
  PageDecorationKind,
} from "../src/shared/types";

function surfaceTextLayer(layerName: string) {
  return `data-surface-layer-name="${layerName}"`;
}

function surfaceEditItem(layerName: string, slotId: string) {
  return `data-surface-edit-item="surface-text-${layerName}-mechanismSlot-${slotId}"`;
}

function surfaceAssetEditItem(itemId: string) {
  return `data-surface-edit-item="${itemId}"`;
}

describe("mechanism renderer smoke", () => {
  it("renders emotion static without a page doodle layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createRendererBasePage()} />
    );

    expect(html).not.toContain('data-doodle-layer="page"');
    expect(html).toContain('data-emotion-static-variant="letter"');
  });

  it("renders light reveal without a page doodle layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createLightRevealPage()} />
    );

    expect(html).not.toContain('data-doodle-layer="light-reveal"');
    expect(html).not.toContain('data-doodle-layer="page"');
  });

  it("keeps the visible light reveal surface text readable", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createLightRevealPage()} />
    );
    const surfaceTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:darkLayerText"'
    );

    expect(surfaceTextStart).toBeGreaterThan(-1);
    expect(html.slice(surfaceTextStart, surfaceTextStart + 500)).toContain(
      "可见短句"
    );
    expect(html.slice(surfaceTextStart, surfaceTextStart + 500)).not.toContain(
      "opacity-0"
    );
  });

  it("uses saved page text layout for preview text", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPageWithTextLayout()} />
    );
    const titleStart = html.indexOf('data-text-binding="mechanismSlot:headline"');

    expect(titleStart).toBeGreaterThan(-1);
    expect(html.slice(titleStart, titleStart + 300)).toContain("left:123px");
    expect(html.slice(titleStart, titleStart + 300)).toContain("top:234px");
    expect(html.slice(titleStart, titleStart + 300)).toContain("rotate(-3deg)");
  });

  it("renders saved page text font choices", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPageWithTextLayout()} />
    );
    const titleStart = html.indexOf('data-text-binding="mechanismSlot:headline"');

    expect(titleStart).toBeGreaterThan(-1);
    expect(html.slice(titleStart, titleStart + 600)).toContain("font-size:30px");
    expect(html.slice(titleStart, titleStart + 600)).toContain("Kaiti SC");
  });

  it("renders default emotion static preview text on the fixed paper grid", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createRendererBasePage()} />
    );
    const titleStart = html.indexOf('data-text-binding="mechanismSlot:headline"');

    expect(titleStart).toBeGreaterThan(-1);
    expect(html.slice(titleStart, titleStart + 300)).toContain("left:130px");
    expect(html.slice(titleStart, titleStart + 300)).toContain("top:248px");
    expect(html.slice(titleStart, titleStart + 300)).toContain("rotate(0deg)");
  });

  it("renders cover image as the main cover visual", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[
          createImageAsset("asset-cover-photo", "assets/original/trip/cover.jpg"),
        ]}
        page={createCoverPage()}
        projectRootPath="/Users/example/nepal-project"
      />
    );

    expect(html).toContain('data-cover-layer="cover-image"');
    expect(html).toContain("nepal-local://asset?");
    expect(html).toContain(
      "path=%2FUsers%2Fexample%2Fnepal-project%2Fassets%2Foriginal%2Ftrip%2Fcover.jpg"
    );
    expect(html).toContain("canvas");
    expect(html).toContain("通关路线开始");
    expect(html).not.toContain("通用画布预览");
  });

  it("keeps preview text layered in the mechanism canvas", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createRendererBasePage()} />
    );
    const titleStart = html.indexOf('data-text-binding="mechanismSlot:headline"');

    expect(titleStart).toBeGreaterThan(-1);
    expect(html.slice(titleStart, titleStart + 320)).toContain("z-index:155");
  });

  it("renders page-level decorations in the global decoration layer", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        page={withDecorations(createRendererBasePage(), [
          createDecoration("page-sticker", "sticker", "sticker-01"),
        ])}
      />
    );

    expect(html).toContain('data-decoration-layer="page"');
    expect(html).toContain('data-page-decoration="page-sticker"');
    expect(html).toContain('data-page-decoration-kind="sticker"');
  });

  it("renders generated birthday asset decorations on page and mechanism anchors", () => {
    const generatedAsset = createImageAsset(
      "asset-birthday-magnet",
      "assets/generated/source-photo/birthday-magnet.png"
    );
    const cases = [
      {
        anchor: { type: "page" } as const,
        id: "birthday-page-magnet",
        layer: "page",
        page: createRendererBasePage(),
      },
      {
        anchor: {
          type: "mechanismPart",
          partId: "polaroid-paper",
          side: "front",
        } as const,
        id: "birthday-polaroid-magnet",
        layer: "mechanismPart:polaroid-paper::front",
        page: createPolaroidPage(),
      },
      {
        anchor: { type: "mechanismPart", partId: "pull-tab-card" } as const,
        id: "birthday-pull-tab-magnet",
        layer: "mechanismPart:pull-tab-card::",
        page: createPullTabPageWithCardText(),
      },
    ];

    for (const item of cases) {
      const html = renderToString(
        <MechanismPreview
          assets={[generatedAsset]}
          canvasMode="edit"
          page={withDecorations(item.page, [
            createDecoration(
              item.id,
              "sticker",
              "asset-birthday-magnet",
              item.anchor,
              {
                assetRef: {
                  assetId: "asset-birthday-magnet",
                  source: "project",
                },
                placement: {
                  height: 174,
                  rotation: -6,
                  width: 142,
                  x: 420,
                  y: 620,
                  zIndex: 11,
                },
                title: "生日冰箱贴",
              }
            ),
          ])}
          projectRootPath="/Users/example/nepal-project"
        />
      );

      expect(html).toContain(`data-decoration-layer="${item.layer}"`);
      expect(html).toContain(`data-page-decoration="${item.id}"`);
      expect(html).toContain("nepal-local://asset?");
      expect(html).toContain(
        "path=%2FUsers%2Fexample%2Fnepal-project%2Fassets%2Fgenerated%2Fsource-photo%2Fbirthday-magnet.png"
      );
    }
  });

  it("renders tape decorations with the selected torn-edge mask", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        page={withDecorations(createRendererBasePage(), [
          createDecoration("page-tape", "tape", "tape-pattern-01", undefined, {
            maskId: "tape-mask-03",
          }),
        ])}
      />
    );

    expect(html).toContain('data-page-decoration="page-tape"');
    expect(html).toContain('data-page-decoration-kind="tape"');
    expect(html).toContain("mask-image");
  });

  it("renders mechanism-part decorations inside the six v1 moving anchors", () => {
    const cases = [
      {
        anchor: { type: "mechanismPart", partId: "pocket-card" } as const,
        assets: createPocketAssets(),
        layer: "mechanismPart:pocket-card::",
        page: createPocketPage(),
      },
      {
        anchor: {
          type: "mechanismPart",
          partId: "polaroid-paper",
          side: "front",
        } as const,
        assets: [],
        layer: "mechanismPart:polaroid-paper::front",
        page: createPolaroidPage(),
      },
      {
        anchor: { type: "mechanismPart", partId: "pull-tab-card" } as const,
        assets: [],
        layer: "mechanismPart:pull-tab-card::",
        page: createPullTabPageWithCardText(),
      },
      {
        anchor: { type: "mechanismPart", partId: "fortune-stick" } as const,
        assets: [],
        layer: "mechanismPart:fortune-stick::",
        page: createFortuneDrawPage(),
      },
      {
        anchor: {
          type: "mechanismPart",
          partId: "open-window-left-door",
        } as const,
        assets: createOpenWindowAssets(),
        layer: "mechanismPart:open-window-left-door::",
        page: createOpenWindowPage(),
      },
      {
        anchor: { type: "mechanismPart", partId: "accordion-fold-2" } as const,
        assets: createAccordionAssets(),
        layer: "mechanismPart:accordion-fold-2::",
        page: createAccordionPage(),
      },
    ];

    for (const item of cases) {
      const html = renderToString(
        <MechanismPreview
          assets={item.assets}
          canvasMode="edit"
          page={withDecorations(item.page, [
            createDecoration(`${item.layer}-decoration`, "sticker", "sticker-02", item.anchor),
          ])}
        />
      );

      expect(html).toContain(`data-decoration-layer="${item.layer}"`);
      expect(html).toContain(`data-page-decoration="${item.layer}-decoration"`);
    }
  });

  it("highlights the selected decoration anchor inside its local layer", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        canvasMode="edit"
        highlightDecorationAnchor={{ type: "mechanismPart", partId: "pocket-card" }}
        page={createPocketPage()}
      />
    );

    expect(html).toContain('data-decoration-layer="mechanismPart:pocket-card::"');
    expect(html).toContain('data-decoration-anchor-highlight="true"');
  });

  it("renders local edit handles for mechanism-part decorations in edit mode", () => {
    const anchor = { type: "mechanismPart", partId: "pocket-card" } as const;
    const html = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        canvasMode="edit"
        page={withDecorations(createPocketPage(), [
          createDecoration("local-card-sticker", "sticker", "sticker-02", anchor),
        ])}
        onPageChange={() => undefined}
      />
    );

    expect(html).toContain('data-decoration-local-edit-layer="true"');
    expect(html).toContain('data-decoration-local-edit-handle="true"');
  });

  it("does not render local edit handles without a page writer", () => {
    const anchor = { type: "mechanismPart", partId: "pocket-card" } as const;
    const html = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        canvasMode="edit"
        page={withDecorations(createPocketPage(), [
          createDecoration("local-card-sticker", "sticker", "sticker-02", anchor),
        ])}
      />
    );

    expect(html).not.toContain('data-decoration-local-edit-layer="true"');
    expect(html).not.toContain('data-decoration-local-edit-handle="true"');
  });

  it("renders light reveal text layout inside the reveal text layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createLightRevealPageWithTextLayout()} />
    );
    const revealLayerStart = html.indexOf(surfaceTextLayer("light-reveal"));
    const revealTextStart = html.indexOf('data-text-binding="mechanismSlot:revealText"');

    expect(revealLayerStart).toBeGreaterThan(-1);
    expect(revealTextStart).toBeGreaterThan(revealLayerStart);
    expect(html.slice(revealTextStart, revealTextStart + 320)).toContain("left:321px");
  });

  it("renders pull-tab card text vertically in the moving card layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPullTabPageWithCardText()} />
    );
    const cardLayerStart = html.indexOf(
      'data-text-layer="surface:mechanismPart:pull-tab-card::"'
    );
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

  it("renders fortune draw stick text vertically in the moving stick layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createFortuneDrawPage()} />
    );
    const stickLayerStart = html.indexOf('data-text-layer="fortune-draw-stick"');
    const fortuneTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:fortuneText"'
    );
    const boxFrontStart = html.indexOf('data-fortune-box-layer="front"');
    const boxLidStart = html.indexOf('data-fortune-box-layer="lid"');

    expect(html).not.toContain('data-fortune-box-layer="back"');
    expect(stickLayerStart).toBeGreaterThan(-1);
    expect(fortuneTextStart).toBeGreaterThan(stickLayerStart);
    expect(boxFrontStart).toBeGreaterThan(fortuneTextStart);
    expect(boxLidStart).toBeGreaterThan(boxFrontStart);
    expect(html).toContain('data-fortune-draw-layer="moving-stick"');
    expect(html).toContain('data-fortune-draw-layer="waiting-sticks"');
    expect(html).toContain('data-fortune-draw-text-part="heading"');
    expect(html).toContain('data-fortune-draw-text-part="body"');
    const fortuneBodyStart = html.indexOf(
      'data-fortune-draw-text-part="body"'
    );

    expect(fortuneBodyStart).toBeGreaterThan(fortuneTextStart);
    expect(html.slice(fortuneBodyStart, fortuneBodyStart + 520)).toContain(
      "writing-mode:vertical-rl"
    );
    expect(html).toContain("上上签");
    expect(html).toContain("一切都顺顺顺");
    expect(html).toContain(surfaceTextLayer("fortune-draw"));
  });

  it("exposes the custom fortune stick text through surface edit handles", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        canvasMode="edit"
        page={createFortuneDrawPage()}
        onPageChange={() => undefined}
      />
    );

    expect(html).toContain(surfaceEditItem("fortune-draw-stick", "fortuneText"));
  });

  it("renders retro gachapon capsule text in the revealed note layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createRetroGachaponPage()} />
    );
    const stageLayerStart = html.indexOf(surfaceTextLayer("retro-gachapon"));
    const noteLayerStart = html.indexOf(surfaceTextLayer("retro-gachapon-note"));
    const capsuleTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:capsuleText"'
    );

    expect(stageLayerStart).toBeGreaterThan(-1);
    expect(noteLayerStart).toBeGreaterThan(-1);
    expect(capsuleTextStart).toBeGreaterThan(noteLayerStart);
    expect(html).toContain('data-gachapon-capsule-half="top"');
    expect(html).toContain('data-gachapon-capsule-half="bottom"');
    expect(html).toContain('data-gachapon-lever="mounted"');
    expect(html).toContain('data-gachapon-roll-layer="internal-capsules"');
    expect(html).toContain('data-gachapon-note="paper"');
    expect(html).toContain("你今天也被认真喜欢着。");
  });

  it("renders scratch card reveal text below the scratch coating layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createScratchCardPage()} />
    );
    const stageLayerStart = html.indexOf(surfaceTextLayer("scratch-card"));
    const revealLayerStart = html.indexOf(surfaceTextLayer("scratch-card-reveal"));
    const hiddenTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:hiddenText"'
    );
    const coatingStart = html.indexOf('data-scratch-layer="coating"');

    expect(stageLayerStart).toBeGreaterThan(-1);
    expect(revealLayerStart).toBeGreaterThan(-1);
    expect(hiddenTextStart).toBeGreaterThan(revealLayerStart);
    expect(coatingStart).toBeGreaterThan(hiddenTextStart);
    expect(html).toContain("你拥有一整天的偏爱。");
  });

  it("renders lucky wheel options and result paper layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createLuckyWheelPage()} />
    );
    const stageLayerStart = html.indexOf(surfaceTextLayer("lucky-wheel"));
    const wheelStart = html.indexOf('data-lucky-wheel="wheel"');
    const pointerStart = html.indexOf('data-lucky-wheel="pointer"');
    const resultLayerStart = html.indexOf(surfaceTextLayer("lucky-wheel-result"));
    const resultTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:resultText"'
    );

    expect(stageLayerStart).toBeGreaterThan(-1);
    expect(wheelStart).toBeGreaterThan(-1);
    expect(pointerStart).toBeGreaterThan(wheelStart);
    expect(resultLayerStart).toBeGreaterThan(pointerStart);
    expect(resultTextStart).toBeGreaterThan(resultLayerStart);
    expect(html).toContain("拥抱券");
    expect(html).toContain("中奖：今晚一起散步。");
  });

  it("exposes lucky wheel options through a surface edit handle", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        canvasMode="edit"
        page={createLuckyWheelPage()}
        onPageChange={() => undefined}
      />
    );

    expect(html).toContain(surfaceEditItem("lucky-wheel-options", "wheelOptions"));
  });

  it("renders like button character, arm, and response layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createLikeButtonPage()} />
    );
    const stageLayerStart = html.indexOf(surfaceTextLayer("like-button"));
    const armStart = html.indexOf('data-like-button="arm"');
    const characterStart = html.indexOf('data-like-button="character"');
    const responsePaperStart = html.indexOf('data-like-button="response-paper"');
    const responseLayerStart = html.indexOf(surfaceTextLayer("like-button-response"));
    const responseTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:likeResponse"'
    );
    const responsePaperHtml = html.slice(responsePaperStart, responseLayerStart);

    expect(stageLayerStart).toBeGreaterThan(-1);
    expect(armStart).toBeGreaterThan(stageLayerStart);
    expect(characterStart).toBeGreaterThan(armStart);
    expect(responsePaperStart).toBeGreaterThan(characterStart);
    expect(responseLayerStart).toBeGreaterThan(responsePaperStart);
    expect(responseTextStart).toBeGreaterThan(responseLayerStart);
    expect(responsePaperHtml).toContain('aria-hidden="true"');
    expect(html).toContain("这一刻值得一个赞");
    expect(html).toContain("已点赞：你真的很棒。");
  });

  it("renders wish bottle scroll between bottle layers and text on the scroll", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createWishBottlePage()} />
    );
    const scrollLayerStart = html.indexOf('data-wish-bottle-layer="scroll"');
    const scrollTextLayerStart = html.indexOf(surfaceTextLayer("wish-bottle-scroll"));
    const wishTextStart = html.indexOf(
      'data-text-binding="mechanismSlot:wishText"'
    );
    const stageLayerStart = html.indexOf(surfaceTextLayer("wish-bottle"));

    expect(scrollLayerStart).toBeGreaterThan(-1);
    expect(scrollTextLayerStart).toBeGreaterThan(scrollLayerStart);
    expect(wishTextStart).toBeGreaterThan(scrollTextLayerStart);
    expect(stageLayerStart).toBeGreaterThan(wishTextStart);
    expect(html).toContain("愿望会轻轻亮起来。");
    expect(html).toContain("WISH");
  });

  it("renders polaroid front and back text layers", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPolaroidPage()} />
    );
    const frontLayerStart = html.indexOf(surfaceTextLayer("polaroid-front"));
    const backLayerStart = html.indexOf(surfaceTextLayer("polaroid-back"));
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
    expect(html).toContain(surfaceTextLayer("polaroid"));
  });

  it("resolves project-relative asset paths before rendering mechanisms", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[
          createImageAsset(
            "asset-polaroid-photo",
            "assets/original/trip/photo.jpg"
          ),
        ]}
        page={createPolaroidPage()}
        projectRootPath="/Users/example/nepal-project"
      />
    );

    expect(html).toContain("nepal-local://asset?");
    expect(html).toContain(
      "path=%2FUsers%2Fexample%2Fnepal-project%2Fassets%2Foriginal%2Ftrip%2Fphoto.jpg"
    );
    expect(html).toContain("variant=sdr");
    expect(html).not.toContain('src="assets/original/trip/photo.jpg"');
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

  it("keeps the polaroid shutter hint in the first-screen safe area", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPolaroidPage()} />
    );
    const hintStart = html.indexOf(
      'data-text-binding="mechanismSlot:shutterHint"'
    );

    expect(hintStart).toBeGreaterThan(-1);
    expect(html.slice(hintStart, hintStart + 360)).toContain("top:812px");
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
    const stageTextLayerStart = html.indexOf(surfaceTextLayer("open-window"));
    const leftDoorTextLayerStart = html.indexOf(
      surfaceTextLayer("open-window-left-door")
    );
    const rightDoorTextLayerStart = html.indexOf(
      surfaceTextLayer("open-window-right-door")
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
    expect(html.slice(leftDoorTextLayerStart, leftDoorTextLayerStart + 760)).toContain(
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
        onPageChange={() => undefined}
        page={createPocketPage()}
      />
    );
    const activeCardStart = html.indexOf('data-pocket-layer="active-card"');
    const pocketFrontStart = html.indexOf('data-pocket-layer="pocket-front"');
    const cardTextLayerStart = html.indexOf(surfaceTextLayer("pocket-card"));
    const cardNoteStart = html.indexOf('data-text-binding="mechanismSlot:cardNote"');

    expect(html).toContain('data-pocket-layer="fan-cards"');
    expect(html).toContain('data-pocket-layer="inner-shadow"');
    expect(activeCardStart).toBeGreaterThan(-1);
    expect(pocketFrontStart).toBeGreaterThan(activeCardStart);
    expect(cardTextLayerStart).toBeGreaterThan(activeCardStart);
    expect(cardNoteStart).toBeGreaterThan(cardTextLayerStart);
    expect(html).toContain('data-pocket-card="asset-pocket-photo"');
    expect(html).toContain('data-pocket-card="asset-pocket-ticket"');
    expect(html).toContain(
      'data-surface-anchor-slot="mechanismPart:pocket-card::"'
    );
    expect(html).toContain('data-surface-edit-item="surface-item-pocket-items"');
    expect(html).toContain('data-surface-edit-render="edit-target"');
    expect(html).toContain('aria-label="编辑插槽：口袋里的小卡片"');
    expect(html).not.toContain("empty-pocket-card");
    expect(html.match(/data-pocket-card="/g) ?? []).toHaveLength(2);
    expect(html).toContain("这一袋夏天");
    expect(html).toContain("每一张都是当时没有说完的事。");
  });

  it("renders explicit surface edit targets for mechanism content asset slots", () => {
    const cases = [
      {
        itemId: "surface-item-cover-image",
        label: "封面图",
        page: createCoverPage(),
      },
      {
        itemId: "surface-item-accordion-items",
        label: "风琴素材组",
        page: createAccordionPage(),
      },
      {
        itemId: "surface-item-polaroid-photo",
        label: "拍立得照片",
        page: createPolaroidPage(),
      },
      {
        itemId: "surface-item-wish-bottle-photo",
        label: "愿望照片",
        page: createWishBottlePage(),
      },
      {
        itemId: "surface-item-open-window-image",
        label: "窗后画面",
        page: createOpenWindowPage(),
      },
      {
        itemId: "surface-item-light-background",
        label: "背景素材",
        page: createLightRevealPage(),
      },
      {
        itemId: "surface-item-film-projection-photo",
        label: "幕布照片",
        page: createFilmProjectorPage(),
      },
      {
        itemId: "surface-item-fireworks-summary-items",
        label: "烟花总结素材",
        page: createFireworksPage(),
      },
      {
        itemId: "surface-item-emotion-feature-asset",
        label: "小照片/卡片",
        page: createMaterialNotePage("asset-emotion-feature"),
      },
    ];

    for (const item of cases) {
      const html = renderToString(
        <MechanismPreview
          assets={[]}
          canvasMode="edit"
          onPageChange={() => undefined}
          page={item.page}
        />
      );
      const itemStart = html.indexOf(surfaceAssetEditItem(item.itemId));
      const handleStart = html.lastIndexOf("<div", itemStart);

      expect(itemStart).toBeGreaterThan(-1);
      expect(handleStart).toBeGreaterThan(-1);
      expect(html.slice(handleStart, itemStart + 240)).toContain(
        "pointer-events-none"
      );
      expect(html.slice(itemStart, itemStart + 360)).toContain(
        'data-surface-edit-render="edit-target"'
      );
      expect(html).toContain(`aria-label="编辑插槽：${item.label}"`);
    }
  });

  it("renders only one pocket card when one asset is bound", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        page={createPocketPage(["asset-pocket-photo"])}
      />
    );

    expect(html).toContain('data-pocket-layer="active-card"');
    expect(html).toContain('data-pocket-card="asset-pocket-photo"');
    expect(html).not.toContain('data-pocket-card="asset-pocket-ticket"');
    expect(html).not.toContain("empty-pocket-card");
    expect(html.match(/data-pocket-card="/g) ?? []).toHaveLength(1);
  });

  it("renders an empty pocket without fake cards when no assets are bound", () => {
    const html = renderToString(
      <MechanismPreview assets={createPocketAssets()} page={createPocketPage([])} />
    );

    expect(html).toContain('data-pocket-layer="fan-cards"');
    expect(html).toContain('data-pocket-layer="pocket-front"');
    expect(html).not.toContain('data-pocket-layer="active-card"');
    expect(html).not.toContain('data-pocket-card="');
    expect(html).not.toContain("empty-pocket-card");
  });

  it("renders accordion folds, empty panels, and text layers", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createAccordionAssets()}
        canvasMode="edit"
        page={createAccordionPage()}
        onPageChange={() => undefined}
      />
    );
    const foldsStart = html.indexOf('data-accordion-layer="folds"');

    expect(html).toContain('data-accordion-layer="background-decor"');
    expect(html).not.toContain('data-accordion-layer="paper-strip"');
    expect(html).toContain('data-accordion-layer="pull-tab-cord"');
    expect(html).toContain('data-accordion-layer="pull-tab-paper"');
    expect(html).toContain('data-accordion-layer="pull-tab-label"');
    expect(html).not.toContain('data-accordion-layer="tape-pieces"');
    expect(html).not.toContain(surfaceTextLayer("accordion-note"));
    expect(foldsStart).toBeGreaterThan(-1);
    expect(html.match(/data-accordion-fold=/g)?.length).toBe(5);
    expect(html).toContain('data-accordion-fold="asset-accordion-photo"');
    expect(html).toContain('data-accordion-fold="empty-fold-3"');
    expect(html).toContain("出发");
    expect(html).toContain("回头");
    expect(html).toContain("原来这一段一直都在。");
    expect(html).toContain("拉开这一段");
    expect(html).not.toContain("路上的照片");
    expect(html).not.toContain("车票");
    expect(html).toContain(surfaceEditItem("accordion-manual-text", "foldCaptions"));
    expect(html).toContain(surfaceEditItem("accordion-manual-text", "closingNote"));
    expect(html).toContain(surfaceEditItem("accordion-manual-text", "pullHint"));
  });

  it("renders accordion activated review state expanded", () => {
    const defaultHtml = renderToString(
      <MechanismPreview assets={createAccordionAssets()} page={createAccordionPage()} />
    );
    const activatedHtml = renderToString(
      <MechanismPreview
        assets={createAccordionAssets()}
        interactionState="activated"
        page={createAccordionPage()}
      />
    );

    expect(defaultHtml).toContain('data-accordion-state="closed"');
    expect(activatedHtml).toContain('data-accordion-state="open"');
  });

  it("renders stop-motion fireworks ignition without summary assets", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} canvasMode="edit" page={createFireworksPage()} />
    );

    expect(html).toContain('data-fireworks-layer="background"');
    expect(html).toContain('data-fireworks-layer="fuse"');
    expect(html).toContain('data-fireworks-layer="ignition"');
    expect(html).toContain('data-fireworks-layer="launch-trails"');
    expect(html).toContain('data-fireworks-layer="particles"');
    expect(html).not.toContain('data-fireworks-layer="summary-card"');
    expect(html).not.toContain('data-fireworks-layer="burst-streaks"');
    expect(html).toContain('data-fireworks-layer="timeline"');
    expect(html).toContain(surfaceTextLayer("stop-motion-fireworks"));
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

  it("renders film projector layers without a projected photo", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        canvasMode="edit"
        page={createFilmProjectorPage()}
      />
    );

    expect(html).toContain('data-film-layer="projector"');
    expect(html).toContain('data-film-layer="screen"');
    expect(html).toContain('data-film-layer="light-beam"');
    expect(html).toContain('data-film-layer="empty-screen"');
    expect(html).toContain('data-film-layer="play-button"');
    expect(html).toContain(surfaceTextLayer("film-projector"));
    expect(html).toContain('data-text-binding="mechanismSlot:filmLines"');
    expect(html).toContain('data-text-binding="mechanismSlot:playHint"');
    expect(html).toContain("那天风很轻。");
    expect(html).toContain("按下播放键");
  });

  it("renders film projector with a projected photo", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createFilmProjectorAssets()}
        canvasMode="edit"
        page={createFilmProjectorPage("asset-film-photo")}
      />
    );

    expect(html).toContain('data-film-layer="projection-photo"');
    expect(html).toContain("幕布上的照片");
    expect(html).not.toContain('data-film-layer="empty-screen"');
  });

  it("keeps film projector playback on the explicit play button", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createFilmProjectorPage()} />
    );

    expect(html).toContain('role="group"');
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain("cursor-pointer");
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
    expect(html).toContain(surfaceTextLayer("piano"));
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
            content: {},
          },
        }}
      />
    );

    expect(html).toContain("生日快乐");
    expect(html).toContain("播放生日快乐");
    expect(html).toContain("#c47a2b");
    expect(html).not.toContain("播放两只老虎");
  });

  it("renders emotion static paper while empty slots stay visually blank", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createEmotionStaticPage(false)} />
    );

    expect(html).toContain('data-emotion-static-variant="quote"');
    expect(html).toContain('data-emotion-static-layer="paper"');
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

    expect(html).toContain('data-surface-edit-layer="true"');
    expect(html).toContain(surfaceEditItem("emotion-static", "headline"));
    expect(html).toContain(surfaceEditItem("emotion-static", "body"));
    expect(html).toContain(surfaceEditItem("emotion-static", "tinyNote"));
    expect(html).toContain("醒目短句");
    expect(html).toContain("情绪正文");
    expect(html).toContain("角落小字");
    expect(html).not.toContain('data-text-binding="mechanismSlot:headline"');
  });

  it("keeps page decorations editable on templates without surface decoration items", () => {
    const page = withDecorations(createEmotionStaticPage(true), [
      createDecoration("page-sticker", "sticker", "sticker-01"),
    ]);
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        canvasMode="edit"
        page={page}
        onPageChange={() => undefined}
      />
    );
    const handles =
      html.match(/data-decoration-local-edit-handle="true"/g) ?? [];

    expect(handles).toHaveLength(1);
  });

  it("renders emotion static text when the editable slots are filled", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createEmotionStaticPage(true)} />
    );

    expect(html).toContain(surfaceTextLayer("emotion-static"));
    expect(html).toContain('data-text-binding="mechanismSlot:headline"');
    expect(html).toContain('data-text-binding="mechanismSlot:body"');
    expect(html).toContain('data-text-binding="mechanismSlot:tinyNote"');
    expect(html).toContain("慢慢来");
    expect(html).toContain("今天也有被温柔接住");
    expect(html).toContain("留在这里");
  });

  it("renders material note feature assets even when they are not images", () => {
    const asset = createTextAsset("asset-feature-note");
    const html = renderToString(
      <MechanismPreview
        assets={[asset]}
        page={createMaterialNotePage(asset.id)}
      />
    );

    expect(html).toContain('data-emotion-static-layer="feature-card"');
    expect(html).toContain("手写便签");
    expect(html).toContain("她说今天要开心");
  });

  it("preserves generated material note cards inside the feature frame", () => {
    const asset: Asset = {
      ...createImageAsset("asset-feature-card", "assets/generated/card.png"),
      capabilities: ["magnet-card", "transparent-cutout"],
    };
    const html = renderToString(
      <MechanismPreview
        assets={[asset]}
        page={createMaterialNotePage(asset.id)}
      />
    );

    expect(html).toContain('data-emotion-static-layer="feature-card"');
    expect(html).toContain('data-emotion-static-fit="contain"');
  });

  it("renders birthday cake default and activated text states", () => {
    const page = withDecorations(createBirthdayCakePage(), [
      createDecoration(
        "birthday-cake-sticker",
        "sticker",
        "sticker-01",
        { type: "mechanismPart", partId: "birthday-cake-base" }
      ),
    ]);
    const defaultHtml = renderToString(
      <MechanismPreview assets={[]} page={page} />
    );
    const activatedHtml = renderToString(
      <MechanismPreview assets={[]} interactionState="activated" page={page} />
    );

    expect(defaultHtml).toContain("今天给你点一支蜡烛");
    expect(defaultHtml).toContain("点一下蜡烛");
    expect(defaultHtml).not.toContain("祝你新的一岁亮晶晶");
    expect(activatedHtml).toContain("今天给你点一支蜡烛");
    expect(activatedHtml).toContain("祝你新的一岁亮晶晶");
    expect(activatedHtml).toContain(
      'data-decoration-layer="mechanismPart:birthday-cake-base::"'
    );
  });
});

function createRendererBasePage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-6",
    order: 5,
    title: { value: "第六页", origin: "user", confirmedByUser: true },
    chapter: { value: "手写测试", origin: "user", confirmedByUser: true },
    story: { value: "保留标准文本语义", origin: "user", confirmedByUser: true },
    mechanism: {
      id: "mechanism-1",
      templateId: "emotion-static",
      skin: { id: "default" },
      content: {
        headline: {
          type: "text",
          field: {
            value: "第六页",
            origin: "user",
            confirmedByUser: true,
          },
        },
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createCoverPage(): Page {
  return {
    ...createRendererBasePage(),
    title: {
      value: "通关路线开始",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-cover",
      templateId: "cover",
      skin: { id: "default" },
      content: {
        bookTitle: {
          type: "text",
          field: {
            value: "通关路线开始",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        coverImage: {
          type: "asset",
          asset: {
            ref: { source: "project", assetId: "asset-cover-photo" },
          },
        },
        openingHint: {
          type: "text",
          field: {
            value: "翻开这一关",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        subtitle: {
          type: "text",
          field: {
            value: "大阪旅行记忆书",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
  };
}

function withDecorations(page: Page, decorations: PageDecoration[]): Page {
  return {
    ...page,
    layout: {
      ...page.layout,
      decorations,
    },
  };
}

function createDecoration(
  id: string,
  kind: PageDecorationKind,
  variantId: string,
  anchor: PageDecorationAnchor = { type: "page" },
  overrides: Partial<PageDecoration> = {}
): PageDecoration {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    anchor,
    createdAt: now,
    id,
    kind,
    placement: {
      height: kind === "tape" ? 42 : 88,
      rotation: -4,
      width: kind === "tape" ? 220 : 88,
      x: 24,
      y: 32,
      zIndex: 7,
    },
    title: id,
    updatedAt: now,
    variantId,
    ...overrides,
  };
}

function createLightRevealPage(): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-light-reveal",
      templateId: "light-reveal",
      skin: { id: "default" },
content: {
        darkLayerText: {
          type: "text",
          field: {
            value: "可见短句",
            origin: "user",
            confirmedByUser: true,
          },
        },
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

function createPageWithTextLayout(): Page {
  return {
    ...createRendererBasePage(),
    layout: {
      textNodes: [
        {
          id: "text-pageField-title",
          binding: { type: "mechanismSlot", slotId: "headline" },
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
    ...createLightRevealPage(),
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
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-pull-tab",
      templateId: "pull-tab",
      skin: { id: "default" },
content: {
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

function createFortuneDrawPage(): Page {
  return {
    ...createRendererBasePage(),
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
  };
}

function createRetroGachaponPage(): Page {
  return {
    ...createRendererBasePage(),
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
  };
}

function createScratchCardPage(): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-scratch-card",
      templateId: "scratch-card",
      skin: { id: "default" },
      content: {
        dateLabel: {
          type: "text",
          field: {
            value: "2026.05.20",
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
        prizeText: {
          type: "text",
          field: {
            value: "奖励：一个拥抱",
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
        scratchTitle: {
          type: "text",
          field: {
            value: "今日兑奖",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
  };
}

function createBirthdayCakePage(): Page {
  return {
    ...createRendererBasePage(),
    title: {
      value: "生日快乐",
      origin: "ai",
      confirmedByUser: false,
    },
    mechanism: {
      id: "mechanism-birthday-cake",
      templateId: "birthday-cake",
      skin: { id: "default" },
      content: {
        cakeTitle: {
          type: "text",
          field: {
            value: "今天给你点一支蜡烛",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        wishText: {
          type: "text",
          field: {
            value: "祝你新的一岁亮晶晶",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        cakeHint: {
          type: "text",
          field: {
            value: "点一下蜡烛",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
  };
}

function createLuckyWheelPage(): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-lucky-wheel",
      templateId: "lucky-wheel",
      skin: { id: "default" },
      content: {
        resultText: {
          type: "text",
          field: {
            value: "中奖：今晚一起散步。",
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
        wheelTitle: {
          type: "text",
          field: {
            value: "今日幸运盘",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
  };
}

function createLikeButtonPage(): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-like-button",
      templateId: "like-button",
      skin: { id: "default" },
      content: {
        likeHint: {
          type: "text",
          field: {
            value: "点一下送出这个赞",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        likePrompt: {
          type: "text",
          field: {
            value: "这一刻值得一个赞",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        likeResponse: {
          type: "text",
          field: {
            value: "已点赞：你真的很棒。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        likeTitle: {
          type: "text",
          field: {
            value: "给今天点赞",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
  };
}

function createWishBottlePage(): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-wish-bottle",
      templateId: "wish-bottle",
      skin: { id: "default" },
      content: {
        bottleLabel: {
          type: "text",
          field: {
            value: "WISH",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        openHint: {
          type: "text",
          field: {
            value: "打开瓶塞",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        signature: {
          type: "text",
          field: {
            value: "from me",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        wishText: {
          type: "text",
          field: {
            value: "愿望会轻轻亮起来。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
      },
    },
  };
}

function createImageAsset(id: string, filePath: string): Asset {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id,
    type: "photo",
    origin: "user",
    title: {
      value: "项目照片",
      origin: "user",
      confirmedByUser: true,
    },
    file: {
      path: filePath,
      mimeType: "image/jpeg",
    },
    people: { value: [], origin: "user", confirmedByUser: true },
    tags: { value: ["照片"], origin: "user", confirmedByUser: true },
    suggestedUses: {
      value: ["polaroid"],
      origin: "user",
      confirmedByUser: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createTextAsset(id: string): Asset {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id,
    type: "text",
    origin: "user",
    title: {
      value: "手写便签",
      origin: "user",
      confirmedByUser: true,
    },
    text: {
      value: "她说今天要开心",
      origin: "user",
      confirmedByUser: true,
    },
    people: { value: [], origin: "user", confirmedByUser: true },
    tags: { value: ["便签"], origin: "user", confirmedByUser: true },
    suggestedUses: {
      value: ["emotion-static"],
      origin: "user",
      confirmedByUser: true,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createPolaroidPage(): Page {
  return {
    ...createRendererBasePage(),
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
  };
}

function createOpenWindowPage(): Page {
  return {
    ...createRendererBasePage(),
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
          asset: { ref: { source: "project", assetId: "asset-open-window-photo" } },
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
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function createPocketPage(
  pocketAssetIds = ["asset-pocket-photo", "asset-pocket-ticket"]
): Page {
  return {
    ...createRendererBasePage(),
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
        pocketItems: {
          type: "assetGroup",
          assets: pocketAssetIds.map((assetId) => ({ ref: { source: "project" as const, assetId } })),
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
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-accordion",
      templateId: "accordion",
      skin: { id: "default" },
content: {
        accordionItems: {
          type: "assetGroup",
          assets: ["asset-accordion-photo", "asset-accordion-ticket"].map((assetId) => ({ ref: { source: "project" as const, assetId } })),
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
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-stop-motion-fireworks",
      templateId: "stop-motion-fireworks",
      skin: { id: "default" },
content: {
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
                assets: summaryAssetIds.map((assetId) => ({
                  ref: { source: "project" as const, assetId },
                })),
              },
            }
          : {}),
      },
    },
  };
}

function createFilmProjectorPage(projectedPhotoId?: string): Page {
  return {
    ...createRendererBasePage(),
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
        ...(projectedPhotoId
          ? {
              projectedPhoto: {
                type: "asset" as const,
                asset: {
                  ref: { source: "project" as const, assetId: projectedPhotoId },
                },
              },
            }
          : {}),
      },
    },
  };
}

function createPianoPage(): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-piano",
      settings: { songId: "two-tigers" },
      templateId: "piano",
      skin: { id: "default" },
content: {
        captionText: {
          type: "text",
          field: {
            value: "每个音符都会飘出来。",
            origin: "ai",
            confirmedByUser: false,
          },
        },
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
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-emotion-static",
      templateId: "emotion-static",
      skin: { id: "default" },
      settings: {
        emotionStaticVariant: "quote",
      },
      content: {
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

function createMaterialNotePage(featureAssetId: string): Page {
  const page = createEmotionStaticPage(true);

  return {
    ...page,
    mechanism: {
      ...page.mechanism,
      settings: {
        emotionStaticVariant: "material-note",
      },
      content: {
        ...page.mechanism.content,
        featureAsset: {
          type: "asset",
          asset: {
            ref: {
              source: "project",
              assetId: featureAssetId,
            },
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
      createdAt: now,
      updatedAt: now,
    };
  });
}

function createFilmProjectorAssets(): Asset[] {
  const now = "2026-05-17T00:00:00.000Z";

  return [
    {
      id: "asset-film-photo",
      type: "photo",
      origin: "user",
      title: {
        value: "幕布上的照片",
        origin: "user",
        confirmedByUser: true,
      },
      description: {
        value: "旧电影里出现的那一帧",
        origin: "user",
        confirmedByUser: true,
      },
      file: {
        path: "/tmp/film-photo.jpg",
        mimeType: "image/jpeg",
      },
      people: { value: [], origin: "user", confirmedByUser: true },
      tags: { value: ["电影感"], origin: "user", confirmedByUser: true },
      suggestedUses: {
        value: ["film-projector"],
        origin: "user",
        confirmedByUser: true,
      },
      createdAt: now,
      updatedAt: now,
    },
  ];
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
      createdAt: now,
      updatedAt: now,
    },
  ];
}
