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
import topLidParallelogramImage from "@/assets/mechanisms/gift-box-pull/top-lid-parallelogram.png";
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
const cardRevealTop = 104;
const cardRevealHeight = 430;
const cardLeft = 284;
const cardClosedTop = 530;
const cardOpenTop = 110;
const lidClosedLeft = 132;
const lidOpenLeft = 118;
const lidClosedTop = 350;
const lidOpenTop = 38;
const bowClosedTop = 250;
const bowOpenTop = 2;
const pullCardTextColumnLimit = 10;
const pullCardTextMaxColumnLength = 12;
const pullCardTextMinColumnLength = 3;
const pullCardTextLimit = 30;
const pullCardTextMaxColumns = 3;
const pullCardTextBreakPunctuation = new Set([
  "，",
  "。",
  "、",
  "；",
  "：",
  "！",
  "？",
  ",",
  ".",
  ";",
  ":",
  "!",
  "?",
]);

export function PullTabMechanism({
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
  const explicitCardText = slotText(slots, "pullCardText");
  const hasExplicitCardText = Boolean(explicitCardText);
  const cardText = formatPullCardText(
    explicitCardText || fieldText(page.hiddenNote)
  );
  const cardTextBinding: PageTextBinding = hasExplicitCardText
    ? {
        type: "mechanismSlot",
        slotId: "pullCardText",
      }
    : {
        type: "pageField",
        field: "hiddenNote",
      };
  const cardTextHidden = hasExplicitCardText
    ? hasMechanismSlotDoodle(page, "pullCardText")
    : hasPageFieldDoodle(page, "hiddenNote");
  const { allTextNodes, cardTextNodes, hintTextNodes } = createPullTabTextNodes(page, {
    cardText,
    cardTextBinding,
    cardTextHidden,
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
    assetImageSource(slotAsset(assets, slots, "guideStrip")) ||
    topLidParallelogramImage;
  const bowSource =
    assetImageSource(slotAsset(assets, slots, "ribbonBow")) || ribbonBowImage;

  const boundedProgress = clamp(progress, 0, 1);
  const cardOffsetY = interpolate(
    cardClosedTop - cardOpenTop,
    0,
    boundedProgress
  );
  const lidLeft = interpolate(lidClosedLeft, lidOpenLeft, boundedProgress);
  const lidTop = interpolate(lidClosedTop, lidOpenTop, boundedProgress);
  const lidRotation = interpolate(0, -8, boundedProgress);
  const bowTop = interpolate(bowClosedTop, bowOpenTop, boundedProgress);
  const bowRotation = interpolate(-2, -6, boundedProgress);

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

    setBoundedProgress(dragState.startProgress + delta / 300);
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

    const finalProgress = dragState.startProgress + (dragState.startY - event.clientY) / 300;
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
      paperPreset={paperPreset}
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

      <div
        className="pointer-events-none absolute inset-x-0 z-20 overflow-hidden"
        style={{ height: cardRevealHeight, top: cardRevealTop }}
      >
        <motion.div
          animate={{ y: cardOffsetY }}
          className="absolute left-0 h-[960px] w-[720px]"
          initial={false}
          style={{ top: -cardRevealTop }}
          transition={{ type: "spring", stiffness: 330, damping: 33 }}
        >
          <img
            alt=""
            aria-hidden="true"
            className="absolute h-auto w-[154px] drop-shadow-[0_12px_15px_rgba(56,39,18,0.18)]"
            draggable={false}
            src={cardSource}
            style={{ left: cardLeft, top: cardOpenTop }}
          />
          <PageTextLayer
            className="z-[45]"
            layerName="pull-tab-card"
            nodes={cardTextNodes}
          />
        </motion.div>
      </div>
      <motion.img
        alt=""
        aria-hidden="true"
        animate={{ left: lidLeft, rotate: lidRotation, top: lidTop }}
        className="absolute z-[35] h-auto w-[456px] drop-shadow-[0_12px_14px_rgba(56,39,18,0.15)]"
        draggable={false}
        initial={false}
        src={guideSource}
        style={{ transformOrigin: "center bottom" }}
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

      <PageTextLayer layerName="pull-tab" nodes={hintTextNodes} />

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

function createPullTabTextNodes(
  page: MechanismRendererProps["page"],
  {
    cardText,
    cardTextBinding,
    cardTextHidden,
    hintBinding,
    hintHidden,
    hintText,
  }: {
    cardText: string;
    cardTextBinding: PageTextBinding;
    cardTextHidden: boolean;
    hintBinding: PageTextBinding;
    hintHidden: boolean;
    hintText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  cardTextNodes: PageTextLayerNode[];
  hintTextNodes: PageTextLayerNode[];
} {
  const hintTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: hintBinding,
      hidden: hintHidden,
      label: "抽拉提示",
      text: hintText,
      variant: "gift-hint",
    }),
  ];
  const cardTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: cardTextBinding,
      hidden: cardTextHidden,
      label: "卡片竖排文字",
      text: cardText,
      variant: "pull-card-vertical",
    }),
  ];

  return {
    allTextNodes: [...hintTextNodes, ...cardTextNodes],
    cardTextNodes,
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

function formatPullCardText(text: string) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 1) {
    let remaining = pullCardTextLimit;

    return lines
      .slice(0, pullCardTextMaxColumns)
      .map((line) => {
        const nextLine = sliceGraphemes(line, remaining);
        remaining -= Array.from(nextLine).length;
        return nextLine;
      })
      .filter(Boolean)
      .join("\n");
  }

  return chunkPullCardText(lines[0] ?? text.trim());
}

function chunkPullCardText(text: string) {
  const graphemes = Array.from(text).slice(0, pullCardTextLimit);
  const columnCount = Math.min(
    pullCardTextMaxColumns,
    Math.max(1, Math.ceil(graphemes.length / pullCardTextColumnLimit))
  );

  return splitBalancedColumns(graphemes, columnCount).join("\n");
}

function splitBalancedColumns(graphemes: string[], columnCount: number) {
  const chunks: string[] = [];
  let remaining = graphemes;
  let remainingColumns = columnCount;

  while (remainingColumns > 1 && remaining.length > 0) {
    const breakIndex = bestColumnBreakIndex(remaining, remainingColumns);

    chunks.push(remaining.slice(0, breakIndex).join(""));
    remaining = remaining.slice(breakIndex);
    remainingColumns -= 1;
  }

  if (remaining.length > 0) {
    chunks.push(remaining.join(""));
  }

  return chunks;
}

function bestColumnBreakIndex(graphemes: string[], remainingColumns: number) {
  const idealLength = Math.ceil(graphemes.length / remainingColumns);
  const remainingSlots = remainingColumns - 1;
  const minIndex = Math.max(
    pullCardTextMinColumnLength,
    graphemes.length - remainingSlots * pullCardTextMaxColumnLength
  );
  const maxIndex = Math.min(
    pullCardTextMaxColumnLength,
    graphemes.length - remainingSlots * pullCardTextMinColumnLength
  );
  let bestIndex = clamp(Math.min(idealLength, maxIndex), minIndex, maxIndex);
  let bestScore = Number.POSITIVE_INFINITY;

  for (let index = minIndex; index <= maxIndex; index += 1) {
    const score = columnBreakScore(graphemes, index, idealLength);

    if (score < bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }

  return bestIndex;
}

function columnBreakScore(
  graphemes: string[],
  breakIndex: number,
  idealLength: number
) {
  const previous = graphemes[breakIndex - 1];
  const next = graphemes[breakIndex];
  let score = Math.abs(breakIndex - idealLength) * 4;

  if (pullCardTextBreakPunctuation.has(previous)) {
    score -= 12;
  }

  if (next && pullCardTextBreakPunctuation.has(next)) {
    score += 10;
  }

  return score;
}

function sliceGraphemes(value: string, limit: number) {
  return Array.from(value).slice(0, Math.max(0, limit)).join("");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function interpolate(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}
