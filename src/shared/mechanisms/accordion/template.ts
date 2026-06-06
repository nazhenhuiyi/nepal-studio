import {
  accordionDecorationAnchorOptions,
  accordionTemplateId,
} from "@shared/mechanisms/accordion/anchors";
import { accordionVariantAssetSlots } from "@shared/mechanisms/accordion/assets";
import { accordionContentSlots } from "@shared/mechanisms/accordion/content";
import {
  accordionSurfaceItems,
  getAccordionDefaultTextPlacement,
} from "@shared/mechanisms/accordion/surface";
import {
  builtinAsset,
  defaultVariant,
  hiddenAssetActivatedReview,
  namedVariant,
} from "@shared/mechanisms/definition";
import type { MechanismTemplate } from "@shared/types";

export const accordionTemplate = {
  id: accordionTemplateId,
  name: "风琴展开页",
  description: "把一段连续经历展开成几个折面，适合有顺序的素材组。",
  bestFor: ["连续记忆", "旅行片段", "关系时间线", "照片组"],
  decorationAnchors: accordionDecorationAnchorOptions,
  defaultTextPlacement: getAccordionDefaultTextPlacement,
  contentSlots: accordionContentSlots,
  surface: {
    items: accordionSurfaceItems,
  },
  variants: [
    defaultVariant({
      [accordionVariantAssetSlots.background]: builtinAsset(
        "accordion-paper-page"
      ),
    }),
    namedVariant("botanical", "植物手帐", {
      [accordionVariantAssetSlots.background]: builtinAsset(
        "accordion-paper-page"
      ),
    }),
    namedVariant("blueprint", "蓝图纸带", {
      [accordionVariantAssetSlots.background]: builtinAsset(
        "accordion-paper-page"
      ),
    }),
  ],
  review: hiddenAssetActivatedReview,
  interactionMode: "drag",
  animationPattern: "static",
  difficulty: 2,
} satisfies MechanismTemplate;
