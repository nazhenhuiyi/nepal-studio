import type { ComponentType } from "react";
import type { MechanismTemplateId } from "@shared/types";
import { AccordionMechanism } from "../renderers/AccordionMechanism";
import { BirthdayCakeMechanism } from "../renderers/BirthdayCakeMechanism";
import { CalendarTearMechanism } from "../renderers/CalendarTearMechanism";
import { CoverMechanism } from "../renderers/CoverMechanism";
import { EmotionStaticMechanism } from "../renderers/EmotionStaticMechanism";
import { FilmProjectorMechanism } from "../renderers/FilmProjectorMechanism";
import { FortuneDrawMechanism } from "../renderers/FortuneDrawMechanism";
import { LightRevealMechanism } from "../renderers/LightRevealMechanism";
import { LikeButtonMechanism } from "../renderers/LikeButtonMechanism";
import { LoveLetterMailboxMechanism } from "../renderers/LoveLetterMailboxMechanism";
import { OpenWindowMechanism } from "../renderers/OpenWindowMechanism";
import { PianoMechanism } from "../renderers/PianoMechanism";
import { PocketMechanism } from "../renderers/PocketMechanism";
import { PolaroidMechanism } from "../renderers/PolaroidMechanism";
import { PullTabMechanism } from "../renderers/PullTabMechanism";
import { RetroGachaponMechanism } from "../renderers/RetroGachaponMechanism";
import { ScratchCardMechanism } from "../renderers/ScratchCardMechanism";
import { LuckyWheelMechanism } from "../renderers/LuckyWheelMechanism";
import { StarryTunnelMechanism } from "../renderers/StarryTunnelMechanism";
import { StopMotionFireworksMechanism } from "../renderers/StopMotionFireworksMechanism";
import { WishBottleMechanism } from "../renderers/WishBottleMechanism";
import type { MechanismRendererProps } from "./mechanism-renderer-types";

type MechanismPreviewCapability = {
  renderer: "specialized" | "generic";
  label: string;
};

export const mechanismPreviewCapabilityByTemplateId = {
  accordion: { renderer: "specialized", label: "专属画布预览" },
  "birthday-cake": { renderer: "specialized", label: "专属画布预览" },
  cover: { renderer: "specialized", label: "专属画布预览" },
  "emotion-static": { renderer: "specialized", label: "专属画布预览" },
  envelope: { renderer: "generic", label: "通用画布预览" },
  flip: { renderer: "generic", label: "通用画布预览" },
  "film-projector": { renderer: "specialized", label: "专属画布预览" },
  "fortune-draw": { renderer: "specialized", label: "专属画布预览" },
  "light-reveal": { renderer: "specialized", label: "专属画布预览" },
  "love-letter-mailbox": { renderer: "specialized", label: "专属画布预览" },
  "open-window": { renderer: "specialized", label: "专属画布预览" },
  piano: { renderer: "specialized", label: "专属画布预览" },
  pocket: { renderer: "specialized", label: "专属画布预览" },
  polaroid: { renderer: "specialized", label: "专属画布预览" },
  "retro-gachapon": { renderer: "specialized", label: "专属画布预览" },
  "scratch-card": { renderer: "specialized", label: "专属画布预览" },
  "lucky-wheel": { renderer: "specialized", label: "专属画布预览" },
  "like-button": { renderer: "specialized", label: "专属画布预览" },
  "calendar-tear": { renderer: "specialized", label: "专属画布预览" },
  "pull-tab": { renderer: "specialized", label: "专属画布预览" },
  "starry-tunnel": { renderer: "specialized", label: "专属画布预览" },
  "wish-bottle": { renderer: "specialized", label: "专属画布预览" },
  "stop-motion-fireworks": {
    renderer: "specialized",
    label: "专属画布预览",
  },
} satisfies Record<MechanismTemplateId, MechanismPreviewCapability>;

const specializedMechanismRenderers: Partial<
  Record<MechanismTemplateId, ComponentType<MechanismRendererProps>>
> = {
  accordion: AccordionMechanism,
  "birthday-cake": BirthdayCakeMechanism,
  cover: CoverMechanism,
  "emotion-static": EmotionStaticMechanism,
  "film-projector": FilmProjectorMechanism,
  "fortune-draw": FortuneDrawMechanism,
  "light-reveal": LightRevealMechanism,
  "love-letter-mailbox": LoveLetterMailboxMechanism,
  "open-window": OpenWindowMechanism,
  piano: PianoMechanism,
  pocket: PocketMechanism,
  polaroid: PolaroidMechanism,
  "retro-gachapon": RetroGachaponMechanism,
  "scratch-card": ScratchCardMechanism,
  "lucky-wheel": LuckyWheelMechanism,
  "like-button": LikeButtonMechanism,
  "calendar-tear": CalendarTearMechanism,
  "pull-tab": PullTabMechanism,
  "starry-tunnel": StarryTunnelMechanism,
  "wish-bottle": WishBottleMechanism,
  "stop-motion-fireworks": StopMotionFireworksMechanism,
};

export function getMechanismRenderer(templateId: MechanismTemplateId) {
  return specializedMechanismRenderers[templateId];
}

export function getMechanismPreviewCapability(
  templateId: MechanismTemplateId
) {
  return mechanismPreviewCapabilityByTemplateId[templateId];
}
