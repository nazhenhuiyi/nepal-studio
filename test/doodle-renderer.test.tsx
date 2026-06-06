import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MechanismPreview } from "@/components/mechanisms/preview/MechanismPreview";
import { coverTemplate } from "@shared/mechanisms/cover";
import {
  pullTabParts,
  pullTabSlots,
  pullTabSurfaceItems,
  pullTabTemplateId,
} from "@shared/mechanisms/pull-tab";
import { pageDecorationAnchorKey } from "@shared/page-decoration-anchor";
import type {
  Asset,
  Page,
  PageDecoration,
  PageDecorationAnchor,
  PageDecorationKind,
} from "@shared/types";

function surfaceTextLayer(layerName: string) {
  return `data-surface-layer-name="${layerName}"`;
}

function surfaceEditItem(layerName: string, slotId: string) {
  return `data-surface-edit-item="surface-text-${layerName}-mechanismSlot-${slotId}"`;
}

function surfaceAssetEditItem(itemId: string) {
  return `data-surface-edit-item="${itemId}"`;
}

const pullTabCardAnchorKey = pageDecorationAnchorKey(pullTabParts.card.anchor);

describe("mechanism renderer smoke", () => {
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

  it("renders project cover as the open-book control when wired by the reader", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        onCoverOpen={() => undefined}
        page={createCoverPage()}
      />
    );

    expect(html).toContain('data-cover-action="open-book"');
    expect(html).toContain('aria-label="打开记忆书"');
    expect(html).toContain('role="button"');
  });

  it("keeps the cover template converged to one variant", () => {
    expect(coverTemplate.variants.map((variant) => variant.id)).toEqual([
      "default",
    ]);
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
        anchor: pullTabParts.card.anchor,
        id: "birthday-pull-tab-magnet",
        layer: pullTabCardAnchorKey,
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
        anchor: pullTabParts.card.anchor,
        assets: [],
        layer: pullTabCardAnchorKey,
        page: createPullTabPageWithCardText(),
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

  it("renders pull-tab card text vertically in the moving card layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPullTabPageWithCardText()} />
    );
    const cardLayerStart = html.indexOf(
      `data-text-layer="surface:${pullTabCardAnchorKey}"`
    );
    const cardTextStart = html.indexOf(
      `data-text-binding="mechanismSlot:${pullTabSlots.cardText.id}"`
    );

    expect(cardLayerStart).toBeGreaterThan(-1);
    expect(cardTextStart).toBeGreaterThan(cardLayerStart);
    expect(html.slice(cardTextStart, cardTextStart + 420)).toContain(
      "writing-mode:vertical-rl"
    );
    expect(html).toContain("1234567890");
    expect(html).not.toContain("XYZ");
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
    expect(html).toContain('data-open-window-state="open"');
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
    expect(html).toContain('data-open-window-state="closed"');
    expect(html.slice(revealStart - 160, revealStart + 240)).toContain(
      'aria-hidden="true"'
    );
  });

  it("renders pocket cards and pocket text layers", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        canvasMode="edit"
        interactionState="activated"
        onPageChange={() => undefined}
        page={createPocketPage()}
      />
    );
    const activeCardStart = html.indexOf('data-pocket-layer="active-card"');
    const pocketFrontStart = html.indexOf('data-pocket-layer="pocket-front"');
    const cardTextLayerStart = html.indexOf(surfaceTextLayer("pocket-card"));
    const cardNoteStart = html.indexOf(
      'data-text-binding="mechanismCollectionField:pocketItems:cardNote"'
    );

    expect(html).toContain('data-pocket-material="warm-paper"');
    expect(html).toContain('data-pocket-structure="dom-svg"');
    expect(html).toContain('data-mechanism-material-layer="stage"');
    expect(html).toContain('data-mechanism-material-edge="soft"');
    expect(html).toContain('data-pocket-layer="fan-cards"');
    expect(html).toContain('data-pocket-state="open"');
    expect(html).toContain('data-pocket-layer="drawn-cards"');
    expect(html).toContain('data-pocket-layer="drawn-card"');
    expect(html).toContain('data-pocket-layer="inner-shadow"');
    expect(html).toContain('data-pocket-layer="card-surface"');
    expect(html).toContain('data-pocket-layer="card-image-frame"');
    expect(html).toContain('data-pocket-layer="card-image-paper"');
    expect(html).toContain('data-pocket-layer="card-note-panel"');
    expect(html).toContain('data-pocket-layer="pocket-back-panel"');
    expect(html).toContain('data-pocket-layer="pocket-cavity-shadow"');
    expect(html).toContain('data-pocket-layer="pocket-surface"');
    expect(html).toContain('data-pocket-layer="pocket-mouth-cut-edge"');
    expect(html).toContain('data-pocket-layer="pocket-mouth-rim"');
    expect(html).toContain('data-pocket-layer="pocket-mouth-highlight"');
    expect(html).toContain('data-pocket-layer="pocket-paper-wash"');
    expect(html).toContain('data-pocket-layer="pocket-stitched-seam"');
    expect(html).toContain('data-pocket-layer="pocket-bottom-sag"');
    expect(html).toContain('data-mechanism-material-layer="image-overlay"');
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
    expect(html).toContain('aria-label="编辑插槽：口袋小卡片组"');
    expect(html).not.toContain("empty-pocket-card");
    expect(html.match(/data-pocket-card="/g) ?? []).toHaveLength(2);
    expect(html).toContain("这一袋夏天");
    expect(html).toContain("第二张藏着那张票根。");
  });

  it("maps pocket material variants to shared paper skins", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        interactionState="activated"
        page={createPocketPage(undefined, "printed-ticket")}
      />
    );

    expect(html).toContain('data-pocket-material="printed-ticket"');
    expect(html).toContain('data-pocket-state="open"');
    expect(html).toContain('data-mechanism-material-edge="ticket"');
    expect(html).toContain('data-mechanism-material-layer="ticket-perforation"');
    expect(html).toContain('data-mechanism-material-layer="print-grain"');
    expect(html).toContain('data-pocket-layer="pocket-front-shadow"');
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
        itemId: "surface-item-photo-asset",
        label: "拍立得照片",
        page: createPolaroidPage(),
      },
      {
        itemId: "surface-item-window-image",
        label: "窗后画面",
        page: createOpenWindowPage(),
      },
      {
        itemId: cardSurfaceItemId(),
        label: "抽出的票根内容",
        page: createPullTabPageWithCardText(),
      },
      {
        itemId: "surface-item-feature-asset",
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

    expect(html).toContain('data-pocket-state="closed"');
    expect(html).toContain('data-pocket-layer="fan-cards"');
    expect(html).toContain('data-pocket-layer="pocket-hidden-stack"');
    expect(html).not.toContain('data-pocket-layer="active-card"');
    expect(html).not.toContain('data-pocket-layer="drawn-cards"');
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
    expect(html).toContain('data-pocket-state="empty"');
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

    expect(html).toContain('data-accordion-material="warm-paper"');
    expect(html).toContain('data-mechanism-material-layer="stage"');
    expect(html).toContain('data-mechanism-material-edge="soft"');
    expect(html).toContain('data-accordion-layer="background-decor"');
    expect(html).toContain('data-accordion-layer="fold-back-strip"');
    expect(html).toContain('data-accordion-layer="fold-back-paper"');
    expect(html).toContain('data-accordion-layer="fold-back-seam"');
    expect(html).toContain('data-accordion-layer="fold-paper"');
    expect(html).toContain('data-accordion-layer="fold-paper-fibers"');
    expect(html).toContain('data-accordion-layer="fold-bottom-wash"');
    expect(html).toContain('data-accordion-layer="fold-image-frame"');
    expect(html).toContain('data-accordion-layer="fold-image-paper"');
    expect(html).toContain('data-accordion-layer="fold-image-pressed-edge"');
    expect(html).toContain('data-mechanism-material-layer="image-overlay"');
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
    expect(html).not.toContain('data-surface-layer-name="accordion-manual-text"');
  });

  it("maps accordion material variants to shared paper skins", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createAccordionAssets()}
        interactionState="activated"
        page={createAccordionPage("printed-ticket")}
      />
    );

    expect(html).toContain('data-accordion-material="printed-ticket"');
    expect(html).toContain('data-accordion-state="open"');
    expect(html).toContain('data-mechanism-material-edge="ticket"');
    expect(html).toContain('data-mechanism-material-layer="ticket-perforation"');
    expect(html).toContain('data-mechanism-material-layer="print-grain"');
    expect(html).toContain('data-accordion-layer="fold-contact-shadow"');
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
    expect(html).toContain(surfaceEditItem("emotion-static-quote", "headline"));
    expect(html).toContain(surfaceEditItem("emotion-static-quote", "body"));
    expect(html).toContain(surfaceEditItem("emotion-static-quote", "tinyNote"));
    expect(html.match(/data-canvas-edit-label="true"/g) ?? []).toHaveLength(3);
    expect(html).toContain('aria-label="编辑文字：醒目短句"');
    expect(html).toContain('aria-label="编辑文字：情绪正文"');
    expect(html).toContain('aria-label="编辑文字：角落小字"');
    expect(html).not.toContain(">醒目短句<");
    expect(html).not.toContain(">情绪正文<");
    expect(html).not.toContain(">角落小字<");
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

    expect(html).toContain(surfaceTextLayer("emotion-static-quote"));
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
      templateId: "emotion-static-letter",
      variantId: "default",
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
      variantId: "default",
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
  decorationAssetId: string,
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
    decorationAssetId,
    ...overrides,
  };
}

function cardSurfaceItemId() {
  const item = pullTabSurfaceItems.find(
    (candidate) =>
      "slotId" in candidate && candidate.slotId === pullTabSlots.card.id
  );

  if (!item) {
    throw new Error("Missing card surface item.");
  }

  return item.id;
}

function createPullTabPageWithCardText(): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-pull-tab",
      templateId: pullTabTemplateId,
      variantId: "default",
      content: {
        [pullTabSlots.cardText.id]: {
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
  };
}

function createOpenWindowPage(): Page {
  return {
    ...createRendererBasePage(),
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
  pocketAssetIds = ["asset-pocket-photo", "asset-pocket-ticket"],
  variantId = "default"
): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-pocket",
      templateId: "pocket",
      variantId,
      content: {
        pocketHint: {
          type: "text",
          field: {
            value: "翻一张看看",
            origin: "ai",
            confirmedByUser: false,
          },
        },
        pocketItems: {
          type: "assetCollection",
          items: pocketAssetIds.map((assetId, index) => ({
            asset: { ref: { source: "project" as const, assetId } },
            fields: {
              cardNote: {
                value:
                  index === 0
                    ? "第一张是操场边缘。"
                    : "第二张藏着那张票根。",
                origin: "ai" as const,
                confirmedByUser: false,
              },
            },
            id: `item-${assetId}`,
          })),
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

function createAccordionPage(variantId = "default"): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-accordion",
      templateId: "accordion",
      variantId,
      content: {
        accordionItems: {
          type: "assetCollection",
          items: [
            {
              asset: {
                ref: { source: "project" as const, assetId: "asset-accordion-photo" },
              },
              fields: {
                foldCaption: {
                  value: "出发",
                  origin: "ai" as const,
                  confirmedByUser: false,
                },
              },
              id: "item-asset-accordion-photo",
            },
            {
              asset: {
                ref: { source: "project" as const, assetId: "asset-accordion-ticket" },
              },
              fields: {
                foldCaption: {
                  value: "回头",
                  origin: "ai" as const,
                  confirmedByUser: false,
                },
              },
              id: "item-asset-accordion-ticket",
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
  };
}

function createEmotionStaticPage(withText: boolean): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-emotion-static",
      templateId: "emotion-static-quote",
      variantId: "default",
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
      templateId: "emotion-static-material-note",
      variantId: "default",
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
