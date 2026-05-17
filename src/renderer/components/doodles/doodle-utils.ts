import { deriveSketchState } from "@shared/sketch/reducer";
import type { Page, PageDoodle } from "@shared/types";

export function hasPageFieldDoodle(
  page: Page,
  field: "title" | "caption" | "hiddenNote" | "story"
) {
  return (page.doodles ?? []).some(
    (doodle) =>
      doodle.binding.type === "pageField" &&
      doodle.binding.field === field &&
      hasRenderableDoodle(doodle)
  );
}

export function hasMechanismSlotDoodle(page: Page, slotId: string) {
  return (page.doodles ?? []).some(
    (doodle) =>
      doodle.binding.type === "mechanismSlot" &&
      doodle.binding.slotId === slotId &&
      hasRenderableDoodle(doodle)
  );
}

export function hasRenderableDoodle(doodle: PageDoodle) {
  return deriveSketchState(doodle.events).strokes.length > 0;
}

export function pageDoodleLabel(doodle: PageDoodle) {
  if (doodle.title?.trim()) {
    return doodle.title.trim();
  }

  if (doodle.binding.type === "freeform") {
    return "自由涂鸦";
  }

  if (doodle.binding.type === "pageField") {
    return pageFieldLabels[doodle.binding.field];
  }

  return `槽位 ${doodle.binding.slotId}`;
}

const pageFieldLabels = {
  title: "标题手写",
  caption: "页面短句手写",
  hiddenNote: "隐藏文字手写",
  story: "故事线索手写",
};
