import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import {
  emotionStaticTextSlots,
  resolveEmotionStaticVariantId,
} from "@shared/mechanisms/emotion-static";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "../canvas/PageTextLayer";
import { emotionStaticImageSources } from "../presets/emotion-static-assets";
import { resolvedMechanismSlots, slotText } from "../data/mechanism-data";
import {
  defaultEmotionStaticTextStyle,
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "../canvas/page-layout";

export function EmotionStaticMechanism({
  assets,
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

  return emotionStaticTextSlots.map((slot) => {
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
      style: resolvePageTextStyle(
        page,
        binding,
        defaultEmotionStaticTextStyle(page, binding)
      ),
      text: slotText(slots, slot.id),
      variant: slot.textLayerVariant,
    };
  });
}
