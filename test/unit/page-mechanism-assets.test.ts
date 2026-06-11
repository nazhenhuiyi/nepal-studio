import { describe, expect, it } from "vitest";
import {
  addAssetToMechanismAssetCollection,
  collectMechanismContentSlots,
  collectPageAssetRefs,
  createProjectAssetSlotValue,
  isMechanismAssetSlot,
  mergeProjectAsset,
  moveMechanismAssetCollectionItem,
  removeAssetFromMechanismAssetCollection,
  updateMechanismAssetSlotIds,
} from "@shared/mechanisms/asset-slots";
import {
  getMechanismTemplate,
  mechanismTemplates,
} from "@shared/mechanisms/templates";
import {
  pullTabAcceptedCapabilities,
  pullTabParts,
  pullTabSlots,
  pullTabTemplateId,
} from "@shared/mechanisms/pull-tab";
import { field, textSlot } from "../helpers/project-data";
import type {
  Asset,
  AssetUse,
  Field,
  MechanismAssetSlot,
  MechanismSurfaceItem,
  NepalProjectDocument,
  Page,
  PageLayoutPlacement,
  SlotValue,
} from "@shared/types";

const now = "2026-05-21T00:00:00.000Z";

describe("page mechanism asset helpers", () => {
  it("exposes a concise cover slot contract", () => {
    const coverTemplate = getMechanismTemplate("cover");
    const coverImageSlot = coverTemplate?.contentSlots.find(
      (slot) => slot.id === "coverImage" && slot.type === "asset"
    );

    expect(coverTemplate?.description.trim().length).toBeGreaterThan(0);
    expect(coverImageSlot).toMatchObject({
      acceptedAssetTypes: expect.arrayContaining(["decoration", "photo"]),
      id: "coverImage",
      required: true,
      role: "content",
      type: "asset",
    });
  });

  it("collects content slots from the template definition", () => {
    const sourcePage = page({
      content: {},
      templateId: "pocket",
    });

    expect(
      collectMechanismContentSlots(sourcePage).find(
        (slot) => slot.id === "pocketItems"
      )
    ).toMatchObject({
      role: "content",
      type: "assetCollection",
    });
  });

  it("defines asset generation rules and explicit surface edit targets", () => {
    expect(
      contentAssetSlot(pullTabTemplateId, pullTabSlots.card.id)
    ).toMatchObject({
      acceptedCapabilities: pullTabAcceptedCapabilities,
    });
    expectSurfaceEditTargetForSlot(pullTabTemplateId, pullTabSlots.card.id, {
      anchor: pullTabParts.card.anchor,
      slotId: pullTabSlots.card.id,
    });
    expectSurfaceEditTarget("cover", "surface-item-cover-image", {
      anchor: { type: "page" },
      slotId: "coverImage",
    });
    expectSurfaceEditTarget("accordion", "surface-item-accordion-items", {
      anchor: { type: "page" },
      slotId: "accordionItems",
    });
    expectSurfaceEditTarget("polaroid", "surface-item-photo-asset", {
      anchor: {
        type: "mechanismPart",
        partId: "polaroid-paper",
        side: "front",
      },
      slotId: "photoAsset",
    });
    expect(contentAssetSlot("open-window", "windowImage")).toMatchObject({
      acceptedCapabilities: [
        "background-scene",
        "comic-panel",
        "photo-card",
        "original-photo",
      ],
    });
    expectSurfaceEditTarget("open-window", "surface-item-window-image", {
      anchor: { type: "mechanismPart", partId: "open-window-inside" },
      slotId: "windowImage",
    });
    expect(contentAssetSlot("pocket", "pocketItems")).toMatchObject({
      acceptedCapabilities: [
        "photo-card",
        "stamp",
        "transparent-cutout",
        "original-photo",
      ],
    });
    expectSurfaceEditTarget("pocket", "surface-item-pocket-items", {
      anchor: { type: "mechanismPart", partId: "pocket-card-stack" },
      slotId: "pocketItems",
    });
    expect(contentAssetSlot("emotion-static-material-note", "featureAsset")).toMatchObject({
      acceptedCapabilities: [
        "original-photo",
        "photo-card",
        "label-card",
        "magnet-card",
        "stamp",
        "transparent-cutout",
      ],
    });
    expectSurfaceEditTarget(
      "emotion-static-material-note",
      "surface-item-feature-asset",
      {
        anchor: { type: "page" },
        slotId: "featureAsset",
      }
    );
    expect(
      contentAssetSlot("emotion-static-material-note", "featureAsset")
        .acceptedCapabilities
    ).not.toContain("background-scene");
  });

  it("declares an explicit surface item for every content asset slot", () => {
    for (const template of mechanismTemplates) {
      const assetSlotIds = template.contentSlots
        .filter((slot) => isMechanismAssetSlot(slot))
        .map((slot) => slot.id);
      const surfaceSlotIds = new Set(
        template.surface?.items
          .map((item) => ("slotId" in item ? item.slotId : ""))
          .filter(Boolean)
      );

      for (const slotId of assetSlotIds) {
        expect(
          surfaceSlotIds.has(slotId),
          `${template.id}.${slotId} must declare a surface item`
        ).toBe(true);
      }
    }
  });

  it("keeps surface bindings aligned with content slot types", () => {
    for (const template of mechanismTemplates) {
      const contentSlots = new Map(
        template.contentSlots.map((slot) => [slot.id, slot])
      );

      for (const item of template.surface?.items ?? []) {
        if (item.renderAs === "text-content") {
          expect(
            Boolean(item.placement),
            `${template.id}.${item.id} text-content must declare its surface placement`
          ).toBe(true);

          if (item.binding.type === "mechanismSlot") {
            const slot = contentSlots.get(item.binding.slotId);

            expect(
              Boolean(slot),
              `${template.id}.${item.id} references missing text slot ${item.binding.slotId}`
            ).toBe(true);
            expect(
              slot?.type,
              `${template.id}.${item.id} must bind text-content to a text slot`
            ).toBe("text");
          }

          continue;
        }

        const slot = contentSlots.get(item.slotId);

        expect(
          Boolean(slot),
          `${template.id}.${item.id} references missing asset slot ${item.slotId}`
        ).toBe(true);
        expect(
          Boolean(slot && isMechanismAssetSlot(slot)),
          `${template.id}.${item.id} must bind ${item.renderAs} to an asset content slot`
        ).toBe(true);
      }
    }
  });

  it("replaces a single content asset without touching variant selection", () => {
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
    expect(nextPage.mechanism.variantId).toBe("default");
    expect(nextPage.updatedAt).toBe(now);
  });

  it("adds, moves, and removes assets in a content asset collection", () => {
    const groupSlot = contentAssetSlot("pocket", "pocketItems");
    const assetA = projectAssetUse("asset-a", { focus: { x: 0.25, y: 0.4 } });
    const assetB = projectAssetUse("asset-b", {
      crop: { height: 0.5, width: 0.5, x: 0.1, y: 0.2 },
    });
    const sourcePage = page({
      content: {
        pocketItems: {
          items: [
            {
              asset: assetA,
              fields: { cardNote: field("A") },
              id: "item-a",
            },
            {
              asset: assetB,
              fields: { cardNote: field("B") },
              id: "item-b",
            },
          ],
          type: "assetCollection",
        },
      },
      templateId: "pocket",
    });

    const addedPage = addAssetToMechanismAssetCollection({
      assetId: "asset-c",
      page: sourcePage,
      slot: groupSlot,
    });
    const movedPage = moveMechanismAssetCollectionItem({
      itemId: "item-asset-c",
      direction: -1,
      page: addedPage,
      slot: groupSlot,
    });
    const removedPage = removeAssetFromMechanismAssetCollection({
      assetId: "asset-a",
      page: movedPage,
      slot: groupSlot,
    });
    const refilledPage = addAssetToMechanismAssetCollection({
      assetId: "asset-d",
      page: removedPage,
      slot: groupSlot,
    });

    expect(addedPage.mechanism.content.pocketItems).toEqual(
      assetCollectionSlotValue([
        { asset: assetA, fields: { cardNote: field("A") }, id: "item-a" },
        { asset: assetB, fields: { cardNote: field("B") }, id: "item-b" },
        { asset: projectAssetUse("asset-c"), id: "item-asset-c" },
      ])
    );
    expect(movedPage.mechanism.content.pocketItems).toEqual(
      assetCollectionSlotValue([
        { asset: assetA, fields: { cardNote: field("A") }, id: "item-a" },
        { asset: projectAssetUse("asset-c"), id: "item-asset-c" },
        { asset: assetB, fields: { cardNote: field("B") }, id: "item-b" },
      ])
    );
    expect(removedPage.mechanism.content.pocketItems).toEqual(
      assetCollectionSlotValue([
        { fields: { cardNote: field("A") }, id: "item-a" },
        { asset: projectAssetUse("asset-c"), id: "item-asset-c" },
        { asset: assetB, fields: { cardNote: field("B") }, id: "item-b" },
      ])
    );
    expect(refilledPage.mechanism.content.pocketItems).toEqual(
      assetCollectionSlotValue([
        {
          asset: projectAssetUse("asset-d"),
          fields: { cardNote: field("A") },
          id: "item-a",
        },
        { asset: projectAssetUse("asset-c"), id: "item-asset-c" },
        { asset: assetB, fields: { cardNote: field("B") }, id: "item-b" },
      ])
    );
  });

  it("derives page asset refs from content, decorations, and field sources", () => {
    const sourcePage = {
      ...page({
        content: {
          pocketItems: assetCollectionSlotValue([
            { asset: projectAssetUse("asset-memory"), id: "item-memory" },
            { asset: projectAssetUse("asset-ticket"), id: "item-ticket" },
          ]),
          pocketLabel: {
            type: "text",
            field: { ...field("口袋"), sourceIds: ["asset-label-source"] },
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
            decorationAssetId: "asset-birthday-magnet",
          },
        ],
      },
    };

    expect(collectPageAssetRefs(sourcePage)).toEqual([
      { source: "project", assetId: "asset-memory" },
      { source: "project", assetId: "asset-ticket" },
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
    schemaVersion: 2,
    assets,
    pages,
    createdAt: now,
    updatedAt: now,
  };
}

function page({
  content,
  variantId = "default",
  templateId,
}: {
  content: Record<string, SlotValue>;
  templateId: Page["mechanism"]["templateId"];
  variantId?: string;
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
      templateId,
      variantId,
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

function expectSurfaceEditTarget(
  templateId: Page["mechanism"]["templateId"],
  itemId: string,
  expected: Pick<
    Extract<MechanismSurfaceItem, { renderAs: "edit-target" }>,
    "anchor" | "slotId"
  >
) {
  expectEditTargetItem(`${templateId}.${itemId}`, surfaceItem(templateId, itemId), expected);
}

function expectSurfaceEditTargetForSlot(
  templateId: Page["mechanism"]["templateId"],
  slotId: string,
  expected: Pick<
    Extract<MechanismSurfaceItem, { renderAs: "edit-target" }>,
    "anchor" | "slotId"
  >
) {
  expectEditTargetItem(
    `${templateId}.${slotId}`,
    surfaceItemForSlot(templateId, slotId),
    expected
  );
}

function expectEditTargetItem(
  label: string,
  item: MechanismSurfaceItem,
  expected: Pick<
    Extract<MechanismSurfaceItem, { renderAs: "edit-target" }>,
    "anchor" | "slotId"
  >
) {
  if (item.renderAs !== "edit-target") {
    throw new Error(`${label} must render as an edit target.`);
  }

  expect(item).toMatchObject({
    ...expected,
    renderAs: "edit-target",
  });
  expectUsablePlacement(`${label}.placement`, item.placement);
}

function expectUsablePlacement(label: string, placement: PageLayoutPlacement) {
  expect(placement.width, `${label}.width`).toBeGreaterThan(0);
  expect(placement.height, `${label}.height`).toBeGreaterThan(0);
  expect(Number.isFinite(placement.x), `${label}.x`).toBe(true);
  expect(Number.isFinite(placement.y), `${label}.y`).toBe(true);
}

function contentAssetSlot(
  templateId: Page["mechanism"]["templateId"],
  slotId: string
): MechanismAssetSlot {
  const slot = getMechanismTemplate(templateId)?.contentSlots.find(
    (candidate) => candidate.id === slotId
  );

  if (
    !slot ||
    (slot.type !== "asset" && slot.type !== "assetCollection")
  ) {
    throw new Error(`Missing content asset slot ${templateId}.${slotId}`);
  }

  return slot;
}

function surfaceItem(
  templateId: Page["mechanism"]["templateId"],
  itemId: string
): MechanismSurfaceItem {
  const item = getMechanismTemplate(templateId)?.surface?.items.find(
    (candidate) => candidate.id === itemId
  );

  if (!item) {
    throw new Error(`Missing surface item ${templateId}.${itemId}`);
  }

  return item;
}

function surfaceItemForSlot(
  templateId: Page["mechanism"]["templateId"],
  slotId: string
): MechanismSurfaceItem {
  const item = getMechanismTemplate(templateId)?.surface?.items.find(
    (candidate) => "slotId" in candidate && candidate.slotId === slotId
  );

  if (!item) {
    throw new Error(`Missing surface item ${templateId}.${slotId}`);
  }

  return item;
}

function assetSlotValue(assetId: string) {
  return createProjectAssetSlotValue(assetId);
}

function assetCollectionSlotValue(
  items: Array<{
    asset?: AssetUse;
    fields?: Record<string, Field<string>>;
    id: string;
  }>
): SlotValue {
  return {
    items,
    type: "assetCollection",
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
