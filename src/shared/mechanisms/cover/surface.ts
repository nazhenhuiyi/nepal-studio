import { coverSlots } from "@shared/mechanisms/cover/content";
import { surfaceItemIdForSlot } from "@shared/mechanisms/definition";
import type {
  MechanismSurfaceItem,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";

export const coverTextPlacements = {
  bookTitle: {
    height: 126,
    rotation: 0,
    width: 568,
    x: 76,
    y: 598,
    zIndex: 44,
  },
  openingHint: {
    height: 42,
    rotation: 0,
    width: 260,
    x: 230,
    y: 842,
    zIndex: 46,
  },
  subtitle: {
    height: 76,
    rotation: 0,
    width: 520,
    x: 100,
    y: 742,
    zIndex: 45,
  },
} satisfies Record<string, PageLayoutPlacement>;

export function getCoverTextPlacement(
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === coverSlots.bookTitle.id) {
    return coverTextPlacements.bookTitle;
  }

  if (binding.slotId === coverSlots.openingHint.id) {
    return coverTextPlacements.openingHint;
  }

  if (binding.slotId === coverSlots.subtitle.id) {
    return coverTextPlacements.subtitle;
  }

  return null;
}

export const coverSurfaceItems = [
  {
    anchor: { type: "page" },
    id: surfaceItemIdForSlot(coverSlots.coverImage),
    label: "封面图",
    placement: {
      height: 960,
      rotation: 0,
      width: 720,
      x: 0,
      y: 0,
      zIndex: 900,
    },
    renderAs: "edit-target",
    slotId: coverSlots.coverImage.id,
  },
] satisfies MechanismSurfaceItem[];
