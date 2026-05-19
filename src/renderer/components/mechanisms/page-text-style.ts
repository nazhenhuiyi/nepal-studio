import type { CSSProperties } from "react";
import type { PageTextFontFamily, PageTextStyle } from "@shared/types";

export const pageTextFontOptions: Array<{
  id: PageTextFontFamily;
  label: string;
  previewFamily?: string;
}> = [
  { id: "default", label: "默认" },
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

const fontFamilies: Record<PageTextFontFamily, string | undefined> = {
  default: undefined,
  heiti: '"Heiti SC", "PingFang SC", "Microsoft YaHei", sans-serif',
  kaiti: '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
  mono: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
  songti: '"Songti SC", "STSong", "SimSun", serif',
};

const supportedFontWeights = new Set([400, 500, 600, 700]);
const hexColorPattern = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export function styleForPageText(style?: PageTextStyle): CSSProperties {
  const cssStyle: CSSProperties = {};
  const fontFamily = style?.fontFamily
    ? fontFamilies[style.fontFamily]
    : undefined;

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
