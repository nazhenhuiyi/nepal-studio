import { describe, expect, it } from "vitest";
import { buildPageSemanticContentSnapshot } from "../src/shared/semantic-content-snapshot";
import type { Asset, Field, Page, SlotValue } from "../src/shared/types";

const now = "2026-05-25T00:00:00.000Z";

describe("semantic content snapshots", () => {
  it("summarizes pocket labels, items, lightweight assets, and warning codes", () => {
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
      kind: "pocket";
      pocketHint: string;
      pocketItems: Array<{
        asset: {
          id: string;
          source: "project";
          summary: string;
          tags: string[];
          title: string;
          type: "photo";
        };
        cardNote: string;
        order: number;
      }>;
      pocketLabel: string;
    };

    expect(snapshot.pageId).toBe("page-pocket");
    expect(snapshot.template).toMatchObject({
      id: "pocket",
      name: "口袋页",
    });
    expect(snapshot.page).toMatchObject({
      chapter: "收纳",
      story: "大阪旅行里，主题园区和问号方块前的 pose 被放在一起。",
      title: "Pose 连击收藏袋",
    });
    expect(content).toMatchObject({
      kind: "pocket",
      pocketHint: "点击抽出照片卡",
      pocketLabel: "园区 Pose 连击",
    });
    expect(content.pocketItems).toHaveLength(2);
    expect(content.pocketItems[0]).toMatchObject({
      asset: {
        id: "asset-pose-1",
        source: "project",
        summary: "出镜者在彩色主题园区布景前举手。",
        tags: ["大阪旅行", "主题园区", "pose"],
        title: "主题园区举手合影",
        type: "photo",
      },
      cardNote: "同一组园区 pose，被收进一个口袋。",
      order: 0,
    });
    expect(content.pocketItems[1]).toMatchObject({
      cardNote: "第二张是问号方块前的 pose。",
      order: 1,
    });
    expect(JSON.stringify(snapshot)).not.toMatch(
      /confirmedByUser|origin|sourcePath|sourceIds/u
    );
    expect(snapshot.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "copy.unconfirmedStyleChoice:page-pocket,pocketLabel",
          severity: "note",
          target: "口袋标签",
        }),
      ])
    );
    expect(snapshot.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "copy.goodMemoryAnchor:page-pocket,story",
          severity: "positive",
          target: "页面故事",
        }),
      ])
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
        expect.objectContaining({
          code: "copy.assetDescriptionParaphrase:page-polaroid,asset-described",
          severity: "blocker",
          target: "照片短句",
        }),
        expect.objectContaining({
          code: "copy.genericPhrase:page-polaroid,story",
          severity: "warning",
          target: "页面故事",
        }),
        expect.objectContaining({
          code: "copy.missingMemoryAnchor:page-polaroid",
          severity: "warning",
        }),
      ])
    );
  });

  it("keeps open-window mechanism content as explicit semantic structure", () => {
    const snapshot = buildPageSemanticContentSnapshot(openWindowPage(), [
      asset("asset-window", {
        title: field("宿舍窗外的夜景"),
        description: field("窗外有夜色、灯光和远处的建筑。", "metadata", true),
        tags: field(["宿舍", "夜景"], "metadata", true),
      }),
    ]);
    const content = snapshot.content as {
      insideNote: string;
      kind: "open-window";
      leftDoorText: string;
      openHint: string;
      rightDoorText: string;
      windowImage: {
        id: string;
        summary: string;
        title: string;
      };
      windowTitle: string;
    };

    expect(snapshot.template).toMatchObject({
      id: "open-window",
      name: "开窗页",
    });
    expect(content).toMatchObject({
      insideNote: "那晚的灯一直亮到很晚。",
      kind: "open-window",
      leftDoorText: "推开",
      openHint: "点击打开窗",
      rightDoorText: "就看见",
      windowImage: {
        id: "asset-window",
        summary: "窗外有夜色、灯光和远处的建筑。",
        title: "宿舍窗外的夜景",
      },
      windowTitle: "窗外那晚",
    });
    expect(snapshot.content).not.toHaveProperty("slots");
  });
});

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
        pocketItems: assetCollectionSlot(
          ["asset-pose-1", "asset-pose-2"],
          "cardNote",
          [
            "同一组园区 pose，被收进一个口袋。",
            "第二张是问号方块前的 pose。",
          ]
        ),
        pocketLabel: textSlot(field("园区 Pose 连击", "ai", false)),
        pocketHint: textSlot(field("点击抽出照片卡", "ai", false)),
      },
      variantId: "default",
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
      variantId: "default",
    },
    createdAt: now,
    updatedAt: now,
  };
}

function openWindowPage(): Page {
  return {
    id: "page-window",
    order: 2,
    title: field("窗外那晚"),
    chapter: field("看见"),
    story: field("宿舍窗外的夜景，是那次聊天后一起记住的画面。"),
    mechanism: {
      id: "mechanism-window",
      templateId: "open-window",
      content: {
        insideNote: textSlot(field("那晚的灯一直亮到很晚。")),
        leftDoorText: textSlot(field("推开")),
        openHint: textSlot(field("点击打开窗")),
        rightDoorText: textSlot(field("就看见")),
        windowImage: assetSlot("asset-window"),
        windowTitle: textSlot(field("窗外那晚")),
      },
      variantId: "default",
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

function assetCollectionSlot(
  assetIds: string[],
  fieldId: string,
  values: string[]
): Extract<SlotValue, { type: "assetCollection" }> {
  return {
    items: assetIds.map((assetId, index) => ({
      asset: {
        ref: { assetId, source: "project" },
      },
      fields: values[index]
        ? {
            [fieldId]: field(values[index]),
          }
        : undefined,
      id: `item-${assetId}`,
    })),
    type: "assetCollection",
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
