import {
  assetCollectionSlot,
  defineMechanismSlots,
  textSlot,
} from "@shared/mechanisms/definition";
import type { MechanismContentSlot } from "@shared/types";

export const accordionCollectionFieldIds = {
  foldCaption: "foldCaption",
} as const;

export const accordionSlots = defineMechanismSlots({
  accordionItems: assetCollectionSlot({
    itemFields: [
      {
        id: accordionCollectionFieldIds.foldCaption,
        label: "每折短句",
        purpose: "这一折展开后显示的短句。",
      },
    ],
    label: "风琴素材组",
    maxItems: 5,
    minItems: 2,
    purpose: "按展开顺序展示的一组真实素材；每一项包含素材和每折短句。",
  }),
  closingNote: textSlot({
    label: "最后一折隐藏话",
    purpose: "风琴末尾的收束短句。",
  }),
  pullHint: textSlot({
    label: "展开提示",
    purpose: "提示用户拖动展开风琴。",
  }),
});

export const accordionContentSlots = [
  accordionSlots.accordionItems,
  accordionSlots.closingNote,
  accordionSlots.pullHint,
] satisfies MechanismContentSlot[];
