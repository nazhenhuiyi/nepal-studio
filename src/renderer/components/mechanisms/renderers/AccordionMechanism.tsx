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
import { clamp, interpolate } from "@/lib/math";
import { cn } from "@/lib/utils";
import type { Asset, PageTextBinding, SlotValue } from "@shared/types";
import {
  getAccordionSkinConfig,
  type AccordionSkinConfig,
} from "../presets/accordion-skins";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "../canvas/PageTextLayer";
import {
  assetDescription,
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAssetGroup,
  slotAssetSource,
  slotText,
} from "../data/mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "../canvas/page-layout";
import {
  defaultPageTextFontFamily,
  styleForPageText,
} from "../canvas/page-text-style";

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
  canvasOuterClassName,
  canvasMode,
  editController,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const skinConfig = getAccordionSkinConfig(page.mechanism.skin.id);
  const closedProgress = skinConfig.motion.closedProgress;
  const openProgress = skinConfig.motion.openProgress;
  const closedAccordionRightEdge =
    skinConfig.stage.left +
    (skinConfig.fold.count - 1) * skinConfig.motion.closedStep +
    skinConfig.fold.width;
  const openAccordionRightEdge =
    skinConfig.stage.left +
    (skinConfig.fold.count - 1) * skinConfig.motion.openStep +
    skinConfig.fold.width;
  const accordionTravel = openAccordionRightEdge - closedAccordionRightEdge;
  const foldBottom = skinConfig.stage.top + skinConfig.fold.height;
  const pullTabClosedLeft =
    closedAccordionRightEdge - skinConfig.pullTab.anchorOffset;
  const pullTabTop = foldBottom + skinConfig.pullTab.topOffsetFromFoldBottom;
  const [progress, setProgress] = useState(closedProgress);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const isCanvasEditing = canvasMode === "edit";
  const slots = resolvedMechanismSlots(page.mechanism);
  const boundedProgress = isCanvasEditing ? openProgress : clamp(progress, 0, 1);
  const folds = createAccordionFolds(slots, assets, skinConfig);

  const foldCaptionText = slotText(slots, "foldCaptions");
  const foldCaptions = splitFoldCaptions(foldCaptionText, skinConfig.fold.count);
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
      aria-label={`${fieldText(page.title) || "风琴展开页"}，横向拉开纸带查看五段连续记忆`}
      className={cn(
        "select-none outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-grab active:cursor-grabbing"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      style={{ backgroundColor: skinConfig.canvasBackground }}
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
      <div className={skinConfig.classNames.backgroundOverlay} />
      <div className={skinConfig.classNames.backgroundGlow} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[12]"
        data-accordion-layer="background-decor"
      >
        <div className={skinConfig.classNames.backgroundDecorLine} />
        <div className="absolute left-[98px] top-[724px] h-px w-[218px] -rotate-[1deg] bg-[#8b6841]/10" />
        <div className={skinConfig.classNames.backgroundDecorFrame} />
      </div>

      <div className="absolute inset-0 z-30" data-accordion-layer="folds">
        {folds.map((fold, index) => {
          const isClosingFold =
            index === skinConfig.fold.count - 1 &&
            Boolean(closingNoteText) &&
            !closingNoteHidden;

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
              skinConfig={skinConfig}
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
        className="absolute z-[88] border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#b64b45]/45"
        data-accordion-layer="pull-tab"
        disabled={isCanvasEditing}
        initial={false}
        style={{
          height: skinConfig.pullTab.height,
          left: pullTabClosedLeft,
          top: pullTabTop,
          touchAction: "none",
          width: skinConfig.pullTab.width,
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
          style={{ backgroundColor: skinConfig.pullTab.ringColor }}
        />
        <span
          aria-hidden="true"
          className="absolute left-[135px] top-[24px] z-20 h-[28px] w-[24px] rounded-full border-[4px] bg-transparent shadow-[0_1px_1px_rgba(91,24,16,0.16)]"
          data-accordion-layer="pull-tab-ring"
          style={{ borderColor: skinConfig.pullTab.ringColor }}
        />
        <span
          aria-hidden="true"
          className="absolute left-[145px] top-[45px] z-30 h-[18px] w-[6px] rounded-full shadow-[0_1px_1px_rgba(91,24,16,0.2)]"
          style={{ backgroundColor: skinConfig.pullTab.ringColor }}
        />
        <span
          className={cn(
            skinConfig.classNames.pullTabPaper,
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
                color: skinConfig.pullTab.labelColor,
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

      <MechanismCanvasEditLayer
        editController={editController}
        page={page}
        textNodes={allTextNodes}
      />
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
  skinConfig,
}: {
  caption: string;
  captionHidden: boolean;
  captionStyle: CSSProperties;
  children?: ReactNode;
  fold: AccordionFold;
  index: number;
  isClosingNoteCaption: boolean;
  progress: number;
  skinConfig: AccordionSkinConfig;
}) {
  const x = index * interpolate(
    skinConfig.motion.closedStep,
    skinConfig.motion.openStep,
    progress
  );
  const y = interpolate(skinConfig.motion.foldOffsets[index] ?? 0, 0, progress);
  const rotate = interpolate(
    skinConfig.motion.closedRotations[index] ?? 0,
    skinConfig.motion.openRotations[index] ?? 0,
    progress
  );
  const shadowAlpha = interpolate(0.12, 0.2, progress);
  const captionOpacity = captionHidden ? 0 : interpolate(0, 1, progress);

  return (
    <motion.section
      animate={{ rotate, x, y }}
      className={skinConfig.classNames.foldBase}
      data-accordion-fold={fold.id}
      initial={false}
      style={{
        height: skinConfig.fold.height,
        left: skinConfig.stage.left,
        top: skinConfig.stage.top,
        transformOrigin: index === 0 ? "left center" : "center",
        width: skinConfig.fold.width,
        zIndex: 35 + index,
        boxShadow: `0 18px 24px rgba(70, 50, 26, ${shadowAlpha})`,
      }}
      transition={{ type: "spring", stiffness: 295, damping: 32 }}
    >
      <div className={skinConfig.classNames.foldSurface} />
      <div className="absolute inset-y-0 left-0 w-px bg-[#876b42]/18" />
      <div className="absolute inset-y-0 right-0 w-px bg-white/58" />

      <div className={skinConfig.classNames.foldImageFrame}>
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
          <p className={skinConfig.classNames.foldTitle}>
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

function createAccordionFolds(
  slots: Record<string, SlotValue>,
  assets: Asset[],
  skinConfig: AccordionSkinConfig
) {
  const groupedAssets = slotAssetGroup(assets, slots, "accordionItems");
  const assetFolds = groupedAssets
    .slice(0, skinConfig.fold.count)
    .map((asset, index) => assetToAccordionFold(asset, index, skinConfig));
  const emptyFolds = Array.from(
    { length: skinConfig.fold.count },
    (_, index): AccordionFold => ({
      accent: skinConfig.accents[index % skinConfig.accents.length],
      detail: "",
      id: `empty-fold-${index + 1}`,
      imageSource: "",
      title: "",
      typeLabel: "",
    })
  );

  return [...assetFolds, ...emptyFolds].slice(0, skinConfig.fold.count);
}

function assetToAccordionFold(
  asset: Asset,
  index: number,
  skinConfig: AccordionSkinConfig
): AccordionFold {
  return {
    accent: skinConfig.accents[index % skinConfig.accents.length],
    detail: assetDescription(asset) || fieldText(asset.title),
    id: asset.id,
    imageSource: assetImageSource(asset),
    title: fieldText(asset.title),
    typeLabel: assetTypeLabels[asset.type] ?? "ITEM",
  };
}

function splitFoldCaptions(value: string, limit: number) {
  return value
    .replace(/\r\n/g, "\n")
    .split(/\n|｜|\|/)
    .map((caption) => caption.trim())
    .filter(Boolean)
    .slice(0, limit);
}

function resolveFoldCaptionStyle(
  page: MechanismRendererProps["page"],
  binding: PageTextBinding
): CSSProperties {
  return styleForPageText(resolvePageTextStyle(page, binding));
}
