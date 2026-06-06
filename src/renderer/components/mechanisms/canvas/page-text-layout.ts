import { getMechanismDefaultTextPlacement } from "@/components/mechanisms/registry/default-text-placement-registry";
import {
  withOptionalUpdatedAt,
} from "@/components/mechanisms/canvas/page-layout-state";
import {
  isSamePageDecorationAnchor as isSameDecorationAnchor,
  pageDecorationAnchorKey as decorationAnchorKey,
  persistedPageDecorationAnchor,
} from "@shared/page-decoration-anchor";
import { normalizePageTextExpression } from "@shared/page-text-expression";
import type {
  Page,
  PageDecorationAnchor,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextExpression,
  PageTextLayoutNode,
  PageTextStyle,
  PageTextTarget,
} from "@shared/types";

const genericTextPlacements = {
  body: {
    height: 112,
    rotation: 0,
    width: 500,
    x: 110,
    y: 374,
    zIndex: 25,
  },
  story: {
    height: 176,
    rotation: 0,
    width: 548,
    x: 86,
    y: 244,
    zIndex: 26,
  },
  title: {
    height: 82,
    rotation: 0,
    width: 560,
    x: 80,
    y: 292,
    zIndex: 24,
  },
} satisfies Record<string, PageLayoutPlacement>;

export function resolvePageTextPlacement(
  page: Page,
  binding: PageTextBinding,
  fallbackPlacement: PageLayoutPlacement,
  anchor?: PageDecorationAnchor
) {
  return (
    findPageTextLayoutNode(page, binding, anchor)?.placement ?? fallbackPlacement
  );
}

export function resolveCurrentPageTextPlacement(
  page: Page,
  binding: PageTextBinding
) {
  return resolvePageTextPlacement(
    page,
    binding,
    defaultPageTextPlacement(page, binding)
  );
}

export function resolvePageTextStyle(
  page: Page,
  binding: PageTextBinding,
  fallbackStyle: PageTextStyle = {},
  anchor?: PageDecorationAnchor
): PageTextStyle {
  const savedStyle = findPageTextLayoutNode(page, binding, anchor)?.style;

  return savedStyle ? { ...fallbackStyle, ...savedStyle } : fallbackStyle;
}

export function resolvePageTextExpression(
  page: Page,
  binding: PageTextBinding,
  fallbackExpression: PageTextExpression = {},
  anchor?: PageDecorationAnchor
): PageTextExpression {
  const savedExpression = findPageTextLayoutNode(
    page,
    binding,
    anchor
  )?.expression;
  const normalizedFallback = normalizePageTextExpression(fallbackExpression);
  const normalizedSaved = normalizePageTextExpression(savedExpression);

  return {
    ...normalizedFallback,
    ...normalizedSaved,
    emphasis: normalizedSaved.emphasis ?? normalizedFallback.emphasis,
  };
}

export function defaultPageTextPlacement(
  page: Page,
  binding: PageTextBinding
): PageLayoutPlacement {
  const mechanismPlacement = getMechanismDefaultTextPlacement(page, binding);

  if (mechanismPlacement) {
    return clonePlacement(mechanismPlacement);
  }

  if (binding.type === "pageField") {
    if (binding.field === "title") {
      return clonePlacement(genericTextPlacements.title);
    }

    if (binding.field === "story") {
      return clonePlacement(genericTextPlacements.story);
    }

    return clonePlacement(genericTextPlacements.body);
  }

  return {
    height: 150,
    rotation: 0,
    width: 484,
    x: 118,
    y: 360,
    zIndex: 30,
  };
}

export function upsertPageTextPlacement(
  page: Page,
  binding: PageTextBinding,
  placement: PageLayoutPlacement,
  updatedAt?: string,
  anchor?: PageDecorationAnchor
): Page {
  const persistedAnchor = persistedPageDecorationAnchor(anchor);
  const textNodes = page.layout?.textNodes ?? [];
  let didReplace = false;
  const nextNode: PageTextLayoutNode = {
    ...(persistedAnchor ? { anchor: persistedAnchor } : {}),
    id: textNodeId(binding, persistedAnchor),
    binding,
    placement,
  };
  const nextTextNodes = textNodes.map((node) => {
    if (!isSameTextLayoutTarget(node, binding, persistedAnchor)) {
      return node;
    }

    didReplace = true;
    return { ...node, placement };
  });

  if (!didReplace) {
    nextTextNodes.push(nextNode);
  }

  return withOptionalUpdatedAt(
    {
      ...page,
      layout: {
        ...page.layout,
        textNodes: nextTextNodes,
      },
    },
    updatedAt
  );
}

export function isSameTextBinding(
  first: PageTextBinding,
  second: PageTextBinding
) {
  if (first.type !== second.type) {
    return false;
  }

  if (first.type === "pageField" && second.type === "pageField") {
    return first.field === second.field;
  }

  return (
    first.type === "mechanismSlot" &&
    second.type === "mechanismSlot" &&
    first.slotId === second.slotId
  ) || (
    first.type === "mechanismCollectionField" &&
    second.type === "mechanismCollectionField" &&
    first.slotId === second.slotId &&
    first.fieldId === second.fieldId
  );
}

export function textBindingKey(binding: PageTextBinding) {
  if (binding.type === "pageField") {
    return `pageField:${binding.field}`;
  }

  if (binding.type === "mechanismCollectionField") {
    return `mechanismCollectionField:${binding.slotId}:${binding.fieldId}`;
  }

  return `mechanismSlot:${binding.slotId}`;
}

export function textTargetKey(target: PageTextTarget) {
  const persistedAnchor = persistedPageDecorationAnchor(target.anchor);

  if (!persistedAnchor) {
    return textBindingKey(target.binding);
  }

  return `${textBindingKey(target.binding)}@${decorationAnchorKey(persistedAnchor)}`;
}

export function isSameTextTarget(first: PageTextTarget, second: PageTextTarget) {
  return (
    isSameTextBinding(first.binding, second.binding) &&
    isSameDecorationAnchor(first.anchor, second.anchor)
  );
}

export function textNodeId(
  binding: PageTextBinding,
  anchor?: PageDecorationAnchor
) {
  const persistedAnchor = persistedPageDecorationAnchor(anchor);
  const bindingId = textBindingKey(binding).replace(":", "-");

  if (!persistedAnchor) {
    return `text-${bindingId}`;
  }

  return `text-${bindingId}-${decorationAnchorKey(persistedAnchor).replace(/:/g, "-")}`;
}

function findPageTextLayoutNode(
  page: Page,
  binding: PageTextBinding,
  anchor?: PageDecorationAnchor
) {
  const matchingNodes =
    page.layout?.textNodes?.filter((node) =>
      isSameTextBinding(node.binding, binding)
    ) ?? [];

  return matchingNodes.find((node) =>
    isSameDecorationAnchor(node.anchor, anchor)
  );
}

function isSameTextLayoutTarget(
  node: PageTextLayoutNode,
  binding: PageTextBinding,
  anchor?: PageDecorationAnchor
) {
  return (
    isSameTextBinding(node.binding, binding) &&
    isSameDecorationAnchor(node.anchor, anchor)
  );
}

function clonePlacement(placement: PageLayoutPlacement): PageLayoutPlacement {
  return { ...placement };
}
