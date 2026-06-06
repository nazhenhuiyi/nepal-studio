import { surfaceItemIdForSlot } from "@shared/mechanisms/definition";
import { openWindowParts } from "@shared/mechanisms/open-window/anchors";
import { openWindowSlots } from "@shared/mechanisms/open-window/content";
import type {
  MechanismSurfaceItem,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";

export const openWindowTextPlacements = {
  insideNote: {
    height: 52,
    rotation: -0.8,
    width: 340,
    x: 190,
    y: 699,
    zIndex: 72,
  },
  leftDoorText: {
    height: 136,
    rotation: -1,
    width: 64,
    x: 216,
    y: 390,
    zIndex: 82,
  },
  openHint: {
    height: 40,
    rotation: -1,
    width: 230,
    x: 245,
    y: 815,
    zIndex: 78,
  },
  rightDoorText: {
    height: 136,
    rotation: 1,
    width: 64,
    x: 441,
    y: 390,
    zIndex: 82,
  },
  windowTitle: {
    height: 72,
    rotation: -0.7,
    width: 480,
    x: 120,
    y: 128,
    zIndex: 78,
  },
} satisfies Record<string, PageLayoutPlacement>;

export function getOpenWindowTextPlacement(
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (binding.type === "pageField") {
    return binding.field === "title" ? openWindowTextPlacements.windowTitle : null;
  }

  if (binding.slotId === openWindowSlots.insideNote.id) {
    return openWindowTextPlacements.insideNote;
  }

  if (binding.slotId === openWindowSlots.leftDoorText.id) {
    return openWindowTextPlacements.leftDoorText;
  }

  if (binding.slotId === openWindowSlots.openHint.id) {
    return openWindowTextPlacements.openHint;
  }

  if (binding.slotId === openWindowSlots.rightDoorText.id) {
    return openWindowTextPlacements.rightDoorText;
  }

  if (binding.slotId === openWindowSlots.windowTitle.id) {
    return openWindowTextPlacements.windowTitle;
  }

  return null;
}

export const openWindowSurfaceItems = [
  {
    anchor: openWindowParts.inside.anchor,
    id: surfaceItemIdForSlot(openWindowSlots.windowImage),
    label: "窗后画面",
    placement: {
      height: 354,
      rotation: 0,
      width: 354,
      x: 0,
      y: 0,
      zIndex: 900,
    },
    renderAs: "edit-target",
    slotId: openWindowSlots.windowImage.id,
  },
] satisfies MechanismSurfaceItem[];
