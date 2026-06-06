import {
  assetSlot,
  defineMechanismSlots,
  textSlot,
} from "@shared/mechanisms/definition";
import type { MechanismContentSlot } from "@shared/types";

export const openWindowSlots = defineMechanismSlots({
  insideNote: textSlot({
    label: "窗内短句",
    purpose: "打开窗后配合图片出现的短句。",
  }),
  leftDoorText: textSlot({
    label: "左窗扇文字",
    purpose: "左窗扇上的短字。",
  }),
  openHint: textSlot({
    label: "开窗提示",
    purpose: "提示用户点击打开窗。",
  }),
  rightDoorText: textSlot({
    label: "右窗扇文字",
    purpose: "右窗扇上的短字。",
  }),
  windowImage: assetSlot({
    acceptedCapabilities: [
      "background-scene",
      "comic-panel",
      "photo-card",
      "original-photo",
    ],
    label: "窗后画面",
    purpose: "窗户打开后露出的真实图片或由真实图片派生的纸剧场场景。",
    required: true,
  }),
  windowTitle: textSlot({
    label: "窗上标题",
    purpose: "窗框上方的短标题。",
  }),
});

export const openWindowContentSlots = [
  openWindowSlots.windowImage,
  openWindowSlots.windowTitle,
  openWindowSlots.leftDoorText,
  openWindowSlots.rightDoorText,
  openWindowSlots.insideNote,
  openWindowSlots.openHint,
] satisfies MechanismContentSlot[];
