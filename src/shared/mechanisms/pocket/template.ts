import {
  builtinAsset,
  defaultVariant,
  hiddenAssetActivatedReview,
} from "@shared/mechanisms/definition";
import {
  pocketDecorationAnchorOptions,
  pocketTemplateId,
} from "@shared/mechanisms/pocket/anchors";
import { pocketVariantAssetSlots } from "@shared/mechanisms/pocket/assets";
import { pocketContentSlots } from "@shared/mechanisms/pocket/content";
import {
  getPocketTextPlacement,
  pocketSurfaceItems,
} from "@shared/mechanisms/pocket/surface";
import type { MechanismTemplate } from "@shared/types";

export const pocketTemplate = {
  id: pocketTemplateId,
  name: "口袋页",
  description: "把多张照片、票根或碎片记忆收进一个可抽取口袋。",
  bestFor: ["照片组", "票据", "截图", "碎片记忆"],
  decorationAnchors: pocketDecorationAnchorOptions,
  defaultTextPlacement: getPocketTextPlacement,
  contentSlots: pocketContentSlots,
  surface: {
    items: pocketSurfaceItems,
  },
  variants: [
    defaultVariant({
      [pocketVariantAssetSlots.background]: builtinAsset("pocket-paper-page"),
      [pocketVariantAssetSlots.front]: builtinAsset("pocket-front"),
    }),
  ],
  review: hiddenAssetActivatedReview,
  interactionMode: "click",
  animationPattern: "static",
  difficulty: 2,
} satisfies MechanismTemplate;
