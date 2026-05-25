import type { Page } from "@shared/types";
import { getMechanismTemplate } from "@shared/mechanisms/templates";

const primaryAssetHiddenByDefaultTemplateIds = new Set([
  "accordion",
  "envelope",
  "flip",
  "fortune-draw",
  "love-letter-mailbox",
  "open-window",
  "pocket",
  "pull-tab",
  "scratch-card",
  "wish-bottle",
]);

export function collectReviewWarnings(page: Page) {
  const warnings: string[] = [];
  const template = getMechanismTemplate(page.mechanism.templateId);

  if (template && template.interactionMode !== "none") {
    warnings.push(
      `review.interaction.requiresManualElectronCheck:${page.mechanism.templateId}`
    );
  }

  if (primaryAssetHiddenByDefaultTemplateIds.has(page.mechanism.templateId)) {
    warnings.push(
      `review.defaultState.primaryAssetMayBeHidden:${page.mechanism.templateId}`
    );
  }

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
