import {
  assetSlot,
  defineMechanismSlots,
  textSlot,
} from "@shared/mechanisms/definition";
import type { MechanismContentSlot } from "@shared/types";

export const polaroidSlots = defineMechanismSlots({
  backNote: textSlot({
    label: "背面隐藏话",
    purpose: "翻到背面后看到的短留言。",
  }),
  dateLabel: textSlot({
    label: "日期标签",
    purpose: "相纸上的日期或地点标签。",
  }),
  photoAsset: assetSlot({
    label: "拍立得照片",
    purpose: "拍立得相纸中展示的真实照片。",
    required: true,
  }),
  photoCaption: textSlot({
    label: "照片短句",
    purpose: "相纸正面的短句。",
    required: true,
  }),
  shutterHint: textSlot({
    label: "快门提示",
    purpose: "提示用户点击快门。",
  }),
});

export const polaroidContentSlots = [
  polaroidSlots.photoAsset,
  polaroidSlots.photoCaption,
  polaroidSlots.dateLabel,
  polaroidSlots.backNote,
  polaroidSlots.shutterHint,
] satisfies MechanismContentSlot[];
