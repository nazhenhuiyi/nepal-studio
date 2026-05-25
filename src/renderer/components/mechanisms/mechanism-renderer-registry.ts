import type { ComponentType } from "react";
import type { MechanismTemplateId } from "@shared/types";
import { AccordionMechanism } from "./AccordionMechanism";
import { CalendarTearMechanism } from "./CalendarTearMechanism";
import { CoverMechanism } from "./CoverMechanism";
import { EmotionStaticMechanism } from "./EmotionStaticMechanism";
import { FilmProjectorMechanism } from "./FilmProjectorMechanism";
import { FortuneDrawMechanism } from "./FortuneDrawMechanism";
import { LightRevealMechanism } from "./LightRevealMechanism";
import { LikeButtonMechanism } from "./LikeButtonMechanism";
import { LoveLetterMailboxMechanism } from "./LoveLetterMailboxMechanism";
import { OpenWindowMechanism } from "./OpenWindowMechanism";
import { PianoMechanism } from "./PianoMechanism";
import { PocketMechanism } from "./PocketMechanism";
import { PolaroidMechanism } from "./PolaroidMechanism";
import { PullTabMechanism } from "./PullTabMechanism";
import { RetroGachaponMechanism } from "./RetroGachaponMechanism";
import { ScratchCardMechanism } from "./ScratchCardMechanism";
import { LuckyWheelMechanism } from "./LuckyWheelMechanism";
import { StopMotionFireworksMechanism } from "./StopMotionFireworksMechanism";
import { WishBottleMechanism } from "./WishBottleMechanism";
import type { MechanismRendererProps } from "./mechanism-renderer-types";

type MechanismPreviewCapability = {
  renderer: "specialized" | "generic";
  label: string;
};

export const mechanismPreviewCapabilityByTemplateId = {
  accordion: { renderer: "specialized", label: "专属画布预览" },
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
