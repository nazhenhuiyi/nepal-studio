import {
  MECHANISM_CANVAS_HEIGHT,
  MECHANISM_CANVAS_WIDTH,
} from "@/components/mechanisms/canvas/MechanismCanvasFrame";
import { clamp } from "@/lib/math";
import type { PageLayoutPlacement } from "@shared/types";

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
