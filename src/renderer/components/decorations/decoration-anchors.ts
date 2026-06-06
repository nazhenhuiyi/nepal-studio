import type { Page, PageDecoration, PageDecorationAnchor } from "@shared/types";
import {
  decorationAnchorOptionsForTemplate,
  mechanismPageDecorationAnchorOption,
  type DecorationAnchorOption,
} from "@shared/mechanisms/decoration-anchors";
import {
  isSamePageDecorationAnchor,
  pageDecorationAnchor,
  pageDecorationAnchorKey,
} from "@shared/page-decoration-anchor";

export type { DecorationAnchorOption };

export { pageDecorationAnchor };

export const decorationAnchorKey = pageDecorationAnchorKey;

export const isSameDecorationAnchor = isSamePageDecorationAnchor;

export function resolveDecorationAnchor(_page: Page, decoration: PageDecoration) {
  return decoration.anchor ?? pageDecorationAnchor;
}

export function decorationAnchorLabel(page: Page, anchor: PageDecorationAnchor | undefined) {
  const key = decorationAnchorKey(anchor);

  return (
    decorationAnchorsForPage(page).find(
      (option) => decorationAnchorKey(option.anchor) === key
    )?.label ?? "整页"
  );
}

export function decorationAnchorSize(
  page: Page,
  anchor: PageDecorationAnchor | undefined
) {
  const key = decorationAnchorKey(anchor);

  return (
    decorationAnchorsForPage(page).find(
      (option) => decorationAnchorKey(option.anchor) === key
    ) ?? mechanismPageDecorationAnchorOption
  );
}

export function decorationAnchorsForPage(page: Page): DecorationAnchorOption[] {
  const mechanismAnchors = decorationAnchorOptionsForTemplate(
    page.mechanism.templateId
  );

  return [mechanismPageDecorationAnchorOption, ...mechanismAnchors];
}
