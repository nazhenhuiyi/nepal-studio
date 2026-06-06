import {
  mechanismPartAnchorOption,
  type MechanismDecorationAnchorOption,
} from "@shared/mechanisms/definition";
import type { PageDecorationAnchor } from "@shared/types";

export const accordionTemplateId = "accordion" as const;

export const accordionFoldAnchorOptions = Array.from({ length: 5 }, (_, index) =>
  mechanismPartAnchorOption(
    `accordion-fold-${index}`,
    `风琴第 ${index + 1} 折`,
    116,
    360
  )
) satisfies MechanismDecorationAnchorOption[];

export const accordionPullTabAnchorOption = mechanismPartAnchorOption(
  "accordion-pull-tab",
  "风琴拉片",
  188,
  116
);

export const accordionDecorationAnchorOptions = [
  ...accordionFoldAnchorOptions,
  accordionPullTabAnchorOption,
] satisfies MechanismDecorationAnchorOption[];

export function accordionFoldAnchor(index: number): PageDecorationAnchor {
  return (
    accordionFoldAnchorOptions[index]?.anchor ?? {
      type: "mechanismPart",
      partId: `accordion-fold-${index}`,
    }
  );
}
