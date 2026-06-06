import {
  assetGroupSlot,
  defineMechanismSlots,
  textSlot,
} from "@shared/mechanisms/definition";
import type { MechanismContentSlot } from "@shared/types";

export const pocketSlots = defineMechanismSlots({
  cardNotes: textSlot({
    label: "每张卡片文字",
    purpose: "一行对应一张口袋卡片，顺序和口袋素材顺序一致。",
  }),
  pocketHint: textSlot({
    label: "抽卡提示",
    purpose: "提示用户点击或抽出口袋卡片。",
  }),
  pocketItems: assetGroupSlot({
    acceptedCapabilities: [
      "photo-card",
      "stamp",
      "transparent-cutout",
      "original-photo",
    ],
    label: "口袋里的小卡片",
    maxItems: 5,
    minItems: 1,
    purpose: "放进口袋里的真实素材或由真实素材派生的小卡片，顺序就是卡片抽出顺序。",
  }),
  pocketLabel: textSlot({
    label: "口袋标签",
    purpose: "口袋正面的短标签，例如地点、日期或事件名。",
  }),
});

export const pocketContentSlots = [
  pocketSlots.pocketItems,
  pocketSlots.pocketLabel,
  pocketSlots.cardNotes,
  pocketSlots.pocketHint,
] satisfies MechanismContentSlot[];
