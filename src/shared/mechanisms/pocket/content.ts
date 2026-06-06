import {
  assetCollectionSlot,
  defineMechanismSlots,
  textSlot,
} from "@shared/mechanisms/definition";
import type { MechanismContentSlot } from "@shared/types";

export const pocketCollectionFieldIds = {
  cardNote: "cardNote",
} as const;

export const pocketSlots = defineMechanismSlots({
  pocketHint: textSlot({
    label: "抽卡提示",
    purpose: "提示用户点击或抽出口袋卡片。",
  }),
  pocketItems: assetCollectionSlot({
    acceptedCapabilities: [
      "photo-card",
      "stamp",
      "transparent-cutout",
      "original-photo",
    ],
    itemFields: [
      {
        id: pocketCollectionFieldIds.cardNote,
        label: "每张卡片文字",
        purpose: "这张口袋卡片抽出后显示的短句。",
      },
    ],
    label: "口袋里的小卡片组",
    maxItems: 5,
    minItems: 1,
    purpose: "放进口袋里的真实素材或由真实素材派生的小卡片；每一项包含素材和卡片文字。",
  }),
  pocketLabel: textSlot({
    label: "口袋标签",
    purpose: "口袋正面的短标签，例如地点、日期或事件名。",
  }),
});

export const pocketContentSlots = [
  pocketSlots.pocketItems,
  pocketSlots.pocketLabel,
  pocketSlots.pocketHint,
] satisfies MechanismContentSlot[];
