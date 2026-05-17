import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle, hasPageFieldDoodle } from "@/components/doodles/doodle-utils";
import giftPocketImage from "@/assets/mechanisms/gift-box-pull/gift-pocket.png";
import paperPageImage from "@/assets/mechanisms/gift-box-pull/paper-page.png";
import pullCardBearImage from "@/assets/mechanisms/gift-box-pull/pull-card-bear.png";
import ribbonBowImage from "@/assets/mechanisms/gift-box-pull/ribbon-bow.png";
import topGuideImage from "@/assets/mechanisms/gift-box-pull/top-guide.png";
import { cn } from "@/lib/utils";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  assetImageSource,
  fieldText,
  slotAsset,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";
import type { PageTextBinding } from "@shared/types";

type DragState = {
  pointerId: number;
  startProgress: number;
  startY: number;
};

const closedProgress = 0;
const openProgress = 1;
const cardClosedTop = 408;
const cardOpenTop = 136;
const guideClosedTop = 352;
const guideOpenTop = 158;
const bowClosedTop = 250;
const bowOpenTop = 40;

export function PullTabMechanism({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDraftPageChange,
  onEditDoodle,
  onEditText,
  page,
}: MechanismRendererProps) {
  const [progress, setProgress] = useState(closedProgress);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;

  const slots = page.mechanism.slots;
  const hintText =
    slotText(slots, "pullHint") ||
    fieldText(page.caption) ||
    "打开看看";
  const hasExplicitHint = Boolean(slotText(slots, "pullHint"));
  const hintBinding: PageTextBinding = hasExplicitHint
    ? { type: "mechanismSlot", slotId: "pullHint" }
    : { type: "pageField", field: "caption" };
  const hintHidden =
    (hasExplicitHint && hasMechanismSlotDoodle(page, "pullHint")) ||
    (!hasExplicitHint && hasPageFieldDoodle(page, "caption"));
  const textNodes = createPullTabTextNodes(page, {
    hintBinding,
    hintHidden,
    hintText,
  });

  const backgroundSource =
    assetImageSource(slotAsset(assets, slots, "backgroundAsset")) || paperPageImage;
  const cardSource =
    assetImageSource(slotAsset(assets, slots, "pullCard")) || pullCardBearImage;
  const giftSource =
    assetImageSource(slotAsset(assets, slots, "giftPocket")) || giftPocketImage;
  const guideSource =
    assetImageSource(slotAsset(assets, slots, "guideStrip")) || topGuideImage;
  const bowSource =
    assetImageSource(slotAsset(assets, slots, "ribbonBow")) || ribbonBowImage;

  const boundedProgress = clamp(progress, 0, 1);
  const cardTop = interpolate(cardClosedTop, cardOpenTop, boundedProgress);
  const guideTop = interpolate(guideClosedTop, guideOpenTop, boundedProgress);
  const bowTop = interpolate(bowClosedTop, bowOpenTop, boundedProgress);
  const bowRotation = -2 + boundedProgress * 4;

  function setBoundedProgress(nextProgress: number) {
    setProgress(clamp(nextProgress, 0, 1));
  }

  function toggleOpen() {
    setBoundedProgress(progress > 0.56 ? closedProgress : openProgress);
  }

  function handleStageClick() {
    if (isCanvasEditing || didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    toggleOpen();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleOpen();
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setBoundedProgress(progress + 0.12);
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setBoundedProgress(progress - 0.12);
    }
  }

  function handleBowPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (isCanvasEditing) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    didDragRef.current = false;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startProgress: progress,
      startY: event.clientY,
    };
  }

  function handleBowPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const delta = dragState.startY - event.clientY;
    if (Math.abs(delta) > 3) {
      didDragRef.current = true;
    }

    setBoundedProgress(dragState.startProgress + delta / 260);
  }

  function handleBowPointerUp(event: PointerEvent<HTMLButtonElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const finalProgress = dragState.startProgress + (dragState.startY - event.clientY) / 260;
    dragStateRef.current = null;
    setBoundedProgress(finalProgress > 0.58 ? openProgress : closedProgress);
  }

  return (
    <MechanismCanvasFrame
      aria-label={`${fieldText(page.title) || "礼盒抽拉页"}，拉动蓝色蝴蝶结查看礼盒里的卡片`}
      className={cn(
        "select-none bg-[#efe1c6] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      outerClassName={canvasOuterClassName}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : handleStageClick}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={backgroundSource}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.1),rgba(94,62,22,0.04))]" />

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[408px] overflow-hidden">
        <motion.img
          alt=""
          aria-hidden="true"
          animate={{ top: cardTop }}
          className="absolute h-auto w-[154px] drop-shadow-[0_12px_15px_rgba(56,39,18,0.18)]"
          draggable={false}
          initial={false}
          src={cardSource}
          style={{ left: 284 }}
          transition={{ type: "spring", stiffness: 330, damping: 33 }}
        />
      </div>
      <motion.img
        alt=""
        aria-hidden="true"
        animate={{ top: guideTop }}
        className="absolute left-[164px] z-[35] h-auto w-[392px] drop-shadow-[0_8px_12px_rgba(56,39,18,0.14)]"
        draggable={false}
        initial={false}
        src={guideSource}
        transition={{ type: "spring", stiffness: 330, damping: 33 }}
      />
      <img
        alt=""
        aria-hidden="true"
        className="absolute left-[128px] top-[408px] z-40 h-auto w-[464px] drop-shadow-[0_18px_20px_rgba(38,51,80,0.2)]"
        draggable={false}
        src={giftSource}
      />
      <motion.button
        aria-label="拉动蝴蝶结"
        animate={{ rotate: bowRotation, top: bowTop }}
        className="absolute left-[125px] z-50 grid h-[240px] w-[470px] place-items-center border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#0d68bf]/55"
        disabled={isCanvasEditing}
        initial={false}
        style={{ touchAction: "none" }}
        type="button"
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        onClick={(event) => {
          event.stopPropagation();
          if (isCanvasEditing) {
            return;
          }
          if (!didDragRef.current) {
            toggleOpen();
          }
          didDragRef.current = false;
        }}
        onPointerCancel={handleBowPointerUp}
        onPointerDown={handleBowPointerDown}
        onPointerMove={handleBowPointerMove}
        onPointerUp={handleBowPointerUp}
      >
        <img
          alt=""
          aria-hidden="true"
          className={cn(
            "h-auto w-full select-none drop-shadow-[0_17px_18px_rgba(22,58,111,0.22)]",
            isCanvasEditing ? "" : "cursor-grab active:cursor-grabbing"
          )}
          draggable={false}
          src={bowSource}
        />
      </motion.button>

      <PageTextLayer layerName="pull-tab" nodes={textNodes} />

      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={textNodes}
          onCommitPageChange={onCommitPageChange}
          onDraftPageChange={onDraftPageChange}
          onEditDoodle={onEditDoodle}
          onEditText={onEditText}
        />
      ) : null}
    </MechanismCanvasFrame>
  );
}

function createPullTabTextNodes(
  page: MechanismRendererProps["page"],
  {
    hintBinding,
    hintHidden,
    hintText,
  }: {
    hintBinding: PageTextBinding;
    hintHidden: boolean;
    hintText: string;
  }
): PageTextLayerNode[] {
  return [
    {
      binding: hintBinding,
      hidden: hintHidden,
      label: "抽拉提示",
      placement: resolvePageTextPlacement(
        page,
        hintBinding,
        defaultPageTextPlacement(page, hintBinding)
      ),
      style: resolvePageTextStyle(page, hintBinding),
      text: hintText,
      variant: "gift-hint",
    },
  ];
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function interpolate(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}
