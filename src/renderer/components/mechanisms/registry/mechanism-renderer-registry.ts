import type { ComponentType } from "react";
import type { MechanismTemplateId } from "@shared/types";
import { AccordionMechanism } from "../renderers/AccordionMechanism";
import { CoverMechanism } from "../renderers/CoverMechanism";
import { EmotionStaticMechanism } from "../renderers/EmotionStaticMechanism";
import { OpenWindowMechanism } from "../renderers/OpenWindowMechanism";
import { PocketMechanism } from "../renderers/PocketMechanism";
import { PolaroidMechanism } from "../renderers/PolaroidMechanism";
import { PullTabMechanism } from "../renderers/PullTabMechanism";
import type { MechanismRendererProps } from "./mechanism-renderer-types";

type MechanismPreviewCapability = {
  renderer: "specialized" | "generic";
  label: string;
};

export const mechanismPreviewCapabilityByTemplateId = {
  accordion: { renderer: "specialized", label: "专属画布预览" },
  cover: { renderer: "specialized", label: "专属画布预览" },
  "emotion-static": { renderer: "specialized", label: "专属画布预览" },
  "open-window": { renderer: "specialized", label: "专属画布预览" },
  pocket: { renderer: "specialized", label: "专属画布预览" },
  polaroid: { renderer: "specialized", label: "专属画布预览" },
  "pull-tab": { renderer: "specialized", label: "专属画布预览" },
} satisfies Record<MechanismTemplateId, MechanismPreviewCapability>;

const specializedMechanismRenderers: Partial<
  Record<MechanismTemplateId, ComponentType<MechanismRendererProps>>
> = {
  accordion: AccordionMechanism,
  cover: CoverMechanism,
  "emotion-static": EmotionStaticMechanism,
  "open-window": OpenWindowMechanism,
  pocket: PocketMechanism,
  polaroid: PolaroidMechanism,
  "pull-tab": PullTabMechanism,
};

export function getMechanismRenderer(templateId: MechanismTemplateId) {
  return specializedMechanismRenderers[templateId];
}

export function getMechanismPreviewCapability(
  templateId: MechanismTemplateId
) {
  return mechanismPreviewCapabilityByTemplateId[templateId];
}
