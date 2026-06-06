import { MechanismCanvasFrame } from "@/components/mechanisms/canvas/MechanismCanvasFrame";
import { cn } from "@/lib/utils";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotText,
} from "@/components/mechanisms/data/mechanism-data";
import type { MechanismRendererProps } from "@/components/mechanisms/registry/mechanism-renderer-types";
import { PageSurfaceTextLayer } from "@/components/mechanisms/canvas/PageSurfaceTextLayer";
import type { PageTextLayerNode } from "@/components/mechanisms/canvas/PageTextLayer";
import { createPageTextNode } from "@/components/mechanisms/canvas/page-text-node";
import { mechanismSlotBinding } from "@shared/mechanisms/definition";
import { coverSlots } from "@shared/mechanisms/cover/content";
import type { KeyboardEvent, MouseEvent } from "react";

export function CoverMechanism({
  assets,
  canvasMode,
  onCoverOpen,
  page,
}: MechanismRendererProps) {
  const slots = resolvedMechanismSlots(page.mechanism);
  const coverImage = slotAsset(assets, slots, coverSlots.coverImage.id);
  const coverImageSource = assetImageSource(coverImage);
  const bookTitle = slotText(slots, coverSlots.bookTitle.id) || fieldText(page.title);
  const subtitle = slotText(slots, coverSlots.subtitle.id);
  const openingHint = slotText(slots, coverSlots.openingHint.id);
  const canOpenBook = canvasMode === "preview" && Boolean(onCoverOpen);
  const textNodes = createCoverTextNodes(page, {
    bookTitle,
    bookTitleHidden: false,
    openingHint,
    openingHintHidden: false,
    subtitle,
    subtitleHidden: false,
  });

  function openCover(event: MouseEvent<HTMLDivElement>) {
    if (!canOpenBook) {
      return;
    }

    event.stopPropagation();
    onCoverOpen?.();
  }

  function handleCoverKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (!canOpenBook || (event.key !== "Enter" && event.key !== " ")) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    onCoverOpen?.();
  }

  return (
    <MechanismCanvasFrame
      aria-label={canOpenBook ? "打开记忆书" : bookTitle || "记忆书封面"}
      className={cn(
        "select-none overflow-hidden bg-[#1a1713]",
        canOpenBook
          ? "cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#fff2b7]/45"
          : ""
      )}
      data-cover-action={canOpenBook ? "open-book" : undefined}
      role={canOpenBook ? "button" : canvasMode === "edit" ? "img" : "group"}
      tabIndex={canOpenBook ? 0 : undefined}
      onClick={openCover}
      onKeyDown={handleCoverKeyDown}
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
      <PageSurfaceTextLayer page={page} nodes={textNodes} />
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
    createPageTextNode(page, {
      binding: mechanismSlotBinding(coverSlots.bookTitle),
      hidden: bookTitleHidden,
      label: "书名",
      text: bookTitle,
      variant: "cover-title",
    }),
    createPageTextNode(page, {
      binding: mechanismSlotBinding(coverSlots.subtitle),
      hidden: subtitleHidden,
      label: "副标题",
      text: subtitle,
      variant: "cover-subtitle",
    }),
    createPageTextNode(page, {
      binding: mechanismSlotBinding(coverSlots.openingHint),
      hidden: openingHintHidden,
      label: "进入提示",
      text: openingHint,
      variant: "cover-hint",
    }),
  ];
}
