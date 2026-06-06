import {
  assetGroupSlot,
  defineMechanismSlots,
  textSlot,
} from "@shared/mechanisms/definition";
import type { MechanismContentSlot } from "@shared/types";

export const accordionSlots = defineMechanismSlots({
  accordionItems: assetGroupSlot({
    label: "风琴素材组",
    maxItems: 5,
    minItems: 2,
    purpose: "按展开顺序展示的一组真实素材。",
  }),
  closingNote: textSlot({
    label: "最后一折隐藏话",
    purpose: "风琴末尾的收束短句。",
  }),
  foldCaptions: textSlot({
    label: "每折短句",
    purpose: "每一折上使用的短句，可以用换行分隔。",
  }),
  pullHint: textSlot({
    label: "展开提示",
    purpose: "提示用户拖动展开风琴。",
  }),
});

export const accordionContentSlots = [
  accordionSlots.accordionItems,
  accordionSlots.foldCaptions,
  accordionSlots.closingNote,
  accordionSlots.pullHint,
] satisfies MechanismContentSlot[];
