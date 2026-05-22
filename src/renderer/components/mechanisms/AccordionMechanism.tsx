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
import {
  hasMechanismSlotDoodle,
  hasPageFieldDoodle,
} from "@/components/doodles/doodle-utils";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
import { cn } from "@/lib/utils";
import type { Asset, PageTextBinding, SlotValue } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  assetDescription,
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAssetGroup,
  slotAssetSource,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";
import {
  defaultPageTextFontFamily,
  styleForPageText,
} from "./page-text-style";

type DragState = {
  pointerId: number;
  startProgress: number;
  startX: number;
};

type AccordionFold = {
  accent: string;
  detail: string;
  id: string;
  imageSource: string;
  title: string;
  typeLabel: string;
};

const foldCount = 5;
const closedProgress = 0;
const openProgress = 1;
const stageLeft = 60;
const stageTop = 316;
const foldHeight = 360;
const foldWidth = 116;
const closedStep = 18;
const openStep = 119;
const closedAccordionRightEdge = stageLeft + (foldCount - 1) * closedStep + foldWidth;
const openAccordionRightEdge = stageLeft + (foldCount - 1) * openStep + foldWidth;
const accordionTravel = openAccordionRightEdge - closedAccordionRightEdge;
const foldBottom = stageTop + foldHeight;
const pullTabAnchorOffset = 170;
const pullTabClosedLeft = closedAccordionRightEdge - pullTabAnchorOffset;
const pullTabTop = foldBottom - 18;
const closedRotations = [-4.5, -2.2, 0.8, 2.4, 4.2];
const openRotations = [-1.2, 0.6, -0.4, 0.9, -0.8];
const foldOffsets = [6, -5, 3, -4, 5];
const foldAccents = ["#d65f56", "#2e79a7", "#d2a646", "#719957", "#8c6ab0"];
const emptyFolds: AccordionFold[] = Array.from({ length: foldCount }, (_, index) => ({
  accent: foldAccents[index % foldAccents.length],
  detail: "",
  id: `empty-fold-${index + 1}`,
  imageSource: "",
  title: "",
  typeLabel: "",
}));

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
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDeleteDecoration,
  onDeleteDoodle,
  onDraftPageChange,
  onEditDecoration,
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
  const slots = resolvedMechanismSlots(page.mechanism);
  const boundedProgress = isCanvasEditing ? openProgress : clamp(progress, 0, 1);
  const folds = createAccordionFolds(slots, assets);

  const foldCaptionText = slotText(slots, "foldCaptions");
  const foldCaptions = splitFoldCaptions(foldCaptionText);
  const foldCaptionBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "foldCaptions",
  };
  const foldCaptionsHidden = hasMechanismSlotDoodle(page, "foldCaptions");
  const foldCaptionStyle = resolveFoldCaptionStyle(page, foldCaptionBinding);

  const closingNoteText = slotText(slots, "closingNote");
  const closingNoteBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "closingNote",
  };
  const closingNoteHidden = hasMechanismSlotDoodle(page, "closingNote");

  const hintText = slotText(slots, "pullHint");
  const hintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "pullHint",
  };
  const hintHidden = hasMechanismSlotDoodle(page, "pullHint");
  const titleText = fieldText(page.title);
  const titleBinding: PageTextBinding = { type: "pageField", field: "title" };
  const titleHidden = hasPageFieldDoodle(page, "title");
  const { allTextNodes, titleNodes } = createAccordionTextNodes(page, {
    closingNoteBinding,
    closingNoteHidden,
    closingNoteText,
    foldCaptionBinding,
    foldCaptionsHidden,
    foldCaptionText,
    hintBinding,
    hintHidden,
    hintText,
    titleBinding,
    titleHidden,
    titleText,
  });

  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const titleOpacity = interpolate(0.9, 1, boundedProgress);
  const pullTravel = interpolate(0, accordionTravel, boundedProgress);
  const closingNoteStyle = styleForPageText(
    resolvePageTextStyle(page, closingNoteBinding)
  );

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
      page={page}
      doodles={page.doodles}
      aria-label={`${fieldText(page.title) || "风琴展开页"}，横向拉开纸带查看五段连续记忆`}
      className={cn(
        "select-none bg-[#f2e7d1] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-grab active:cursor-grabbing"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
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
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={backgroundSource}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(116,78,35,0.05))]" />
      <div className="absolute inset-x-10 top-[276px] z-10 h-[430px] rounded-[8px] bg-[#efe1c4]/36 blur-2xl" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[12]"
        data-accordion-layer="background-decor"
      >
        <div className="absolute left-[70px] top-[704px] h-px w-[574px] bg-[linear-gradient(90deg,rgba(126,93,55,0),rgba(126,93,55,0.18)_16%,rgba(126,93,55,0.14)_82%,rgba(126,93,55,0))]" />
        <div className="absolute left-[98px] top-[724px] h-px w-[218px] -rotate-[1deg] bg-[#8b6841]/10" />
        <div className="absolute right-[72px] top-[252px] h-[76px] w-[118px] rotate-[7deg] rounded-[6px] border border-[#8b6841]/10" />
      </div>

      <div className="absolute inset-0 z-30" data-accordion-layer="folds">
        {folds.map((fold, index) => {
          const isClosingFold =
            index === foldCount - 1 && Boolean(closingNoteText) && !closingNoteHidden;

          return (
            <AccordionFoldPanel
              caption={
                isClosingFold
                  ? closingNoteText
                  : foldCaptions[index] || fold.detail
              }
              captionHidden={isClosingFold ? false : foldCaptionsHidden}
              captionStyle={isClosingFold ? closingNoteStyle : foldCaptionStyle}
              fold={fold}
              index={index}
              isClosingNoteCaption={isClosingFold}
              key={fold.id}
              progress={boundedProgress}
            >
              <PageDecorationLayer
                anchor={{
                  type: "mechanismPart",
                  partId: `accordion-fold-${index}`,
                }}
                page={page}
              />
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
        className="absolute z-[88] h-[116px] w-[188px] border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#b64b45]/45"
        data-accordion-layer="pull-tab"
        disabled={isCanvasEditing}
        initial={false}
        style={{ left: pullTabClosedLeft, top: pullTabTop, touchAction: "none" }}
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
          className="absolute left-[146px] top-0 z-10 h-[38px] w-[5px] rounded-full bg-[#d82428]/82 shadow-[0_1px_2px_rgba(91,24,16,0.18)]"
          data-accordion-layer="pull-tab-cord"
        />
        <span
          aria-hidden="true"
          className="absolute left-[135px] top-[24px] z-20 h-[28px] w-[24px] rounded-full border-[4px] border-[#d82428] bg-transparent shadow-[0_1px_1px_rgba(91,24,16,0.16)]"
          data-accordion-layer="pull-tab-ring"
        />
        <span
          aria-hidden="true"
          className="absolute left-[145px] top-[45px] z-30 h-[18px] w-[6px] rounded-full bg-[#d82428] shadow-[0_1px_1px_rgba(91,24,16,0.2)]"
        />
        <span
          className={cn(
            "absolute left-0 top-[50px] z-20 flex h-[54px] w-[178px] items-center justify-center rounded-full border border-[#d8c49f]/70 bg-[#fff8e7]/90 px-5 shadow-[0_14px_15px_rgba(92,52,29,0.16)]",
            "before:absolute before:right-[27px] before:top-[8px] before:h-[5px] before:w-[5px] before:rounded-full before:bg-[#d8c49f]/70 before:content-['']",
            isCanvasEditing ? "" : "cursor-grab active:cursor-grabbing"
          )}
          data-accordion-layer="pull-tab-paper"
          style={{
            backgroundImage: backgroundSource
              ? `linear-gradient(rgba(255, 248, 231, 0.78), rgba(255, 248, 231, 0.78)), url(${backgroundSource})`
              : undefined,
            backgroundPosition: "center 62%",
            backgroundSize: "220px 294px",
          }}
        >
          {hintHidden ? null : (
            <span
              className="block truncate text-[0.92rem] font-bold tracking-normal text-[#a83d39]"
              data-accordion-layer="pull-tab-label"
              style={{
                fontFamily: defaultPageTextFontFamily,
              }}
            >
              {hintText}
            </span>
          )}
        </span>
        <PageDecorationLayer
          anchor={{ type: "mechanismPart", partId: "accordion-pull-tab" }}
          page={page}
        />
      </motion.button>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[80]"
        initial={false}
        animate={{ opacity: titleOpacity }}
      >
        <PageTextLayer layerName="accordion-title" nodes={titleNodes} />
      </motion.div>

      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={allTextNodes}
          onCommitPageChange={onCommitPageChange}
          onDeleteDecoration={onDeleteDecoration}
          onDeleteDoodle={onDeleteDoodle}
          onDraftPageChange={onDraftPageChange}
          onEditDecoration={onEditDecoration}
          onEditDoodle={onEditDoodle}
          onEditText={onEditText}
          onSelectNode={onSelectCanvasNode}
        />
      ) : null}
    </MechanismCanvasFrame>
  );
}

function AccordionFoldPanel({
  caption,
  captionHidden,
  captionStyle,
  children,
  fold,
  index,
  isClosingNoteCaption,
  progress,
}: {
  caption: string;
  captionHidden: boolean;
  captionStyle: CSSProperties;
  children?: ReactNode;
  fold: AccordionFold;
  index: number;
  isClosingNoteCaption: boolean;
  progress: number;
}) {
  const x = index * interpolate(closedStep, openStep, progress);
  const y = interpolate(foldOffsets[index], 0, progress);
  const rotate = interpolate(closedRotations[index], openRotations[index], progress);
  const shadowAlpha = interpolate(0.12, 0.2, progress);
  const captionOpacity = captionHidden ? 0 : interpolate(0, 1, progress);

  return (
    <motion.section
      animate={{ rotate, x, y }}
      className="absolute overflow-hidden rounded-[6px] border border-[#d8c49f]/80 bg-[#fff8e7]/82 shadow-sm"
      data-accordion-fold={fold.id}
      initial={false}
      style={{
        height: foldHeight,
        left: stageLeft,
        top: stageTop,
        transformOrigin: index === 0 ? "left center" : "center",
        width: foldWidth,
        zIndex: 35 + index,
        boxShadow: `0 18px 24px rgba(70, 50, 26, ${shadowAlpha})`,
      }}
      transition={{ type: "spring", stiffness: 295, damping: 32 }}
    >
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(86,61,28,0.12),transparent_13%,transparent_86%,rgba(86,61,28,0.1)),linear-gradient(180deg,rgba(255,255,255,0.48),rgba(230,211,172,0.18))]" />
      <div className="absolute inset-y-0 left-0 w-px bg-[#876b42]/18" />
      <div className="absolute inset-y-0 right-0 w-px bg-white/58" />

      <div className="absolute left-[12px] top-[24px] h-[166px] w-[92px] overflow-hidden rounded-[5px] border border-[#d8c49f]/70 bg-[#fffdf4]/82 shadow-[0_8px_14px_rgba(77,55,28,0.12)]">
        {fold.imageSource ? (
          <img
            alt=""
            aria-hidden="true"
            className="size-full object-cover sepia-[0.12] saturate-[0.92]"
            draggable={false}
            src={fold.imageSource}
          />
        ) : (
          <div className="grid size-full content-center gap-2 px-2 text-center">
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
      </div>

      {fold.title ? (
        <div className="absolute left-[13px] top-[210px] w-[90px]">
          <p className="m-0 truncate text-center text-[0.68rem] font-bold tracking-normal text-[#4b3927]">
            {fold.title}
          </p>
          <div className="mx-auto mt-2 h-px w-12 bg-[#d0ad73]/70" />
        </div>
      ) : null}

      {children}

      <motion.p
        animate={{ opacity: captionOpacity }}
        className={cn(
          "absolute inset-x-[10px] bottom-[24px] m-0 text-center font-semibold tracking-normal",
          isClosingNoteCaption
            ? "line-clamp-5 text-[0.82rem] leading-[1.42] text-[#2d251d]"
            : "line-clamp-4 text-[0.76rem] leading-[1.35] text-[#4a3927]"
        )}
        initial={false}
        style={{
          fontFamily: defaultPageTextFontFamily,
          ...captionStyle,
        }}
      >
        {caption}
      </motion.p>
    </motion.section>
  );
}

function createAccordionTextNodes(
  page: MechanismRendererProps["page"],
  {
    closingNoteBinding,
    closingNoteHidden,
    closingNoteText,
    foldCaptionBinding,
    foldCaptionsHidden,
    foldCaptionText,
    hintBinding,
    hintHidden,
    hintText,
    titleBinding,
    titleHidden,
    titleText,
  }: {
    closingNoteBinding: PageTextBinding;
    closingNoteHidden: boolean;
    closingNoteText: string;
    foldCaptionBinding: PageTextBinding;
    foldCaptionsHidden: boolean;
    foldCaptionText: string;
    hintBinding: PageTextBinding;
    hintHidden: boolean;
    hintText: string;
    titleBinding: PageTextBinding;
    titleHidden: boolean;
    titleText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  closingNoteNodes: PageTextLayerNode[];
  hintNodes: PageTextLayerNode[];
  titleNodes: PageTextLayerNode[];
} {
  const titleNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: titleBinding,
      hidden: titleHidden,
      label: "标题",
      text: titleText,
      variant: "accordion-title",
    }),
  ];
  const foldCaptionNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: foldCaptionBinding,
      hidden: foldCaptionsHidden,
      label: "每折短句",
      text: foldCaptionText,
      variant: "body",
    }),
  ];
  const closingNoteNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: closingNoteBinding,
      hidden: closingNoteHidden,
      label: "最后一折隐藏话",
      text: closingNoteText,
      variant: "accordion-closing-note",
    }),
  ];
  const hintNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: hintBinding,
      hidden: hintHidden,
      label: "展开提示",
      text: hintText,
      variant: "accordion-hint",
    }),
  ];

  return {
    allTextNodes: [
      ...titleNodes,
      ...foldCaptionNodes,
      ...closingNoteNodes,
      ...hintNodes,
    ],
    closingNoteNodes,
    hintNodes,
    titleNodes,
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

function createAccordionFolds(slots: Record<string, SlotValue>, assets: Asset[]) {
  const groupedAssets = slotAssetGroup(assets, slots, "accordionItems");
  const assetFolds = groupedAssets.slice(0, foldCount).map(assetToAccordionFold);

  return [...assetFolds, ...emptyFolds].slice(0, foldCount);
}

function assetToAccordionFold(asset: Asset, index: number): AccordionFold {
  return {
    accent: foldAccents[index % foldAccents.length],
    detail: assetDescription(asset) || fieldText(asset.title),
    id: asset.id,
    imageSource: assetImageSource(asset),
    title: fieldText(asset.title),
    typeLabel: assetTypeLabels[asset.type] ?? "ITEM",
  };
}

function splitFoldCaptions(value: string) {
  return value
    .replace(/\r\n/g, "\n")
    .split(/\n|｜|\|/)
    .map((caption) => caption.trim())
    .filter(Boolean)
    .slice(0, foldCount);
}

function resolveFoldCaptionStyle(
  page: MechanismRendererProps["page"],
  binding: PageTextBinding
): CSSProperties {
  return styleForPageText(resolvePageTextStyle(page, binding));
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function interpolate(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}
