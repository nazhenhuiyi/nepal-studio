import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { resolveEmotionStaticVariantId } from "@shared/mechanisms/emotion-static";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./mechanism-renderer-types";
import { MechanismCanvasEditLayer } from "./MechanismCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import { emotionStaticImageSources } from "./emotion-static-assets";
import { resolvedMechanismSlots, slotText } from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

const emotionStaticSlots = [
  {
    id: "headline",
    label: "醒目短句",
    variant: "emotion-static-headline",
  },
  {
    id: "body",
    label: "情绪正文",
    variant: "emotion-static-body",
  },
  {
    id: "tinyNote",
    label: "角落小字",
    variant: "emotion-static-note",
  },
] as const;

export function EmotionStaticMechanism({
  canvasOuterClassName,
  editController,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const variantId = resolveEmotionStaticVariantId(page.mechanism.settings);
  const textNodes = createEmotionStaticTextNodes(page);

  return (
    <MechanismCanvasFrame
      page={page}
      className="bg-[#d9ad72]"
      doodles={page.doodles}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      data-emotion-static-variant={variantId}
    >
      <img
        alt=""
        className="absolute inset-0 size-full object-cover"
        data-emotion-static-layer="background"
        draggable={false}
        src={emotionStaticImageSources[variantId]}
      />
      <PageTextLayer layerName="emotion-static" nodes={textNodes} />
      <MechanismCanvasEditLayer
        doodles={page.doodles}
        editController={editController}
        page={page}
        showEmptyTextHandles
        textNodes={textNodes}
      />
    </MechanismCanvasFrame>
  );
}

function createEmotionStaticTextNodes(
  page: MechanismRendererProps["page"]
): PageTextLayerNode[] {
  const slots = resolvedMechanismSlots(page.mechanism);

  return emotionStaticSlots.map((slot) => {
    const binding: PageTextBinding = {
      type: "mechanismSlot",
      slotId: slot.id,
    };

    return {
      binding,
      hidden: hasMechanismSlotDoodle(page, slot.id),
      label: slot.label,
      placement: resolvePageTextPlacement(
        page,
        binding,
        defaultPageTextPlacement(page, binding)
      ),
      style: resolvePageTextStyle(page, binding),
      text: slotText(slots, slot.id),
      variant: slot.variant,
    };
  });
}
