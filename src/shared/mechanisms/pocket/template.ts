import { hiddenAssetActivatedReview } from "@shared/mechanisms/definition";
import {
  pocketDecorationAnchorOptions,
  pocketParts,
  pocketTemplateId,
} from "@shared/mechanisms/pocket/anchors";
import {
  pocketContentSlots,
  pocketSlots,
} from "@shared/mechanisms/pocket/content";
import {
  getPocketTextPlacement,
  pocketSurfaceItems,
} from "@shared/mechanisms/pocket/surface";
import type { MechanismTemplate } from "@shared/types";

export const pocketTemplate = {
  id: pocketTemplateId,
  name: "口袋页",
  description: "把多张照片、票根或碎片记忆收进一个可抽取口袋。",
  bestFor: ["照片组", "票据", "截图", "碎片记忆"],
  decorationAnchors: pocketDecorationAnchorOptions,
  defaultTextPlacement: getPocketTextPlacement,
  appearanceGuidance: {
    defaultMaterialPreset: "warm-paper",
    materialPresets: ["warm-paper", "soft-fiber", "printed-ticket"],
    recommendedDecorationSlots: [
      {
        anchor: pocketParts.front.anchor,
        id: "pocket-front-stamp",
        kinds: ["postage-stamp", "postmark"],
        label: "口袋正面邮票/邮戳",
        purpose: "贴在口袋正面留白处，强化收纳感，不遮挡口袋标签。",
      },
      {
        anchor: pocketParts.front.anchor,
        id: "pocket-edge-tape",
        kinds: ["tape"],
        label: "口袋边缘胶带",
        purpose: "压住口袋边缘或角落，让口袋前片更像贴在纸面上。",
      },
      {
        anchor: pocketParts.card.anchor,
        id: "card-corner-sticker",
        kinds: ["sticker", "tape"],
        label: "抽出卡片贴纸/胶带",
        purpose: "跟随抽出的卡片出现，作为当前记忆卡的小标记。",
      },
      {
        anchor: { type: "page" },
        id: "page-pocket-note",
        kinds: ["sticker", "tape"],
        label: "页面边角小贴纸",
        purpose: "放在页面留白处补充手作感，避免压住口袋和抽出的卡片。",
      },
    ],
  },
  contentSlots: pocketContentSlots,
  contentGroups: [
    {
      fields: [
        { kind: "slot", slotId: pocketSlots.pocketItems.id },
        {
          anchors: [pocketParts.cardStack.anchor, pocketParts.card.anchor],
          kind: "decorations",
          label: "小卡片装饰",
        },
      ],
      id: "pocketCards",
      label: "口袋里的小卡片组",
      primarySlotId: pocketSlots.pocketItems.id,
      purpose: "管理口袋里每一张卡片的素材、文字和卡片装饰。",
    },
    {
      fields: [
        { kind: "slot", slotId: pocketSlots.pocketLabel.id },
        { kind: "slot", slotId: pocketSlots.pocketHint.id },
        {
          anchors: [pocketParts.front.anchor],
          kind: "decorations",
          label: "口袋正面装饰",
        },
      ],
      id: "pocketFront",
      label: "口袋正面",
      primarySlotId: pocketSlots.pocketLabel.id,
      purpose: "管理口袋正面的标签、提示和贴纸胶带。",
    },
  ],
  surface: {
    items: pocketSurfaceItems,
  },
  variants: [
    {
      defaultSlots: {},
      id: "default",
      name: "暖纸口袋",
    },
    {
      defaultSlots: {},
      id: "soft-fiber",
      name: "柔纤纸口袋",
    },
    {
      defaultSlots: {},
      id: "printed-ticket",
      name: "票根纸口袋",
    },
  ],
  review: hiddenAssetActivatedReview,
  interactionMode: "click",
  animationPattern: "static",
  difficulty: 2,
} satisfies MechanismTemplate;
