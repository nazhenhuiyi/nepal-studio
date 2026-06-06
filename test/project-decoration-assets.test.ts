import { describe, expect, it } from "vitest";
import {
  projectDecorationAssetsByKind,
  projectDecorationKindsForAsset,
} from "@/components/decorations/project-decoration-assets";
import type { Asset, AssetCapability, Field } from "@shared/types";

describe("project decoration assets", () => {
  it("maps generated stamp assets into postage stamp or postmark tabs", () => {
    const postage = generatedAsset({
      file: {
        height: 600,
        mimeType: "image/png",
        path: "assets/generated/project/postage.png",
        width: 800,
      },
      id: "asset-postage",
      outputCapability: "stamp",
      title: "生日邮票",
    });
    const postmark = generatedAsset({
      id: "asset-postmark",
      outputCapability: "stamp",
      title: "生日邮戳",
    });
    const ambiguous = generatedAsset({
      id: "asset-stamp",
      outputCapability: "stamp",
      title: "纪念印章",
    });

    const assetsByKind = projectDecorationAssetsByKind(
      [postage, postmark, ambiguous],
      "/project/book"
    );

    expect(assetsByKind["postage-stamp"].map((asset) => asset.projectAssetId)).toEqual([
      "asset-postage",
      "asset-postmark",
      "asset-stamp",
    ]);
    expect(assetsByKind.postmark.map((asset) => asset.projectAssetId)).toEqual([
      "asset-postmark",
      "asset-stamp",
    ]);
    expect(assetsByKind["postage-stamp"][0]).toMatchObject({
      assetRef: { source: "project", assetId: "asset-postage" },
      defaultHeight: 153,
      defaultWidth: 204,
      kind: "postage-stamp",
      stampComposition: {
        imageFit: "contain",
        templateId: "landscape-classic",
      },
      title: "生日邮票",
    });
  });

  it("sizes generated postage stamp assets from image metadata", () => {
    const assetsByKind = projectDecorationAssetsByKind([
      generatedAsset({
        file: imageFile("square", 512, 512),
        id: "asset-square",
        outputCapability: "stamp",
        title: "方形邮票",
      }),
      generatedAsset({
        file: imageFile("wide", 1400, 600),
        id: "asset-wide",
        outputCapability: "stamp",
        title: "长条邮票",
      }),
      generatedAsset({
        file: imageFile("portrait", 600, 800),
        id: "asset-portrait",
        outputCapability: "stamp",
        title: "竖版邮票",
      }),
    ]);

    expect(
      assetsByKind["postage-stamp"].map((asset) => ({
        id: asset.projectAssetId,
        height: asset.defaultHeight,
        templateId: asset.stampComposition?.templateId,
        width: asset.defaultWidth,
      }))
    ).toEqual([
      {
        height: 168,
        id: "asset-square",
        templateId: "square-commemorative",
        width: 168,
      },
      {
        height: 103,
        id: "asset-wide",
        templateId: "wide-ticket",
        width: 240,
      },
      {
        height: 184,
        id: "asset-portrait",
        templateId: "portrait-classic",
        width: 138,
      },
    ]);
  });

  it("maps generated cutouts and magnets into the sticker tab", () => {
    const sticker = generatedAsset({
      id: "asset-sticker",
      outputCapability: "transparent-cutout",
      title: "头像贴纸",
    });
    const magnet = generatedAsset({
      id: "asset-magnet",
      outputCapability: "magnet-card",
      title: "生日冰箱贴",
    });

    const assetsByKind = projectDecorationAssetsByKind([sticker, magnet]);

    expect(assetsByKind.sticker.map((asset) => asset.projectAssetId)).toEqual([
      "asset-sticker",
      "asset-magnet",
    ]);
    expect(assetsByKind.sticker[0]).toMatchObject({
      defaultHeight: 132,
      defaultWidth: 132,
      kind: "sticker",
    });
    expect(assetsByKind.sticker[1]).toMatchObject({
      defaultHeight: 174,
      defaultWidth: 142,
      kind: "sticker",
    });
  });

  it("surfaces every image asset as postage stamp content without broadening other tabs", () => {
    const originalStamp = generatedAsset({
      id: "asset-user-stamp",
      origin: "user",
      outputCapability: "stamp",
      title: "用户上传邮票",
    });
    const background = generatedAsset({
      id: "asset-background",
      outputCapability: "background-scene",
      title: "窗后场景",
    });
    const textOnly = generatedAsset({
      id: "asset-text-only",
      outputCapability: "transparent-cutout",
      title: "没有图片",
      file: null,
    });

    const assetsByKind = projectDecorationAssetsByKind([
      originalStamp,
      background,
      textOnly,
    ]);

    expect(projectDecorationKindsForAsset(originalStamp)).toEqual([
      "postage-stamp",
    ]);
    expect(projectDecorationKindsForAsset(background)).toEqual([
      "postage-stamp",
    ]);
    expect(projectDecorationKindsForAsset(textOnly)).toEqual([]);
    expect(assetsByKind.postmark).toEqual([]);
    expect(assetsByKind["postage-stamp"].map((asset) => asset.projectAssetId)).toEqual([
      "asset-user-stamp",
      "asset-background",
    ]);
    expect(assetsByKind["postage-stamp"][0]).toMatchObject({
      assetRef: { source: "project", assetId: "asset-user-stamp" },
      kind: "postage-stamp",
      stampComposition: {
        imageFit: "contain",
      },
    });
    expect(assetsByKind.sticker).toEqual([]);
    expect(assetsByKind.tape).toEqual([]);
  });
});

function generatedAsset({
  file = {
    path: "assets/generated/project/generated.png",
    mimeType: "image/png",
  },
  id,
  origin = "ai",
  outputCapability,
  title,
}: {
  file?: Asset["file"] | null;
  id: string;
  origin?: Asset["origin"];
  outputCapability: AssetCapability;
  title: string;
}): Asset {
  const now = "2026-06-06T00:00:00.000Z";

  return {
    id,
    type: "decoration",
    origin,
    title: field(title, origin),
    description: field("", origin),
    ...(file === null ? {} : { file }),
    people: field([], origin),
    tags: field([], origin),
    suggestedUses: field(["decoration"], origin),
    capabilities: [outputCapability],
    derivation: {
      sourceAssetIds: [],
      model: "test",
      outputCapability,
      createdAt: now,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function imageFile(id: string, width: number, height: number): NonNullable<Asset["file"]> {
  return {
    height,
    mimeType: "image/png",
    path: `assets/generated/project/${id}.png`,
    width,
  };
}

function field<T>(value: T, origin: Asset["origin"]): Field<T> {
  return {
    value,
    origin,
    confirmedByUser: origin !== "ai",
  };
}
