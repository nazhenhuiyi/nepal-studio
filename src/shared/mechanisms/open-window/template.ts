import {
  builtinAsset,
  defaultVariant,
  hiddenAssetActivatedReview,
} from "@shared/mechanisms/definition";
import {
  openWindowDecorationAnchorOptions,
  openWindowTemplateId,
} from "@shared/mechanisms/open-window/anchors";
import { openWindowVariantAssetSlots } from "@shared/mechanisms/open-window/assets";
import { openWindowContentSlots } from "@shared/mechanisms/open-window/content";
import {
  getOpenWindowTextPlacement,
  openWindowSurfaceItems,
} from "@shared/mechanisms/open-window/surface";
import type { MechanismTemplate } from "@shared/types";

export const openWindowTemplate = {
  id: openWindowTemplateId,
  name: "开窗页",
  description: "把一张想看见的图片藏在窗后，点击打开后显露。",
  bestFor: ["隐藏风景", "想念", "毕业分别", "看见对方"],
  decorationAnchors: openWindowDecorationAnchorOptions,
  defaultTextPlacement: getOpenWindowTextPlacement,
  contentSlots: openWindowContentSlots,
  surface: {
    items: openWindowSurfaceItems,
  },
  variants: [
    defaultVariant({
      [openWindowVariantAssetSlots.background]: builtinAsset(
        "open-window-paper-page"
      ),
      [openWindowVariantAssetSlots.frame]: builtinAsset("open-window-frame"),
      [openWindowVariantAssetSlots.leftDoor]: builtinAsset(
        "open-window-left-door"
      ),
      [openWindowVariantAssetSlots.noteStrip]: builtinAsset(
        "open-window-note-strip"
      ),
      [openWindowVariantAssetSlots.rightDoor]: builtinAsset(
        "open-window-right-door"
      ),
    }),
  ],
  review: hiddenAssetActivatedReview,
  interactionMode: "click",
  animationPattern: "static",
  difficulty: 2,
} satisfies MechanismTemplate;
