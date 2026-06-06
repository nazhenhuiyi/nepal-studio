import { updatePageDecorationPlacement } from "@/components/mechanisms/canvas/page-decoration-layout";
import { upsertPageTextPlacement } from "@/components/mechanisms/canvas/page-text-layout";
import type {
  Page,
  PageLayoutPlacement,
  PageTextTarget,
} from "@shared/types";

export type CanvasNodeRef =
  | ({ type: "text" } & PageTextTarget)
  | { type: "decoration"; decorationId: string };

export function applyCanvasNodePlacement(
  page: Page,
  node: CanvasNodeRef,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  if (node.type === "text") {
    return upsertPageTextPlacement(
      page,
      node.binding,
      placement,
      updatedAt,
      node.anchor
    );
  }

  if (node.type === "decoration") {
    return updatePageDecorationPlacement(
      page,
      node.decorationId,
      placement,
      updatedAt
    );
  }

  return page;
}
