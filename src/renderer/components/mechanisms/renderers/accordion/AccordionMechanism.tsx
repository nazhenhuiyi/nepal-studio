import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import { SurfaceAnchorSlot } from "@/components/mechanisms/canvas/PageSurfacePortal";
import { clamp, interpolate } from "@/lib/math";
import { cn } from "@/lib/utils";
import type {
  Asset,
  MechanismMaterialPresetId,
  PageTextBinding,
  SlotValue,
} from "@shared/types";
import {
  accordionFoldAnchor,
  accordionPullTabAnchorOption,
} from "@shared/mechanisms/accordion/anchors";
import {
  accordionAccentPalette,
  accordionDefaultAccent,
  accordionGeometry,
  accordionMotion,
  accordionPullAccent,
} from "@/components/mechanisms/renderers/accordion/accordion-layout";
import { MechanismCanvasFrame } from "@/components/mechanisms/canvas/MechanismCanvasFrame";
import type { MechanismRendererProps } from "@/components/mechanisms/registry/mechanism-renderer-types";
import { PageSurfaceTextLayer } from "@/components/mechanisms/canvas/PageSurfaceTextLayer";
import type { PageTextLayerNode } from "@/components/mechanisms/canvas/PageTextLayer";
import {
  assetDescription,
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAssetCollection,
  slotText,
} from "@/components/mechanisms/data/mechanism-data";
import {
  resolvePageTextStyle,
} from "@/components/mechanisms/canvas/page-text-layout";
import { createPageTextNode } from "@/components/mechanisms/canvas/page-text-node";
import {
  defaultPageTextFontFamily,
  styleForPageText,
} from "@/components/mechanisms/canvas/page-text-style";
import {
  accordionCollectionFieldIds,
  accordionSlots,
} from "@shared/mechanisms/accordion/content";
import {
  mechanismCollectionFieldBinding,
  mechanismSlotBinding,
} from "@shared/mechanisms/definition";
import {
  MechanismCreaseLine,
  MechanismImageMaterialOverlay,
  MechanismPaperPart,
  MechanismPrintGrain,
  MechanismStageMaterial,
  MechanismTicketPerforation,
  type MechanismPaperEdge,
  getMechanismMaterialPreset,
  mechanismContactShadowClassName,
  mechanismContactShadowVars,
  mechanismMaterialClassName,
  resolveMechanismMaterialPresetId,
} from "@/components/mechanisms/materials/mechanism-materials";

type DragState = {
  pointerId: number;
  startProgress: number;
  startX: number;
};

type MechanismCssProperties = CSSProperties & Record<`--${string}`, string>;

type AccordionFold = {
  accent: string;
  detail: string;
  id: string;
  imageSource: string;
  typeLabel: string;
};

const assetTypeLabels: Partial<Record<Asset["type"], string>> = {
  chat: "CHAT",
  decoration: "ITEM",
  other: "ITEM",
  photo: "PHOTO",
  place: "PLACE",
  text: "NOTE",
  ticket: "TICKET",
  "voice-note": "VOICE",
};

export function AccordionMechanism({
  assets,
  canvasMode,
  interactionState = "default",
  page,
}: MechanismRendererProps) {
  const materialPresetId = resolveMechanismMaterialPresetId(
    page.mechanism.variantId
  );
  const materialPreset = getMechanismMaterialPreset(materialPresetId);
  const paperEdge = materialPreset.edge;
  const hasTicketDetails = materialPreset.id === "printed-ticket";
  const { fold, pullTab, stage } = accordionGeometry;
  const closedProgress = accordionMotion.closedProgress;
  const openProgress = accordionMotion.openProgress;
  const closedAccordionRightEdge =
    stage.left + (fold.count - 1) * accordionMotion.closedStep + fold.width;
  const openAccordionRightEdge =
    stage.left + (fold.count - 1) * accordionMotion.openStep + fold.width;
  const accordionTravel = openAccordionRightEdge - closedAccordionRightEdge;
  const foldBottom = stage.top + fold.height;
  const pullTabClosedLeft = closedAccordionRightEdge - pullTab.anchorOffset;
  const pullTabTop = foldBottom + pullTab.topOffsetFromFoldBottom;
  const isReviewActivated = interactionState === "activated";
  const [progress, setProgress] = useState<number>(closedProgress);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const isCanvasEditing = canvasMode === "edit";
  const slots = resolvedMechanismSlots(page.mechanism);
  const boundedProgress =
    isCanvasEditing || isReviewActivated ? openProgress : clamp(progress, 0, 1);
  const folds = createAccordionFolds(slots, assets);

  const foldCaptionBinding = mechanismCollectionFieldBinding(
    accordionSlots.accordionItems,
    { id: accordionCollectionFieldIds.foldCaption }
  );
  const foldCaptionsHidden = false;
  const foldCaptionStyle = resolveFoldCaptionStyle(page, foldCaptionBinding);

  const closingNoteText = slotText(slots, accordionSlots.closingNote.id);
  const closingNoteBinding = mechanismSlotBinding(accordionSlots.closingNote);
  const closingNoteHidden = false;

  const hintText = slotText(slots, accordionSlots.pullHint.id);
  const hintHidden = false;
  const titleText = fieldText(page.title);
  const titleBinding: PageTextBinding = { type: "pageField", field: "title" };
  const titleHidden = false;
  const titleNodes = createAccordionTitleTextNodes(page, {
    titleBinding,
    titleHidden,
    titleText,
  });

  const titleOpacity = interpolate(0.9, 1, boundedProgress);
  const pullTravel = interpolate(0, accordionTravel, boundedProgress);
  const closingNoteStyle = resolveFoldCaptionStyle(page, closingNoteBinding);

  function setBoundedProgress(nextProgress: number) {
    setProgress(clamp(nextProgress, 0, 1));
  }

  function toggleOpen() {
    setBoundedProgress(boundedProgress > 0.56 ? closedProgress : openProgress);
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

    if (event.key === "ArrowRight") {
      event.preventDefault();
      setBoundedProgress(progress + 0.12);
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setBoundedProgress(progress - 0.12);
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (isCanvasEditing || (event.pointerType === "mouse" && event.button !== 0)) {
      return;
    }

    if (dragStateRef.current) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    didDragRef.current = false;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startProgress: progress,
      startX: event.clientX,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    const delta = event.clientX - dragState.startX;
    if (Math.abs(delta) > 4) {
      didDragRef.current = true;
    }

    setBoundedProgress(dragState.startProgress + delta / accordionTravel);
  }

  function handlePointerUp(event: PointerEvent<HTMLElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const nextProgress =
      dragState.startProgress + (event.clientX - dragState.startX) / accordionTravel;
    dragStateRef.current = null;
    setBoundedProgress(nextProgress > 0.52 ? openProgress : closedProgress);
  }

  function handleMouseDown(event: MouseEvent<HTMLElement>) {
    if (isCanvasEditing || event.button !== 0 || dragStateRef.current) {
      return;
    }

    didDragRef.current = false;
    dragStateRef.current = {
      pointerId: -1,
      startProgress: progress,
      startX: event.clientX,
    };
  }

  function handleMouseMove(event: MouseEvent<HTMLElement>) {
    const dragState = dragStateRef.current;

    if (!dragState) {
      return;
    }

    const delta = event.clientX - dragState.startX;
    if (Math.abs(delta) > 4) {
      didDragRef.current = true;
    }

    setBoundedProgress(dragState.startProgress + delta / accordionTravel);
  }

  function handleMouseUp(event: MouseEvent<HTMLElement>) {
    const dragState = dragStateRef.current;

    if (!dragState) {
      return;
    }

    const nextProgress =
      dragState.startProgress + (event.clientX - dragState.startX) / accordionTravel;
    dragStateRef.current = null;
    setBoundedProgress(nextProgress > 0.52 ? openProgress : closedProgress);
  }

  return (
    <MechanismCanvasFrame
      aria-label={`${fieldText(page.title) || "风琴展开页"}，横向拉开纸带查看五段连续记忆`}
      className={cn(
        "select-none outline-none",
        mechanismMaterialClassName(materialPreset.id),
        isCanvasEditing ? "cursor-default" : "cursor-grab active:cursor-grabbing"
      )}
      data-accordion-material={materialPreset.id}
      role={isCanvasEditing ? "img" : "application"}
      data-accordion-structure="dom-svg"
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : handleStageClick}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
      onMouseDown={isCanvasEditing ? undefined : handleMouseDown}
      onMouseLeave={isCanvasEditing ? undefined : handleMouseUp}
      onMouseMove={isCanvasEditing ? undefined : handleMouseMove}
      onMouseUp={isCanvasEditing ? undefined : handleMouseUp}
      onPointerCancel={isCanvasEditing ? undefined : handlePointerUp}
      onPointerDown={isCanvasEditing ? undefined : handlePointerDown}
      onPointerMove={isCanvasEditing ? undefined : handlePointerMove}
      onPointerUp={isCanvasEditing ? undefined : handlePointerUp}
    >
      <MechanismStageMaterial presetId={materialPreset.id} />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] bg-[radial-gradient(circle_at_28%_18%,rgba(255,255,255,0.34),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.14),rgba(94,62,22,0.045))]"
        data-accordion-layer="structure-base"
      />
      {hasTicketDetails ? <MechanismPrintGrain /> : null}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[12]"
        data-accordion-layer="background-decor"
      >
        <div className="absolute left-[70px] top-[704px] h-px w-[574px] bg-[linear-gradient(90deg,rgba(126,93,55,0),rgba(126,93,55,0.18)_16%,rgba(126,93,55,0.14)_82%,rgba(126,93,55,0))]" />
        <div className="absolute left-[98px] top-[724px] h-px w-[218px] -rotate-[1deg] bg-[#8b6841]/10" />
        <div className="absolute right-[72px] top-[252px] h-[76px] w-[118px] rotate-[7deg] rounded-[6px] border border-[#8b6841]/10" />
      </div>

      <AccordionFoldBackStrip
        hasTicketDetails={hasTicketDetails}
        materialPresetId={materialPreset.id}
        paperEdge={paperEdge}
        progress={boundedProgress}
      />

      <div
        className="absolute inset-0 z-30"
        data-accordion-layer="folds"
        data-accordion-state={boundedProgress >= openProgress ? "open" : "closed"}
      >
        {folds.map((fold, index) => {
          const isClosingFold =
            index === accordionGeometry.fold.count - 1 &&
            Boolean(closingNoteText) &&
            !closingNoteHidden;

          return (
            <AccordionFoldPanel
              caption={
                isClosingFold
                  ? closingNoteText
                  : fold.detail
              }
              captionHidden={isClosingFold ? false : foldCaptionsHidden}
              captionStyle={isClosingFold ? closingNoteStyle : foldCaptionStyle}
              fold={fold}
              index={index}
              isClosingNoteCaption={isClosingFold}
              hasTicketDetails={hasTicketDetails}
              paperEdge={paperEdge}
              materialPresetId={materialPreset.id}
              key={fold.id}
              progress={boundedProgress}
            >
              <SurfaceAnchorSlot anchor={accordionFoldAnchor(index)} />
            </AccordionFoldPanel>
          );
        })}
      </div>

      <motion.button
        aria-label="拉开风琴页"
        animate={{
          opacity: interpolate(0.98, 0.94, boundedProgress),
          rotate: interpolate(-1.5, 0.8, boundedProgress),
          x: pullTravel,
        }}
        className="absolute z-[88] border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#b64b45]/45"
        data-accordion-layer="pull-tab"
        disabled={isCanvasEditing}
        initial={false}
        style={{
          height: pullTab.height,
          left: pullTabClosedLeft,
          top: pullTabTop,
          touchAction: "none",
          width: pullTab.width,
        }}
        type="button"
        transition={{ type: "spring", stiffness: 310, damping: 30 }}
        onMouseDown={(event) => {
          event.stopPropagation();
          handleMouseDown(event);
        }}
        onMouseMove={(event) => {
          event.stopPropagation();
          handleMouseMove(event);
        }}
        onMouseUp={(event) => {
          event.stopPropagation();
          handleMouseUp(event);
        }}
        onPointerCancel={(event) => {
          event.stopPropagation();
          handlePointerUp(event);
        }}
        onPointerDown={(event) => {
          event.stopPropagation();
          handlePointerDown(event);
        }}
        onPointerMove={(event) => {
          event.stopPropagation();
          handlePointerMove(event);
        }}
        onPointerUp={(event) => {
          event.stopPropagation();
          handlePointerUp(event);
        }}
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
      >
        <span
          aria-hidden="true"
          className="absolute left-[146px] top-0 z-10 h-[38px] w-[5px] rounded-full shadow-[0_1px_2px_rgba(91,24,16,0.18)]"
          data-accordion-layer="pull-tab-cord"
          style={{ backgroundColor: accordionPullAccent.ringColor }}
        />
        <span
          aria-hidden="true"
          className="absolute left-[135px] top-[24px] z-20 h-[28px] w-[24px] rounded-full border-[4px] bg-transparent shadow-[0_1px_1px_rgba(91,24,16,0.16)]"
          data-accordion-layer="pull-tab-ring"
          style={{ borderColor: accordionPullAccent.ringColor }}
        />
        <span
          aria-hidden="true"
          className="absolute left-[145px] top-[45px] z-30 h-[18px] w-[6px] rounded-full shadow-[0_1px_1px_rgba(91,24,16,0.2)]"
          style={{ backgroundColor: accordionPullAccent.ringColor }}
        />
        <MechanismPaperPart
          className={cn(
            "absolute left-0 top-[50px] z-20 h-[54px] w-[178px] rounded-full shadow-[0_14px_15px_rgba(92,52,29,0.16)]",
            isCanvasEditing ? "" : "cursor-grab active:cursor-grabbing"
          )}
          data-accordion-layer="pull-tab-paper"
          edge={paperEdge}
          presetId={materialPreset.id}
        >
          {hasTicketDetails ? <MechanismTicketPerforation edge="left" /> : null}
          {hasTicketDetails ? <MechanismTicketPerforation edge="right" /> : null}
          <span
            aria-hidden="true"
            className="absolute right-[27px] top-[8px] h-[5px] w-[5px] rounded-full bg-[var(--mechanism-paper-border)]"
          />
          <span className="absolute inset-0 flex items-center justify-center px-5">
            {hintHidden ? null : (
              <span
                className="block truncate text-[0.92rem] font-bold tracking-normal text-[#a83d39]"
                data-accordion-layer="pull-tab-label"
                style={{
                  fontFamily: defaultPageTextFontFamily,
                  color: accordionPullAccent.labelColor,
                }}
              >
                {hintText}
              </span>
            )}
          </span>
        </MechanismPaperPart>
        <SurfaceAnchorSlot anchor={accordionPullTabAnchorOption.anchor} />
      </motion.button>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[80]"
        initial={false}
        animate={{ opacity: titleOpacity }}
      >
        <PageSurfaceTextLayer page={page} layerName="accordion-title" nodes={titleNodes} />
      </motion.div>
    </MechanismCanvasFrame>
  );
}

function AccordionFoldBackStrip({
  hasTicketDetails,
  materialPresetId,
  paperEdge,
  progress,
}: {
  hasTicketDetails: boolean;
  materialPresetId: MechanismMaterialPresetId;
  paperEdge: MechanismPaperEdge;
  progress: number;
}) {
  const step = interpolate(
    accordionMotion.closedStep,
    accordionMotion.openStep,
    progress
  );
  const stripWidth =
    accordionGeometry.fold.width + (accordionGeometry.fold.count - 1) * step;
  const seamOpacity = interpolate(0.14, 0.34, progress);

  return (
    <motion.div
      aria-hidden="true"
      animate={{
        opacity: interpolate(0.22, 0.48, progress),
        width: stripWidth,
      }}
      className="pointer-events-none absolute z-[22]"
      data-accordion-layer="fold-back-strip"
      initial={false}
      style={{
        height: accordionGeometry.fold.height - 18,
        left: accordionGeometry.stage.left - 3,
        top: accordionGeometry.stage.top + 9,
      }}
      transition={{ type: "spring", stiffness: 295, damping: 32 }}
    >
      <MechanismPaperPart
        className="absolute inset-0 rounded-[8px] shadow-[0_10px_18px_rgba(70,50,26,0.12)]"
        data-accordion-layer="fold-back-paper"
        edge={paperEdge}
        presetId={materialPresetId}
        style={accordionBackStripPaperStyle(hasTicketDetails)}
      >
        <div
          className="absolute inset-x-[8px] top-[18px] h-px bg-[rgba(255,255,255,0.42)]"
          data-accordion-layer="fold-back-highlight"
        />
        {Array.from({ length: accordionGeometry.fold.count - 1 }, (_, index) => (
          <motion.span
            animate={{ x: (index + 1) * step - 2 }}
            className="absolute bottom-[14px] top-[14px] w-[2px] rounded-full bg-[linear-gradient(180deg,transparent,rgba(64,44,22,0.42)_20%,rgba(255,255,255,0.46)_52%,rgba(64,44,22,0.24)_82%,transparent)]"
            data-accordion-layer="fold-back-seam"
            initial={false}
            key={`fold-back-seam-${index + 1}`}
            style={{ left: 0, opacity: seamOpacity }}
            transition={{ type: "spring", stiffness: 295, damping: 32 }}
          />
        ))}
      </MechanismPaperPart>
    </motion.div>
  );
}

function AccordionFoldPanel({
  caption,
  captionHidden,
  captionStyle,
  children,
  fold,
  hasTicketDetails,
  index,
  isClosingNoteCaption,
  materialPresetId,
  paperEdge,
  progress,
}: {
  caption: string;
  captionHidden: boolean;
  captionStyle: CSSProperties;
  children?: ReactNode;
  fold: AccordionFold;
  hasTicketDetails: boolean;
  index: number;
  isClosingNoteCaption: boolean;
  materialPresetId: MechanismMaterialPresetId;
  paperEdge: MechanismPaperEdge;
  progress: number;
}) {
  const x = index * interpolate(
    accordionMotion.closedStep,
    accordionMotion.openStep,
    progress
  );
  const y = interpolate(accordionMotion.foldOffsets[index] ?? 0, 0, progress);
  const rotate = interpolate(
    accordionMotion.closedRotations[index] ?? 0,
    accordionMotion.openRotations[index] ?? 0,
    progress
  );
  const captionOpacity = captionHidden ? 0 : interpolate(0, 1, progress);

  return (
    <motion.section
      animate={{ rotate, x, y }}
      className="absolute overflow-visible"
      data-accordion-fold={fold.id}
      initial={false}
      style={{
        height: accordionGeometry.fold.height,
        left: accordionGeometry.stage.left,
        top: accordionGeometry.stage.top,
        transformOrigin: index === 0 ? "left center" : "center",
        width: accordionGeometry.fold.width,
        zIndex: 35 + index,
      }}
      transition={{ type: "spring", stiffness: 295, damping: 32 }}
    >
      <div
        aria-hidden="true"
        className={cn(
          "left-[9px] top-[328px] h-[30px] w-[98px]",
          mechanismContactShadowClassName
        )}
        data-accordion-layer="fold-contact-shadow"
        style={mechanismContactShadowVars(
          progress,
          { blur: 10, opacity: 0.1, scaleX: 0.82, y: 0 },
          { blur: 16, opacity: 0.2, scaleX: 1.06, y: 7 }
        )}
      />
      <MechanismPaperPart
        className="absolute inset-0 rounded-[7px] shadow-[0_13px_18px_rgba(70,50,26,0.16)]"
        data-accordion-layer="fold-paper"
        edge={paperEdge}
        presetId={materialPresetId}
        style={accordionFoldPaperStyle(hasTicketDetails)}
      >
        {hasTicketDetails ? <MechanismTicketPerforation edge="top" /> : null}
        {hasTicketDetails ? <MechanismTicketPerforation edge="bottom" /> : null}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_18%_8%,rgba(255,255,255,0.28),transparent_30%),linear-gradient(90deg,rgba(74,50,24,0.075),transparent_14%,transparent_84%,rgba(74,50,24,0.08)),linear-gradient(180deg,rgba(255,255,255,0.1),rgba(74,50,24,0.055))] mix-blend-multiply"
          data-accordion-layer="fold-surface"
        />
        <div
          aria-hidden="true"
          className="absolute inset-[4px] rounded-[5px] opacity-35 mix-blend-multiply"
          data-accordion-layer="fold-paper-fibers"
          style={accordionFoldFiberStyle}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-[12px] bottom-[14px] h-px bg-[rgba(70,47,24,0.08)] shadow-[0_1px_0_rgba(255,255,255,0.36)]"
          data-accordion-layer="fold-bottom-wash"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-[10px] left-[2px] w-[4px] rounded-l-[5px] bg-[linear-gradient(90deg,rgba(62,42,20,0.11),transparent)] opacity-45"
          data-accordion-layer="fold-left-edge-wear"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-[10px] right-[2px] w-[4px] rounded-r-[5px] bg-[linear-gradient(270deg,rgba(255,255,255,0.42),rgba(62,42,20,0.035),transparent)] opacity-55"
          data-accordion-layer="fold-right-edge-wear"
        />
        <MechanismCreaseLine
          className="bottom-[12px] left-[4px] top-[12px] opacity-55"
          orientation="vertical"
        />
        <MechanismCreaseLine
          className="bottom-[12px] right-[4px] top-[12px] opacity-45"
          orientation="vertical"
        />

        <div
          className="absolute left-[12px] top-[24px] h-[166px] w-[92px] overflow-hidden rounded-[5px] border border-[rgba(120,86,45,0.16)] bg-[#fffaf0] shadow-[0_8px_12px_rgba(77,55,28,0.11),inset_0_0_0_1px_rgba(255,255,255,0.7),inset_0_-10px_16px_rgba(82,54,24,0.035)]"
          data-accordion-layer="fold-image-frame"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 z-[1] bg-[radial-gradient(circle_at_20%_12%,rgba(255,255,255,0.52),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.2),rgba(80,53,24,0.035))]"
            data-accordion-layer="fold-image-paper"
          />
          {fold.imageSource ? (
            <>
              <img
                alt=""
                aria-hidden="true"
                className="absolute left-[7px] top-[7px] z-[2] h-[152px] w-[78px] rounded-[4px] object-cover sepia-[0.1] saturate-[0.92] shadow-[0_1px_0_rgba(255,255,255,0.58),0_0_0_1px_rgba(54,38,20,0.16)]"
                draggable={false}
                src={fold.imageSource}
              />
              <MechanismImageMaterialOverlay
                className="z-[3] rounded-[4px] opacity-[0.08]"
                presetId={materialPresetId}
                source={fold.imageSource}
                style={{
                  height: 152,
                  left: 7,
                  top: 7,
                  width: 78,
                }}
              />
            </>
          ) : (
            <div className="relative z-[2] grid size-full content-center gap-2 px-2 text-center">
              <span
                className="mx-auto block h-2 w-10 rounded-full"
                style={{ backgroundColor: fold.accent }}
              />
              {fold.typeLabel ? (
                <span className="text-[0.66rem] font-bold tracking-[0.12em] text-[#6d5132]">
                  {fold.typeLabel}
                </span>
              ) : null}
            </div>
          )}
          <div
            aria-hidden="true"
            className="absolute inset-[6px] z-[4] rounded-[4px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.48),inset_0_-8px_10px_rgba(44,30,16,0.035)]"
            data-accordion-layer="fold-image-pressed-edge"
          />
        </div>

        {children}

        <motion.p
          animate={{ opacity: captionOpacity }}
          className={cn(
            "absolute inset-x-[9px] bottom-[28px] z-10 m-0 text-center font-semibold tracking-normal",
            isClosingNoteCaption
              ? "line-clamp-4 text-[0.8rem] leading-[1.32] text-[#2d251d]"
              : "line-clamp-2 text-[0.76rem] leading-[1.28] text-[#4a3927]"
          )}
          initial={false}
          style={{
            fontFamily: defaultPageTextFontFamily,
            ...captionStyle,
          }}
        >
          {caption}
        </motion.p>
        {hasTicketDetails ? <MechanismPrintGrain className="opacity-60" /> : null}
      </MechanismPaperPart>
    </motion.section>
  );
}

function createAccordionTitleTextNodes(
  page: MechanismRendererProps["page"],
  {
    titleBinding,
    titleHidden,
    titleText,
  }: {
    titleBinding: PageTextBinding;
    titleHidden: boolean;
    titleText: string;
  }
): PageTextLayerNode[] {
  return [
    createPageTextNode(page, {
      binding: titleBinding,
      hidden: titleHidden,
      label: "标题",
      text: titleText,
      variant: "accordion-title",
    }),
  ];
}

const accordionFoldFiberStyle = {
  backgroundImage:
    "radial-gradient(circle, rgba(74,50,24,0.075) 0 0.55px, transparent 1px), radial-gradient(circle, rgba(255,255,255,0.36) 0 0.65px, transparent 1.1px), linear-gradient(90deg, rgba(78,54,27,0.032) 0 1px, transparent 1px 15px)",
  backgroundPosition: "0 0, 8px 12px, 0 0",
  backgroundSize: "30px 34px, 38px 42px, 100% 100%",
} satisfies CSSProperties;

function accordionFoldPaperStyle(
  hasTicketDetails: boolean
): MechanismCssProperties {
  return {
    "--mechanism-fiber-opacity": hasTicketDetails ? "0.3" : "0.24",
    "--mechanism-grain-opacity": hasTicketDetails ? "0.15" : "0.1",
    "--mechanism-image-texture-opacity": hasTicketDetails ? "0.14" : "0.08",
  };
}

function accordionBackStripPaperStyle(
  hasTicketDetails: boolean
): MechanismCssProperties {
  return {
    "--mechanism-fiber-opacity": hasTicketDetails ? "0.22" : "0.16",
    "--mechanism-grain-opacity": hasTicketDetails ? "0.1" : "0.07",
    "--mechanism-image-texture-opacity": "0.05",
  };
}

function createAccordionFolds(
  slots: Record<string, SlotValue>,
  assets: Asset[]
) {
  const collectionItems = slotAssetCollection(
    assets,
    slots,
    accordionSlots.accordionItems.id
  );
  const assetFolds: AccordionFold[] = [];

  for (const { asset, item } of collectionItems) {
    if (!asset || assetFolds.length >= accordionGeometry.fold.count) {
      continue;
    }

    assetFolds.push(
      assetToAccordionFold(
        asset,
        assetFolds.length,
        fieldText(item.fields?.[accordionCollectionFieldIds.foldCaption])
      )
    );
  }
  const emptyFolds = Array.from(
    { length: accordionGeometry.fold.count },
    (_, index): AccordionFold => ({
      accent:
        accordionAccentPalette[index % accordionAccentPalette.length] ??
        accordionDefaultAccent,
      detail: "",
      id: `empty-fold-${index + 1}`,
      imageSource: "",
      typeLabel: "",
    })
  );

  return [...assetFolds, ...emptyFolds].slice(0, accordionGeometry.fold.count);
}

function assetToAccordionFold(
  asset: Asset,
  index: number,
  foldCaption: string
): AccordionFold {
  return {
    accent:
      accordionAccentPalette[index % accordionAccentPalette.length] ??
      accordionDefaultAccent,
    detail: foldCaption || assetDescription(asset) || fieldText(asset.title),
    id: asset.id,
    imageSource: assetImageSource(asset),
    typeLabel: assetTypeLabels[asset.type] ?? "ITEM",
  };
}

function resolveFoldCaptionStyle(
  page: MechanismRendererProps["page"],
  binding: PageTextBinding
): CSSProperties {
  const style = styleForPageText(resolvePageTextStyle(page, binding));

  delete style.fontSize;
  delete style.lineHeight;
  delete style.textAlign;

  return style;
}
