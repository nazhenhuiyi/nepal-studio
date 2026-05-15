import type { MechanismTemplate, MechanismTemplateId } from "../types";

export const mechanismTemplates: MechanismTemplate[] = [
  {
    id: "cover",
    name: "封面页",
    bestFor: ["入口", "对象", "整体语气"],
    requiredSlots: [
      {
        id: "coverImage",
        label: "封面图",
        type: "asset",
        required: true,
        originRequirement: "any",
      },
      {
        id: "bookTitle",
        label: "书名",
        type: "text",
        required: true,
        originRequirement: "any",
      },
      {
        id: "subtitle",
        label: "副标题",
        type: "text",
        required: false,
        originRequirement: "any",
      },
      {
        id: "openingHint",
        label: "进入提示",
        type: "text",
        required: false,
        originRequirement: "any",
      },
    ],
    interactionMode: "click",
    animationPattern: "cover-open",
    difficulty: 1,
  },
  {
    id: "flip",
    name: "翻翻页",
    bestFor: ["聊天截图", "隐藏话", "表里对照"],
    requiredSlots: [
      {
        id: "frontContent",
        label: "正面内容",
        type: "text",
        required: true,
        originRequirement: "any",
      },
      {
        id: "backContent",
        label: "背面内容",
        type: "text",
        required: true,
        originRequirement: "any",
      },
      {
        id: "flipHint",
        label: "翻开提示",
        type: "text",
        required: false,
        originRequirement: "any",
      },
    ],
    interactionMode: "click",
    animationPattern: "flip-card",
    difficulty: 1,
  },
  {
    id: "envelope",
    name: "信封页",
    bestFor: ["长信", "祝福", "正式表达"],
    requiredSlots: [
      {
        id: "envelopeLabel",
        label: "信封标签",
        type: "text",
        required: true,
        originRequirement: "any",
      },
      {
        id: "letterTitle",
        label: "信件标题",
        type: "text",
        required: true,
        originRequirement: "any",
      },
      {
        id: "letterBody",
        label: "信件正文",
        type: "text",
        required: true,
        originRequirement: "user",
      },
      {
        id: "sealDecoration",
        label: "封口装饰",
        type: "asset",
        required: false,
        originRequirement: "any",
      },
    ],
    interactionMode: "click",
    animationPattern: "envelope-open",
    difficulty: 2,
  },
  {
    id: "light-reveal",
    name: "光照揭示页",
    bestFor: ["隐藏短句", "普通日子", "慢慢发现"],
    requiredSlots: [
      {
        id: "backgroundAsset",
        label: "背景素材",
        type: "asset",
        required: true,
        originRequirement: "any",
      },
      {
        id: "darkLayerText",
        label: "明面短句",
        type: "text",
        required: true,
        originRequirement: "any",
      },
      {
        id: "revealText",
        label: "光照显露文字",
        type: "text",
        required: true,
        originRequirement: "any",
      },
      {
        id: "revealHint",
        label: "交互提示",
        type: "text",
        required: false,
        originRequirement: "any",
      },
    ],
    interactionMode: "drag",
    animationPattern: "light-reveal",
    difficulty: 2,
  },
];

export function getMechanismTemplate(templateId: MechanismTemplateId) {
  return mechanismTemplates.find((template) => template.id === templateId);
}
