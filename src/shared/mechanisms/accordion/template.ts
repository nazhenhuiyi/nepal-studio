import {
  accordionFoldAnchor,
  accordionFoldAnchorOptions,
  accordionDecorationAnchorOptions,
  accordionTemplateId,
  accordionPullTabAnchorOption,
} from "@shared/mechanisms/accordion/anchors";
import {
  accordionContentSlots,
  accordionSlots,
} from "@shared/mechanisms/accordion/content";
import {
  accordionSurfaceItems,
  getAccordionDefaultTextPlacement,
} from "@shared/mechanisms/accordion/surface";
import { hiddenAssetActivatedReview } from "@shared/mechanisms/definition";
import type { MechanismTemplate } from "@shared/types";

export const accordionTemplate = {
  id: accordionTemplateId,
  name: "风琴展开页",
  description: "把一段连续经历展开成几个折面，适合有顺序的素材组。",
  bestFor: ["连续记忆", "旅行片段", "关系时间线", "照片组"],
  decorationAnchors: accordionDecorationAnchorOptions,
  defaultTextPlacement: getAccordionDefaultTextPlacement,
  appearanceGuidance: {
    defaultMaterialPreset: "warm-paper",
    materialPresets: ["warm-paper", "soft-fiber", "printed-ticket"],
    recommendedDecorationSlots: [
      {
        anchor: accordionFoldAnchor(0),
        id: "fold-corner-tape",
        kinds: ["tape"],
        label: "折面边角胶带",
        purpose: "贴在某个折面角落，强化纸带手作感，不遮挡素材和短句。",
      },
      {
        anchor: accordionPullTabAnchorOption.anchor,
        id: "pull-tab-marker",
        kinds: ["sticker", "tape"],
        label: "拉片标记",
        purpose: "贴在风琴拉片边缘，提示可拖动，但不盖住展开提示文字。",
      },
      {
        anchor: { type: "page" },
        id: "page-timeline-mark",
        kinds: ["postmark", "sticker"],
        label: "页面时间标记",
        purpose: "放在页面留白处补充旅程或时间线氛围，避免压住展开后的折面。",
      },
    ],
  },
  contentSlots: accordionContentSlots,
  contentGroups: [
    {
      fields: [
        { kind: "slot", slotId: accordionSlots.accordionItems.id },
        {
          anchors: accordionFoldAnchorOptions.map((option) => option.anchor),
          kind: "decorations",
          label: "折面装饰",
        },
      ],
      id: "accordionFolds",
      label: "风琴折面组",
      primarySlotId: accordionSlots.accordionItems.id,
      purpose: "管理每一折的素材、短句和折面装饰。",
    },
    {
      fields: [
        { kind: "slot", slotId: accordionSlots.closingNote.id },
        { kind: "slot", slotId: accordionSlots.pullHint.id },
        {
          anchors: [accordionPullTabAnchorOption.anchor],
          kind: "decorations",
          label: "拉片装饰",
        },
      ],
      id: "accordionControls",
      label: "风琴提示和收束",
      primarySlotId: accordionSlots.closingNote.id,
      purpose: "管理展开提示、最后一折隐藏话和拉片装饰。",
    },
  ],
  surface: {
    items: accordionSurfaceItems,
  },
  variants: [
    {
      defaultSlots: {},
      id: "default",
      name: "暖纸风琴",
    },
    {
      defaultSlots: {},
      id: "soft-fiber",
      name: "柔纤纸风琴",
    },
    {
      defaultSlots: {},
      id: "printed-ticket",
      name: "票根纸风琴",
    },
  ],
  review: hiddenAssetActivatedReview,
  interactionMode: "drag",
  animationPattern: "static",
  difficulty: 2,
} satisfies MechanismTemplate;
