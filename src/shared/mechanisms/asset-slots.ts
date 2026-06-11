import { getMechanismTemplate } from "./templates";
import type {
  Asset,
  AssetCollectionItemValue,
  AssetCollectionSlotValue,
  AssetRef,
  AssetSlotValue,
  AssetUse,
  Field,
  MechanismAssetSlot,
  MechanismContentSlot,
  MechanismInstance,
  NepalProjectDocument,
  Page,
  SlotValue,
} from "../types";

export type MechanismContentSlotItem = MechanismContentSlot & {
  value?: SlotValue;
};

export function createProjectAssetUse(assetId: string): AssetUse {
  return {
    ref: {
      assetId,
      source: "project",
    },
  };
}

export function createProjectAssetSlotValue(assetId: string): AssetSlotValue {
  return {
    asset: createProjectAssetUse(assetId),
    type: "asset",
  };
}

export function createProjectAssetCollectionSlotValue(
  assetIds: string[]
): AssetCollectionSlotValue {
  return {
    items: normalizeAssetIds(assetIds).map((assetId, index) =>
      createProjectAssetCollectionItem(assetId, index)
    ),
    type: "assetCollection",
  };
}

export function createProjectAssetCollectionItem(
  assetId: string,
  index = 0
): AssetCollectionItemValue {
  return {
    asset: createProjectAssetUse(assetId),
    id: assetCollectionItemIdForProjectAsset(assetId, index),
  };
}

export function collectMechanismContentSlots(
  page: Page
): MechanismContentSlotItem[] {
  const template = getMechanismTemplate(page.mechanism.templateId);

  return (template?.contentSlots ?? []).map((slot) => ({
    ...slot,
    value: page.mechanism.content[slot.id],
  }));
}

export function updateMechanismContentSlot({
  page,
  slot,
  updatedAt,
  value,
}: {
  page: Page;
  slot: MechanismContentSlot;
  updatedAt?: string;
  value?: SlotValue;
}): Page {
  assertContentSlotValue(slot, value);
  const nextContent = { ...page.mechanism.content };

  if (value) {
    nextContent[slot.id] = value;
  } else {
    delete nextContent[slot.id];
  }

  return {
    ...page,
    mechanism: {
      ...page.mechanism,
      content: nextContent,
    },
    updatedAt: updatedAt ?? page.updatedAt,
  };
}

export function updateMechanismAssetSlotIds({
  assetIds,
  page,
  slot,
  updatedAt,
}: {
  assetIds: string[];
  page: Page;
  slot: MechanismAssetSlot;
  updatedAt?: string;
}): Page {
  const normalizedAssetIds = normalizeAssetIds(assetIds);
  const existingAssetUses = projectAssetUsesForSlotValue(
    page.mechanism.content[slot.id]
  );
  const existingCollectionItems = assetCollectionItemsForSlotValue(
    page.mechanism.content[slot.id]
  );
  const value =
    slot.type === "asset"
      ? normalizedAssetIds[0]
        ? {
            asset: assetUseForProjectAssetId(
              normalizedAssetIds[0],
              existingAssetUses
            ),
            type: "asset" as const,
          }
        : undefined
      : normalizedAssetIds.length > 0
        ? {
            items: normalizedAssetIds.map((assetId, index) =>
              assetCollectionItemForProjectAssetId({
                assetId,
                existingAssetUses,
                existingCollectionItems,
                index,
              })
            ),
            type: "assetCollection" as const,
          }
        : undefined;

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value,
  });
}

export function addAssetToMechanismAssetCollection({
  assetId,
  page,
  slot,
  updatedAt,
}: {
  assetId: string;
  page: Page;
  slot: MechanismAssetSlot;
  updatedAt?: string;
}) {
  assertAssetCollectionSlot(slot);
  const existingItems = assetCollectionItemsForSlotValue(
    page.mechanism.content[slot.id]
  );

  if (
    existingItems.some(
      (item) =>
        item.asset?.ref.source === "project" && item.asset.ref.assetId === assetId
    )
  ) {
    return updatedAt ? { ...page, updatedAt } : page;
  }

  const emptyItemIndex = existingItems.findIndex((item) => !item.asset);
  const nextItems =
    emptyItemIndex === -1
      ? [
          ...existingItems,
          createProjectAssetCollectionItem(assetId, existingItems.length),
        ]
      : existingItems.map((item, index) =>
          index === emptyItemIndex
            ? {
                ...item,
                asset: createProjectAssetUse(assetId),
              }
            : item
        );

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value: {
      items: nextItems,
      type: "assetCollection",
    },
  });
}

export function removeAssetFromMechanismAssetCollection({
  assetId,
  page,
  slot,
  updatedAt,
}: {
  assetId: string;
  page: Page;
  slot: MechanismAssetSlot;
  updatedAt?: string;
}) {
  assertAssetCollectionSlot(slot);
  const nextItems = assetCollectionItemsForSlotValue(
    page.mechanism.content[slot.id]
  ).map((item) => {
    if (
      item.asset?.ref.source !== "project" ||
      item.asset.ref.assetId !== assetId
    ) {
      return item;
    }

    const itemWithoutAsset = { ...item };

    delete itemWithoutAsset.asset;

    return itemWithoutAsset;
  });

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value:
      nextItems.length > 0
        ? {
            items: nextItems,
            type: "assetCollection",
          }
        : undefined,
  });
}

export function moveMechanismAssetCollectionItem({
  direction,
  itemId,
  page,
  slot,
  updatedAt,
}: {
  direction: -1 | 1;
  itemId: string;
  page: Page;
  slot: MechanismAssetSlot;
  updatedAt?: string;
}) {
  assertAssetCollectionSlot(slot);
  const items = assetCollectionItemsForSlotValue(page.mechanism.content[slot.id]);
  const currentIndex = items.findIndex((item) => item.id === itemId);
  const nextIndex = currentIndex + direction;

  if (currentIndex === -1 || nextIndex < 0 || nextIndex >= items.length) {
    return updatedAt ? { ...page, updatedAt } : page;
  }

  const nextItems = [...items];
  [nextItems[currentIndex], nextItems[nextIndex]] = [
    nextItems[nextIndex],
    nextItems[currentIndex],
  ];

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value: {
      items: nextItems,
      type: "assetCollection",
    },
  });
}

export function updateMechanismAssetCollectionItemField({
  fieldId,
  itemId,
  page,
  slot,
  updatedAt,
  value,
}: {
  fieldId: string;
  itemId: string;
  page: Page;
  slot: MechanismAssetSlot;
  updatedAt?: string;
  value: Field<string>;
}) {
  assertAssetCollectionSlot(slot);
  const items = assetCollectionItemsForSlotValue(page.mechanism.content[slot.id]);
  const nextItems = items.map((item) =>
    item.id === itemId
      ? {
          ...item,
          fields: {
            ...item.fields,
            [fieldId]: value,
          },
        }
      : item
  );

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value: {
      items: nextItems,
      type: "assetCollection",
    },
  });
}

export function updateMechanismAssetCollectionItems({
  items,
  page,
  slot,
  updatedAt,
}: {
  items: AssetCollectionItemValue[];
  page: Page;
  slot: MechanismAssetSlot;
  updatedAt?: string;
}) {
  assertAssetCollectionSlot(slot);

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value:
      items.length > 0
        ? {
            items,
            type: "assetCollection",
          }
        : undefined,
  });
}

export function setMechanismVariant(
  page: Page,
  variantId: string,
  updatedAt?: string
): Page {
  return {
    ...page,
    mechanism: {
      ...page.mechanism,
      variantId,
    },
    updatedAt: updatedAt ?? page.updatedAt,
  };
}

export function mergeProjectAsset(
  document: NepalProjectDocument,
  asset: Asset,
  updatedAt = document.updatedAt
): NepalProjectDocument {
  const existingIndex = document.assets.findIndex(
    (currentAsset) => currentAsset.id === asset.id
  );
  const nextAssets =
    existingIndex === -1
      ? [...document.assets, asset]
      : document.assets.map((currentAsset, index) =>
          index === existingIndex ? asset : currentAsset
        );

  return {
    ...document,
    assets: nextAssets,
    updatedAt,
  };
}

export function replacePageInProjectDocument(
  document: NepalProjectDocument,
  page: Page,
  updatedAt = document.updatedAt
): NepalProjectDocument {
  return {
    ...document,
    pages: document.pages.map((candidate) =>
      candidate.id === page.id ? page : candidate
    ),
    updatedAt,
  };
}

export function collectPageAssetRefs(page: Page): AssetRef[] {
  const refs = [
    ...collectSlotAssetRefs(Object.values(page.mechanism.content)),
    ...(page.layout?.decorations ?? [])
      .map((decoration) => decoration.assetRef)
      .filter((ref): ref is AssetRef => Boolean(ref)),
    ...collectFieldSourceIds([
      page.title,
      page.chapter,
      page.story,
      page.visualNote,
      page.creatorNote,
      ...Object.values(page.mechanism.content)
        .filter((slot): slot is Extract<SlotValue, { type: "text" }> =>
          slot.type === "text"
        )
        .map((slot) => slot.field),
      ...Object.values(page.mechanism.content).flatMap((slot) =>
        slot.type === "assetCollection"
          ? slot.items.flatMap((item) => Object.values(item.fields ?? {}))
          : []
      ),
    ]),
  ];
  const seen = new Set<string>();

  return refs.filter((ref) => {
    const key = assetRefKey(ref);

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return true;
  });
}

export function projectAssetIdsForSlotValue(slot: SlotValue | undefined) {
  return projectAssetUsesForSlotValue(slot).map(
    (assetUse) => assetUse.ref.assetId
  );
}

export function assetUsesForSlotValue(slot: SlotValue | undefined): AssetUse[] {
  if (slot?.type === "asset") {
    return [slot.asset];
  }

  if (slot?.type === "assetCollection") {
    return slot.items
      .map((item) => item.asset)
      .filter((assetUse): assetUse is AssetUse => Boolean(assetUse));
  }

  return [];
}

export function assetCollectionItemsForSlotValue(
  slot: SlotValue | undefined
): AssetCollectionItemValue[] {
  return slot?.type === "assetCollection" ? slot.items : [];
}

export function resolveMechanismSlots(
  mechanism: MechanismInstance
): Record<string, SlotValue> {
  const template = getMechanismTemplate(mechanism.templateId);
  const selectedVariant = template?.variants.find(
    (variant) => variant.id === mechanism.variantId
  );

  return {
    ...(selectedVariant?.defaultSlots ?? {}),
    ...mechanism.content,
  };
}

export function isMechanismAssetSlot(
  slot: MechanismContentSlot
): slot is MechanismAssetSlot {
  return (
    slot.role === "content" &&
    (slot.type === "asset" || slot.type === "assetCollection")
  );
}

function assertContentSlotValue(
  slot: MechanismContentSlot,
  value: SlotValue | undefined
) {
  if (!value) {
    return;
  }

  if (slot.type !== value.type) {
    throw new Error(`Slot ${slot.id} expects ${slot.type}, got ${value.type}.`);
  }
}

function assertAssetCollectionSlot(slot: MechanismAssetSlot) {
  if (slot.type !== "assetCollection") {
    throw new Error(`Slot ${slot.id} is not an asset collection.`);
  }
}

function collectSlotAssetRefs(slots: SlotValue[]): AssetRef[] {
  return slots.flatMap(assetUsesForSlotValue).map((assetUse) => assetUse.ref);
}

function collectFieldSourceIds(fields: Array<Field<unknown> | undefined>) {
  return fields.flatMap((field) =>
    (field?.sourceIds ?? []).map<AssetRef>((assetId) => ({
      assetId,
      source: "project",
    }))
  );
}

function projectAssetUsesForSlotValue(slot: SlotValue | undefined) {
  return assetUsesForSlotValue(slot).filter(
    (assetUse): assetUse is AssetUse & { ref: { source: "project"; assetId: string } } =>
      assetUse.ref.source === "project"
  );
}

function assetUseForProjectAssetId(
  assetId: string,
  existingAssetUses: AssetUse[]
) {
  return (
    existingAssetUses.find(
      (assetUse) =>
        assetUse.ref.source === "project" && assetUse.ref.assetId === assetId
    ) ?? createProjectAssetUse(assetId)
  );
}

function assetCollectionItemForProjectAssetId({
  assetId,
  existingAssetUses,
  existingCollectionItems,
  index,
}: {
  assetId: string;
  existingAssetUses: AssetUse[];
  existingCollectionItems: AssetCollectionItemValue[];
  index: number;
}) {
  const existingItem = existingCollectionItems.find(
    (item) =>
      item.asset?.ref.source === "project" && item.asset.ref.assetId === assetId
  );

  if (existingItem) {
    return {
      ...existingItem,
      asset: assetUseForProjectAssetId(assetId, existingAssetUses),
    };
  }

  return createProjectAssetCollectionItem(assetId, index);
}

function assetCollectionItemIdForProjectAsset(assetId: string, index: number) {
  const normalizedId = assetId
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 48);

  return `item-${normalizedId || index + 1}`;
}

function assetRefKey(ref: AssetRef) {
  return ref.source === "project"
    ? `project:${ref.assetId}`
    : `builtin:${ref.id}`;
}

function normalizeAssetIds(assetIds: string[]) {
  return Array.from(
    new Set(assetIds.map((assetId) => assetId.trim()).filter(Boolean))
  );
}
