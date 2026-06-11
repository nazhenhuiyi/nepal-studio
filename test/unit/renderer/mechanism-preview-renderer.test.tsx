import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MechanismPreview } from "@/components/mechanisms/preview/MechanismPreview";
import {
  pullTabParts,
  pullTabSlots,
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
import {
  aiField,
  aiTextSlot,
  field,
  projectAssetSlot,
  textSlot,
} from "../../helpers/project-data";

function surfaceTextLayer(layerName: string) {
  return `data-surface-layer-name="${layerName}"`;
}

function surfaceEditItem(layerName: string, slotId: string) {
  return `data-surface-edit-item="surface-text-${layerName}-mechanismSlot-${slotId}"`;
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

  it("renders local edit handles only when edit mode has a page writer", () => {
    const anchor = { type: "mechanismPart", partId: "pocket-card" } as const;
    const editableHtml = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        canvasMode="edit"
        page={withDecorations(createPocketPage(), [
          createDecoration("local-card-sticker", "sticker", "sticker-02", anchor),
        ])}
        onPageChange={() => undefined}
      />
    );
    const readOnlyHtml = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        canvasMode="edit"
        page={withDecorations(createPocketPage(), [
          createDecoration("local-card-sticker", "sticker", "sticker-02", anchor),
        ])}
      />
    );

    expect(editableHtml).toContain('data-decoration-local-edit-layer="true"');
    expect(editableHtml).toContain('data-decoration-local-edit-handle="true"');
    expect(readOnlyHtml).not.toContain('data-decoration-local-edit-layer="true"');
    expect(readOnlyHtml).not.toContain('data-decoration-local-edit-handle="true"');
  });

  it("renders pull-tab card text vertically in the moving card layer", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPullTabPageWithCardText()} />
    );

    expect(html).toContain(`data-text-layer="surface:${pullTabCardAnchorKey}"`);
    expect(html).toContain(
      `data-text-binding="mechanismSlot:${pullTabSlots.cardText.id}"`
    );
    expect(html).toContain("writing-mode:vertical-rl");
    expect(html).toContain("1234567890");
    expect(html).not.toContain("XYZ");
  });

  it("renders open window doors, inside image, and editable text layers", () => {
    const html = renderToString(
      <MechanismPreview
        assets={createOpenWindowAssets()}
        canvasMode="edit"
        page={createOpenWindowPage()}
      />
    );

    expect(html).toContain('data-open-window-state="open"');
    expect(html).toContain('data-open-window-layer="inside-image"');
    expect(html).toContain(surfaceTextLayer("open-window"));
    expect(html).toContain(surfaceTextLayer("open-window-left-door"));
    expect(html).toContain(surfaceTextLayer("open-window-right-door"));
    expect(html).toContain("打开心墙");
    expect(html).toContain("想你");
    expect(html).toContain("会亮");
    expect(html).toContain("你会看到，我们还是亮着的。");
    expect(html).toContain("writing-mode:vertical-rl");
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

  it("renders pocket card states and text layers without fake cards", () => {
    const openHtml = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        canvasMode="edit"
        interactionState="activated"
        onPageChange={() => undefined}
        page={createPocketPage()}
      />
    );
    const oneAssetHtml = renderToString(
      <MechanismPreview
        assets={createPocketAssets()}
        page={createPocketPage(["asset-pocket-photo"])}
      />
    );
    const emptyHtml = renderToString(
      <MechanismPreview assets={createPocketAssets()} page={createPocketPage([])} />
    );

    expect(openHtml).toContain('data-pocket-state="open"');
    expect(openHtml).toContain(surfaceTextLayer("pocket-card"));
    expect(openHtml).toContain(
      'data-text-binding="mechanismCollectionField:pocketItems:cardNote"'
    );
    expect(openHtml).toContain('data-pocket-card="asset-pocket-photo"');
    expect(openHtml).toContain('data-pocket-card="asset-pocket-ticket"');
    expect(openHtml).toContain(
      'data-surface-anchor-slot="mechanismPart:pocket-card::"'
    );
    expect(openHtml).toContain('data-surface-edit-item="surface-item-pocket-items"');
    expect(openHtml).toContain('data-surface-edit-render="edit-target"');
    expect(openHtml).not.toContain("empty-pocket-card");
    expect(openHtml.match(/data-pocket-card="/g) ?? []).toHaveLength(2);
    expect(openHtml).toContain("这一袋夏天");
    expect(openHtml).toContain("第二张藏着那张票根。");

    expect(oneAssetHtml).toContain('data-pocket-state="closed"');
    expect(oneAssetHtml).toContain('data-pocket-card="asset-pocket-photo"');
    expect(oneAssetHtml).not.toContain('data-pocket-card="asset-pocket-ticket"');
    expect(oneAssetHtml).not.toContain("empty-pocket-card");
    expect(oneAssetHtml.match(/data-pocket-card="/g) ?? []).toHaveLength(1);
    expect(emptyHtml).toContain('data-pocket-state="empty"');
    expect(emptyHtml).not.toContain('data-pocket-card="');
    expect(emptyHtml).not.toContain("empty-pocket-card");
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

    expect(html).not.toContain(surfaceTextLayer("accordion-note"));
    expect(html.match(/data-accordion-fold=/g)?.length).toBe(5);
    expect(html).toContain('data-accordion-fold="asset-accordion-photo"');
    expect(html).toContain("出发");
    expect(html).toContain("回头");
    expect(html).toContain("原来这一段一直都在。");
    expect(html).toContain("拉开这一段");
    expect(html).not.toContain("路上的照片");
    expect(html).not.toContain("车票");
    expect(html).not.toContain('data-surface-layer-name="accordion-manual-text"');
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

  it("renders material note feature assets from text and generated cards", () => {
    const textAsset = createTextAsset("asset-feature-note");
    const textHtml = renderToString(
      <MechanismPreview
        assets={[textAsset]}
        page={createMaterialNotePage(textAsset.id)}
      />
    );
    const imageAsset: Asset = {
      ...createImageAsset("asset-feature-card", "assets/generated/card.png"),
      capabilities: ["magnet-card", "transparent-cutout"],
    };
    const imageHtml = renderToString(
      <MechanismPreview
        assets={[imageAsset]}
        page={createMaterialNotePage(imageAsset.id)}
      />
    );

    expect(textHtml).toContain('data-emotion-static-layer="feature-card"');
    expect(textHtml).toContain("手写便签");
    expect(textHtml).toContain("她说今天要开心");
    expect(imageHtml).toContain('data-emotion-static-layer="feature-card"');
    expect(imageHtml).toContain('data-emotion-static-fit="contain"');
  });

});

function createRendererBasePage(): Page {
  const now = "2026-05-17T00:00:00.000Z";

  return {
    id: "page-6",
    order: 5,
    title: field("第六页"),
    chapter: field("手写测试"),
    story: field("保留标准文本语义"),
    mechanism: {
      id: "mechanism-1",
      templateId: "emotion-static-letter",
      variantId: "default",
      content: {
        headline: textSlot("第六页"),
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function createCoverPage(): Page {
  return {
    ...createRendererBasePage(),
    title: aiField("通关路线开始", { confirmedByUser: false }),
    mechanism: {
      id: "mechanism-cover",
      templateId: "cover",
      variantId: "default",
      content: {
        bookTitle: aiTextSlot("通关路线开始", { confirmedByUser: false }),
        coverImage: projectAssetSlot("asset-cover-photo"),
        openingHint: aiTextSlot("翻开这一关", { confirmedByUser: false }),
        subtitle: aiTextSlot("大阪旅行记忆书", { confirmedByUser: false }),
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

function createPullTabPageWithCardText(): Page {
  return {
    ...createRendererBasePage(),
    mechanism: {
      id: "mechanism-pull-tab",
      templateId: pullTabTemplateId,
      variantId: "default",
      content: {
        [pullTabSlots.cardText.id]: textSlot("123456789012345678901234567890XYZ"),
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
    title: field("项目照片"),
    file: {
      path: filePath,
      mimeType: "image/jpeg",
    },
    people: field([]),
    tags: field(["照片"]),
    suggestedUses: field<Asset["suggestedUses"]["value"]>(["polaroid"]),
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
    title: field("手写便签"),
    text: field("她说今天要开心"),
    people: field([]),
    tags: field(["便签"]),
    suggestedUses: field<Asset["suggestedUses"]["value"]>(["emotion-static"]),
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
        photoAsset: projectAssetSlot("asset-polaroid-photo"),
        photoCaption: aiTextSlot("这一刻先别褪色", { confirmedByUser: false }),
        dateLabel: aiTextSlot("2026 夏天", { confirmedByUser: false }),
        backNote: aiTextSlot("以后翻到这张，记得我们真的一起亮过。", {
          confirmedByUser: false,
        }),
        shutterHint: aiTextSlot("按下快门", { confirmedByUser: false }),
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
        insideNote: aiTextSlot("你会看到，我们还是亮着的。", {
          confirmedByUser: false,
        }),
        leftDoorText: aiTextSlot("想你", { confirmedByUser: false }),
        openHint: aiTextSlot("点一下开窗", { confirmedByUser: false }),
        rightDoorText: aiTextSlot("会亮", { confirmedByUser: false }),
        windowImage: projectAssetSlot("asset-open-window-photo"),
        windowTitle: aiTextSlot("打开心墙", { confirmedByUser: false }),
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
      title: aiField("窗内占位照片", { confirmedByUser: false }),
      file: {
        path: "/tmp/open-window-photo.jpg",
        mimeType: "image/jpeg",
      },
      people: aiField([], { confirmedByUser: false }),
      tags: aiField(["开窗", "毕业"], { confirmedByUser: false }),
      suggestedUses: aiField<Asset["suggestedUses"]["value"]>(["decoration"], {
        confirmedByUser: false,
      }),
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
        pocketHint: aiTextSlot("翻一张看看", { confirmedByUser: false }),
        pocketItems: assetCollectionWithTextFields(pocketAssetIds, "cardNote", [
          "第一张是操场边缘。",
          "第二张藏着那张票根。",
        ]),
        pocketLabel: aiTextSlot("这一袋夏天", { confirmedByUser: false }),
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
        accordionItems: assetCollectionWithTextFields(
          ["asset-accordion-photo", "asset-accordion-ticket"],
          "foldCaption",
          ["出发", "回头"]
        ),
        closingNote: aiTextSlot("原来这一段一直都在。", {
          confirmedByUser: false,
        }),
        pullHint: aiTextSlot("拉开这一段", { confirmedByUser: false }),
      },
    },
  };
}

function assetCollectionWithTextFields(
  assetIds: string[],
  fieldId: string,
  values: string[]
) {
  return {
    type: "assetCollection" as const,
    items: assetIds.map((assetId, index) => ({
      asset: { ref: { source: "project" as const, assetId } },
      fields: values[index]
        ? {
            [fieldId]: aiField(values[index], { confirmedByUser: false }),
          }
        : undefined,
      id: `item-${assetId}`,
    })),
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
        body: textSlot(withText ? "今天也有被温柔接住" : ""),
        headline: textSlot(withText ? "慢慢来" : ""),
        tinyNote: textSlot(withText ? "留在这里" : ""),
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
        featureAsset: projectAssetSlot(featureAssetId),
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
      title: field("操场照片"),
      description: field("光落在操场边缘的那一张"),
      file: {
        path: "/tmp/pocket-photo.jpg",
        mimeType: "image/jpeg",
      },
      people: field([]),
      tags: field(["照片"]),
      suggestedUses: field<Asset["suggestedUses"]["value"]>(["pocket"]),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "asset-pocket-ticket",
      type: "ticket",
      origin: "user",
      title: field("展览票根"),
      people: field([]),
      tags: field(["票根"]),
      suggestedUses: field<Asset["suggestedUses"]["value"]>(["pocket"]),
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
      title: field("路上的照片"),
      description: field("午后经过桥边的那一张"),
      file: {
        path: "/tmp/accordion-photo.jpg",
        mimeType: "image/jpeg",
      },
      people: field([]),
      tags: field(["照片"]),
      suggestedUses: field<Asset["suggestedUses"]["value"]>(["accordion"]),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "asset-accordion-ticket",
      type: "ticket",
      origin: "user",
      title: field("车票"),
      people: field([]),
      tags: field(["票根"]),
      suggestedUses: field<Asset["suggestedUses"]["value"]>(["accordion"]),
      createdAt: now,
      updatedAt: now,
    },
  ];
}
