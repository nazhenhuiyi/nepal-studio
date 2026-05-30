import type { Page, PageDecoration, PageDecorationAnchor } from "@shared/types";

export type DecorationAnchorOption = {
  anchor: PageDecorationAnchor;
  height: number;
  label: string;
  width: number;
};

export const pageDecorationAnchor = { type: "page" } satisfies PageDecorationAnchor;

export function decorationAnchorKey(anchor: PageDecorationAnchor | undefined) {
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

export function isSameDecorationAnchor(
  first: PageDecorationAnchor | undefined,
  second: PageDecorationAnchor | undefined
) {
  return decorationAnchorKey(first) === decorationAnchorKey(second);
}

export function resolveDecorationAnchor(page: Page, decoration: PageDecoration) {
  const anchor = decoration.anchor ?? pageDecorationAnchor;
  const options = decorationAnchorsForPage(page);

  return options.some((option) => isSameDecorationAnchor(option.anchor, anchor))
    ? anchor
    : pageDecorationAnchor;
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
    ) ?? pageAnchorOption
  );
}

export function decorationAnchorsForPage(page: Page): DecorationAnchorOption[] {
  const mechanismAnchors = anchorsByTemplateId[page.mechanism.templateId] ?? [];

  return [pageAnchorOption, ...mechanismAnchors];
}

const pageAnchorOption: DecorationAnchorOption = {
  anchor: pageDecorationAnchor,
  height: 960,
  label: "整页",
  width: 720,
};

const anchorsByTemplateId: Record<string, DecorationAnchorOption[]> = {
  accordion: [
    part("accordion-fold-0", "风琴第 1 折", 116, 360),
    part("accordion-fold-1", "风琴第 2 折", 116, 360),
    part("accordion-fold-2", "风琴第 3 折", 116, 360),
    part("accordion-fold-3", "风琴第 4 折", 116, 360),
    part("accordion-fold-4", "风琴第 5 折", 116, 360),
    part("accordion-pull-tab", "风琴拉片", 188, 116),
  ],
  "birthday-cake": [
    part("birthday-cake-base", "生日蛋糕", 520, 430),
  ],
  "fortune-draw": [
    part("fortune-stick", "抽出的签条", 72, 520),
    part("fortune-box-front", "签筒正面", 548, 286),
  ],
  "open-window": [
    part("open-window-left-door", "左窗门", 212, 355),
    part("open-window-right-door", "右窗门", 212, 355),
    part("open-window-inside", "窗内照片", 354, 354),
    part("open-window-note-strip", "窗下纸条", 430, 90),
  ],
  pocket: [
    part("pocket-front", "口袋正面", 672, 700),
    part("pocket-card", "当前卡片", 352, 448),
  ],
  polaroid: [
    part("polaroid-paper", "相纸正面", 300, 400, { side: "front" }),
    part("polaroid-paper", "相纸背面", 300, 400, { side: "back" }),
  ],
  "pull-tab": [
    part("pull-tab-pocket", "礼盒口袋", 464, 280),
    part("pull-tab-card", "抽拉卡片", 154, 214),
  ],
};

function part(
  partId: string,
  label: string,
  width: number,
  height: number,
  extra?: Pick<Extract<PageDecorationAnchor, { type: "mechanismPart" }>, "side">
): DecorationAnchorOption {
  return {
    anchor: {
      type: "mechanismPart",
      partId,
      ...extra,
    },
    height,
    label,
    width,
  };
}
