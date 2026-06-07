import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MechanismPreview } from "@/components/mechanisms/preview/MechanismPreview";
import { createDefaultStampComposition } from "../src/shared/postage-stamp-composition";
import type { Asset, Field, Page } from "../src/shared/types";

const now = "2026-06-06T00:00:00.000Z";

describe("postage stamp decoration renderer", () => {
  it("renders postage stamps through the SVG composite path", () => {
    const contentAsset = imageAsset("asset-stamp-content", 800, 600);
    const composition = createDefaultStampComposition(contentAsset);
    const html = renderToString(
      <MechanismPreview
        assets={[contentAsset]}
        page={{
          ...page(),
          layout: {
            decorations: [
              {
                assetRef: {
                  assetId: contentAsset.id,
                  source: "project",
                },
                createdAt: now,
                decorationAssetId: composition.templateId,
                id: "decoration-stamp",
                kind: "postage-stamp",
                placement: {
                  height: 153,
                  rotation: -3,
                  width: 204,
                  x: 120,
                  y: 160,
                  zIndex: 80,
                },
                stampComposition: composition,
                title: "生日邮票",
                updatedAt: now,
              },
            ],
          },
        }}
      />
    );

    expect(html).toContain('data-page-decoration="decoration-stamp"');
    expect(html).toContain('data-postage-stamp-template="landscape-classic"');
    expect(html).toContain('data-postage-stamp-layer="outer-paper"');
    expect(html).toContain('data-postage-stamp-layer="content-window"');
    expect(html).toContain('data-postage-stamp-layer="paper-edge"');
    expect(html).toContain('data-postage-stamp-layer="perforation-rim"');
    expect(html).toContain("<image");
    expect(html).not.toContain("<img");
    expect(html).not.toContain('data-postage-stamp-layer="content-border"');
    expect(html).not.toContain('data-postage-stamp-layer="print-frame"');
  });
});

describe("postmark decoration renderer", () => {
  it("renders editable postmark text through the composite path", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        page={{
          ...page(),
          layout: {
            decorations: [
              {
                createdAt: now,
                decorationAssetId: "postmark-01",
                id: "decoration-postmark",
                kind: "postmark",
                placement: {
                  height: 128,
                  rotation: -4,
                  width: 128,
                  x: 120,
                  y: 160,
                  zIndex: 80,
                },
                text: "2026.06.18",
                title: "蓝色航空邮戳",
                updatedAt: now,
              },
            ],
          },
        }}
      />
    );

    expect(html).toContain('data-page-decoration="decoration-postmark"');
    expect(html).toContain('data-postmark-composite="decoration-postmark"');
    expect(html).toContain('data-postmark-layer="base-image"');
    expect(html).toContain('data-postmark-layer="date-text"');
    expect(html).toContain("2026.06.18");
  });

  it("keeps postmark text absent when decoration text is empty", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        page={{
          ...page(),
          layout: {
            decorations: [
              {
                createdAt: now,
                decorationAssetId: "postmark-02",
                id: "decoration-blank-postmark",
                kind: "postmark",
                placement: {
                  height: 128,
                  rotation: 0,
                  width: 128,
                  x: 120,
                  y: 160,
                  zIndex: 80,
                },
                title: "红棕旧城邮戳",
                updatedAt: now,
              },
            ],
          },
        }}
      />
    );

    expect(html).toContain('data-postmark-layer="base-image"');
    expect(html).not.toContain('data-postmark-layer="date-text"');
    expect(html).not.toContain("2026.02.14");
  });
});

function page(): Page {
  return {
    chapter: field("章节"),
    createdAt: now,
    id: "page-stamp-renderer",
    mechanism: {
      content: {},
      id: "mechanism-1",
      templateId: "emotion-static-letter",
      variantId: "default",
    },
    order: 0,
    story: field("故事"),
    title: field("邮票页"),
    updatedAt: now,
  };
}

function imageAsset(id: string, width: number, height: number): Asset {
  return {
    capabilities: ["stamp"],
    createdAt: now,
    derivation: {
      createdAt: now,
      model: "test",
      outputCapability: "stamp",
      sourceAssetIds: [],
    },
    file: {
      height,
      mimeType: "image/png",
      path: `data:image/png;base64,${id}`,
      width,
    },
    id,
    origin: "ai",
    people: field([]),
    suggestedUses: field(["decoration"]),
    tags: field(["邮票"]),
    title: field("邮票内容"),
    type: "decoration",
    updatedAt: now,
  };
}

function field<T>(value: T): Field<T> {
  return {
    confirmedByUser: true,
    origin: "user",
    value,
  };
}
