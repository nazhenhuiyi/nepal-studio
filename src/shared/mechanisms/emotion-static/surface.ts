import { surfaceItemIdForSlot } from "@shared/mechanisms/definition";
import { emotionStaticSlots } from "@shared/mechanisms/emotion-static/content";
import type {
  MechanismSurfaceBounds,
  MechanismSurfaceItem,
} from "@shared/types";

export const materialNoteFeatureAssetPlacement = {
  height: 236,
  rotation: -3,
  width: 220,
  x: 394,
  y: 604,
} satisfies MechanismSurfaceBounds;

export const emotionStaticSurfaceItems = [
  {
    anchor: { type: "page" },
    id: surfaceItemIdForSlot(emotionStaticSlots.featureAsset),
    label: "小照片/卡片",
    placement: {
      ...materialNoteFeatureAssetPlacement,
      zIndex: 900,
    },
    renderAs: "edit-target",
    slotId: emotionStaticSlots.featureAsset.id,
  },
] satisfies MechanismSurfaceItem[];
