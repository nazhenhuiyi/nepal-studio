import {
  getMechanismTemplate,
  getMechanismTemplateSlots,
} from "./templates";
import type {
  Asset,
  AssetRef,
  AssetSlotValue,
  AssetUse,
  Field,
  MechanismAssetSlot,
  MechanismContentSlot,
  MechanismInstance,
  MechanismSlot,
  MechanismVisualSlot,
  NepalProjectDocument,
  Page,
  SlotValue,
} from "../types";

export type MechanismContentSlotItem = MechanismContentSlot & {
  value?: SlotValue;
};

export type MechanismVisualSlotItem = MechanismVisualSlot & {
  value?: AssetSlotValue;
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

export function createProjectAssetGroupSlotValue(
  assetIds: string[]
): SlotValue {
  return {
    assets: normalizeAssetIds(assetIds).map(createProjectAssetUse),
    type: "assetGroup",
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

export function collectMechanismVisualSlots(page: Page): MechanismVisualSlotItem[] {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const visualSlots = [
    ...(template?.skinSlots ?? []),
    ...(template?.decorationSlots ?? []),
  ];

  return visualSlots.map((slot) => ({
    ...slot,
    value: page.mechanism.skin.overrides?.[slot.id],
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
            assets: normalizedAssetIds.map((assetId) =>
              assetUseForProjectAssetId(assetId, existingAssetUses)
            ),
            type: "assetGroup" as const,
          }
        : undefined;

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value,
  });
}

export function addAssetToMechanismAssetGroup({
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
  assertAssetGroupSlot(slot);
  const existingAssetUses = projectAssetUsesForSlotValue(
    page.mechanism.content[slot.id]
  );

  if (
    existingAssetUses.some(
      (assetUse) => assetUse.ref.source === "project" && assetUse.ref.assetId === assetId
    )
  ) {
    return updatedAt ? { ...page, updatedAt } : page;
  }

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value: {
      assets: [...existingAssetUses, createProjectAssetUse(assetId)],
      type: "assetGroup",
    },
  });
}

export function removeAssetFromMechanismAssetGroup({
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
  assertAssetGroupSlot(slot);
  const nextAssetUses = projectAssetUsesForSlotValue(
    page.mechanism.content[slot.id]
  ).filter(
    (assetUse) =>
      assetUse.ref.source !== "project" || assetUse.ref.assetId !== assetId
  );

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value:
      nextAssetUses.length > 0
        ? {
            assets: nextAssetUses,
            type: "assetGroup",
          }
        : undefined,
  });
}

export function moveMechanismAssetGroupItem({
  assetId,
  direction,
  page,
  slot,
  updatedAt,
}: {
  assetId: string;
  direction: -1 | 1;
  page: Page;
  slot: MechanismAssetSlot;
  updatedAt?: string;
}) {
  assertAssetGroupSlot(slot);
  const assetUses = projectAssetUsesForSlotValue(page.mechanism.content[slot.id]);
  const currentIndex = assetUses.findIndex(
    (assetUse) =>
      assetUse.ref.source === "project" && assetUse.ref.assetId === assetId
  );
  const nextIndex = currentIndex + direction;

  if (
    currentIndex === -1 ||
    nextIndex < 0 ||
    nextIndex >= assetUses.length
  ) {
    return updatedAt ? { ...page, updatedAt } : page;
  }

  const nextAssetUses = [...assetUses];
  [nextAssetUses[currentIndex], nextAssetUses[nextIndex]] = [
    nextAssetUses[nextIndex],
    nextAssetUses[currentIndex],
  ];

  return updateMechanismContentSlot({
    page,
    slot,
    updatedAt,
    value: {
      assets: nextAssetUses,
      type: "assetGroup",
    },
  });
}

export function setMechanismSkin(
  page: Page,
  skinId: string,
  updatedAt?: string
): Page {
  return {
    ...page,
    mechanism: {
      ...page.mechanism,
      skin: {
        id: skinId,
      },
    },
    updatedAt: updatedAt ?? page.updatedAt,
  };
}

export function updateMechanismSkinOverride({
  page,
  slot,
  updatedAt,
  value,
}: {
  page: Page;
  slot: MechanismVisualSlot;
  updatedAt?: string;
  value?: AssetSlotValue;
}): Page {
  const nextOverrides = { ...(page.mechanism.skin.overrides ?? {}) };

  if (value) {
    nextOverrides[slot.id] = value;
  } else {
    delete nextOverrides[slot.id];
  }

  return {
    ...page,
    mechanism: {
      ...page.mechanism,
      skin: {
        id: page.mechanism.skin.id,
        ...(Object.keys(nextOverrides).length > 0
          ? { overrides: nextOverrides }
          : {}),
      },
    },
    updatedAt: updatedAt ?? page.updatedAt,
  };
}

export function resetMechanismSkinOverrides(page: Page, updatedAt?: string): Page {
  return {
    ...page,
    mechanism: {
      ...page.mechanism,
      skin: {
        id: page.mechanism.skin.id,
      },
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
    ...collectSlotAssetRefs(Object.values(page.mechanism.skin.overrides ?? {})),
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

  if (slot?.type === "assetGroup") {
    return slot.assets;
  }

  return [];
}

export function resolveMechanismSlots(
  mechanism: MechanismInstance
): Record<string, SlotValue> {
  const template = getMechanismTemplate(mechanism.templateId);
  const selectedSkin = template?.skins.find((skin) => skin.id === mechanism.skin.id);

  return {
    ...(selectedSkin?.defaultSlots ?? {}),
    ...(mechanism.skin.overrides ?? {}),
    ...mechanism.content,
  };
}

export function isMechanismAssetSlot(
  slot: MechanismSlot
): slot is MechanismAssetSlot {
  return slot.role === "content" && (slot.type === "asset" || slot.type === "assetGroup");
}

export function isMechanismVisualSlot(
  slot: MechanismSlot
): slot is MechanismVisualSlot {
  return slot.role === "skin" || slot.role === "decoration";
}

export function getAllTemplateSlots(templateId: Page["mechanism"]["templateId"]) {
  const template = getMechanismTemplate(templateId);

  return template ? getMechanismTemplateSlots(template) : [];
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

function assertAssetGroupSlot(slot: MechanismAssetSlot) {
  if (slot.type !== "assetGroup") {
    throw new Error(`Slot ${slot.id} is not an asset group.`);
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
