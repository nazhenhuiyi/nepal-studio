import {
  accordionCollectionFieldIds,
  accordionSlots,
} from "@shared/mechanisms/accordion/content";
import { surfaceItemIdForSlot } from "@shared/mechanisms/definition";
import type {
  MechanismSurfaceItem,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";

export type AccordionTextPlacementKey =
  | "closingNote"
  | "foldCaptions"
  | "hint"
  | "title";

export const accordionTextPlacements = {
  closingNote: {
    height: 76,
    rotation: 0,
    width: 92,
    x: 548,
    y: 576,
    zIndex: 66,
  },
  foldCaptions: {
    height: 76,
    rotation: 0,
    width: 586,
    x: 67,
    y: 612,
    zIndex: 66,
  },
  hint: {
    height: 54,
    rotation: 0,
    width: 178,
    x: 502,
    y: 708,
    zIndex: 78,
  },
  title: {
    height: 68,
    rotation: -0.5,
    width: 540,
    x: 90,
    y: 192,
    zIndex: 70,
  },
} satisfies Record<AccordionTextPlacementKey, PageLayoutPlacement>;

export function getAccordionTextPlacement(
  key: AccordionTextPlacementKey
): PageLayoutPlacement {
  return { ...accordionTextPlacements[key] };
}

export function getAccordionDefaultTextPlacement(
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (binding.type === "pageField" && binding.field === "title") {
    return getAccordionTextPlacement("title");
  }

  if (binding.type !== "mechanismSlot") {
    if (
      binding.type === "mechanismCollectionField" &&
      binding.slotId === accordionSlots.accordionItems.id &&
      binding.fieldId === accordionCollectionFieldIds.foldCaption
    ) {
      return getAccordionTextPlacement("foldCaptions");
    }

    return null;
  }

  if (binding.slotId === accordionSlots.closingNote.id) {
    return getAccordionTextPlacement("closingNote");
  }

  if (binding.slotId === accordionSlots.pullHint.id) {
    return getAccordionTextPlacement("hint");
  }

  return null;
}

export const accordionSurfaceItems = [
  {
    anchor: { type: "page" },
    id: surfaceItemIdForSlot(accordionSlots.accordionItems),
    label: "风琴素材组",
    placement: {
      height: 220,
      rotation: 0,
      width: 592,
      x: 64,
      y: 306,
      zIndex: 900,
    },
    renderAs: "edit-target",
    slotId: accordionSlots.accordionItems.id,
  },
] satisfies MechanismSurfaceItem[];
