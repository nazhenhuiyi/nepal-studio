import { accordionTemplateId } from "@shared/mechanisms/accordion/anchors";
import { accordionSlots } from "@shared/mechanisms/accordion/content";
import { getAccordionTextPlacement } from "@shared/mechanisms/accordion/surface";
import { getCoverTextPlacement } from "@shared/mechanisms/cover/surface";
import { coverTemplateId } from "@shared/mechanisms/cover/template";
import {
  isEmotionStaticTextSlotId,
} from "@shared/mechanisms/emotion-static/content";
import { emotionStaticTemplateIds } from "@shared/mechanisms/emotion-static/template";
import {
  resolveEmotionStaticLayoutIdForPage,
  getEmotionStaticTextPlacement,
} from "@shared/mechanisms/emotion-static/variants";
import { openWindowTemplateId } from "@shared/mechanisms/open-window/anchors";
import { getOpenWindowTextPlacement } from "@shared/mechanisms/open-window/surface";
import { pocketTemplateId } from "@shared/mechanisms/pocket/anchors";
import { getPocketTextPlacement } from "@shared/mechanisms/pocket/surface";
import { polaroidTemplateId } from "@shared/mechanisms/polaroid/anchors";
import { getPolaroidTextPlacement } from "@shared/mechanisms/polaroid/surface";
import { pullTabTemplateId } from "@shared/mechanisms/pull-tab/anchors";
import { getPullTabTextPlacement } from "@shared/mechanisms/pull-tab/surface";
import type {
  Page,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";

type MechanismTextPlacementResolver = (
  page: Page,
  binding: PageTextBinding
) => PageLayoutPlacement | null;

const mechanismTextPlacementResolvers = {
  [accordionTemplateId]: getAccordionDefaultTextPlacement,
  [coverTemplateId]: (_page, binding) => getCoverTextPlacement(binding),
  [emotionStaticTemplateIds.letter]: getEmotionStaticDefaultTextPlacement,
  [emotionStaticTemplateIds.materialNote]: getEmotionStaticDefaultTextPlacement,
  [emotionStaticTemplateIds.quote]: getEmotionStaticDefaultTextPlacement,
  [openWindowTemplateId]: (_page, binding) =>
    getOpenWindowTextPlacement(binding),
  [pocketTemplateId]: (_page, binding) => getPocketTextPlacement(binding),
  [polaroidTemplateId]: (_page, binding) => getPolaroidTextPlacement(binding),
  [pullTabTemplateId]: (_page, binding) => getPullTabTextPlacement(binding),
} satisfies Record<string, MechanismTextPlacementResolver>;

export function getMechanismDefaultTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement | null {
  return (
    mechanismTextPlacementResolvers[page.mechanism.templateId]?.(
      page,
      binding
    ) ?? null
  );
}

function getAccordionDefaultTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement | null {
  if (binding.type === "pageField" && binding.field === "title") {
    return getAccordionTextPlacement("title");
  }

  if (binding.type !== "mechanismSlot") {
    return null;
  }

  if (binding.slotId === accordionSlots.foldCaptions.id) {
    return getAccordionTextPlacement("foldCaptions");
  }

  if (binding.slotId === accordionSlots.closingNote.id) {
    return getAccordionTextPlacement("closingNote");
  }

  if (binding.slotId === accordionSlots.pullHint.id) {
    return getAccordionTextPlacement("hint");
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

  const variantId = resolveEmotionStaticLayoutIdForPage(page);

  return getEmotionStaticTextPlacement(variantId, binding.slotId);
}
