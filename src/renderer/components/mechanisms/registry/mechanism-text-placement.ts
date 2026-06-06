import {
  getEmotionStaticTextPlacement,
  isEmotionStaticTextSlotId,
  resolveEmotionStaticVariantId,
} from "@shared/mechanisms/emotion-static";
import { getPullTabTextPlacement } from "@shared/mechanisms/pull-tab";
import type {
  Page,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";
import { getAccordionTextPlacement } from "@/components/mechanisms/presets/accordion-variants";

export function getMechanismDefaultTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (page.mechanism.templateId === "accordion") {
    return getAccordionDefaultTextPlacement(page, binding);
  }

  if (page.mechanism.templateId === "emotion-static") {
    return getEmotionStaticDefaultTextPlacement(page, binding);
  }

  if (page.mechanism.templateId === "pull-tab") {
    return getPullTabTextPlacement(binding);
  }

  return null;
}

function getAccordionDefaultTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (binding.type === "pageField" && binding.field === "title") {
    return getAccordionTextPlacement(page.mechanism.variantId, "title");
  }

  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === "foldCaptions") {
    return getAccordionTextPlacement(page.mechanism.variantId, "foldCaptions");
  }

  if (binding.slotId === "closingNote") {
    return getAccordionTextPlacement(page.mechanism.variantId, "closingNote");
  }

  if (binding.slotId === "pullHint") {
    return getAccordionTextPlacement(page.mechanism.variantId, "hint");
  }

  return null;
}

function getEmotionStaticDefaultTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (
    binding.type !== "mechanismSlot" ||
    !isEmotionStaticTextSlotId(binding.slotId)
  ) {
    return null;
  }

  const variantId = resolveEmotionStaticVariantId(page.mechanism.variantId);

  return getEmotionStaticTextPlacement(variantId, binding.slotId);
}
