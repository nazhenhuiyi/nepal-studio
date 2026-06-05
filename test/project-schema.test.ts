import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import { assetUsesForSlotValue } from "../src/shared/mechanisms/asset-slots";
import { isBuiltinMechanismAssetId } from "../src/shared/mechanisms/builtin-assets";
import { mechanismTemplates } from "../src/shared/mechanisms/templates";
import schema from "../src/shared/schemas/project-document.schema.json";
import {
  ASSET_CAPABILITIES,
  ASSET_TYPES,
  ASSET_USES,
  CANVAS_PAPER_PRESET_IDS,
  EMOTION_STATIC_VARIANT_IDS,
  MECHANISM_TEMPLATE_IDS,
  ORIGINS,
  PAGE_DECORATION_KINDS,
  PAGE_TEXT_ALIGNMENTS,
  PAGE_TEXT_EMPHASIS_TREATMENTS,
  PAGE_TEXT_EXPRESSION_PRESETS,
  PAGE_TEXT_FONT_FAMILIES,
  PAGE_TEXT_FONT_WEIGHTS,
} from "../src/shared/types";
import sampleProject from "../src/shared/fixtures/sample-project.json";

describe("project document schema", () => {
  it("accepts the empty draft fixture", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);

    expect(validate(sampleProject), JSON.stringify(validate.errors)).toBe(true);
  });

  it("keeps supported mechanism ids aligned with the template catalog", () => {
    const mechanismEnum =
      schema.$defs.mechanismInstance.properties.templateId.enum;

    expect(mechanismEnum).toEqual(MECHANISM_TEMPLATE_IDS);
    expect(mechanismEnum).toEqual(
      mechanismTemplates.map((template) => template.id)
    );
  });

  it("requires concise metadata for template slots and skins", () => {
    for (const template of mechanismTemplates) {
      expect(template.description).toBeTruthy();
      expect(template.bestFor.length).toBeGreaterThan(0);
      expect(template.skins.map((skin) => skin.id)).toContain("default");
      const visualSlotIds = new Set(
        [...template.skinSlots, ...template.decorationSlots].map((slot) => slot.id)
      );

      for (const slot of [
        ...template.contentSlots,
        ...template.skinSlots,
        ...template.decorationSlots,
      ]) {
        expect(slot.purpose).toBeTruthy();

        if (slot.type === "asset" || slot.type === "assetGroup") {
          expect(["content", "skin", "decoration"]).toContain(slot.role);
        }
      }

      for (const skin of template.skins) {
        for (const [slotId, value] of Object.entries(skin.defaultSlots)) {
          expect(visualSlotIds.has(slotId)).toBe(true);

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
    expect(
      schema.$defs.mechanismSettings.properties.emotionStaticVariant.enum
    ).toEqual(EMOTION_STATIC_VARIANT_IDS);
  });

  it("accepts metadata-origin fields for file-derived facts", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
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

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts optional AI derivation metadata on project assets", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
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

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts pages without a stored status", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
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
            templateId: "scratch-card",
            skin: { id: "default" },
content: {
              hiddenText: { type: "text", field: field("背面") },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("rejects removed page legacy fields", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const page = {
      id: "page-no-legacy-fields",
      order: 0,
      title: field("不再存旧字段"),
      chapter: field("正式数据层"),
      story: field("页面文字和机关文字已经分层。"),
      mechanism: {
        id: "mechanism-no-legacy-fields",
        templateId: "scratch-card",
        skin: { id: "default" },
content: {
          hiddenText: { type: "text", field: field("背面") },
        },
      },
      caption: field("旧页面短句"),
      hiddenNote: field("旧隐藏文字"),
      status: "preview-ready",
      createdAt: now,
      updatedAt: now,
    };
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [page],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project)).toBe(false);
  });

  it("rejects linkedPageIds on assets", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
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

    expect(validate(project)).toBe(false);
  });

  it("accepts a page with structured layout, text nodes, and decorations", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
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
                variantId: "gold-star",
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
                variantId: "tape-pattern-01",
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
                variantId: "asset-generated-birthday-magnet",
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
                  partId: "pull-tab-card",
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
            templateId: "emotion-static",
            skin: { id: "default" },
content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("rejects page doodles in the current project schema", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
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
            templateId: "emotion-static",
            skin: { id: "default" },
            content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project)).toBe(false);
    expect(validate.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instancePath: "/pages/0",
          keyword: "additionalProperties",
          params: { additionalProperty: "doodles" },
        }),
      ])
    );
  });

  it("rejects invalid page text style values", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-invalid-style",
          order: 0,
          title: field("布局页"),
          chapter: field("章节"),
          story: field("故事"),
          layout: {
            textNodes: [
              {
                id: "text-pageField-title",
                binding: { type: "pageField", field: "title" },
                placement: {
                  x: 0,
                  y: 0,
                  width: 100,
                  height: 40,
                  rotation: 0,
                  zIndex: 1,
                },
                style: {
                  color: "blue",
                  fontWeight: 900,
                  lineHeight: 4,
                  textAlign: "middle",
                },
              },
            ],
          },
          mechanism: {
            id: "mechanism-1",
            templateId: "emotion-static",
            skin: { id: "default" },
content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project)).toBe(false);
  });

  it("rejects explicit page anchors on text layout nodes", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-invalid-text-anchor",
          order: 0,
          title: field("布局页"),
          chapter: field("章节"),
          story: field("故事"),
          layout: {
            textNodes: [
              {
                anchor: { type: "page" },
                id: "text-pageField-title",
                binding: { type: "pageField", field: "title" },
                placement: {
                  x: 120,
                  y: 240,
                  width: 420,
                  height: 88,
                  rotation: -2,
                  zIndex: 18,
                },
              },
            ],
          },
          mechanism: {
            id: "mechanism-1",
            templateId: "cover",
            skin: { id: "default" },
            content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project)).toBe(false);
  });

  it("rejects invalid page text expression values", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-invalid-expression",
          order: 0,
          title: field("布局页"),
          chapter: field("章节"),
          story: field("故事"),
          layout: {
            textNodes: [
              {
                id: "text-mechanismSlot-body",
                binding: { type: "mechanismSlot", slotId: "body" },
                placement: {
                  x: 0,
                  y: 0,
                  width: 100,
                  height: 40,
                  rotation: 0,
                  zIndex: 1,
                },
                expression: {
                  preset: "shouting",
                  emphasis: [{ text: "", treatment: "sparkly" }],
                },
              },
            ],
          },
          mechanism: {
            id: "mechanism-1",
            templateId: "emotion-static",
            skin: { id: "default" },
            content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project)).toBe(false);
  });

  it("rejects invalid page text layout bindings", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-layout",
          order: 0,
          title: field("布局页"),
          chapter: field("章节"),
          story: field("故事"),
          layout: {
            textNodes: [
              {
                id: "bad-text-node",
                binding: { type: "freeform" },
                placement: {
                  x: 0,
                  y: 0,
                  width: 100,
                  height: 40,
                  rotation: 0,
                  zIndex: 1,
                },
              },
            ],
          },
          mechanism: {
            id: "mechanism-1",
            templateId: "emotion-static",
            skin: { id: "default" },
content: {},
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project)).toBe(false);
  });

  it("accepts a fortune draw mechanism page", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-fortune-draw",
          order: 1,
          title: field("我的幸运签"),
          chapter: field("好运"),
          story: field("抽出一支给朋友的好运签"),
          mechanism: {
            id: "mechanism-fortune-draw",
            templateId: "fortune-draw",
            skin: { id: "default" },
content: {
              drawHint: {
                type: "text",
                field: field("抽一支看看"),
              },
              fortuneText: {
                type: "text",
                field: field("上上签一切都顺顺顺"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts a polaroid mechanism page", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [
        {
          id: "asset-polaroid-photo",
          type: "photo",
          origin: "ai",
          title: field("毕业氛围照片"),
          file: {
            path: "/tmp/polaroid-photo.jpg",
            mimeType: "image/jpeg",
            width: 1448,
            height: 1086,
            sizeBytes: 1024,
          },
          people: field([]),
          tags: field(["拍立得", "毕业"]),
          suggestedUses: field(["decoration"]),
          createdAt: now,
          updatedAt: now,
        },
      ],
      pages: [
        {
          id: "page-polaroid",
          order: 2,
          title: field("把今天洗出来"),
          chapter: field("毕业快照"),
          story: field("按下快门洗出毕业前的一张照片"),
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
                field: field("这一刻先别褪色"),
              },
              dateLabel: {
                type: "text",
                field: field("2026 夏天"),
              },
              backNote: {
                type: "text",
                field: field("以后翻到这张，记得我们真的一起亮过。"),
              },
              shutterHint: {
                type: "text",
                field: field("按下快门"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts a retro gachapon mechanism page", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-retro-gachapon",
          order: 3,
          title: field("抽到今天的小惊喜"),
          chapter: field("扭蛋时间"),
          story: field("拉下拉杆，让胶囊掉出一句小纸条。"),
          mechanism: {
            id: "mechanism-retro-gachapon",
            templateId: "retro-gachapon",
            skin: { id: "default" },
content: {
              capsuleText: {
                type: "text",
                field: field("你今天也被认真喜欢着。"),
              },
              machineLabel: {
                type: "text",
                field: field("今日扭蛋"),
              },
              pullHint: {
                type: "text",
                field: field("拉下拉杆"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts a scratch card mechanism page", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-scratch-card",
          order: 4,
          title: field("刮开今天的奖励"),
          chapter: field("幸运刮刮卡"),
          story: field("拖动刮开银色涂层，看看藏着什么。"),
          mechanism: {
            id: "mechanism-scratch-card",
            templateId: "scratch-card",
            skin: { id: "default" },
            content: {
              scratchTitle: {
                type: "text",
                field: field("今日兑奖"),
              },
              scratchHint: {
                type: "text",
                field: field("刮开这里"),
              },
              hiddenText: {
                type: "text",
                field: field("你拥有一整天的偏爱。"),
              },
              dateLabel: {
                type: "text",
                field: field("2026.05.20"),
              },
              prizeText: {
                type: "text",
                field: field("奖励：一个拥抱"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts a lucky wheel mechanism page", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-lucky-wheel",
          order: 5,
          title: field("转到今天的幸运"),
          chapter: field("幸运转盘"),
          story: field("点击或拖动转盘，等指针停下。"),
          mechanism: {
            id: "mechanism-lucky-wheel",
            templateId: "lucky-wheel",
            skin: { id: "default" },
            content: {
              wheelTitle: {
                type: "text",
                field: field("今日幸运盘"),
              },
              spinHint: {
                type: "text",
                field: field("转一下"),
              },
              wheelOptions: {
                type: "text",
                field: field("拥抱券\n奶茶券\n散步券\n电影夜"),
              },
              resultText: {
                type: "text",
                field: field("中奖：今晚一起散步。"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts a like button mechanism page", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-like-button",
          order: 6,
          title: field("给今天点赞"),
          chapter: field("小小应援"),
          story: field("点击页面，小角色会伸手送出一个赞。"),
          mechanism: {
            id: "mechanism-like-button",
            templateId: "like-button",
            skin: { id: "default" },
            content: {
              likeTitle: {
                type: "text",
                field: field("给今天点赞"),
              },
              likePrompt: {
                type: "text",
                field: field("这一刻值得一个赞"),
              },
              likeResponse: {
                type: "text",
                field: field("已点赞：你真的很棒。"),
              },
              likeHint: {
                type: "text",
                field: field("点一下送出这个赞"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("rejects removed mechanism template ids", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const projectForTemplate = (templateId: string) => ({
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: `page-${templateId}`,
          order: 4,
          title: field("旧机关页"),
          chapter: field("旧机关"),
          story: field("这个机关已经从产品模板里移除。"),
          mechanism: {
            id: `mechanism-${templateId}`,
            templateId,
            skin: { id: "default" },
            content: {
              body: {
                type: "text",
                field: field("旧内容"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    });

    expect(validate(projectForTemplate("calendar-tear"))).toBe(false);
    expect(validate(projectForTemplate("love-letter-mailbox"))).toBe(false);
  });

  it("accepts an open window mechanism page", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [
        {
          id: "asset-window-photo",
          type: "photo",
          origin: "ai",
          title: field("窗内占位照片"),
          file: {
            path: "/tmp/window-photo.jpg",
            mimeType: "image/jpeg",
            width: 1200,
            height: 800,
            sizeBytes: 2048,
          },
          people: field([]),
          tags: field(["开窗", "毕业"]),
          suggestedUses: field(["decoration"]),
          createdAt: now,
          updatedAt: now,
        },
      ],
      pages: [
        {
          id: "page-open-window",
          order: 9,
          title: field("打开窗你会看到"),
          chapter: field("最后一次开窗"),
          story: field("打开窗以后，看见我们一起亮过。"),
          mechanism: {
            id: "mechanism-open-window",
            templateId: "open-window",
            skin: { id: "default" },
content: {
              insideNote: {
                type: "text",
                field: field("你会看到，我们还是亮着的。"),
              },
              leftDoorText: {
                type: "text",
                field: field("想你"),
              },
              openHint: {
                type: "text",
                field: field("点一下开窗"),
              },
              rightDoorText: {
                type: "text",
                field: field("会亮"),
              },
              windowImage: {
                type: "asset",
                asset: { ref: { source: "project", assetId: "asset-window-photo" } },
              },
              windowTitle: {
                type: "text",
                field: field("打开心墙"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts a pocket mechanism page with an asset group", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [
        {
          id: "asset-pocket-photo",
          type: "photo",
          origin: "user",
          title: field("操场照片"),
          file: {
            path: "/tmp/pocket-photo.jpg",
            mimeType: "image/jpeg",
            width: 1200,
            height: 800,
            sizeBytes: 2048,
          },
          people: field([]),
          tags: field(["照片", "夏天"]),
          suggestedUses: field(["pocket"]),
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
          suggestedUses: field(["pocket"]),
          createdAt: now,
          updatedAt: now,
        },
      ],
      pages: [
        {
          id: "page-pocket",
          order: 3,
          title: field("把碎片收好"),
          chapter: field("夏天口袋"),
          story: field("把照片、截图和票根收进口袋里"),
          mechanism: {
            id: "mechanism-pocket",
            templateId: "pocket",
            skin: { id: "default" },
content: {
              cardNote: {
                type: "text",
                field: field("每一张都是当时没有说完的事。"),
              },
              pocketHint: {
                type: "text",
                field: field("翻一张看看"),
              },
              pocketItems: {
                type: "assetGroup",
                assets: ["asset-pocket-photo", "asset-pocket-ticket"].map((assetId) => ({ ref: { source: "project" as const, assetId } })),
              },
              pocketLabel: {
                type: "text",
                field: field("这一袋夏天"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts an accordion mechanism page with an asset group", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [
        {
          id: "asset-accordion-photo",
          type: "photo",
          origin: "user",
          title: field("路上的照片"),
          file: {
            path: "/tmp/accordion-photo.jpg",
            mimeType: "image/jpeg",
            width: 1200,
            height: 800,
            sizeBytes: 2048,
          },
          people: field([]),
          tags: field(["照片", "旅行"]),
          suggestedUses: field(["accordion"]),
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
          suggestedUses: field(["accordion"]),
          createdAt: now,
          updatedAt: now,
        },
      ],
      pages: [
        {
          id: "page-accordion",
          order: 4,
          title: field("把这一天展开"),
          chapter: field("一段路"),
          story: field("用五折风琴页展开连续记忆"),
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
                field: field("原来这一段一直都在。"),
              },
              foldCaptions: {
                type: "text",
                field: field("出发｜路上｜傍晚｜回头｜后来"),
              },
              pullHint: {
                type: "text",
                field: field("拉开这一段"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts a stop-motion fireworks summary page with an asset group", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [
        {
          id: "asset-firework-polaroid",
          type: "photo",
          origin: "user",
          title: field("拍立得机关"),
          description: field("洗出一张能翻面的照片"),
          people: field([]),
          tags: field(["机关", "总结"]),
          suggestedUses: field(["ending"]),
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "asset-firework-pocket",
          type: "ticket",
          origin: "user",
          title: field("口袋机关"),
          text: field("把碎片都收好"),
          people: field([]),
          tags: field(["机关"]),
          suggestedUses: field(["ending"]),
          createdAt: now,
          updatedAt: now,
        },
      ],
      pages: [
        {
          id: "page-fireworks",
          order: 5,
          title: field("定格烟花"),
          chapter: field("阶段总结"),
          story: field("把已经完成的机关定格成一场烟花"),
          mechanism: {
            id: "mechanism-stop-motion-fireworks",
            templateId: "stop-motion-fireworks",
            skin: { id: "default" },
content: {
              finalSealText: {
                type: "text",
                field: field("阶段完成"),
              },
              freezeNote: {
                type: "text",
                field: field("每一朵都留在这一帧。"),
              },
              launchHint: {
                type: "text",
                field: field("点燃引线"),
              },
              summaryIntro: {
                type: "text",
                field: field("我们把这些机关做完了"),
              },
              summaryItems: {
                type: "assetGroup",
                assets: ["asset-firework-polaroid", "asset-firework-pocket"].map((assetId) => ({ ref: { source: "project" as const, assetId } })),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it("accepts a piano mechanism page", () => {
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const now = "2026-05-17T00:00:00.000Z";
    const project = {
      schemaVersion: 1,
      assets: [],
      pages: [
        {
          id: "page-piano",
          order: 6,
          title: field("会唱歌的钢琴"),
          chapter: field("纯音乐"),
          story: field("点开钢琴机关播放一首两只老虎。"),
          mechanism: {
            id: "mechanism-piano",
            templateId: "piano",
            skin: { id: "default" },
settings: {
              songId: "birthday",
            },
            content: {
              playHint: {
                type: "text",
                field: field("播放两只老虎"),
              },
              songTitle: {
                type: "text",
                field: field("两只老虎"),
              },
            },
          },
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
  });

  it.each(["letter", "quote", "material-note"])(
    "accepts an emotion static mechanism page with %s",
    (emotionStaticVariant) => {
      const ajv = new Ajv2020({ allErrors: true });
      addFormats(ajv);
      const validate = ajv.compile(schema);
      const now = "2026-05-17T00:00:00.000Z";
      const project = {
        schemaVersion: 1,
        assets: [],
        pages: [
          {
            id: "page-emotion-static",
            order: 7,
            title: field("留白短句"),
            chapter: field("情绪页"),
            story: field("这里是一张静态手帐页，后续再填短句。"),
            mechanism: {
              id: "mechanism-emotion-static",
              templateId: "emotion-static",
              skin: { id: "default" },
              settings: {
                emotionStaticVariant,
              },
              content: {
                body: {
                  type: "text",
                  field: field(""),
                },
                headline: {
                  type: "text",
                  field: field(""),
                },
                tinyNote: {
                  type: "text",
                  field: field(""),
                },
              },
            },
            createdAt: now,
            updatedAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };

      expect(validate(project), JSON.stringify(validate.errors)).toBe(true);
    }
  );
});

function field<T>(value: T) {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}
