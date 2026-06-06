import type { CSSProperties } from "react";

export type PocketMotionPhase = "closed" | "drawing" | "open" | "returning";

export const maxPocketCards = 5;

export const pocketCardPosition = {
  height: 448,
  left: 184,
  top: 374,
  width: 352,
};

export const pocketFrontPlacement = {
  height: 466,
  left: 48,
  top: 480,
  width: 624,
};

const tuckedCardLayouts = [
  [{ rotate: 0, x: 0, y: 102 }],
  [
    { rotate: -5, x: -38, y: 102 },
    { rotate: 5, x: 38, y: 106 },
  ],
  [
    { rotate: -7, x: -70, y: 110 },
    { rotate: 0.5, x: 0, y: 98 },
    { rotate: 7, x: 70, y: 112 },
  ],
  [
    { rotate: -8, x: -94, y: 116 },
    { rotate: -3, x: -32, y: 104 },
    { rotate: 3.5, x: 32, y: 102 },
    { rotate: 8, x: 94, y: 116 },
  ],
  [
    { rotate: -9, x: -112, y: 122 },
    { rotate: -5, x: -56, y: 110 },
    { rotate: 0.5, x: 0, y: 98 },
    { rotate: 5, x: 56, y: 110 },
    { rotate: 9, x: 112, y: 122 },
  ],
];

const drawnCardLayouts = [
  [{ rotate: -2.4, x: -8, y: -350 }],
  [
    { rotate: -4.4, x: -34, y: -326 },
    { rotate: -0.8, x: 18, y: -356 },
  ],
  [
    { rotate: -5.6, x: -58, y: -304 },
    { rotate: -2.4, x: -12, y: -350 },
    { rotate: 1.8, x: 36, y: -332 },
  ],
  [
    { rotate: -6.4, x: -72, y: -288 },
    { rotate: -3.8, x: -38, y: -324 },
    { rotate: -0.6, x: 4, y: -356 },
    { rotate: 3.4, x: 48, y: -318 },
  ],
  [
    { rotate: -6.8, x: -78, y: -280 },
    { rotate: -4.4, x: -44, y: -314 },
    { rotate: -1.4, x: -8, y: -352 },
    { rotate: 2.2, x: 30, y: -330 },
    { rotate: 4.8, x: 66, y: -296 },
  ],
];

export function resolveDrawnCardAnimate({
  drawnCount,
  index,
  isLatestCard,
  phase,
  total,
}: {
  drawnCount: number;
  index: number;
  isLatestCard: boolean;
  phase: PocketMotionPhase;
  total: number;
}) {
  const tucked = tuckedCardPosition(index, total);
  const drawn = drawnCardPosition(index, drawnCount);

  if (phase === "drawing" && isLatestCard) {
    return {
      rotate: [tucked.rotate, tucked.rotate - 1.2, drawn.rotate],
      scale: [0.985, 1.01, 1],
      x: [tucked.x, tucked.x + 14, drawn.x],
      y: [tucked.y, tucked.y - 204, drawn.y],
    };
  }

  if (phase === "returning") {
    return {
      rotate: [drawn.rotate, tucked.rotate],
      scale: [1, 0.995, 0.985],
      x: [drawn.x, tucked.x + 18, tucked.x],
      y: [drawn.y, tucked.y - 190, tucked.y],
    };
  }

  return {
    rotate: drawn.rotate,
    scale: 1,
    x: drawn.x,
    y: drawn.y,
  };
}

export function resolveDrawnCardTransition(phase: PocketMotionPhase) {
  if (phase === "drawing") {
    return {
      duration: 0.92,
      ease: [0.16, 0.88, 0.2, 1],
      times: [0, 0.56, 1],
    };
  }

  if (phase === "returning") {
    return {
      duration: 0.62,
      ease: [0.34, 0, 0.24, 1],
      times: [0, 0.58, 1],
    };
  }

  return { type: "spring", stiffness: 310, damping: 31 };
}

export function tuckedCardInitialPose(index: number, total: number) {
  const tucked = tuckedCardPosition(index, total);

  return {
    rotate: tucked.rotate,
    scale: 0.985,
    x: tucked.x,
    y: tucked.y,
  };
}

export function tuckedCardStyle(
  index: number,
  total: number,
  phase: PocketMotionPhase
): CSSProperties {
  const tucked = tuckedCardPosition(index, total);
  const movementLift = phase === "drawing" ? -6 : phase === "returning" ? 4 : 0;

  return {
    opacity: phase === "closed" ? 0.9 : 0.95,
    transformOrigin: "center bottom",
    zIndex: 18 + index,
    transform: `translate(${tucked.x}px, ${tucked.y + movementLift}px) rotate(${
      tucked.rotate
    }deg)`,
  };
}

function drawnCardPosition(index: number, drawnCount: number) {
  const boundedCount = Math.min(Math.max(drawnCount, 1), maxPocketCards);
  const layout =
    drawnCardLayouts[boundedCount - 1] ??
    drawnCardLayouts[drawnCardLayouts.length - 1];

  return layout[index % layout.length];
}

function tuckedCardPosition(index: number, total: number) {
  const boundedTotal = Math.min(Math.max(total, 1), maxPocketCards);
  const layout =
    tuckedCardLayouts[boundedTotal - 1] ??
    tuckedCardLayouts[tuckedCardLayouts.length - 1];

  return layout[index % layout.length];
}
