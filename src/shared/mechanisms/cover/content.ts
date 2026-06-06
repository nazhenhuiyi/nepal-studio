import {
  assetSlot,
  defineMechanismSlots,
  textSlot,
} from "@shared/mechanisms/definition";
import type { MechanismContentSlot } from "@shared/types";

export const coverSlots = defineMechanismSlots({
  bookTitle: textSlot({
    label: "书名",
    purpose: "封面上最主要的书名。",
    required: true,
  }),
  coverImage: assetSlot({
    acceptedAssetTypes: [
      "decoration",
      "photo",
      "ticket",
      "chat",
      "text",
      "place",
      "other",
    ],
    label: "封面图",
    purpose: "封面的礼物化主视觉素材。",
    required: true,
  }),
  openingHint: textSlot({
    label: "进入提示",
    purpose: "提示用户打开或进入记忆书。",
  }),
  subtitle: textSlot({
    label: "副标题",
    purpose: "封面辅助短句。",
  }),
});

export const coverContentSlots = [
  coverSlots.coverImage,
  coverSlots.bookTitle,
  coverSlots.subtitle,
  coverSlots.openingHint,
] satisfies MechanismContentSlot[];
