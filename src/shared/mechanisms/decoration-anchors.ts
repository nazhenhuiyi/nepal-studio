import {
  pullTabDecorationAnchorOptions,
  pullTabTemplateId,
} from "@shared/mechanisms/pull-tab/anchors";
import { pageDecorationAnchor } from "@shared/page-decoration-anchor";
import type {
  MechanismTemplateId,
  PageDecorationAnchor,
} from "@shared/types";

export type DecorationAnchorOption = {
  anchor: PageDecorationAnchor;
  height: number;
  label: string;
  width: number;
};

export const mechanismPageDecorationAnchorOption: DecorationAnchorOption = {
  anchor: pageDecorationAnchor,
  height: 960,
  label: "整页",
  width: 720,
};

export function decorationAnchorOptionsForTemplate(
  templateId: MechanismTemplateId
): readonly DecorationAnchorOption[] {
  return mechanismDecorationAnchorOptionsByTemplateId[templateId] ?? [];
}

const mechanismDecorationAnchorOptionsByTemplateId: Partial<
  Record<MechanismTemplateId, readonly DecorationAnchorOption[]>
> = {
  accordion: [
    part("accordion-fold-0", "风琴第 1 折", 116, 360),
    part("accordion-fold-1", "风琴第 2 折", 116, 360),
    part("accordion-fold-2", "风琴第 3 折", 116, 360),
    part("accordion-fold-3", "风琴第 4 折", 116, 360),
    part("accordion-fold-4", "风琴第 5 折", 116, 360),
    part("accordion-pull-tab", "风琴拉片", 188, 116),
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
  [pullTabTemplateId]: pullTabDecorationAnchorOptions,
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
