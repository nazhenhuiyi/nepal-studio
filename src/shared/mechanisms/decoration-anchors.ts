import {
  accordionDecorationAnchorOptions,
  accordionTemplateId,
} from "@shared/mechanisms/accordion/anchors";
import {
  openWindowDecorationAnchorOptions,
  openWindowTemplateId,
} from "@shared/mechanisms/open-window/anchors";
import {
  pocketDecorationAnchorOptions,
  pocketTemplateId,
} from "@shared/mechanisms/pocket/anchors";
import {
  polaroidDecorationAnchorOptions,
  polaroidTemplateId,
} from "@shared/mechanisms/polaroid/anchors";
import {
  pullTabDecorationAnchorOptions,
  pullTabTemplateId,
} from "@shared/mechanisms/pull-tab/anchors";
import { pageDecorationAnchor } from "@shared/page-decoration-anchor";
import type {
  MechanismDecorationAnchorOption,
} from "@shared/mechanisms/definition";
import type { MechanismTemplateId } from "@shared/types";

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
  return mechanismDecorationAnchorOptionsByTemplateId[templateId] ?? [];
}

const mechanismDecorationAnchorOptionsByTemplateId: Partial<
  Record<MechanismTemplateId, readonly DecorationAnchorOption[]>
> = {
  [accordionTemplateId]: accordionDecorationAnchorOptions,
  [openWindowTemplateId]: openWindowDecorationAnchorOptions,
  [pocketTemplateId]: pocketDecorationAnchorOptions,
  [polaroidTemplateId]: polaroidDecorationAnchorOptions,
  [pullTabTemplateId]: pullTabDecorationAnchorOptions,
};
