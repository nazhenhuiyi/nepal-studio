export const accordionGeometry = {
  fold: {
    count: 5,
    height: 360,
    width: 116,
  },
  pullTab: {
    anchorOffset: 170,
    height: 116,
    topOffsetFromFoldBottom: -18,
    width: 188,
  },
  stage: {
    left: 60,
    top: 316,
  },
} as const;

export const accordionMotion = {
  closedProgress: 0,
  closedRotations: [-4.5, -2.2, 0.8, 2.4, 4.2],
  closedStep: 18,
  foldOffsets: [6, -5, 3, -4, 5],
  openProgress: 1,
  openRotations: [-1.2, 0.6, -0.4, 0.9, -0.8],
  openStep: 119,
} as const;

export const accordionDefaultAccent = "#d65f56";

export const accordionAccentPalette = [
  accordionDefaultAccent,
  "#2e79a7",
  "#d2a646",
  "#719957",
  "#8c6ab0",
] as const;

export const accordionPullAccent = {
  labelColor: "#a83d39",
  ringColor: "#d82428",
} as const;
