import type {
  Page,
  PageDecorationAnchor,
  PageLayoutPlacement,
  PageTextExpression,
  PageTextStyle,
} from "@shared/types";
import type { PageTextLayerNode } from "./PageTextLayer";
import {
  defaultPageTextPlacement,
  resolvePageTextExpression,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "@/components/mechanisms/canvas/page-text-layout";

type CreatePageTextNodeInput = Pick<
  PageTextLayerNode,
  "binding" | "hidden" | "label" | "text" | "variant"
> & {
  anchor?: PageDecorationAnchor;
  expression?: PageTextExpression;
  placement?: PageLayoutPlacement;
  style?: PageTextStyle;
};

export function createPageTextNode(
  page: Page,
  {
    anchor,
    binding,
    expression: fallbackExpression,
    hidden,
    label,
    placement,
    style: fallbackStyle = {},
    text,
    variant,
  }: CreatePageTextNodeInput
): PageTextLayerNode {
  const resolvedExpression = resolvePageTextExpression(
    page,
    binding,
    fallbackExpression,
    anchor
  );

  return {
    binding,
    hidden,
    label,
    ...(Object.keys(resolvedExpression).length > 0
      ? { expression: resolvedExpression }
      : {}),
    placement: resolvePageTextPlacement(
      page,
      binding,
      placement ?? defaultPageTextPlacement(page, binding),
      anchor
    ),
    style: resolvePageTextStyle(page, binding, fallbackStyle, anchor),
    text,
    variant,
  };
}
