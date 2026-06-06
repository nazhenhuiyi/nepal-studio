import {
  assetSlot,
  defineMechanismSlots,
  textSlot,
} from "@shared/mechanisms/definition";
import type { MechanismContentSlot } from "@shared/types";

export const emotionStaticTextSlots = [
  {
    id: "headline",
    label: "醒目短句",
    textLayerVariant: "emotion-static-headline",
  },
  {
    id: "body",
    label: "情绪正文",
    textLayerVariant: "emotion-static-body",
  },
  {
    id: "tinyNote",
    label: "角落小字",
    textLayerVariant: "emotion-static-note",
  },
] as const;

export type EmotionStaticTextSlotId =
  (typeof emotionStaticTextSlots)[number]["id"];

const emotionStaticTextSlotIdSet = new Set<string>(
  emotionStaticTextSlots.map((slot) => slot.id)
);

export const emotionStaticSlots = defineMechanismSlots({
  body: textSlot({
    label: "情绪正文",
    purpose: "静态页正文或情绪说明。",
  }),
  featureAsset: assetSlot({
    acceptedAssetTypes: [
      "photo",
      "ticket",
      "chat",
      "text",
      "place",
      "decoration",
      "other",
    ],
    acceptedCapabilities: [
      "original-photo",
      "photo-card",
      "label-card",
      "magnet-card",
      "stamp",
      "transparent-cutout",
    ],
    label: "小照片/卡片",
    purpose: "素材承接页里的小照片、卡片或贴纸锚点，不作为页面背景。",
  }),
  headline: textSlot({
    label: "醒目短句",
    purpose: "静态页最醒目的短句。",
  }),
  tinyNote: textSlot({
    label: "角落小字",
    purpose: "角落里的补充小字。",
  }),
});

export const emotionStaticContentSlots = [
  emotionStaticSlots.headline,
  emotionStaticSlots.body,
  emotionStaticSlots.tinyNote,
  emotionStaticSlots.featureAsset,
] satisfies MechanismContentSlot[];

export const emotionStaticTextContentSlots = [
  emotionStaticSlots.headline,
  emotionStaticSlots.body,
  emotionStaticSlots.tinyNote,
] satisfies MechanismContentSlot[];

export function isEmotionStaticTextSlotId(
  value: string | undefined
): value is EmotionStaticTextSlotId {
  return Boolean(value && emotionStaticTextSlotIdSet.has(value));
}
