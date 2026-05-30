import { describe, expect, it } from "vitest";
import {
  buildAssetVariantCodexRequest,
  buildProjectAssetGenerationCodexRequest,
} from "../src/renderer/app/workbenchCodexRequests";
import { getGeneratedVisualAssets } from "../src/renderer/components/workbench/workbench-metrics";
import type { Asset, Field } from "../src/shared/types";

describe("workbench asset helpers", () => {
  it("separates previewable AI generated assets from real memory assets", () => {
    const assets: Asset[] = [
      assetFixture({
        id: "real-photo",
        origin: "user",
        type: "photo",
        file: {
          path: "assets/original/photo.jpg",
          mimeType: "image/jpeg",
        },
      }),
      assetFixture({
        id: "generated-sticker",
        origin: "ai",
        type: "decoration",
        file: {
          path: "assets/generated/project/sticker.png",
          mimeType: "image/png",
        },
      }),
      assetFixture({
        id: "generated-note",
        origin: "ai",
        type: "text",
      }),
      assetFixture({
        id: "generated-pdf",
        origin: "ai",
        type: "decoration",
        file: {
          path: "assets/generated/project/card.pdf",
          mimeType: "application/pdf",
        },
      }),
    ];

    expect(getGeneratedVisualAssets(assets).map((asset) => asset.id)).toEqual([
      "generated-sticker",
    ]);
  });

  it("tells Codex to poll long commands and wait for project asset registration", () => {
    const prompt = buildProjectAssetGenerationCodexRequest({
      referenceFiles: [{ name: "ref.png" } as File],
      userRequest: "生成生日贴纸",
    });

    expect(prompt).toContain("不要再调用 prepareProjectAssetGeneration");
    expect(prompt).toContain("图片生成 prompt");
    expect(prompt).toContain("登记 metadata（不含 prompt）");
    expect(prompt).toContain("按 skill 选择 registerGeneratedProjectAsset 或 registerGeneratedProjectAssets");
    expect(prompt).toContain("作为 prompt 字段传入");
    expect(prompt).toContain("#00ff00 chroma-key background");
    expect(prompt).toContain('"transparentBackground": true');
    expect(prompt).not.toContain("do not require a transparent background");
    expect(prompt).toContain("未拿到登记工具返回的 asset id 前，不要说已经加入当前项目素材库");
    expect(prompt).not.toContain('"prompt"');
    expect(prompt.match(/Create the requested AI-derived visual asset/gu)).toHaveLength(1);
  });

  it("preserves explicit alpha output requests for non-default capabilities", () => {
    const prompt = buildProjectAssetGenerationCodexRequest({
      outputCapability: "label-card",
      transparentBackground: true,
      userRequest: "生成一个透明标签贴纸",
    });

    expect(prompt).toContain("#00ff00 chroma-key background");
    expect(prompt).toContain('"outputCapability": "label-card"');
    expect(prompt).toContain('"transparentBackground": true');
  });

  it("tells Codex to poll long commands and wait for variant registration", () => {
    const prompt = buildAssetVariantCodexRequest({
      recipeId: "birthday-portrait-sticker",
      sourceAssetId: "source-photo",
    });

    expect(prompt).toContain("process running with session ID");
    expect(prompt).toContain("registerGeneratedAssetVariant 返回的 asset id");
    expect(prompt).toContain("没有 register 成功前，不要说已经加入当前项目素材库");
  });
});

function assetFixture(overrides: Partial<Asset> & Pick<Asset, "id">): Asset {
  const now = "2026-05-30T00:00:00.000Z";

  return {
    type: overrides.type ?? "photo",
    origin: overrides.origin ?? "user",
    title: field(overrides.id, overrides.origin ?? "user"),
    people: field([], overrides.origin ?? "user"),
    tags: field([], overrides.origin ?? "user"),
    suggestedUses: field([], overrides.origin ?? "user"),
    createdAt: now,
    updatedAt: now,
    ...overrides,
    id: overrides.id,
  };
}

function field<T>(value: T, origin: Asset["origin"]): Field<T> {
  return {
    value,
    origin,
    confirmedByUser: origin !== "ai",
  };
}
