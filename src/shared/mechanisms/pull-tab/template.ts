import type { MechanismTemplate } from "@shared/types";
import {
  pullTabDecorationAnchorOptions,
  pullTabTemplateId,
  pullTabParts,
} from "@shared/mechanisms/pull-tab/anchors";
import { pullTabContentSlots } from "@shared/mechanisms/pull-tab/content";
import {
  getPullTabTextPlacement,
  pullTabSurfaceItems,
} from "@shared/mechanisms/pull-tab/surface";

export const pullTabTemplate = {
  id: pullTabTemplateId,
  name: "票根抽拉页",
  description: "把照片、剪纸或一句话藏进口袋套筒里，拉出票根时露出隐藏内容。",
  bestFor: ["惊喜", "票根", "隐藏短句"],
  decorationAnchors: pullTabDecorationAnchorOptions,
  defaultTextPlacement: getPullTabTextPlacement,
  appearanceGuidance: {
    defaultMaterialPreset: "warm-paper",
    materialPresets: ["warm-paper", "soft-fiber", "printed-ticket"],
    recommendedDecorationSlots: [
      {
        anchor: pullTabParts.pocket.anchor,
        id: "pocket-stamp",
        kinds: ["postage-stamp", "postmark"],
        label: "口袋邮票/邮戳",
        purpose: "贴在口袋套筒正面，强化寄送感，不遮挡抽拉票根。",
      },
      {
        anchor: pullTabParts.pocket.anchor,
        id: "pocket-tape",
        kinds: ["tape"],
        label: "口袋胶带",
        purpose: "压住口袋边缘或角落，增加手作层次。",
      },
      {
        anchor: pullTabParts.card.anchor,
        id: "card-sticker-tape",
        kinds: ["sticker", "tape"],
        label: "抽拉票根贴纸/胶带",
        purpose: "跟随票根出现，作为隐藏惊喜的轻装饰。",
      },
      {
        anchor: { type: "page" },
        id: "page-corner-tape",
        kinds: ["tape"],
        label: "页面角落胶带",
        purpose: "放在整页边角，补充纸本质感，避免压住主机关。",
      },
    ],
  },
  contentSlots: pullTabContentSlots,
  surface: {
    items: pullTabSurfaceItems,
  },
  variants: [
    {
      defaultSlots: {},
      id: "default",
      name: "默认变体",
    },
    {
      defaultSlots: {},
      id: "soft-fiber",
      name: "柔纤纸票根",
    },
    {
      defaultSlots: {},
      id: "printed-ticket",
      name: "印刷票根",
    },
  ],
  review: {
    primaryAssetHiddenByDefault: true,
    supportsActivatedState: true,
  },
  interactionMode: "drag",
  animationPattern: "static",
  difficulty: 2,
} satisfies MechanismTemplate;
