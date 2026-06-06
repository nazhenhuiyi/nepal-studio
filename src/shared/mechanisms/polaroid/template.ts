import {
  builtinAsset,
  defaultVariant,
  hiddenAssetActivatedReview,
} from "@shared/mechanisms/definition";
import { polaroidTemplateId } from "@shared/mechanisms/polaroid/anchors";
import { polaroidVariantAssetSlots } from "@shared/mechanisms/polaroid/assets";
import { polaroidContentSlots } from "@shared/mechanisms/polaroid/content";
import { polaroidSurfaceItems } from "@shared/mechanisms/polaroid/surface";
import type { MechanismTemplate } from "@shared/types";

export const polaroidTemplate = {
  id: polaroidTemplateId,
  name: "拍立得页",
  description: "让一张关键照片成为记忆锚点，点击洗出相片并可翻看背面留言。",
  bestFor: ["照片", "毕业瞬间", "背面留言"],
  contentSlots: polaroidContentSlots,
  surface: {
    items: polaroidSurfaceItems,
  },
  variants: [
    defaultVariant({
      [polaroidVariantAssetSlots.background]: builtinAsset(
        "polaroid-paper-page"
      ),
    }),
  ],
  review: hiddenAssetActivatedReview,
  interactionMode: "click",
  animationPattern: "static",
  difficulty: 2,
} satisfies MechanismTemplate;
