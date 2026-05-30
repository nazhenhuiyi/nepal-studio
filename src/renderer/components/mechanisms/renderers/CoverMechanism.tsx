import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotText,
} from "../data/mechanism-data";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";
import { PageTextLayer, type PageTextLayerNode } from "../canvas/PageTextLayer";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "../canvas/page-layout";

export function CoverMechanism({
  assets,
  canvasOuterClassName,
  canvasMode,
  editController,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const slots = resolvedMechanismSlots(page.mechanism);
  const isBirthdaySkin = page.mechanism.skin.id === "birthday-handmade";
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
        className={
          isBirthdaySkin
            ? "absolute inset-0 bg-[linear-gradient(180deg,rgba(255,248,223,0.18)_0%,rgba(74,37,29,0.16)_42%,rgba(63,32,27,0.58)_100%)]"
            : "absolute inset-0 bg-[linear-gradient(180deg,rgba(14,11,8,0.18)_0%,rgba(14,11,8,0.38)_46%,rgba(14,11,8,0.7)_100%)]"
        }
        data-cover-layer="tone-overlay"
      />
      {isBirthdaySkin ? <BirthdayCoverDecor /> : null}
      <div
        aria-hidden="true"
        className={
          isBirthdaySkin
            ? "absolute inset-x-8 top-8 bottom-8 rounded-[14px] border-[3px] border-[#fff2b7]/78 shadow-[inset_0_0_0_2px_rgba(244,128,155,0.28),0_16px_40px_rgba(85,43,30,0.24)]"
            : "absolute inset-x-9 top-9 bottom-9 rounded-[10px] border border-white/42 shadow-[inset_0_0_0_1px_rgba(31,22,12,0.16)]"
        }
        data-cover-layer="cover-border"
      />
      <PageTextLayer nodes={textNodes} />
      <MechanismCanvasEditLayer
        editController={editController}
        page={page}
        showEmptyTextHandles
        textNodes={textNodes}
      />
    </MechanismCanvasFrame>
  );
}

function BirthdayCoverDecor() {
  return (
    <>
      <div
        aria-hidden="true"
        className="absolute left-10 top-12 h-20 w-[640px] rotate-[-2deg]"
        data-cover-layer="birthday-banner"
      >
        <svg viewBox="0 0 640 80" className="size-full">
          <path
            d="M24 34C172 8 316 70 616 22"
            fill="none"
            stroke="#fff3a6"
            strokeLinecap="round"
            strokeWidth="7"
          />
          {Array.from({ length: 12 }).map((_, index) => {
            const x = 42 + index * 50;
            const fill = ["#ff8aa5", "#ffd75d", "#76c7dd", "#9cdc86"][
              index % 4
            ];

            return (
              <path
                key={index}
                d={`M${x} 36l22 8-12 24-20-7z`}
                fill={fill}
                opacity="0.92"
                stroke="#5b3d2d"
                strokeLinejoin="round"
                strokeWidth="2"
              />
            );
          })}
        </svg>
      </div>
      <div
        aria-hidden="true"
        className="absolute right-16 top-[138px] z-20 grid h-28 w-20 place-items-center rotate-[7deg]"
        data-cover-layer="birthday-candle"
      >
        <div className="absolute bottom-0 h-20 w-9 rounded-[8px] border-2 border-[#7a4b32] bg-[#78cad4]" />
        <div className="absolute top-1 h-12 w-10 rounded-[50%_50%_45%_45%] border-2 border-[#873f55] bg-[#ff86a2] shadow-[0_0_24px_rgba(255,214,93,0.72)]" />
        <div className="absolute top-6 h-5 w-4 rounded-full bg-[#ffe66c]" />
      </div>
      <div
        aria-hidden="true"
        className="absolute left-16 bottom-28 z-20 rounded-[12px] border-2 border-[#fff3b4]/80 bg-[#fff8db]/72 px-4 py-2 text-sm font-bold text-[#8f3d52] shadow-[0_8px_20px_rgba(72,40,25,0.22)] rotate-[-5deg]"
        data-cover-layer="birthday-sticker"
      >
        BIRTHDAY
      </div>
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-80"
        data-cover-layer="birthday-doodles"
      >
        <span className="absolute left-20 top-48 text-4xl font-bold text-[#ffe266] drop-shadow">☆</span>
        <span className="absolute right-20 bottom-44 text-4xl font-bold text-[#74c7db] drop-shadow">♡</span>
        <span className="absolute left-28 bottom-48 text-3xl font-bold text-[#ff8aa5] drop-shadow">✦</span>
      </div>
    </>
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
