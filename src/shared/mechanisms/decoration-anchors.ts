import { getMechanismTemplate } from "@shared/mechanisms/templates";
import { pageDecorationAnchor } from "@shared/page-decoration-anchor";
import type {
  MechanismDecorationAnchorOption,
  MechanismTemplateId,
} from "@shared/types";

export type DecorationAnchorOption = MechanismDecorationAnchorOption;

export const mechanismPageDecorationAnchorOption: DecorationAnchorOption = {
  anchor: pageDecorationAnchor,
  height: 960,
  label: "整页",
  width: 720,
};

export function decorationAnchorOptionsForTemplate(
  templateId: MechanismTemplateId
): readonly DecorationAnchorOption[] {
  return getMechanismTemplate(templateId)?.decorationAnchors ?? [];
}
