import type { PageLayoutPlacement } from "@shared/types";

export type AccordionSkinConfig = {
  accents: string[];
  canvasBackground: string;
  classNames: {
    backgroundDecorFrame: string;
    backgroundDecorLine: string;
    backgroundGlow: string;
    backgroundOverlay: string;
    foldBase: string;
    foldImageFrame: string;
    foldSurface: string;
    foldTitle: string;
    pullTabPaper: string;
  };
  fold: {
    count: number;
    height: number;
    width: number;
  };
  id: string;
  motion: {
    closedProgress: number;
    closedRotations: number[];
    closedStep: number;
    foldOffsets: number[];
    openProgress: number;
    openRotations: number[];
    openStep: number;
  };
  name: string;
  pullTab: {
    anchorOffset: number;
    height: number;
    labelColor: string;
    ringColor: string;
    topOffsetFromFoldBottom: number;
    width: number;
  };
  stage: {
    left: number;
    top: number;
  };
  swatch: string;
  textPlacements: {
    closingNote: PageLayoutPlacement;
    foldCaptions: PageLayoutPlacement;
    hint: PageLayoutPlacement;
    title: PageLayoutPlacement;
  };
};

const defaultAccordionTextPlacements = {
  closingNote: {
    height: 76,
    rotation: 0,
    width: 92,
    x: 548,
    y: 576,
    zIndex: 66,
  },
  foldCaptions: {
    height: 76,
    rotation: 0,
    width: 586,
    x: 67,
    y: 612,
    zIndex: 66,
  },
  hint: {
    height: 54,
    rotation: 0,
    width: 178,
    x: 502,
    y: 708,
    zIndex: 78,
  },
  title: {
    height: 68,
    rotation: -0.5,
    width: 540,
    x: 90,
    y: 192,
    zIndex: 70,
  },
} satisfies AccordionSkinConfig["textPlacements"];

const defaultClassNames = {
  backgroundDecorFrame:
    "absolute right-[72px] top-[252px] h-[76px] w-[118px] rotate-[7deg] rounded-[6px] border border-[#8b6841]/10",
  backgroundDecorLine:
    "absolute left-[70px] top-[704px] h-px w-[574px] bg-[linear-gradient(90deg,rgba(126,93,55,0),rgba(126,93,55,0.18)_16%,rgba(126,93,55,0.14)_82%,rgba(126,93,55,0))]",
  backgroundGlow:
    "absolute inset-x-10 top-[276px] z-10 h-[430px] rounded-[8px] bg-[#efe1c4]/36 blur-2xl",
  backgroundOverlay:
    "absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(116,78,35,0.05))]",
  foldBase:
    "absolute overflow-hidden rounded-[6px] border border-[#d8c49f]/80 bg-[#fff8e7]/82 shadow-sm",
  foldImageFrame:
    "absolute left-[12px] top-[24px] h-[166px] w-[92px] overflow-hidden rounded-[5px] border border-[#d8c49f]/70 bg-[#fffdf4]/82 shadow-[0_8px_14px_rgba(77,55,28,0.12)]",
  foldSurface:
    "absolute inset-0 bg-[linear-gradient(90deg,rgba(86,61,28,0.12),transparent_13%,transparent_86%,rgba(86,61,28,0.1)),linear-gradient(180deg,rgba(255,255,255,0.48),rgba(230,211,172,0.18))]",
  foldTitle:
    "m-0 truncate text-center text-[0.68rem] font-bold tracking-normal text-[#4b3927]",
  pullTabPaper:
    "absolute left-0 top-[50px] z-20 flex h-[54px] w-[178px] items-center justify-center rounded-full border border-[#d8c49f]/70 bg-[#fff8e7]/90 px-5 shadow-[0_14px_15px_rgba(92,52,29,0.16)] before:absolute before:right-[27px] before:top-[8px] before:h-[5px] before:w-[5px] before:rounded-full before:bg-[#d8c49f]/70 before:content-['']",
} satisfies AccordionSkinConfig["classNames"];

const defaultAccordionGeometry = {
  fold: {
    count: 5,
    height: 360,
    width: 116,
  },
  motion: {
    closedProgress: 0,
    closedRotations: [-4.5, -2.2, 0.8, 2.4, 4.2],
    closedStep: 18,
    foldOffsets: [6, -5, 3, -4, 5],
    openProgress: 1,
    openRotations: [-1.2, 0.6, -0.4, 0.9, -0.8],
    openStep: 119,
  },
  pullTab: {
    anchorOffset: 170,
    height: 116,
    labelColor: "#a83d39",
    ringColor: "#d82428",
    topOffsetFromFoldBottom: -18,
    width: 188,
  },
  stage: {
    left: 60,
    top: 316,
  },
} satisfies Pick<
  AccordionSkinConfig,
  "fold" | "motion" | "pullTab" | "stage"
>;

export const accordionSkinConfigs: AccordionSkinConfig[] = [
  {
    ...defaultAccordionGeometry,
    accents: ["#d65f56", "#2e79a7", "#d2a646", "#719957", "#8c6ab0"],
    canvasBackground: "#f2e7d1",
    classNames: defaultClassNames,
    id: "default",
    name: "暖纸风琴",
    swatch: "#d65f56",
    textPlacements: defaultAccordionTextPlacements,
  },
  {
    ...defaultAccordionGeometry,
    accents: ["#4f8a64", "#d27f45", "#8ba954", "#b65f5f", "#6d8fa8"],
    canvasBackground: "#eef0d6",
    classNames: defaultClassNames,
    id: "botanical",
    name: "植物手帐",
    pullTab: {
      ...defaultAccordionGeometry.pullTab,
      labelColor: "#356a4b",
      ringColor: "#4f8a64",
    },
    swatch: "#4f8a64",
    textPlacements: defaultAccordionTextPlacements,
  },
  {
    ...defaultAccordionGeometry,
    accents: ["#496da8", "#6f84b7", "#8f75ad", "#3f8d9a", "#b98955"],
    canvasBackground: "#e3ebf4",
    classNames: defaultClassNames,
    id: "blueprint",
    name: "蓝图纸带",
    pullTab: {
      ...defaultAccordionGeometry.pullTab,
      labelColor: "#315a92",
      ringColor: "#496da8",
    },
    swatch: "#496da8",
    textPlacements: defaultAccordionTextPlacements,
  },
];

const defaultAccordionSkinConfig = accordionSkinConfigs[0];

export function getAccordionSkinConfig(skinId?: string) {
  return (
    accordionSkinConfigs.find((skinConfig) => skinConfig.id === skinId) ??
    defaultAccordionSkinConfig
  );
}

export function getAccordionTextPlacement(
  skinId: string | undefined,
  key: keyof AccordionSkinConfig["textPlacements"]
) {
  return { ...getAccordionSkinConfig(skinId).textPlacements[key] };
}
