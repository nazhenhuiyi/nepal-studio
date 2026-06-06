import { pocketParts } from "@shared/mechanisms/pocket/anchors";
import { pocketSlots } from "@shared/mechanisms/pocket/content";
import { surfaceItemIdForSlot } from "@shared/mechanisms/definition";
import type {
  MechanismSurfaceItem,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";

export const pocketTextPlacements = {
  cardNotes: {
    height: 62,
    rotation: -2.1,
    width: 288,
    x: 216,
    y: 716,
    zIndex: 56,
  },
  pocketHint: {
    height: 34,
    rotation: 0,
    width: 236,
    x: 242,
    y: 906,
    zIndex: 62,
  },
  pocketLabel: {
    height: 46,
    rotation: -1.4,
    width: 254,
    x: 233,
    y: 724,
    zIndex: 58,
  },
} satisfies Record<string, PageLayoutPlacement>;

export function getPocketTextPlacement(
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === pocketSlots.cardNotes.id) {
    return pocketTextPlacements.cardNotes;
  }

  if (binding.slotId === pocketSlots.pocketHint.id) {
    return pocketTextPlacements.pocketHint;
  }

  if (binding.slotId === pocketSlots.pocketLabel.id) {
    return pocketTextPlacements.pocketLabel;
  }

  return null;
}

export const pocketSurfaceItems = [
  {
    anchor: pocketParts.card.anchor,
    id: surfaceItemIdForSlot(pocketSlots.pocketItems),
    label: "口袋里的小卡片",
    placement: {
      height: 266,
      rotation: 0,
      width: 228,
      x: 62,
      y: 66,
      zIndex: 900,
    },
    renderAs: "edit-target",
    slotId: pocketSlots.pocketItems.id,
  },
] satisfies MechanismSurfaceItem[];
