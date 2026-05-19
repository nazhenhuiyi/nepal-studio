import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle, hasPageFieldDoodle } from "@/components/doodles/doodle-utils";
import fortuneBoxBackImage from "@/assets/mechanisms/fortune-draw/fortune-box-back.png";
import fortuneBoxFrontImage from "@/assets/mechanisms/fortune-draw/fortune-box-front.png";
import fortuneBoxLidImage from "@/assets/mechanisms/fortune-draw/fortune-box-lid.png";
import fortuneStickImage from "@/assets/mechanisms/fortune-draw/fortune-stick.png";
import paperPageImage from "@/assets/mechanisms/fortune-draw/paper-page.png";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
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

type DragState = {
  pointerId: number;
  startProgress: number;
  startY: number;
};

const closedProgress = 0;
const openProgress = 1;
const stickOpenTop = 92;
const stickClosedTop = 464;
const stickLeft = 301;
const stickWidth = 118;
const boxLeft = 146;
const boxTop = 374;
const boxWidth = 428;
const boxSourceWidth = 920;
const boxLidSourceTop = 135;
const boxFrontSourceTop = 300;
const stickClipBottom = 560;
const fortuneTextLimit = 18;

export function FortuneDrawMechanism({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDeleteDoodle,
  onDraftPageChange,
  onEditDoodle,
  onEditText,
  onSelectCanvasNode,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const [progress, setProgress] = useState(closedProgress);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = page.mechanism.slots;

  const captionText = fieldText(page.caption) || "我的幸运签";
  const captionBinding: PageTextBinding = { type: "pageField", field: "caption" };
  const captionHidden = hasPageFieldDoodle(page, "caption");
  const drawHintText = slotText(slots, "drawHint") || "抽一支看看";
  const drawHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "drawHint",
  };
  const drawHintHidden = hasMechanismSlotDoodle(page, "drawHint");
  const fortuneText = formatFortuneText(
    slotText(slots, "fortuneText") || fieldText(page.hiddenNote) || "上上签一切都顺顺顺"
  );
  const fortuneTextBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "fortuneText",
  };
  const fortuneTextHidden = hasMechanismSlotDoodle(page, "fortuneText");
  const { allTextNodes, stageTextNodes, stickTextNodes } =
    createFortuneDrawTextNodes(page, {
      captionBinding,
      captionHidden,
      captionText,
      drawHintBinding,
      drawHintHidden,
      drawHintText,
      fortuneText,
      fortuneTextBinding,
      fortuneTextHidden,
    });

  const backgroundSource =
    assetImageSource(slotAsset(assets, slots, "backgroundAsset")) || paperPageImage;
  const fullBoxSource = assetImageSource(slotAsset(assets, slots, "fortuneBox"));
  const boxBackAsset = slotAsset(assets, slots, "fortuneBoxBack");
  const boxFrontAsset = slotAsset(assets, slots, "fortuneBoxFront");
  const boxLidAsset = slotAsset(assets, slots, "fortuneBoxLid");
  const boxBackSource = assetImageSource(boxBackAsset) || fortuneBoxBackImage;
  const boxFrontSource = assetImageSource(boxFrontAsset) || fortuneBoxFrontImage;
  const boxLidSource = assetImageSource(boxLidAsset) || fortuneBoxLidImage;
  const useSplitBoxLayers =
    Boolean(boxBackAsset || boxFrontAsset || boxLidAsset) || !fullBoxSource;
  const stickSource =
    assetImageSource(slotAsset(assets, slots, "fortuneStick")) || fortuneStickImage;

  const boundedProgress = clamp(progress, 0, 1);
  const stickOffsetY = interpolate(
    stickClosedTop - stickOpenTop,
    0,
    boundedProgress
  );
  const boxLift = interpolate(0, -8, boundedProgress);
  const boxScale = boxWidth / boxSourceWidth;
  const boxLidTop = boxTop + boxLidSourceTop * boxScale;
  const boxFrontTop = boxTop + boxFrontSourceTop * boxScale;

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

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    didDragRef.current = false;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startProgress: progress,
      startY: event.clientY,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();

    const delta = dragState.startY - event.clientY;
    if (Math.abs(delta) > 3) {
      didDragRef.current = true;
    }

    setBoundedProgress(dragState.startProgress + delta / 280);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const finalProgress = dragState.startProgress + (dragState.startY - event.clientY) / 280;
    dragStateRef.current = null;
    setBoundedProgress(finalProgress > 0.52 ? openProgress : closedProgress);
  }

  return (
    <MechanismCanvasFrame
      aria-label={`${fieldText(page.title) || "抽签页"}，向上拖动抽出幸运签`}
      className={cn(
        "select-none bg-[#f5eddc] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-grab active:cursor-grabbing"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      style={{ touchAction: "none" }}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : handleStageClick}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
      onPointerCancel={isCanvasEditing ? undefined : handlePointerUp}
      onPointerDown={isCanvasEditing ? undefined : handlePointerDown}
      onPointerMove={isCanvasEditing ? undefined : handlePointerMove}
      onPointerUp={isCanvasEditing ? undefined : handlePointerUp}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={backgroundSource}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08),rgba(42,91,156,0.035))]" />

      {useSplitBoxLayers ? (
        <motion.img
          alt=""
          aria-hidden="true"
          animate={{ y: boxLift }}
          className="absolute z-20 h-auto"
          data-fortune-box-layer="back"
          draggable={false}
          initial={false}
          src={boxBackSource}
          style={{ left: boxLeft, top: boxTop, width: boxWidth }}
          transition={{ type: "spring", stiffness: 300, damping: 31 }}
        />
      ) : null}

      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-30 overflow-hidden"
        style={{ height: stickClipBottom }}
      >
        <motion.div
          animate={{ y: stickOffsetY }}
          className="absolute inset-0"
          initial={false}
          transition={{ type: "spring", stiffness: 330, damping: 33 }}
        >
          <img
            alt=""
            aria-hidden="true"
            className="absolute h-auto drop-shadow-[0_12px_14px_rgba(84,55,21,0.16)]"
            draggable={false}
            src={stickSource}
            style={{ left: stickLeft, top: stickOpenTop, width: stickWidth }}
          />
          <PageTextLayer
            className="z-[45]"
            layerName="fortune-draw-stick"
            nodes={stickTextNodes}
          />
        </motion.div>
      </div>

      {useSplitBoxLayers ? (
        <>
          <motion.img
            alt=""
            aria-hidden="true"
            animate={{ y: boxLift }}
            className="absolute z-40 h-auto drop-shadow-[0_18px_22px_rgba(29,68,116,0.2)]"
            data-fortune-box-layer="front"
            draggable={false}
            initial={false}
            src={boxFrontSource}
            style={{ left: boxLeft, top: boxFrontTop, width: boxWidth }}
            transition={{ type: "spring", stiffness: 300, damping: 31 }}
          />
          <motion.img
            alt=""
            aria-hidden="true"
            animate={{ y: boxLift }}
            className="absolute z-50 h-auto drop-shadow-[0_8px_10px_rgba(30,68,110,0.13)]"
            data-fortune-box-layer="lid"
            draggable={false}
            initial={false}
            src={boxLidSource}
            style={{ left: boxLeft, top: boxLidTop, width: boxWidth }}
            transition={{ type: "spring", stiffness: 300, damping: 31 }}
          />
        </>
      ) : (
        <motion.img
          alt=""
          aria-hidden="true"
          animate={{ y: boxLift }}
          className="absolute z-40 h-auto drop-shadow-[0_18px_22px_rgba(29,68,116,0.2)]"
          data-fortune-box-layer="full"
          draggable={false}
          initial={false}
          src={fullBoxSource}
          style={{ left: boxLeft, top: boxTop, width: boxWidth }}
          transition={{ type: "spring", stiffness: 300, damping: 31 }}
        />
      )}

      <PageTextLayer layerName="fortune-draw" nodes={stageTextNodes} />

      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={allTextNodes}
          onCommitPageChange={onCommitPageChange}
          onDeleteDoodle={onDeleteDoodle}
          onDraftPageChange={onDraftPageChange}
          onEditDoodle={onEditDoodle}
          onEditText={onEditText}
          onSelectNode={onSelectCanvasNode}
        />
      ) : null}
    </MechanismCanvasFrame>
  );
}

function createFortuneDrawTextNodes(
  page: MechanismRendererProps["page"],
  {
    captionBinding,
    captionHidden,
    captionText,
    drawHintBinding,
    drawHintHidden,
    drawHintText,
    fortuneText,
    fortuneTextBinding,
    fortuneTextHidden,
  }: {
    captionBinding: PageTextBinding;
    captionHidden: boolean;
    captionText: string;
    drawHintBinding: PageTextBinding;
    drawHintHidden: boolean;
    drawHintText: string;
    fortuneText: string;
    fortuneTextBinding: PageTextBinding;
    fortuneTextHidden: boolean;
  }
): {
  allTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
  stickTextNodes: PageTextLayerNode[];
} {
  const stageTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: captionBinding,
      hidden: captionHidden,
      label: "页面短句",
      text: captionText,
      variant: "fortune-caption",
    }),
    createTextNode(page, {
      binding: drawHintBinding,
      hidden: drawHintHidden,
      label: "抽签提示",
      text: drawHintText,
      variant: "fortune-hint",
    }),
  ];
  const stickTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: fortuneTextBinding,
      hidden: fortuneTextHidden,
      label: "签文",
      text: fortuneText,
      variant: "fortune-stick-vertical",
    }),
  ];

  return {
    allTextNodes: [...stageTextNodes, ...stickTextNodes],
    stageTextNodes,
    stickTextNodes,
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

function formatFortuneText(text: string) {
  return Array.from(text.replace(/\s+/g, "").trim())
    .slice(0, fortuneTextLimit)
    .join("");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function interpolate(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}
