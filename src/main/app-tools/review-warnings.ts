import type { Page } from "@shared/types";

export function collectReviewWarnings(page: Page) {
  const warnings: string[] = [];

  if (page.mechanism.templateId === "polaroid") {
    const shutterHintPlacement = page.layout?.textNodes?.find(
      (node) =>
        node.binding.type === "mechanismSlot" &&
        node.binding.slotId === "shutterHint"
    )?.placement;

    if (
      shutterHintPlacement &&
      shutterHintPlacement.y + shutterHintPlacement.height > 860
    ) {
      warnings.push("review.polaroid.shutterHint.belowFirstScreen");
    }
  }

  return warnings;
}
