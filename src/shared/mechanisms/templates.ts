import { accordionTemplate } from "@shared/mechanisms/accordion/template";
import { coverTemplate } from "@shared/mechanisms/cover/template";
import { emotionStaticTemplates } from "@shared/mechanisms/emotion-static/template";
import { openWindowTemplate } from "@shared/mechanisms/open-window/template";
import { pocketTemplate } from "@shared/mechanisms/pocket/template";
import { polaroidTemplate } from "@shared/mechanisms/polaroid/template";
import { pullTabTemplate } from "@shared/mechanisms/pull-tab/template";
import type { MechanismTemplate, MechanismTemplateId } from "@shared/types";

export const mechanismTemplates: MechanismTemplate[] = [
  coverTemplate,
  pocketTemplate,
  accordionTemplate,
  pullTabTemplate,
  polaroidTemplate,
  openWindowTemplate,
  ...emotionStaticTemplates,
];

export function getMechanismTemplate(templateId: MechanismTemplateId) {
  return mechanismTemplates.find((template) => template.id === templateId);
}
