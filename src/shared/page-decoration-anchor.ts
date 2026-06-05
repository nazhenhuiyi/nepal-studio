import type { PageDecorationAnchor, PageMechanismPartAnchor } from "./types";

export const pageDecorationAnchor = {
  type: "page",
} satisfies PageDecorationAnchor;

export function pageDecorationAnchorKey(anchor: PageDecorationAnchor | undefined) {
  const resolved = anchor ?? pageDecorationAnchor;

  if (resolved.type === "page") {
    return "page";
  }

  return [
    "mechanismPart",
    resolved.partId,
    resolved.itemId ?? "",
    resolved.side ?? "",
  ].join(":");
}

export function isSamePageDecorationAnchor(
  first: PageDecorationAnchor | undefined,
  second: PageDecorationAnchor | undefined
) {
  return pageDecorationAnchorKey(first) === pageDecorationAnchorKey(second);
}

export function persistedPageDecorationAnchor(
  anchor: PageDecorationAnchor | undefined
): PageMechanismPartAnchor | undefined {
  return anchor && anchor.type !== "page" ? anchor : undefined;
}
