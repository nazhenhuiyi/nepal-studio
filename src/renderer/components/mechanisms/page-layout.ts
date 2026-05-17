import type {
  Page,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextLayoutNode,
} from "@shared/types";
import {
  MECHANISM_CANVAS_HEIGHT,
  MECHANISM_CANVAS_WIDTH,
} from "./MechanismCanvasFrame";

export type CanvasNodeRef =
  | { type: "text"; binding: PageTextBinding }
  | { type: "doodle"; doodleId: string };

export function applyCanvasNodePlacement(
  page: Page,
  node: CanvasNodeRef,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  if (node.type === "text") {
    return upsertPageTextPlacement(page, node.binding, placement, updatedAt);
  }

  return updatePageDoodlePlacement(page, node.doodleId, placement, updatedAt);
}

export function resolvePageTextPlacement(
  page: Page,
  binding: PageTextBinding,
  fallbackPlacement: PageLayoutPlacement
) {
  return (
    page.layout?.textNodes?.find((node) => isSameTextBinding(node.binding, binding))
      ?.placement ?? fallbackPlacement
  );
}

export function upsertPageTextPlacement(
  page: Page,
  binding: PageTextBinding,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  const textNodes = page.layout?.textNodes ?? [];
  let didReplace = false;
  const nextNode: PageTextLayoutNode = {
    id: textNodeId(binding),
    binding,
    placement,
  };
  const nextTextNodes = textNodes.map((node) => {
    if (!isSameTextBinding(node.binding, binding)) {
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

export function updatePageDoodlePlacement(
  page: Page,
  doodleId: string,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  return withOptionalUpdatedAt(
    {
      ...page,
      doodles: (page.doodles ?? []).map((doodle) =>
        doodle.id === doodleId
          ? {
              ...doodle,
              placement,
              updatedAt: updatedAt ?? doodle.updatedAt,
            }
          : doodle
      ),
    },
    updatedAt
  );
}

export function clampPlacementToCanvas(
  placement: PageLayoutPlacement
): PageLayoutPlacement {
  const width = Math.max(1, placement.width);
  const height = Math.max(1, placement.height);

  return {
    ...placement,
    height,
    width,
    x: clamp(placement.x, 0, MECHANISM_CANVAS_WIDTH - width),
    y: clamp(placement.y, 0, MECHANISM_CANVAS_HEIGHT - height),
  };
}

export function scalePlacementFromCorner(
  placement: PageLayoutPlacement,
  scale: number,
  minSize = 40
): PageLayoutPlacement {
  const nextScale = Number.isFinite(scale) ? Math.max(scale, 0.05) : 1;

  return clampPlacementToCanvas({
    ...placement,
    height: Math.max(minSize, placement.height * nextScale),
    width: Math.max(minSize, placement.width * nextScale),
  });
}

export function normalizePlacementRotation(rotation: number) {
  if (!Number.isFinite(rotation)) {
    return 0;
  }

  const normalized = ((((rotation + 180) % 360) + 360) % 360) - 180;

  return Number(normalized.toFixed(1));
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
  );
}

export function textBindingKey(binding: PageTextBinding) {
  if (binding.type === "pageField") {
    return `pageField:${binding.field}`;
  }

  return `mechanismSlot:${binding.slotId}`;
}

export function textNodeId(binding: PageTextBinding) {
  return `text-${textBindingKey(binding).replace(":", "-")}`;
}

function withOptionalUpdatedAt(page: Page, updatedAt?: string) {
  return updatedAt ? { ...page, updatedAt } : page;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
