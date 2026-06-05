import type { PageDoodle } from "@shared/types/doodle";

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
  story: "故事线索手写",
};
