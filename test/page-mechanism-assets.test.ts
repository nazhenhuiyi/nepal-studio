import { describe, expect, it } from "vitest";
import {
  addAssetToMechanismAssetGroup,
  collectMechanismContentSlots,
  collectMechanismVisualSlots,
  collectPageAssetRefs,
  createProjectAssetSlotValue,
  mergeProjectAsset,
  moveMechanismAssetGroupItem,
  removeAssetFromMechanismAssetGroup,
  resetMechanismSkinOverrides,
  updateMechanismAssetSlotIds,
  updateMechanismSkinOverride,
} from "../src/shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "../src/shared/mechanisms/templates";
import type {
  Asset,
  AssetUse,
  Field,
  MechanismAssetSlot,
  MechanismVisualSlot,
  NepalProjectDocument,
  Page,
  SlotValue,
} from "../src/shared/types";

const now = "2026-05-21T00:00:00.000Z";

describe("page mechanism asset helpers", () => {
  it("treats cover art as a gift cover rather than a default portrait slot", () => {
    const coverTemplate = getMechanismTemplate("cover");
    const coverImageSlot = coverTemplate?.contentSlots.find(
      (slot) => slot.id === "coverImage" && slot.type === "asset"
    );

    expect(coverTemplate?.directorGuidance.selectionHeuristic).toContain("礼盒");
    expect(coverTemplate?.directorGuidance.avoidWhen).toContain("人物大头照");
    expect(coverImageSlot).toMatchObject({
      acceptedAssetTypes: expect.arrayContaining(["decoration", "photo"]),
    });
    expect(coverImageSlot?.aiRules.join("\n")).toContain("礼物化主视觉");
    expect(coverImageSlot?.aiRules.join("\n")).not.toContain(
      "优先绑定用户真实素材"
    );
  });

  it("collects content slots and visual slots from the template definition", () => {
    const sourcePage = page({
      content: {},
      templateId: "pocket",
    });

    expect(
      collectMechanismContentSlots(sourcePage).find(
        (slot) => slot.id === "pocketItems"
      )
    ).toMatchObject({
      label: "口袋里的小卡片",
      role: "content",
      type: "assetGroup",
    });
    expect(
      collectMechanismVisualSlots(sourcePage).find(
        (slot) => slot.id === "pocketFront"
      )
    ).toMatchObject({
      label: "口袋前片",
      role: "skin",
      type: "asset",
    });
    expect(
      collectMechanismVisualSlots(sourcePage).find(
        (slot) => slot.id === "cardFrame"
      )
    ).toMatchObject({
      label: "卡片框",
      role: "decoration",
      type: "asset",
    });

    const gachaponPage = page({
      content: {},
      templateId: "retro-gachapon",
    });

    expect(
      collectMechanismContentSlots(gachaponPage).find(
        (slot) => slot.id === "capsuleText"
      )
    ).toMatchObject({
      label: "胶囊纸条",
      required: true,
      role: "content",
      type: "text",
    });
    expect(
      collectMechanismVisualSlots(gachaponPage).find(
        (slot) => slot.id === "machineBody"
      )
    ).toMatchObject({
      label: "扭蛋机机身",
      role: "skin",
      type: "asset",
    });

    const scratchCardPage = page({
      content: {},
      templateId: "scratch-card",
    });

    expect(
      collectMechanismContentSlots(scratchCardPage).find(
        (slot) => slot.id === "hiddenText"
      )
    ).toMatchObject({
      label: "隐藏短句",
      required: true,
      role: "content",
      type: "text",
    });
    expect(
      collectMechanismVisualSlots(scratchCardPage).find(
        (slot) => slot.id === "coatingTexture"
      )
    ).toMatchObject({
      label: "刮开涂层",
      role: "skin",
      type: "asset",
    });

    const luckyWheelPage = page({
      content: {},
      templateId: "lucky-wheel",
    });

    expect(
      collectMechanismContentSlots(luckyWheelPage).find(
        (slot) => slot.id === "wheelOptions"
      )
    ).toMatchObject({
      label: "转盘选项",
      required: true,
      role: "content",
      type: "text",
    });
    expect(
      collectMechanismVisualSlots(luckyWheelPage).find(
        (slot) => slot.id === "wheelTexture"
      )
    ).toMatchObject({
      label: "转盘纸面",
      role: "skin",
      type: "asset",
    });

    const likeButtonPage = page({
      content: {},
      templateId: "like-button",
    });

    expect(
      collectMechanismContentSlots(likeButtonPage).find(
        (slot) => slot.id === "likeResponse"
      )
    ).toMatchObject({
      label: "点赞回应",
      required: true,
      role: "content",
      type: "text",
    });

    const calendarTearPage = page({
      content: {},
      templateId: "calendar-tear",
    });

    expect(
      collectMechanismContentSlots(calendarTearPage).find(
        (slot) => slot.id === "revealText"
      )
    ).toMatchObject({
      label: "隐藏留言",
      required: true,
      role: "content",
      type: "text",
    });
    expect(
      collectMechanismVisualSlots(calendarTearPage).find(
        (slot) => slot.id === "calendarPaper"
      )
    ).toMatchObject({
      label: "日历纸面",
      role: "skin",
      type: "asset",
    });

    const mailboxPage = page({
      content: {},
      templateId: "love-letter-mailbox",
    });

    expect(
      collectMechanismContentSlots(mailboxPage).find(
        (slot) => slot.id === "letterBody"
      )
    ).toMatchObject({
      label: "情书正文",
      required: true,
      role: "content",
      type: "text",
    });
    expect(
      collectMechanismVisualSlots(mailboxPage).find(
        (slot) => slot.id === "mailboxBody"
      )
    ).toMatchObject({
      label: "信箱主体",
      role: "skin",
      type: "asset",
    });

    const wishBottlePage = page({
      content: {},
      templateId: "wish-bottle",
    });

    expect(
      collectMechanismContentSlots(wishBottlePage).find(
        (slot) => slot.id === "wishText"
      )
    ).toMatchObject({
      label: "愿望文字",
      required: true,
      role: "content",
      type: "text",
    });
    expect(
      collectMechanismVisualSlots(wishBottlePage).find(
        (slot) => slot.id === "bottleFront"
      )
    ).toMatchObject({
      label: "玻璃瓶前层",
      role: "skin",
      type: "asset",
    });

    const filmProjectorPage = page({
      content: {},
      templateId: "film-projector",
    });

    expect(
      collectMechanismContentSlots(filmProjectorPage).find(
        (slot) => slot.id === "projectedPhoto"
      )
    ).toMatchObject({
      label: "幕布照片",
      required: true,
      role: "content",
      type: "asset",
    });
    expect(
      collectMechanismContentSlots(filmProjectorPage).find(
        (slot) => slot.id === "filmLines"
      )
    ).toMatchObject({
      label: "胶片短句",
      required: true,
      role: "content",
      type: "text",
    });
    expect(collectMechanismVisualSlots(filmProjectorPage)).toEqual([]);

    const starryTunnelPage = page({
      content: {},
      templateId: "starry-tunnel",
    });

    expect(
      collectMechanismContentSlots(starryTunnelPage).find(
        (slot) => slot.id === "leftCharacter"
      )
    ).toMatchObject({
      label: "左侧剪纸人物",
      role: "content",
      type: "asset",
    });
    expect(
      collectMechanismVisualSlots(starryTunnelPage).find(
        (slot) => slot.id === "windowFrame"
      )
    ).toMatchObject({
      label: "纸质蒙层",
      role: "skin",
      type: "asset",
    });

    const birthdayCakePage = page({
      content: {},
      templateId: "birthday-cake",
    });

    expect(
      collectMechanismContentSlots(birthdayCakePage).find(
        (slot) => slot.id === "cakeTitle"
      )
    ).toMatchObject({
      label: "蛋糕标题",
      required: false,
      role: "content",
      type: "text",
    });
    expect(
      collectMechanismContentSlots(birthdayCakePage).find(
        (slot) => slot.id === "wishText"
      )
    ).toMatchObject({
      label: "祝福短句",
      required: true,
      role: "content",
      type: "text",
    });
    expect(
      collectMechanismVisualSlots(birthdayCakePage).find(
        (slot) => slot.id === "cakeBase"
      )
    ).toMatchObject({
      label: "手绘蛋糕",
      role: "skin",
      type: "asset",
    });
  });

  it("defines plug-in asset generation rules for the three pilot mechanism slots", () => {
    expect(contentAssetSlot("pull-tab", "pullCard")).toMatchObject({
      acceptedCapabilities: [
        "paper-doll",
        "paper-cut-silhouette",
        "portrait-character",
        "transparent-cutout",
        "photo-card",
      ],
      editBounds: {
        height: 214,
        width: 154,
        x: 284,
        y: 110,
      },
      label: "拉出后出现的角色",
      recommendedRecipeIds: [
        "portrait-paper-doll",
        "portrait-paper-cut",
        "portrait-cute-character",
      ],
    });
    expect(contentAssetSlot("open-window", "windowImage")).toMatchObject({
      acceptedCapabilities: [
        "background-scene",
        "comic-panel",
        "photo-card",
        "original-photo",
      ],
      editBounds: {
        height: 354,
        width: 354,
        x: 184,
        y: 318,
      },
      label: "窗后画面",
      recommendedRecipeIds: ["photo-window-scene"],
    });
    expect(contentAssetSlot("pocket", "pocketItems")).toMatchObject({
      acceptedCapabilities: [
        "photo-card",
        "stamp",
        "transparent-cutout",
        "original-photo",
      ],
      editBounds: {
        height: 448,
        width: 352,
        x: 184,
        y: 374,
      },
      label: "口袋里的小卡片",
      recommendedRecipeIds: [
        "photo-vintage-card",
        "object-stamp-card",
        "ticket-scrapbook-card",
      ],
    });
    expect(contentAssetSlot("starry-tunnel", "skyImage")).toMatchObject({
      acceptedCapabilities: [
        "background-scene",
        "comic-panel",
        "original-photo",
      ],
      editBounds: {
        height: 552,
        width: 456,
        x: 132,
        y: 158,
      },
      label: "星空背景",
      recommendedRecipeIds: ["photo-window-scene"],
    });
    expect(contentAssetSlot("starry-tunnel", "leftCharacter")).toMatchObject({
      acceptedCapabilities: [
        "paper-doll",
        "paper-cut-silhouette",
        "portrait-character",
        "transparent-cutout",
      ],
      editBounds: {
        height: 232,
        rotation: -2,
        width: 190,
        x: 150,
        y: 542,
      },
      label: "左侧剪纸人物",
      recommendedRecipeIds: [
        "portrait-paper-doll",
        "portrait-paper-cut",
        "portrait-cute-character",
      ],
    });
    expect(contentAssetSlot("starry-tunnel", "rightCharacter")).toMatchObject({
      acceptedCapabilities: [
        "paper-doll",
        "paper-cut-silhouette",
        "portrait-character",
        "transparent-cutout",
      ],
      editBounds: {
        height: 242,
        rotation: 2,
        width: 192,
        x: 386,
        y: 534,
      },
      label: "右侧剪纸人物",
      recommendedRecipeIds: [
        "portrait-paper-doll",
        "portrait-paper-cut",
        "portrait-cute-character",
      ],
    });
  });

  it("replaces a single content asset without touching skin selection", () => {
    const sourcePage = page({
      content: {
        photoAsset: assetSlotValue("asset-old"),
        photoCaption: textSlot("这一刻先别褪色"),
      },
      templateId: "polaroid",
    });
    const nextPage = updateMechanismAssetSlotIds({
      assetIds: ["asset-new"],
      page: sourcePage,
      slot: contentAssetSlot("polaroid", "photoAsset"),
      updatedAt: now,
    });

    expect(nextPage.mechanism.content.photoAsset).toEqual(
      assetSlotValue("asset-new")
    );
    expect(nextPage.mechanism.skin).toEqual({ id: "default" });
    expect(nextPage.updatedAt).toBe(now);
  });

  it("adds, moves, and removes assets in a content asset group", () => {
    const groupSlot = contentAssetSlot("pocket", "pocketItems");
    const assetA = projectAssetUse("asset-a", { focus: { x: 0.25, y: 0.4 } });
    const assetB = projectAssetUse("asset-b", {
      crop: { height: 0.5, width: 0.5, x: 0.1, y: 0.2 },
    });
    const sourcePage = page({
      content: {
        pocketItems: {
          assets: [assetA, assetB],
          type: "assetGroup",
        },
      },
      templateId: "pocket",
    });

    const addedPage = addAssetToMechanismAssetGroup({
      assetId: "asset-c",
      page: sourcePage,
      slot: groupSlot,
    });
    const movedPage = moveMechanismAssetGroupItem({
      assetId: "asset-c",
      direction: -1,
      page: addedPage,
      slot: groupSlot,
    });
    const removedPage = removeAssetFromMechanismAssetGroup({
      assetId: "asset-a",
      page: movedPage,
      slot: groupSlot,
    });

    expect(addedPage.mechanism.content.pocketItems).toEqual(
      assetGroupSlotValue([assetA, assetB, projectAssetUse("asset-c")])
    );
    expect(movedPage.mechanism.content.pocketItems).toEqual(
      assetGroupSlotValue([assetA, projectAssetUse("asset-c"), assetB])
    );
    expect(removedPage.mechanism.content.pocketItems).toEqual(
      assetGroupSlotValue([projectAssetUse("asset-c"), assetB])
    );
  });

  it("sets and clears skin overrides without touching content", () => {
    const sourcePage = page({
      content: {
        pocketItems: assetGroupSlotValue(["asset-memory"]),
      },
      templateId: "pocket",
    });
    const customPage = updateMechanismSkinOverride({
      page: sourcePage,
      slot: visualSlot("pocket", "pocketFront"),
      value: createProjectAssetSlotValue("asset-new-skin"),
    });
    const defaultPage = resetMechanismSkinOverrides(customPage);

    expect(customPage.mechanism.skin).toEqual({
      id: "default",
      overrides: {
        pocketFront: assetSlotValue("asset-new-skin"),
      },
    });
    expect(defaultPage.mechanism.skin).toEqual({ id: "default" });
    expect(defaultPage.mechanism.content.pocketItems).toEqual(
      assetGroupSlotValue(["asset-memory"])
    );
  });

  it("derives page asset refs from content, skin overrides, and field sources", () => {
    const sourcePage = {
      ...page({
        content: {
          pocketItems: assetGroupSlotValue(["asset-memory", "asset-ticket"]),
          pocketLabel: {
            type: "text",
            field: { ...field("口袋"), sourceIds: ["asset-label-source"] },
          },
        },
        skin: {
          id: "default",
          overrides: {
            pocketFront: assetSlotValue("asset-pocket-front"),
          },
        },
        templateId: "pocket",
      }),
      layout: {
        decorations: [
          {
            assetRef: {
              assetId: "asset-birthday-magnet",
              source: "project" as const,
            },
            createdAt: now,
            id: "decoration-birthday-magnet",
            kind: "sticker" as const,
            placement: {
              height: 174,
              rotation: -6,
              width: 142,
              x: 420,
              y: 620,
              zIndex: 11,
            },
            title: "生日冰箱贴",
            updatedAt: now,
            variantId: "asset-birthday-magnet",
          },
        ],
      },
    };

    expect(collectPageAssetRefs(sourcePage)).toEqual([
      { source: "project", assetId: "asset-memory" },
      { source: "project", assetId: "asset-ticket" },
      { source: "project", assetId: "asset-pocket-front" },
      { source: "project", assetId: "asset-birthday-magnet" },
      { source: "project", assetId: "asset-label-source" },
    ]);
  });

  it("merges an asset returned from the global library into the project", () => {
    const document = projectDocument({
      assets: [asset("asset-existing", "旧标题")],
    });
    const nextDocument = mergeProjectAsset(
      document,
      asset("asset-existing", "新标题"),
      now
    );
    const appendedDocument = mergeProjectAsset(
      nextDocument,
      asset("asset-new", "新增素材"),
      now
    );

    expect(nextDocument.assets).toHaveLength(1);
    expect(nextDocument.assets[0].title.value).toBe("新标题");
    expect(appendedDocument.assets.map((item) => item.id)).toEqual([
      "asset-existing",
      "asset-new",
    ]);
    expect(appendedDocument.updatedAt).toBe(now);
  });
});

function projectDocument({
  assets = [],
  pages = [],
}: {
  assets?: Asset[];
  pages?: Page[];
}): NepalProjectDocument {
  return {
    schemaVersion: 1,
    assets,
    pages,
    createdAt: now,
    updatedAt: now,
  };
}

function page({
  content,
  skin = { id: "default" },
  templateId,
}: {
  content: Record<string, SlotValue>;
  skin?: Page["mechanism"]["skin"];
  templateId: Page["mechanism"]["templateId"];
}): Page {
  return {
    id: "page-1",
    order: 0,
    title: field("标题"),
    chapter: field("章节"),
    story: field("故事"),
    mechanism: {
      content,
      id: "mechanism-1",
      skin,
      templateId,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function asset(id: string, title: string): Asset {
  return {
    id,
    type: "photo",
    origin: "user",
    title: field(title),
    people: field([]),
    tags: field([]),
    suggestedUses: field(["decoration"]),
    createdAt: now,
    updatedAt: now,
  };
}

function contentAssetSlot(
  templateId: Page["mechanism"]["templateId"],
  slotId: string
): MechanismAssetSlot {
  const slot = getMechanismTemplate(templateId)?.contentSlots.find(
    (candidate) => candidate.id === slotId
  );

  if (!slot || (slot.type !== "asset" && slot.type !== "assetGroup")) {
    throw new Error(`Missing content asset slot ${templateId}.${slotId}`);
  }

  return slot;
}

function visualSlot(
  templateId: Page["mechanism"]["templateId"],
  slotId: string
): MechanismVisualSlot {
  const template = getMechanismTemplate(templateId);
  const slot = [
    ...(template?.skinSlots ?? []),
    ...(template?.decorationSlots ?? []),
  ].find((candidate) => candidate.id === slotId);

  if (!slot) {
    throw new Error(`Missing visual slot ${templateId}.${slotId}`);
  }

  return slot;
}

function assetSlotValue(assetId: string) {
  return createProjectAssetSlotValue(assetId);
}

function assetGroupSlotValue(assetUses: Array<string | AssetUse>): SlotValue {
  return {
    assets: assetUses.map((assetUse) =>
      typeof assetUse === "string" ? projectAssetUse(assetUse) : assetUse
    ),
    type: "assetGroup",
  };
}

function projectAssetUse(
  assetId: string,
  overrides: Omit<AssetUse, "ref"> = {}
): AssetUse {
  return {
    ...overrides,
    ref: {
      assetId,
      source: "project",
    },
  };
}

function textSlot(value: string): SlotValue {
  return {
    field: field(value),
    type: "text",
  };
}

function field<T>(value: T): Field<T> {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}
