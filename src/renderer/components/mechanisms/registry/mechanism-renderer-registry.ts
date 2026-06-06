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
