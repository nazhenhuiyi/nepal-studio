// Compatibility barrel. New code should import from the specific layout module.
export type { CanvasNodeRef } from "@/components/mechanisms/canvas/canvas-node-placement";
export { applyCanvasNodePlacement } from "@/components/mechanisms/canvas/canvas-node-placement";
export {
  clampPlacementToCanvas,
  normalizePlacementRotation,
  scalePlacementFromCorner,
} from "@/components/mechanisms/canvas/canvas-placement";
export {
  deletePageDecoration,
  updatePageDecorationPlacement,
  upsertPageDecoration,
} from "@/components/mechanisms/canvas/page-decoration-layout";
export {
  defaultPageTextPlacement,
  isSameTextBinding,
  isSameTextTarget,
  resolveCurrentPageTextPlacement,
  resolvePageTextExpression,
  resolvePageTextPlacement,
  resolvePageTextStyle,
  textBindingKey,
  textNodeId,
  textTargetKey,
  upsertPageTextPlacement,
} from "@/components/mechanisms/canvas/page-text-layout";
