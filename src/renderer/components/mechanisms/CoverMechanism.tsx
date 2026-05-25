import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasEditLayer } from "./MechanismCanvasEditLayer";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotText,
} from "./mechanism-data";
import type { MechanismRendererProps } from "./mechanism-renderer-types";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

export function CoverMechanism({
  assets,
  canvasOuterClassName,
  canvasMode,
  editController,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const slots = resolvedMechanismSlots(page.mechanism);
  const coverImage = slotAsset(assets, slots, "coverImage");
  const coverImageSource = assetImageSource(coverImage);
  const bookTitle = slotText(slots, "bookTitle") || fieldText(page.title);
  const subtitle = slotText(slots, "subtitle");
  const openingHint = slotText(slots, "openingHint");
  const textNodes = createCoverTextNodes(page, {
    bookTitle,
    bookTitleHidden: hasMechanismSlotDoodle(page, "bookTitle"),
    openingHint,
    openingHintHidden: hasMechanismSlotDoodle(page, "openingHint"),
    subtitle,
    subtitleHidden: hasMechanismSlotDoodle(page, "subtitle"),
  });

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={bookTitle || "记忆书封面"}
      className="select-none overflow-hidden bg-[#1a1713]"
      doodles={page.doodles}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={canvasMode === "edit" ? "img" : "group"}
    >
      {coverImageSource ? (
        <img
          alt={fieldText(coverImage?.title) || bookTitle || "封面图"}
          className="absolute inset-0 size-full object-cover"
          data-cover-layer="cover-image"
          draggable={false}
          src={coverImageSource}
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[linear-gradient(135deg,#d9c48f,#f5eedc_46%,#b98963)]"
          data-cover-layer="cover-image-missing"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(180deg,rgba(14,11,8,0.18)_0%,rgba(14,11,8,0.38)_46%,rgba(14,11,8,0.7)_100%)]"
        data-cover-layer="tone-overlay"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-9 top-9 bottom-9 rounded-[10px] border border-white/42 shadow-[inset_0_0_0_1px_rgba(31,22,12,0.16)]"
        data-cover-layer="cover-border"
      />
      <PageTextLayer nodes={textNodes} />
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

function createCoverTextNodes(
  page: MechanismRendererProps["page"],
  {
    bookTitle,
    bookTitleHidden,
    openingHint,
    openingHintHidden,
    subtitle,
    subtitleHidden,
  }: {
    bookTitle: string;
    bookTitleHidden: boolean;
    openingHint: string;
    openingHintHidden: boolean;
    subtitle: string;
    subtitleHidden: boolean;
  }
): PageTextLayerNode[] {
  return [
    createTextNode(page, {
      binding: mechanismSlotBinding("bookTitle"),
      hidden: bookTitleHidden,
      label: "书名",
      text: bookTitle,
      variant: "cover-title",
    }),
    createTextNode(page, {
      binding: mechanismSlotBinding("subtitle"),
      hidden: subtitleHidden,
      label: "副标题",
      text: subtitle,
      variant: "cover-subtitle",
    }),
    createTextNode(page, {
      binding: mechanismSlotBinding("openingHint"),
      hidden: openingHintHidden,
      label: "进入提示",
      text: openingHint,
      variant: "cover-hint",
    }),
  ];
}

function createTextNode(
  page: MechanismRendererProps["page"],
  {
    binding,
    hidden,
    label,
    text,
    variant,
  }: Pick<PageTextLayerNode, "binding" | "hidden" | "label" | "text" | "variant">
): PageTextLayerNode {
  return {
    binding,
    hidden,
    label,
    placement: resolvePageTextPlacement(
      page,
      binding,
      defaultPageTextPlacement(page, binding)
    ),
    style: resolvePageTextStyle(page, binding),
    text,
    variant,
  };
}

function mechanismSlotBinding(slotId: string): PageTextBinding {
  return {
    type: "mechanismSlot",
    slotId,
  };
}
