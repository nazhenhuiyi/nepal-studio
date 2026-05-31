import type { Page } from "@shared/types";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type { ReviewPageInteractionState } from "./nepal-app-tools";

const primaryAssetHiddenByDefaultTemplateIds = new Set([
  "accordion",
  "fortune-draw",
  "love-letter-mailbox",
  "open-window",
  "pocket",
  "polaroid",
  "pull-tab",
  "scratch-card",
  "wish-bottle",
]);

const activatedReviewStateTemplateIds = new Set([
  "open-window",
  "pocket",
  "polaroid",
  "pull-tab",
  "starry-tunnel",
]);

export function collectReviewWarnings(
  page: Page,
  {
    interactionState = "default",
  }: { interactionState?: ReviewPageInteractionState } = {}
) {
  const warnings: string[] = [];
  const template = getMechanismTemplate(page.mechanism.templateId);
  const hasActivatedReviewState =
    interactionState === "activated" &&
    activatedReviewStateTemplateIds.has(page.mechanism.templateId);

  if (template && template.interactionMode !== "none" && !hasActivatedReviewState) {
    warnings.push(
      `review.interaction.requiresManualElectronCheck:${page.mechanism.templateId}`
    );
  }

  if (
    primaryAssetHiddenByDefaultTemplateIds.has(page.mechanism.templateId) &&
    !hasActivatedReviewState
  ) {
    warnings.push(
      `review.defaultState.primaryAssetMayBeHidden:${page.mechanism.templateId}`
    );
  }

  if (
    interactionState === "activated" &&
    template?.interactionMode !== "none" &&
    !hasActivatedReviewState
  ) {
    warnings.push(
      `review.interactionState.unsupported:${page.mechanism.templateId}`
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
