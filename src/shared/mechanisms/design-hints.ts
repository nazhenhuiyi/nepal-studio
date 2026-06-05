import type {
  MechanismDesignHint,
  MechanismTemplateId,
} from "../types";

const pullTabDesignHint: MechanismDesignHint = {
  defaultMaterialPreset: "warm-paper",
  materialPresets: ["warm-paper", "soft-fiber", "printed-ticket"],
  recommendedDecorationSlots: [
    {
      anchor: { type: "mechanismPart", partId: "pull-tab-pocket" },
      id: "pocket-stamp",
      kinds: ["postage-stamp", "postmark"],
      label: "口袋邮票/邮戳",
      purpose: "贴在口袋套筒正面，强化寄送感，不遮挡抽拉票根。",
    },
    {
      anchor: { type: "mechanismPart", partId: "pull-tab-pocket" },
      id: "pocket-tape",
      kinds: ["tape"],
      label: "口袋胶带",
      purpose: "压住口袋边缘或角落，增加手作层次。",
    },
    {
      anchor: { type: "mechanismPart", partId: "pull-tab-card" },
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
};

export const mechanismDesignHintsByTemplateId: Partial<
  Record<MechanismTemplateId, MechanismDesignHint>
> = {
  "pull-tab": pullTabDesignHint,
};

export function getMechanismDesignHint(templateId: MechanismTemplateId) {
  return mechanismDesignHintsByTemplateId[templateId];
}
