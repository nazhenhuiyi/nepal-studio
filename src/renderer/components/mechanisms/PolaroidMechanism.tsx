import {
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle, hasPageFieldDoodle } from "@/components/doodles/doodle-utils";
import polaroidCameraImage from "@/assets/mechanisms/polaroid/camera.png";
import polaroidPaperImage from "@/assets/mechanisms/polaroid/paper-page.jpg";
import polaroidSamplePhotoImage from "@/assets/mechanisms/polaroid/sample-photo.jpg";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  assetImageSource,
  fieldText,
  findAsset,
  slotAsset,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

const cardLeft = 180;
const cardTop = 286;
const cardWidth = 360;
const cardHeight = 480;
const stageWidth = 720;
const stageHeight = 960;
const cardHiddenOffsetY = -324;
const photoCaptionLimit = 24;
const backNoteLimit = 64;
const dateLabelLimit = 12;

export function PolaroidMechanism({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDraftPageChange,
  onEditDoodle,
  onEditText,
  page,
}: MechanismRendererProps) {
  const [isPrinted, setIsPrinted] = useState(false);
  const [isFlipped, setIsFlipped] = useState(false);
  const [printCycle, setPrintCycle] = useState(0);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = page.mechanism.slots;
  const isCardVisible = isCanvasEditing || isPrinted;

  const explicitCaption = slotText(slots, "photoCaption");
  const captionText = limitText(
    explicitCaption || fieldText(page.caption) || "这一刻先别褪色",
    photoCaptionLimit
  );
  const captionBinding: PageTextBinding = explicitCaption
    ? { type: "mechanismSlot", slotId: "photoCaption" }
    : { type: "pageField", field: "caption" };
  const captionHidden = explicitCaption
    ? hasMechanismSlotDoodle(page, "photoCaption")
    : hasPageFieldDoodle(page, "caption");

  const dateText = limitText(slotText(slots, "dateLabel") || "2026 夏天", dateLabelLimit);
  const dateBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "dateLabel",
  };
  const dateHidden = hasMechanismSlotDoodle(page, "dateLabel");

  const explicitBackNote = slotText(slots, "backNote");
  const backNoteText = limitText(
    explicitBackNote ||
      fieldText(page.hiddenNote) ||
      "以后翻到这张，记得我们真的一起亮过。",
    backNoteLimit
  );
  const backNoteBinding: PageTextBinding = explicitBackNote
    ? { type: "mechanismSlot", slotId: "backNote" }
    : { type: "pageField", field: "hiddenNote" };
  const backNoteHidden = explicitBackNote
    ? hasMechanismSlotDoodle(page, "backNote")
    : hasPageFieldDoodle(page, "hiddenNote");

  const hintText = slotText(slots, "shutterHint") || "按下快门";
  const hintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "shutterHint",
  };
  const hintHidden = hasMechanismSlotDoodle(page, "shutterHint");
  const { allTextNodes, backTextNodes, frontTextNodes, hintTextNodes } =
    createPolaroidTextNodes(page, {
      backNoteBinding,
      backNoteHidden,
      backNoteText,
      captionBinding,
      captionHidden,
      captionText,
      dateBinding,
      dateHidden,
      dateText,
      hintBinding,
      hintHidden,
      hintText,
    });

  const photoAsset =
    slotAsset(assets, slots, "photoAsset") ||
    page.assetIds
      .map((assetId) => findAsset(assets, assetId))
      .find((asset) => asset?.file);
  const photoSource = assetImageSource(photoAsset) || polaroidSamplePhotoImage;

  function printPhoto() {
    if (isCanvasEditing) {
      return;
    }

    setIsFlipped(false);
    setIsPrinted(true);
    setPrintCycle((current) => current + 1);
  }

  function toggleFlip() {
    if (isCanvasEditing || !isCardVisible) {
      return;
    }

    setIsFlipped((current) => !current);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing || (event.key !== "Enter" && event.key !== " ")) {
      return;
    }

    event.preventDefault();

    if (isCardVisible) {
      toggleFlip();
      return;
    }

    printPhoto();
  }

  function handleShutterClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    printPhoto();
  }

  function handleCardClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    toggleFlip();
  }

  return (
    <MechanismCanvasFrame
      aria-label={`${fieldText(page.title) || "拍立得页"}，按下快门洗出照片，点击相纸查看背面留言`}
      className={cn(
        "select-none bg-[#eef4f6] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      outerClassName={canvasOuterClassName}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={polaroidPaperImage}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.1),rgba(37,89,159,0.05))]" />

      <motion.button
        aria-label="按下拍立得快门"
        className="absolute left-[180px] top-[82px] z-50 grid size-[360px] place-items-center border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#2459bc]/45"
        disabled={isCanvasEditing}
        type="button"
        whileTap={isCanvasEditing ? undefined : { scale: 0.985 }}
        onClick={handleShutterClick}
      >
        <img
          alt=""
          aria-hidden="true"
          className="h-auto w-full select-none drop-shadow-[0_20px_24px_rgba(37,89,159,0.18)]"
          draggable={false}
          src={polaroidCameraImage}
        />
      </motion.button>

      <motion.button
        key={`polaroid-card-${printCycle}`}
        aria-hidden={!isCardVisible}
        aria-label={isFlipped ? "翻回拍立得正面" : "翻到拍立得背面"}
        animate={{
          opacity: isCardVisible ? 1 : 0,
          rotate: isCardVisible ? -1.8 : -4.2,
          y: isCardVisible ? 0 : cardHiddenOffsetY,
        }}
        className="absolute z-30 border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#2459bc]/45"
        disabled={isCanvasEditing || !isCardVisible}
        initial={{
          opacity: isCanvasEditing ? 1 : 0,
          rotate: -4.2,
          y: cardHiddenOffsetY,
        }}
        style={{
          height: cardHeight,
          left: cardLeft,
          perspective: 1100,
          top: cardTop,
          width: cardWidth,
        }}
        transition={{ type: "spring", stiffness: 260, damping: 30 }}
        type="button"
        onClick={handleCardClick}
      >
        <div
          className="relative size-full transition-transform duration-500 ease-out"
          style={{
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
            transformStyle: "preserve-3d",
          }}
        >
          <div className="absolute inset-0 overflow-hidden rounded-[7px] border border-[#886f4c]/15 bg-[#fffdf4] p-[26px_26px_30px] shadow-[0_24px_34px_rgba(86,58,35,0.18),0_8px_12px_rgba(86,58,35,0.08),inset_0_0_0_8px_rgba(255,255,255,0.36)] [backface-visibility:hidden]">
            <div className="relative h-[300px] overflow-hidden rounded-[4px] bg-[#d8d3c2] shadow-[inset_0_0_0_1px_rgba(47,38,31,0.14)]">
              <img
                alt={captionText || fieldText(photoAsset?.title) || "拍立得照片"}
                className="size-full object-cover saturate-[0.86] sepia-[0.08]"
                draggable={false}
                src={photoSource}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[linear-gradient(105deg,transparent_0_34%,rgba(255,255,255,0.34)_42%,transparent_50%_100%),repeating-linear-gradient(0deg,rgba(255,255,255,0.13)_0_1px,transparent_1px_9px)] opacity-60 mix-blend-screen"
              />
              <motion.span
                aria-hidden="true"
                animate={{ opacity: isCardVisible ? 0 : 0.92 }}
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_48%_34%,rgba(255,255,255,0.78),transparent_140px),linear-gradient(180deg,rgba(255,253,244,0.96),rgba(236,232,219,0.82)_58%,rgba(47,38,31,0.12))] mix-blend-lighten"
                initial={false}
                transition={{ duration: 2.2, delay: 0.35, ease: "easeOut" }}
              />
            </div>
            <CanvasOffsetLayer>
              <PageTextLayer layerName="polaroid-front" nodes={frontTextNodes} />
            </CanvasOffsetLayer>
          </div>

          <div
            className="absolute inset-0 overflow-hidden rounded-[7px] border border-[#886f4c]/15 bg-[linear-gradient(135deg,#fffdf4,#f3ead8_72%,#e6d6ba)] shadow-[0_24px_34px_rgba(86,58,35,0.18),0_8px_12px_rgba(86,58,35,0.08),inset_0_0_0_8px_rgba(255,255,255,0.34)] [backface-visibility:hidden]"
            style={{ transform: "rotateY(180deg)" }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-[26px] rounded-[5px] border border-dashed border-[#7a4f32]/25"
            />
            <span
              aria-hidden="true"
              className="absolute left-[52px] top-[46px] rounded-full border border-[#2459bc]/20 bg-[#2459bc]/10 px-3 py-1 text-[0.68rem] font-bold tracking-[0.08em] text-[#2459bc]"
            >
              MEMORY SNAPSHOT
            </span>
            <CanvasOffsetLayer>
              <PageTextLayer layerName="polaroid-back" nodes={backTextNodes} />
            </CanvasOffsetLayer>
          </div>
        </div>
      </motion.button>

      <PageTextLayer layerName="polaroid" nodes={hintTextNodes} />

      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={allTextNodes}
          onCommitPageChange={onCommitPageChange}
          onDraftPageChange={onDraftPageChange}
          onEditDoodle={onEditDoodle}
          onEditText={onEditText}
        />
      ) : null}
    </MechanismCanvasFrame>
  );
}

function CanvasOffsetLayer({ children }: { children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-[70]"
      style={{
        height: stageHeight,
        left: -cardLeft,
        top: -cardTop,
        width: stageWidth,
      }}
    >
      {children}
    </div>
  );
}

function createPolaroidTextNodes(
  page: MechanismRendererProps["page"],
  {
    backNoteBinding,
    backNoteHidden,
    backNoteText,
    captionBinding,
    captionHidden,
    captionText,
    dateBinding,
    dateHidden,
    dateText,
    hintBinding,
    hintHidden,
    hintText,
  }: {
    backNoteBinding: PageTextBinding;
    backNoteHidden: boolean;
    backNoteText: string;
    captionBinding: PageTextBinding;
    captionHidden: boolean;
    captionText: string;
    dateBinding: PageTextBinding;
    dateHidden: boolean;
    dateText: string;
    hintBinding: PageTextBinding;
    hintHidden: boolean;
    hintText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  backTextNodes: PageTextLayerNode[];
  frontTextNodes: PageTextLayerNode[];
  hintTextNodes: PageTextLayerNode[];
} {
  const frontTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: captionBinding,
      hidden: captionHidden,
      label: "照片短句",
      text: captionText,
      variant: "polaroid-caption",
    }),
    createTextNode(page, {
      binding: dateBinding,
      hidden: dateHidden,
      label: "日期标签",
      text: dateText,
      variant: "polaroid-date",
    }),
  ];
  const backTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: backNoteBinding,
      hidden: backNoteHidden,
      label: "背面隐藏话",
      text: backNoteText,
      variant: "polaroid-back-note",
    }),
  ];
  const hintTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: hintBinding,
      hidden: hintHidden,
      label: "快门提示",
      text: hintText,
      variant: "polaroid-hint",
    }),
  ];

  return {
    allTextNodes: [...frontTextNodes, ...backTextNodes, ...hintTextNodes],
    backTextNodes,
    frontTextNodes,
    hintTextNodes,
  };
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

function limitText(value: string, limit: number) {
  return Array.from(value.trim()).slice(0, limit).join("");
}
