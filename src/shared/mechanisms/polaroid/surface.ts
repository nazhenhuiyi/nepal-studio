import { surfaceItemIdForSlot } from "@shared/mechanisms/definition";
import { polaroidParts } from "@shared/mechanisms/polaroid/anchors";
import { polaroidSlots } from "@shared/mechanisms/polaroid/content";
import type {
  MechanismSurfaceItem,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";

export const polaroidTextPlacements = {
  backNote: {
    height: 160,
    rotation: -0.8,
    width: 268,
    x: 246,
    y: 542,
    zIndex: 47,
  },
  dateLabel: {
    height: 34,
    rotation: 2.5,
    width: 90,
    x: 445,
    y: 845,
    zIndex: 47,
  },
  photoCaption: {
    height: 52,
    rotation: -1.2,
    width: 206,
    x: 235,
    y: 790,
    zIndex: 47,
  },
  shutterHint: {
    height: 38,
    rotation: -1,
    width: 270,
    x: 225,
    y: 812,
    zIndex: 54,
  },
} satisfies Record<string, PageLayoutPlacement>;

export function getPolaroidTextPlacement(
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === polaroidSlots.backNote.id) {
    return polaroidTextPlacements.backNote;
  }

  if (binding.slotId === polaroidSlots.dateLabel.id) {
    return polaroidTextPlacements.dateLabel;
  }

  if (binding.slotId === polaroidSlots.photoCaption.id) {
    return polaroidTextPlacements.photoCaption;
  }

  if (binding.slotId === polaroidSlots.shutterHint.id) {
    return polaroidTextPlacements.shutterHint;
  }

  return null;
}

export const polaroidSurfaceItems = [
  {
    anchor: polaroidParts.front.anchor,
    id: surfaceItemIdForSlot(polaroidSlots.photoAsset),
    label: "拍立得照片",
    placement: {
      height: 292,
      rotation: 0,
      width: 304,
      x: 18,
      y: 18,
      zIndex: 900,
    },
    renderAs: "edit-target",
    slotId: polaroidSlots.photoAsset.id,
  },
] satisfies MechanismSurfaceItem[];
