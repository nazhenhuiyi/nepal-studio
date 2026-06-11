import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import { assetUsesForSlotValue } from "@shared/mechanisms/asset-slots";
import { isBuiltinMechanismAssetId } from "@shared/mechanisms/builtin-assets";
import { mechanismTemplates } from "@shared/mechanisms/templates";
import { STAMP_IMAGE_FITS, STAMP_TEMPLATE_IDS } from "@shared/postage-stamp-composition";
import schema from "@shared/schemas/project-document.schema.json";
import {
  ASSET_CAPABILITIES,
  ASSET_TYPES,
  ASSET_USES,
  CANVAS_PAPER_PRESET_IDS,
  MECHANISM_TEMPLATE_IDS,
  ORIGINS,
  PAGE_DECORATION_KINDS,
  PAGE_TEXT_ALIGNMENTS,
  PAGE_TEXT_EMPHASIS_TREATMENTS,
  PAGE_TEXT_EXPRESSION_PRESETS,
  PAGE_TEXT_FONT_FAMILIES,
  PAGE_TEXT_FONT_WEIGHTS,
} from "@shared/types";
import sampleProject from "@shared/fixtures/sample-project.json";

const now = "2026-05-17T00:00:00.000Z";

describe("project document schema", () => {
  it("accepts the empty draft fixture", () => {
    expectValidProject(sampleProject, "empty draft fixture");
  });

  it("keeps supported mechanism ids aligned with the template catalog", () => {
    const mechanismEnum =
      schema.$defs.mechanismInstance.properties.templateId.enum;

    expect(mechanismEnum).toEqual(MECHANISM_TEMPLATE_IDS);
    expect(mechanismEnum).toEqual(
      mechanismTemplates.map((template) => template.id)
    );
  });

  it("requires concise metadata for template slots and variants", () => {
    for (const template of mechanismTemplates) {
      expect(template.description.trim().length).toBeGreaterThan(0);
      expect(template.bestFor.length).toBeGreaterThan(0);
      expect(template.variants.length).toBeGreaterThan(0);
      expect(template.variants.map((variant) => variant.id)).toContain(
        "default"
      );
      for (const slot of template.contentSlots) {
        expect(slot.purpose.trim().length).toBeGreaterThan(0);

        if (slot.type === "asset" || slot.type === "assetCollection") {
          expect(slot.role).toBe("content");
        }
      }

      for (const variant of template.variants) {
        for (const value of Object.values(variant.defaultSlots)) {
          for (const assetUse of assetUsesForSlotValue(value)) {
            expect(assetUse.ref.source).toBe("builtin");

            if (assetUse.ref.source === "builtin") {
              expect(isBuiltinMechanismAssetId(assetUse.ref.id)).toBe(true);
            }
          }
        }
      }
    }
  });

  it("keeps schema enums aligned with shared type constants", () => {
    expect(schema.$defs.origin.enum).toEqual(ORIGINS);
    expect(schema.$defs.assetCapability.enum).toEqual(ASSET_CAPABILITIES);
    expect(schema.$defs.paperPresetId.enum).toEqual(CANVAS_PAPER_PRESET_IDS);
    expect(schema.$defs.asset.properties.type.enum).toEqual(ASSET_TYPES);
    expect(schema.$defs.fieldAssetUses.properties.value.items.enum).toEqual(
      ASSET_USES
    );
    expect(schema.$defs.pageTextStyle.properties.fontFamily.enum).toEqual(
      PAGE_TEXT_FONT_FAMILIES
    );
    expect(schema.$defs.pageTextStyle.properties.fontWeight.enum).toEqual(
      PAGE_TEXT_FONT_WEIGHTS
    );
    expect(schema.$defs.pageTextStyle.properties.textAlign.enum).toEqual(
      PAGE_TEXT_ALIGNMENTS
    );
    expect(schema.$defs.pageTextExpression.properties.preset.enum).toEqual(
      PAGE_TEXT_EXPRESSION_PRESETS
    );
    expect(schema.$defs.pageTextEmphasis.properties.treatment.enum).toEqual(
      PAGE_TEXT_EMPHASIS_TREATMENTS
    );
    expect(schema.$defs.pageDecoration.properties.kind.enum).toEqual(
      PAGE_DECORATION_KINDS
    );
    expect(schema.$defs.stampComposition.properties.templateId.enum).toEqual(
      STAMP_TEMPLATE_IDS
    );
    expect(schema.$defs.stampComposition.properties.imageFit.enum).toEqual(
      STAMP_IMAGE_FITS
    );
  });

  it("accepts metadata-origin fields for file-derived facts", () => {
    const project = {
      schemaVersion: 2,
      assets: [
        {
          id: "asset-with-metadata",
          type: "photo",
          origin: "user",
          title: field("照片里的坐标"),
          dateHint: {
            value: "EXIF 拍摄时间：2025-09-22T12:58:22+09:00；GPS：34.667966,135.430435",
            origin: "metadata",
            confirmedByUser: true,
            sourceIds: ["asset-with-metadata"],
          },
          people: field([]),
          tags: {
            value: ["GPS 坐标"],
            origin: "metadata",
            confirmedByUser: true,
            sourceIds: ["asset-with-metadata"],
          },
          suggestedUses: field(["decoration"]),
          createdAt: now,
          updatedAt: now,
        },
      ],
      pages: [],
      createdAt: now,
      updatedAt: now,
    };

    expectValidProject(project, "metadata-origin fields");
  });

  it("accepts optional AI derivation metadata on project assets", () => {
    const project = {
      schemaVersion: 2,
      assets: [
        {
          id: "asset-generated-paper-doll",
          type: "other",
          origin: "ai",
          title: field("剪纸小人"),
          description: field("由原始照片生成的机关道具。"),
          file: {
            path: "assets/generated/source-photo/asset-generated-paper-doll.png",
            mimeType: "image/png",
            sizeBytes: 1024,
          },
          people: field([]),
          tags: field(["AI变体", "paper-doll"]),
          suggestedUses: field(["pull-tab"]),
          capabilities: ["paper-doll", "transparent-cutout"],
          derivation: {
            sourceAssetIds: ["source-photo"],
            model: "codex-image_gen",
            prompt: "Make a paper doll.",
            outputCapability: "paper-doll",
            createdAt: now,
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      pages: [],
      createdAt: now,
      updatedAt: now,
    };

    expectValidProject(project, "asset derivation metadata");
  });

  it("accepts pages without a stored status", () => {
    const project = {
      schemaVersion: 2,
      assets: [],
      pages: [
        {
          id: "page-derived-status",
          order: 0,
          title: field("不再存状态"),
          chapter: field("派生状态"),
          story: field("页面状态由校验器计算。"),
          mechanism: {
            id: "mechanism-derived-status",
            templateId: "polaroid",
            variantId: "default",
            content: {
              photoCaption: textSlot("背面"),
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expectValidProject(project, "page without stored status");
  });

  it("rejects removed page legacy fields", () => {
    const page = {
      id: "page-no-legacy-fields",
      order: 0,
      title: field("不再存旧字段"),
      chapter: field("正式数据层"),
      story: field("页面文字和机关文字已经分层。"),
      mechanism: {
        id: "mechanism-no-legacy-fields",
        templateId: "polaroid",
        variantId: "default",
        content: {
          photoCaption: textSlot("背面"),
        },
      },
      caption: field("旧页面短句"),
      hiddenNote: field("旧隐藏文字"),
      status: "preview-ready",
      createdAt: now,
      updatedAt: now,
    };
    const project = {
      schemaVersion: 2,
      assets: [],
      pages: [page],
      createdAt: now,
      updatedAt: now,
    };

    expectInvalidProject(project, "removed page legacy fields");
  });

  it("rejects mechanism visual overrides", () => {
    const project = {
      schemaVersion: 2,
      assets: [],
      pages: [
        {
          id: "page-no-visual-overrides",
          order: 0,
          title: field("不支持视觉覆盖"),
          chapter: field("正式数据层"),
          story: field("机关外观只能通过 variantId 选择。"),
          mechanism: {
            id: "mechanism-no-visual-overrides",
            templateId: "pocket",
            variantId: "default",
            content: {},
            visualOverrides: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const errors = expectInvalidProject(project, "mechanism visual overrides");

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instancePath: "/pages/0/mechanism",
          keyword: "additionalProperties",
          params: { additionalProperty: "visualOverrides" },
        }),
      ])
    );
  });

  it("rejects linkedPageIds on assets", () => {
    const project = {
      schemaVersion: 2,
      assets: [
        {
          id: "asset-with-link-index",
          type: "photo",
          origin: "user",
          title: field("旧反向索引"),
          people: field([]),
          tags: field([]),
          suggestedUses: field(["decoration"]),
          linkedPageIds: ["page-1"],
          createdAt: now,
          updatedAt: now,
        },
      ],
      pages: [],
      createdAt: now,
      updatedAt: now,
    };

    expectInvalidProject(project, "asset linkedPageIds");
  });

  it("accepts a page with structured layout, text nodes, and decorations", () => {
    const project = {
      schemaVersion: 2,
      assets: [],
      pages: [
        {
          id: "page-6",
          order: 5,
          title: field("第六页"),
          chapter: field("手写测试"),
          story: field("保留标准文本语义"),
          layout: {
            decorations: [
              {
                id: "decoration-1",
                kind: "sticker",
                decorationAssetId: "gold-star",
                placement: {
                  x: 512,
                  y: 82,
                  width: 64,
                  height: 64,
                  rotation: 8,
                  zIndex: 8,
                },
                title: "小星星",
                text: "520",
                tint: "#f7c85f",
                maskId: "circle",
                createdAt: now,
                updatedAt: now,
              },
              {
                id: "decoration-2",
                kind: "tape",
                decorationAssetId: "tape-pattern-01",
                maskId: "tape-mask-01",
                anchor: {
                  type: "mechanismPart",
                  partId: "pocket-card",
                },
                placement: {
                  x: 24,
                  y: 36,
                  width: 220,
                  height: 42,
                  rotation: -3,
                  zIndex: 9,
                },
                title: "纸胶带",
                createdAt: now,
                updatedAt: now,
              },
              {
                id: "decoration-generated-birthday",
                kind: "sticker",
                decorationAssetId: "asset-generated-birthday-magnet",
                assetRef: {
                  source: "project",
                  assetId: "asset-generated-birthday-magnet",
                },
                anchor: {
                  type: "mechanismPart",
                  partId: "polaroid-paper",
                  side: "front",
                },
                placement: {
                  x: 420,
                  y: 620,
                  width: 142,
                  height: 174,
                  rotation: -6,
                  zIndex: 11,
                },
                title: "生日冰箱贴",
                createdAt: now,
                updatedAt: now,
              },
            ],
            paperPresetId: "aged",
            textNodes: [
              {
                id: "text-pageField-title",
                binding: { type: "pageField", field: "title" },
                placement: {
                  x: 80,
                  y: 92,
                  width: 560,
                  height: 96,
                  rotation: -1,
                  zIndex: 2,
                },
                style: {
                  color: "#2459bc",
                  fontFamily: "kaiti",
                  fontSize: 28,
                  fontWeight: 600,
                  lineHeight: 1.45,
                  textAlign: "center",
                },
                expression: {
                  preset: "birthday-bright",
                  emphasis: [
                    {
                      text: "生日快乐",
                      treatment: "hero-underline",
                    },
                  ],
                },
              },
              {
                id: "text-mechanismSlot-revealText",
                anchor: {
                  type: "mechanismPart",
                  partId: "card",
                },
                binding: { type: "mechanismSlot", slotId: "revealText" },
                placement: {
                  x: 118,
                  y: 360,
                  width: 484,
                  height: 150,
                  rotation: 0,
                  zIndex: 3,
                },
              },
            ],
          },
          mechanism: {
            id: "mechanism-1",
            templateId: "emotion-static-letter",
            variantId: "default",
            content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expectValidProject(project, "structured layout page");
  });

  it("rejects page doodles in the current project schema", () => {
    const project = {
      schemaVersion: 2,
      assets: [],
      pages: [
        {
          id: "page-with-legacy-doodles",
          order: 0,
          title: field("旧涂鸦页"),
          chapter: field("章节"),
          story: field("故事"),
          doodles: [],
          mechanism: {
            id: "mechanism-1",
            templateId: "emotion-static-letter",
            variantId: "default",
            content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    const errors = expectInvalidProject(project, "legacy page doodles");

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instancePath: "/pages/0",
          keyword: "additionalProperties",
          params: { additionalProperty: "doodles" },
        }),
      ])
    );
  });

  it("requires composition data for postage stamp decorations", () => {
    const stampDecoration = {
      id: "decoration-stamp",
      kind: "postage-stamp",
      decorationAssetId: "landscape-classic",
      assetRef: {
        source: "project",
        assetId: "asset-stamp-content",
      },
      placement: {
        x: 120,
        y: 140,
        width: 204,
        height: 153,
        rotation: -2,
        zIndex: 80,
      },
      stampComposition: {
        templateId: "landscape-classic",
        imageFit: "contain",
        imagePosition: { x: 0.5, y: 0.5 },
        backgroundColor: "#f3eddf",
        seed: 42,
      },
      createdAt: now,
      updatedAt: now,
    };
    const project = {
      schemaVersion: 2,
      assets: [],
      pages: [
        {
          id: "page-with-stamp",
          order: 0,
          title: field("邮票页"),
          chapter: field("章节"),
          story: field("故事"),
          layout: {
            decorations: [stampDecoration],
          },
          mechanism: {
            id: "mechanism-1",
            templateId: "emotion-static-letter",
            variantId: "default",
            content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expectValidProject(project, "postage stamp decoration composition");

    const invalidProject = {
      ...project,
      pages: [
        {
          ...project.pages[0],
          layout: {
            decorations: [
              {
                ...stampDecoration,
                stampComposition: undefined,
              },
            ],
          },
        },
      ],
    };

    delete invalidProject.pages[0].layout.decorations[0].stampComposition;
    const errors = expectInvalidProject(
      invalidProject,
      "postage stamp decoration without composition"
    );

    expect(errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          keyword: "required",
          params: { missingProperty: "stampComposition" },
        }),
      ])
    );
  });

  it("accepts editable postmark text without stamp composition", () => {
    const project = {
      schemaVersion: 2,
      assets: [],
      pages: [
        {
          id: "page-with-postmark",
          order: 0,
          title: field("邮戳页"),
          chapter: field("章节"),
          story: field("故事"),
          layout: {
            decorations: [
              {
                id: "decoration-postmark",
                kind: "postmark",
                decorationAssetId: "postmark-01",
                placement: {
                  x: 120,
                  y: 160,
                  width: 128,
                  height: 128,
                  rotation: -4,
                  zIndex: 80,
                },
                text: "2026.06.18",
                title: "蓝色航空邮戳",
                createdAt: now,
                updatedAt: now,
              },
            ],
          },
          mechanism: {
            id: "mechanism-1",
            templateId: "emotion-static-letter",
            variantId: "default",
            content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expectValidProject(project, "editable postmark text");
  });

  it("rejects invalid page text layout node contracts", () => {
    for (const fixture of invalidTextLayoutNodeFixtures()) {
      expectInvalidProject(
        projectDocument({ pages: [fixture.page] }),
        `invalid text layout fixture: ${fixture.label}`
      );
    }
  });

  it("accepts representative mechanism page fixtures", () => {
    for (const fixture of validMechanismPageFixtures()) {
      const project = projectDocument({
        assets: fixture.assets,
        pages: [fixture.page],
      });

      expectValidProject(project, `valid mechanism fixture: ${fixture.label}`);
    }
  });
});

function invalidTextLayoutNodeFixtures() {
  return [
    {
      label: "unsafe style values",
      page: schemaPage({
        id: "page-invalid-style",
        layout: {
          textNodes: [
            {
              id: "text-pageField-title",
              binding: { type: "pageField", field: "title" },
              placement: textPlacement(),
              style: {
                color: "blue",
                fontWeight: 900,
                lineHeight: 4,
                textAlign: "middle",
              },
            },
          ],
        },
      }),
    },
    {
      label: "explicit page anchor",
      page: schemaPage({
        id: "page-invalid-text-anchor",
        layout: {
          textNodes: [
            {
              anchor: { type: "page" },
              id: "text-pageField-title",
              binding: { type: "pageField", field: "title" },
              placement: textPlacement({
                height: 88,
                rotation: -2,
                width: 420,
                x: 120,
                y: 240,
                zIndex: 18,
              }),
            },
          ],
        },
        mechanism: mechanismInstance({
          templateId: "cover",
        }),
      }),
    },
    {
      label: "invalid expression",
      page: schemaPage({
        id: "page-invalid-expression",
        layout: {
          textNodes: [
            {
              id: "text-mechanismSlot-body",
              binding: { type: "mechanismSlot", slotId: "body" },
              placement: textPlacement(),
              expression: {
                preset: "shouting",
                emphasis: [{ text: "", treatment: "sparkly" }],
              },
            },
          ],
        },
      }),
    },
    {
      label: "unknown binding type",
      page: schemaPage({
        id: "page-layout",
        layout: {
          textNodes: [
            {
              id: "bad-text-node",
              binding: { type: "freeform" },
              placement: textPlacement(),
            },
          ],
        },
      }),
    },
  ];
}

function validMechanismPageFixtures() {
  return [
    {
      label: "polaroid",
      assets: [
        imageAsset("asset-polaroid-photo", {
          origin: "ai",
          title: field("毕业氛围照片"),
          file: {
            path: "/tmp/polaroid-photo.jpg",
            mimeType: "image/jpeg",
            width: 1448,
            height: 1086,
            sizeBytes: 1024,
          },
          tags: field(["拍立得", "毕业"]),
        }),
      ],
      page: schemaPage({
        id: "page-polaroid",
        order: 2,
        title: field("把今天洗出来"),
        chapter: field("毕业快照"),
        story: field("按下快门洗出毕业前的一张照片"),
        mechanism: mechanismInstance({
          id: "mechanism-polaroid",
          templateId: "polaroid",
          content: {
            photoAsset: assetSlot("asset-polaroid-photo"),
            photoCaption: textSlot("这一刻先别褪色"),
            dateLabel: textSlot("2026 夏天"),
            backNote: textSlot("以后翻到这张，记得我们真的一起亮过。"),
            shutterHint: textSlot("按下快门"),
          },
        }),
      }),
    },
    {
      label: "open-window",
      assets: [
        imageAsset("asset-window-photo", {
          origin: "ai",
          title: field("窗内占位照片"),
          tags: field(["开窗", "毕业"]),
        }),
      ],
      page: schemaPage({
        id: "page-open-window",
        order: 9,
        title: field("打开窗你会看到"),
        chapter: field("最后一次开窗"),
        story: field("打开窗以后，看见我们一起亮过。"),
        mechanism: mechanismInstance({
          id: "mechanism-open-window",
          templateId: "open-window",
          content: {
            insideNote: textSlot("你会看到，我们还是亮着的。"),
            leftDoorText: textSlot("想你"),
            openHint: textSlot("点一下开窗"),
            rightDoorText: textSlot("会亮"),
            windowImage: assetSlot("asset-window-photo"),
            windowTitle: textSlot("打开心墙"),
          },
        }),
      }),
    },
    {
      label: "pocket",
      assets: [
        imageAsset("asset-pocket-photo", {
          title: field("操场照片"),
          tags: field(["照片", "夏天"]),
          suggestedUses: field(["pocket"]),
        }),
        ticketAsset("asset-pocket-ticket", {
          title: field("展览票根"),
          tags: field(["票根"]),
          suggestedUses: field(["pocket"]),
        }),
      ],
      page: schemaPage({
        id: "page-pocket",
        order: 3,
        title: field("把碎片收好"),
        chapter: field("夏天口袋"),
        story: field("把照片、截图和票根收进口袋里"),
        mechanism: mechanismInstance({
          id: "mechanism-pocket",
          templateId: "pocket",
          content: {
            cardNotes: textSlot("第一张是操场边缘。\n第二张藏着那张票根。"),
            pocketHint: textSlot("翻一张看看"),
            pocketItems: assetCollectionSlot([
              "asset-pocket-photo",
              "asset-pocket-ticket",
            ]),
            pocketLabel: textSlot("这一袋夏天"),
          },
        }),
      }),
    },
    {
      label: "accordion",
      assets: [
        imageAsset("asset-accordion-photo", {
          title: field("路上的照片"),
          tags: field(["照片", "旅行"]),
          suggestedUses: field(["accordion"]),
        }),
        ticketAsset("asset-accordion-ticket", {
          title: field("车票"),
          tags: field(["票根"]),
          suggestedUses: field(["accordion"]),
        }),
      ],
      page: schemaPage({
        id: "page-accordion",
        order: 4,
        title: field("把这一天展开"),
        chapter: field("一段路"),
        story: field("用五折风琴页展开连续记忆"),
        mechanism: mechanismInstance({
          id: "mechanism-accordion",
          templateId: "accordion",
          content: {
            accordionItems: assetCollectionSlot([
              "asset-accordion-photo",
              "asset-accordion-ticket",
            ]),
            closingNote: textSlot("原来这一段一直都在。"),
            foldCaptions: textSlot("出发｜路上｜傍晚｜回头｜后来"),
            pullHint: textSlot("拉开这一段"),
          },
        }),
      }),
    },
    ...[
      "emotion-static-letter",
      "emotion-static-quote",
      "emotion-static-material-note",
    ].map((templateId) => ({
      label: templateId,
      assets: [],
      page: schemaPage({
        id: "page-emotion-static",
        order: 7,
        title: field("留白短句"),
        chapter: field("情绪页"),
        story: field("这里是一张静态手帐页，后续再填短句。"),
        mechanism: mechanismInstance({
          id: "mechanism-emotion-static",
          templateId,
          content: {
            body: textSlot(""),
            headline: textSlot(""),
            tinyNote: textSlot(""),
          },
        }),
      }),
    })),
  ];
}

function projectDocument(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 2,
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function schemaPage(overrides: Record<string, unknown> = {}) {
  return {
    id: "page-1",
    order: 0,
    title: field("标题"),
    chapter: field("章节"),
    story: field("故事"),
    mechanism: mechanismInstance(),
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function mechanismInstance(overrides: Record<string, unknown> = {}) {
  return {
    id: "mechanism-1",
    templateId: "emotion-static-letter",
    variantId: "default",
    content: {},
    ...overrides,
  };
}

function textSlot(value: string) {
  return {
    type: "text",
    field: field(value),
  };
}

function assetSlot(assetId: string) {
  return {
    type: "asset",
    asset: { ref: { source: "project", assetId } },
  };
}

function assetCollectionSlot(assetIds: string[]) {
  return {
    type: "assetCollection",
    items: assetIds.map((assetId) => ({
      asset: { ref: { source: "project", assetId } },
      id: `item-${assetId}`,
    })),
  };
}

function imageAsset(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    type: "photo",
    origin: "user",
    title: field(id),
    file: {
      path: `/tmp/${id}.jpg`,
      mimeType: "image/jpeg",
      width: 1200,
      height: 800,
      sizeBytes: 2048,
    },
    people: field([]),
    tags: field([]),
    suggestedUses: field(["decoration"]),
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function ticketAsset(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    type: "ticket",
    origin: "user",
    title: field(id),
    people: field([]),
    tags: field([]),
    suggestedUses: field([]),
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function textPlacement(overrides: Record<string, unknown> = {}) {
  return {
    x: 0,
    y: 0,
    width: 100,
    height: 40,
    rotation: 0,
    zIndex: 1,
    ...overrides,
  };
}

function field<T>(value: T) {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}

function expectValidProject(project: unknown, label: string) {
  const validate = compileProjectSchema();

  expect(validate(project), `${label}: ${JSON.stringify(validate.errors)}`).toBe(
    true
  );
}

function expectInvalidProject(project: unknown, label: string) {
  const validate = compileProjectSchema();

  expect(validate(project), label).toBe(false);

  return validate.errors ?? [];
}

function compileProjectSchema() {
  const ajv = new Ajv2020({ allErrors: true });
  addFormats(ajv);

  return ajv.compile(schema);
}
