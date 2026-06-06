import { defineMechanismSlots } from "@shared/mechanisms/definition";
import type {
  AssetCapability,
  MechanismContentSlot,
} from "@shared/types";

export const pullTabAcceptedCapabilities: AssetCapability[] = [
  "paper-doll",
  "paper-cut-silhouette",
  "portrait-character",
  "transparent-cutout",
  "photo-card",
];

export const pullTabSlots = defineMechanismSlots({
  card: {
    acceptedAssetTypes: ["photo", "ticket", "chat", "text", "place", "other"],
    acceptedCapabilities: pullTabAcceptedCapabilities,
    label: "抽出的票根内容",
    provenanceRequirement: "any",
    purpose: "贴在抽拉票根上的真实照片、角色纸偶、剪纸或小卡片。",
    required: false,
    role: "content",
    type: "asset",
  },
  cardText: {
    label: "票根竖排文字",
    provenanceRequirement: "any",
    purpose: "抽拉票根上显示的竖排短句。",
    required: false,
    role: "content",
    type: "text",
  },
  hint: {
    label: "抽拉提示",
    provenanceRequirement: "any",
    purpose: "提示用户拖动抽拉机关。",
    required: false,
    role: "content",
    type: "text",
  },
});

export const pullTabContentSlots = [
  pullTabSlots.hint,
  pullTabSlots.card,
  pullTabSlots.cardText,
] satisfies MechanismContentSlot[];
