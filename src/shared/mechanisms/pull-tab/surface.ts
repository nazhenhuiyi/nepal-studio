import { pullTabParts } from "@shared/mechanisms/pull-tab/anchors";
import { pullTabSlots } from "@shared/mechanisms/pull-tab/content";
import {
  mechanismSlotBinding,
  surfaceItemIdForSlot,
} from "@shared/mechanisms/definition";
import type {
  MechanismSurfaceItem,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";

export const pullTabTextBindings = {
  cardText: mechanismSlotBinding(pullTabSlots.cardText),
  hint: mechanismSlotBinding(pullTabSlots.hint),
} as const;

export const pullTabTextPlacements = {
  cardText: {
    height: 154,
    rotation: -1,
    width: 118,
    x: 58,
    y: 130,
    zIndex: 42,
  },
  hint: {
    height: 64,
    rotation: -1,
    width: 300,
    x: 210,
    y: 806,
    zIndex: 48,
  },
} satisfies Record<keyof typeof pullTabTextBindings, PageLayoutPlacement>;

export function getPullTabTextPlacement(
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === pullTabSlots.hint.id) {
    return pullTabTextPlacements.hint;
  }

  if (binding.slotId === pullTabSlots.cardText.id) {
    return pullTabTextPlacements.cardText;
  }

  return null;
}

export const pullTabSurfacePlacements = {
  card: {
    height: 178,
    rotation: 0,
    width: 180,
    x: 18,
    y: 76,
    zIndex: 32,
  },
  cardText: pullTabTextPlacements.cardText,
} satisfies Record<string, PageLayoutPlacement>;

export const pullTabSurfaceItems = [
  {
    anchor: pullTabParts.card.anchor,
    id: surfaceItemIdForSlot(pullTabSlots.card),
    label: "抽出的票根内容",
    placement: pullTabSurfacePlacements.card,
    renderAs: "edit-target",
    slotId: pullTabSlots.card.id,
  },
  {
    anchor: pullTabParts.card.anchor,
    binding: mechanismSlotBinding(pullTabSlots.cardText),
    format: "pull-card-vertical-columns",
    id: surfaceItemIdForSlot(pullTabSlots.cardText),
    label: "票根竖排文字",
    placement: pullTabSurfacePlacements.cardText,
    renderAs: "text-content",
    variant: "pull-card-vertical",
  },
] satisfies MechanismSurfaceItem[];
