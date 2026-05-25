import { describe, expect, it } from "vitest";
import { buildPageSemanticContentSnapshot } from "../src/shared/semantic-content-snapshot";
import type { Asset, Field, Page, SlotValue } from "../src/shared/types";

const now = "2026-05-25T00:00:00.000Z";

describe("semantic content snapshots", () => {
  it("summarizes pocket labels, cards, asset facts, source paths, and provenance", () => {
    const snapshot = buildPageSemanticContentSnapshot(
      pocketPage(),
      [
        asset("asset-pose-1", {
          title: field("主题园区举手合影"),
          description: field("出镜者在彩色主题园区布景前举手。", "metadata", true),
          tags: field(["大阪旅行", "主题园区", "pose"], "metadata", true),
        }),
        asset("asset-pose-2", {
          title: field("问号方块前的 pose"),
          description: field("出镜者在问号方块布景旁举拳。", "metadata", true),
          tags: field(["大阪旅行", "问号方块", "pose"], "metadata", true),
        }),
      ]
    );
    const content = snapshot.content as {
      cards: Array<{
        assetDescription: string;
        assetId: string;
        assetTitle: string;
        sharedNote: FieldSnapshot;
        sourcePath: string;
      }>;
      pocketLabel: FieldSnapshot;
    };

    expect(snapshot.pageId).toBe("page-pocket");
    expect(snapshot.templateId).toBe("pocket");
    expect(content.pocketLabel).toMatchObject({
      value: "园区 Pose 连击",
      origin: "ai",
      confirmedByUser: false,
      sourcePath: "mechanism.content.pocketLabel.field",
    });
    expect(content.cards).toHaveLength(2);
    expect(content.cards[0]).toMatchObject({
      assetId: "asset-pose-1",
      assetTitle: "主题园区举手合影",
      assetDescription: "出镜者在彩色主题园区布景前举手。",
      sourcePath: "mechanism.content.pocketItems.assets[0]",
      sharedNote: {
        value: "同一组园区 pose，被收进一个口袋。",
      },
    });
    expect(snapshot.truth.aiCopyNeedingConfirmation).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourcePath: "mechanism.content.pocketLabel.field",
          value: "园区 Pose 连击",
        }),
      ])
    );
    expect(snapshot.warnings).toContain(
      "copy.unconfirmedStyleChoice:page-pocket,mechanism.content.pocketLabel.field"
    );
    expect(snapshot.warnings).toContain(
      "copy.goodMemoryAnchor:page-pocket,page.story"
    );
  });

  it("flags generic copy and asset description paraphrases", () => {
    const description =
      "出镜者在色彩鲜明的主题园区布景前举起手，背景有游戏风格的山体、树和道具。";
    const snapshot = buildPageSemanticContentSnapshot(
      polaroidPage({
        photoCaption: field(description, "ai", false, ["asset-described"]),
        story: field("这一刻先别褪色", "ai", false),
        title: field("照片集合", "ai", false),
      }),
      [
        asset("asset-described", {
          title: field("主题园区举手合影", "metadata", true),
          description: field(description, "metadata", true),
          tags: field(["主题园区"], "metadata", true),
        }),
      ]
    );

    expect(snapshot.warnings).toEqual(
      expect.arrayContaining([
        "copy.assetDescriptionParaphrase:page-polaroid,asset-described",
        "copy.genericPhrase:page-polaroid,page.story",
        "copy.missingMemoryAnchor:page-polaroid",
      ])
    );
    expect(
      snapshot.warningDetails.find((warning) =>
        warning.code.startsWith("copy.assetDescriptionParaphrase")
      )
    ).toMatchObject({
      severity: "blocker",
      sourcePath: "mechanism.content.photoCaption.field",
    });
  });
});

type FieldSnapshot = {
  confirmedByUser: boolean;
  origin: string;
  sourcePath: string;
  value: string;
};

function pocketPage(): Page {
  return {
    id: "page-pocket",
    order: 4,
    title: field("Pose 连击收藏袋", "ai", false),
    chapter: field("收纳", "ai", false),
    story: field("大阪旅行里，主题园区和问号方块前的 pose 被放在一起。"),
    mechanism: {
      id: "mechanism-pocket",
      templateId: "pocket",
      content: {
        pocketItems: assetGroupSlot(["asset-pose-1", "asset-pose-2"]),
        pocketLabel: textSlot(field("园区 Pose 连击", "ai", false)),
        cardNote: textSlot(field("同一组园区 pose，被收进一个口袋。")),
        pocketHint: textSlot(field("点击抽出照片卡", "ai", false)),
      },
      skin: { id: "default" },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function polaroidPage({
  photoCaption,
  story,
  title,
}: {
  photoCaption: Field<string>;
  story: Field<string>;
  title: Field<string>;
}): Page {
  return {
    id: "page-polaroid",
    order: 0,
    title,
    chapter: field("照片"),
    story,
    mechanism: {
      id: "mechanism-polaroid",
      templateId: "polaroid",
      content: {
        photoAsset: assetSlot("asset-described"),
        photoCaption: textSlot(photoCaption),
      },
      skin: { id: "default" },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function asset(id: string, overrides: Partial<Asset> = {}): Asset {
  return {
    id,
    type: "photo",
    origin: "user",
    title: field("素材标题", "metadata", true),
    people: field([]),
    tags: field([]),
    suggestedUses: field(["pocket"]),
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function textSlot(fieldValue: Field<string>): Extract<SlotValue, { type: "text" }> {
  return {
    field: fieldValue,
    type: "text",
  };
}

function assetSlot(assetId: string): Extract<SlotValue, { type: "asset" }> {
  return {
    asset: {
      ref: { assetId, source: "project" },
    },
    type: "asset",
  };
}

function assetGroupSlot(
  assetIds: string[]
): Extract<SlotValue, { type: "assetGroup" }> {
  return {
    assets: assetIds.map((assetId) => ({
      ref: { assetId, source: "project" },
    })),
    type: "assetGroup",
  };
}

function field<T>(
  value: T,
  origin: Field<T>["origin"] = "user",
  confirmedByUser = origin !== "ai",
  sourceIds?: string[]
): Field<T> {
  return {
    value,
    origin,
    confirmedByUser,
    ...(sourceIds ? { sourceIds } : {}),
  };
}
