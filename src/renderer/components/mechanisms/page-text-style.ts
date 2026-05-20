import type { CSSProperties } from "react";
import type { PageTextFontFamily, PageTextStyle } from "@shared/types";

export const pageTextFontOptions: Array<{
  id: PageTextFontFamily;
  label: string;
  previewFamily?: string;
}> = [
  {
    id: "default",
    label: "默认手写",
    previewFamily:
      '"Xiaolai SC", "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
  },
  {
    id: "xiaolai",
    label: "小赖体",
    previewFamily:
      '"Xiaolai SC", "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
  },
  {
    id: "ma-shan-zheng",
    label: "马善政手写",
    previewFamily: '"Ma Shan Zheng", "Xiaolai SC", "Kaiti SC", serif',
  },
  {
    id: "long-cang",
    label: "龙藏手写",
    previewFamily: '"Long Cang", "Xiaolai SC", "Kaiti SC", serif',
  },
  {
    id: "caveat",
    label: "Caveat",
    previewFamily: '"Caveat", "Xiaolai SC", cursive',
  },
  {
    id: "kalam",
    label: "Kalam",
    previewFamily: '"Kalam", "Xiaolai SC", cursive',
  },
  {
    id: "patrick-hand",
    label: "Patrick Hand",
    previewFamily: '"Patrick Hand", "Xiaolai SC", cursive',
  },
  {
    id: "kaiti",
    label: "手写楷体",
    previewFamily: '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
  },
  {
    id: "songti",
    label: "宋体",
    previewFamily: '"Songti SC", "STSong", "SimSun", serif',
  },
  {
    id: "heiti",
    label: "黑体",
    previewFamily: '"Heiti SC", "PingFang SC", "Microsoft YaHei", sans-serif',
  },
  {
    id: "mono",
    label: "等宽",
    previewFamily: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
  },
];

export const defaultPageTextFontFamily =
  '"Xiaolai SC", "Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif';

const fontFamilies: Record<PageTextFontFamily, string | undefined> = {
  caveat: '"Caveat", "Xiaolai SC", cursive',
  default: defaultPageTextFontFamily,
  heiti: '"Heiti SC", "PingFang SC", "Microsoft YaHei", sans-serif',
  kaiti: '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
  kalam: '"Kalam", "Xiaolai SC", cursive',
  "long-cang": '"Long Cang", "Xiaolai SC", "Kaiti SC", serif',
  "ma-shan-zheng": '"Ma Shan Zheng", "Xiaolai SC", "Kaiti SC", serif',
  mono: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
  "patrick-hand": '"Patrick Hand", "Xiaolai SC", cursive',
  songti: '"Songti SC", "STSong", "SimSun", serif',
  xiaolai: defaultPageTextFontFamily,
};

const supportedFontWeights = new Set([400, 500, 600, 700]);
const hexColorPattern = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function styleForPageText(style?: PageTextStyle): CSSProperties {
  const cssStyle: CSSProperties = {};
  const fontFamily = fontFamilies[style?.fontFamily ?? "default"];

  if (style?.color && hexColorPattern.test(style.color)) {
    cssStyle.color = style.color;
  }

  if (fontFamily) {
    cssStyle.fontFamily = fontFamily;
  }

  if (style?.fontSize) {
    cssStyle.fontSize = `${style.fontSize}px`;
  }

  if (style?.fontWeight) {
    cssStyle.fontWeight = style.fontWeight;
  }

  if (style?.lineHeight) {
    cssStyle.lineHeight = style.lineHeight;
  } else if (style?.fontSize) {
    cssStyle.lineHeight = 1.35;
  }

  if (style?.textAlign) {
    cssStyle.textAlign = style.textAlign;
  }

  return cssStyle;
}

export function normalizePageTextStyle(style: PageTextStyle): PageTextStyle {
  const nextStyle: PageTextStyle = {};
  const fontFamily = style.fontFamily ?? "default";
  const fontSize =
    typeof style.fontSize === "number" && Number.isFinite(style.fontSize)
      ? Math.round(style.fontSize)
      : undefined;
  const fontWeight =
    typeof style.fontWeight === "number" && supportedFontWeights.has(style.fontWeight)
      ? style.fontWeight
      : undefined;
  const lineHeight =
    typeof style.lineHeight === "number" && Number.isFinite(style.lineHeight)
      ? Number(style.lineHeight.toFixed(2))
      : undefined;

  if (fontFamily !== "default") {
    nextStyle.fontFamily = fontFamily;
  }

  if (style.color && hexColorPattern.test(style.color)) {
    nextStyle.color = style.color;
  }

  if (fontSize) {
    nextStyle.fontSize = Math.min(Math.max(fontSize, 8), 96);
  }

  if (fontWeight) {
    nextStyle.fontWeight = fontWeight;
  }

  if (lineHeight) {
    nextStyle.lineHeight = Math.min(Math.max(lineHeight, 1), 2.4);
  }

  if (
    style.textAlign === "left" ||
    style.textAlign === "center" ||
    style.textAlign === "right"
  ) {
    nextStyle.textAlign = style.textAlign;
  }

  return nextStyle;
}
