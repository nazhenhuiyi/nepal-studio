import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  fieldText,
  resolvedMechanismSlots,
  slotAssetSource,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

type ScratchPoint = {
  x: number;
  y: number;
};

type ScratchStroke = {
  id: number;
  points: ScratchPoint[];
};

type ScratchDragState = {
  pointerId: number;
};

const card = {
  height: 440,
  width: 552,
  x: 84,
  y: 238,
};
const scratchArea = {
  height: 190,
  width: 460,
  x: 130,
  y: 398,
};
const scratchCellSize = 24;
const revealThreshold = 0.58;
const scratchTextLimit = 54;
const prizeTextLimit = 24;
const dateTextLimit = 18;
const scratchStrokeWidth = 44;

export function ScratchCardMechanism({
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
  const [strokes, setStrokes] = useState<ScratchStroke[]>([]);
  const [scratchCellCount, setScratchCellCount] = useState(0);
  const [isAutoRevealed, setIsAutoRevealed] = useState(false);
  const dragStateRef = useRef<ScratchDragState | null>(null);
  const scratchedCellsRef = useRef<Set<string>>(new Set());
  const nextStrokeIdRef = useRef(1);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = resolvedMechanismSlots(page.mechanism);
  const maskId = useMemo(
    () => `scratch-mask-${page.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`,
    [page.id]
  );

  const scratchTitleText = formatShortText(slotText(slots, "scratchTitle"), 28);
  const scratchTitleBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "scratchTitle",
  };
  const scratchHintText = formatShortText(slotText(slots, "scratchHint"), 32);
  const scratchHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "scratchHint",
  };
  const hiddenText = formatShortText(slotText(slots, "hiddenText"), scratchTextLimit);
  const hiddenTextBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "hiddenText",
  };
  const dateLabelText = formatShortText(slotText(slots, "dateLabel"), dateTextLimit);
  const dateLabelBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "dateLabel",
  };
  const prizeText = formatShortText(slotText(slots, "prizeText"), prizeTextLimit);
  const prizeTextBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "prizeText",
  };
  const titleHidden = hasMechanismSlotDoodle(page, "scratchTitle");
  const hintHidden = hasMechanismSlotDoodle(page, "scratchHint");
  const hiddenTextHidden = hasMechanismSlotDoodle(page, "hiddenText");
  const dateHidden = hasMechanismSlotDoodle(page, "dateLabel");
  const prizeHidden = hasMechanismSlotDoodle(page, "prizeText");
  const { allTextNodes, revealTextNodes, stageTextNodes } =
    createScratchCardTextNodes(page, {
      dateHidden,
      dateLabelBinding,
      dateLabelText,
      hiddenText,
      hiddenTextBinding,
      hiddenTextHidden,
      hintHidden,
      prizeHidden,
      prizeText,
      prizeTextBinding,
      scratchHintBinding,
      scratchHintText,
      scratchTitleBinding,
      scratchTitleText,
      titleHidden,
    });

  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const coatingSource = slotAssetSource(assets, slots, "coatingTexture");
  const totalScratchCells =
    Math.ceil(scratchArea.width / scratchCellSize) *
    Math.ceil(scratchArea.height / scratchCellSize);
  const revealProgress = isAutoRevealed
    ? 1
    : clamp(scratchCellCount / totalScratchCells, 0, 1);
  const isRevealed = isCanvasEditing || revealProgress >= revealThreshold;
  const coatingOpacity = isCanvasEditing
    ? 0.18
    : isRevealed
      ? 0.16
      : 1;

  function autoReveal() {
    setIsAutoRevealed(true);
    setScratchCellCount(totalScratchCells);
  }

  function resetScratch() {
    scratchedCellsRef.current = new Set();
    dragStateRef.current = null;
    setScratchCellCount(0);
    setIsAutoRevealed(false);
    setStrokes([]);
  }

  function addScratchPoint(point: ScratchPoint) {
    setIsAutoRevealed(false);
    setStrokes((currentStrokes) => {
      const nextStrokes = [...currentStrokes];
      const currentStroke = nextStrokes[nextStrokes.length - 1];

      if (!currentStroke) {
        return currentStrokes;
      }

      nextStrokes[nextStrokes.length - 1] = {
        ...currentStroke,
        points: [...currentStroke.points, point],
      };
      return nextStrokes;
    });
    markScratchedCells(point);
  }

  function startStroke(point: ScratchPoint) {
    setIsAutoRevealed(false);
    setStrokes((currentStrokes) => [
      ...currentStrokes,
      {
        id: nextStrokeIdRef.current++,
        points: [point],
      },
    ]);
    markScratchedCells(point);
  }

  function markScratchedCells(point: ScratchPoint) {
    if (!pointInScratchArea(point)) {
      return;
    }

    const cells = scratchedCellsRef.current;
    const cellX = Math.floor((point.x - scratchArea.x) / scratchCellSize);
    const cellY = Math.floor((point.y - scratchArea.y) / scratchCellSize);
    const maxCellX = Math.ceil(scratchArea.width / scratchCellSize) - 1;
    const maxCellY = Math.ceil(scratchArea.height / scratchCellSize) - 1;

    for (let y = cellY - 1; y <= cellY + 1; y += 1) {
      for (let x = cellX - 1; x <= cellX + 1; x += 1) {
        if (x >= 0 && x <= maxCellX && y >= 0 && y <= maxCellY) {
          cells.add(`${x}:${y}`);
        }
      }
    }

    setScratchCellCount(cells.size);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStateRef.current = { pointerId: event.pointerId };
    startStroke(pointFromEvent(event, event.currentTarget));
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    addScratchPoint(pointFromEvent(event, event.currentTarget));
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragStateRef.current = null;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (isRevealed) {
        resetScratch();
        return;
      }

      autoReveal();
    }
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "刮刮卡"}，拖动刮开银色涂层`}
      className={cn(
        "select-none bg-[#f6eddd] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-grab active:cursor-grabbing"
      )}
      doodles={page.doodles}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      style={{ touchAction: isCanvasEditing ? "auto" : "none" }}
      tabIndex={isCanvasEditing ? -1 : 0}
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
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_26%,rgba(255,255,255,0.42),transparent_42%),linear-gradient(180deg,rgba(111,74,42,0.04),rgba(66,39,24,0.06))]" />

      <svg
        aria-hidden="true"
        className="absolute inset-0 z-20 size-full"
        data-scratch-card="ticket"
        viewBox="0 0 720 960"
      >
        <defs>
          <filter id="scratchPaperShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow
              dx="0"
              dy="18"
              floodColor="#5f4325"
              floodOpacity="0.18"
              stdDeviation="11"
            />
          </filter>
          <mask id={maskId}>
            <rect height="960" width="720" fill="white" />
            {strokes.map((stroke) =>
              stroke.points.length > 1 ? (
                <path
                  key={stroke.id}
                  d={pathFromPoints(stroke.points)}
                  fill="none"
                  stroke="black"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={scratchStrokeWidth}
                />
              ) : (
                <circle
                  key={stroke.id}
                  cx={stroke.points[0]?.x ?? 0}
                  cy={stroke.points[0]?.y ?? 0}
                  fill="black"
                  r={scratchStrokeWidth / 2}
                />
              )
            )}
            {isAutoRevealed || isCanvasEditing ? (
              <rect
                fill="black"
                height={scratchArea.height}
                rx="30"
                width={scratchArea.width}
                x={scratchArea.x}
                y={scratchArea.y}
              />
            ) : null}
          </mask>
        </defs>

        <g filter="url(#scratchPaperShadow)">
          <path
            d={ticketPath(card.x, card.y, card.width, card.height)}
            fill="#fff5df"
            stroke="#b75745"
            strokeDasharray="8 8"
            strokeOpacity="0.55"
            strokeWidth="3"
          />
          <path
            d={ticketPath(card.x + 14, card.y + 14, card.width - 28, card.height - 28)}
            fill="none"
            stroke="#e2b873"
            strokeOpacity="0.7"
            strokeWidth="2"
          />
          <line
            stroke="#deb87a"
            strokeDasharray="6 7"
            strokeLinecap="round"
            strokeOpacity="0.7"
            strokeWidth="2"
            x1={card.x + 34}
            x2={card.x + card.width - 34}
            y1={card.y + 132}
            y2={card.y + 132}
          />
          <rect
            fill="#fff9eb"
            height={scratchArea.height}
            rx="30"
            stroke="#d6a65f"
            strokeOpacity="0.42"
            strokeWidth="2"
            width={scratchArea.width}
            x={scratchArea.x}
            y={scratchArea.y}
          />
        </g>
      </svg>

      <PageTextLayer layerName="scratch-card" nodes={stageTextNodes} />

      <div className="pointer-events-none absolute inset-0 z-30">
        <PageTextLayer
          className="z-[35]"
          layerName="scratch-card-reveal"
          nodes={revealTextNodes}
        />
      </div>

      <motion.svg
        aria-hidden="true"
        animate={{ opacity: coatingOpacity }}
        className="pointer-events-none absolute inset-0 z-50 size-full"
        data-scratch-layer="coating"
        initial={false}
        transition={{ duration: isRevealed ? 0.72 : 0.18, ease: "easeOut" }}
        viewBox="0 0 720 960"
      >
        <image
          height={scratchArea.height}
          href={coatingSource}
          mask={`url(#${maskId})`}
          preserveAspectRatio="xMidYMid slice"
          width={scratchArea.width}
          x={scratchArea.x}
          y={scratchArea.y}
        />
        <rect
          fill="none"
          height={scratchArea.height}
          rx="30"
          stroke="#fff8dc"
          strokeOpacity="0.34"
          strokeWidth="4"
          width={scratchArea.width}
          x={scratchArea.x}
          y={scratchArea.y}
        />
      </motion.svg>

      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[60] size-full"
        data-scratch-layer="coin-cue"
        viewBox="0 0 720 960"
      >
        <g transform="translate(592 720) rotate(-18)">
          <circle cx="0" cy="0" fill="#d7a54f" r="38" />
          <circle cx="0" cy="0" fill="none" r="29" stroke="#fff0b8" strokeWidth="4" />
          <path
            d="M-10 -16h20M-15 -3h30M-10 10h20"
            stroke="#8a5526"
            strokeLinecap="round"
            strokeWidth="5"
          />
        </g>
      </svg>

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

function createScratchCardTextNodes(
  page: MechanismRendererProps["page"],
  {
    dateHidden,
    dateLabelBinding,
    dateLabelText,
    hiddenText,
    hiddenTextBinding,
    hiddenTextHidden,
    hintHidden,
    prizeHidden,
    prizeText,
    prizeTextBinding,
    scratchHintBinding,
    scratchHintText,
    scratchTitleBinding,
    scratchTitleText,
    titleHidden,
  }: {
    dateHidden: boolean;
    dateLabelBinding: PageTextBinding;
    dateLabelText: string;
    hiddenText: string;
    hiddenTextBinding: PageTextBinding;
    hiddenTextHidden: boolean;
    hintHidden: boolean;
    prizeHidden: boolean;
    prizeText: string;
    prizeTextBinding: PageTextBinding;
    scratchHintBinding: PageTextBinding;
    scratchHintText: string;
    scratchTitleBinding: PageTextBinding;
    scratchTitleText: string;
    titleHidden: boolean;
  }
): {
  allTextNodes: PageTextLayerNode[];
  revealTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
} {
  const stageTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: scratchTitleBinding,
      hidden: titleHidden,
      label: "刮卡标题",
      text: scratchTitleText,
      variant: "scratch-title",
    }),
    createTextNode(page, {
      binding: scratchHintBinding,
      hidden: hintHidden,
      label: "刮开提示",
      text: scratchHintText,
      variant: "scratch-hint",
    }),
  ];
  const revealTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: hiddenTextBinding,
      hidden: hiddenTextHidden,
      label: "隐藏短句",
      text: hiddenText,
      variant: "scratch-hidden-text",
    }),
    createTextNode(page, {
      binding: dateLabelBinding,
      hidden: dateHidden,
      label: "日期标签",
      text: dateLabelText,
      variant: "scratch-date",
    }),
    createTextNode(page, {
      binding: prizeTextBinding,
      hidden: prizeHidden,
      label: "奖品文案",
      text: prizeText,
      variant: "scratch-prize",
    }),
  ];

  return {
    allTextNodes: [...stageTextNodes, ...revealTextNodes],
    revealTextNodes,
    stageTextNodes,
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

function pointFromEvent(
  event: PointerEvent<HTMLDivElement>,
  element: HTMLDivElement
): ScratchPoint {
  const rect = element.getBoundingClientRect();
  const scaleX = 720 / rect.width;
  const scaleY = 960 / rect.height;

  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

function pointInScratchArea(point: ScratchPoint) {
  return (
    point.x >= scratchArea.x &&
    point.x <= scratchArea.x + scratchArea.width &&
    point.y >= scratchArea.y &&
    point.y <= scratchArea.y + scratchArea.height
  );
}

function pathFromPoints(points: ScratchPoint[]) {
  if (points.length === 0) {
    return "";
  }

  return points
    .map((point, index) =>
      index === 0 ? `M ${point.x} ${point.y}` : `L ${point.x} ${point.y}`
    )
    .join(" ");
}

function ticketPath(x: number, y: number, width: number, height: number) {
  const radius = 28;
  const notchRadius = 18;
  const right = x + width;
  const bottom = y + height;
  const midY = y + height / 2;

  return [
    `M ${x + radius} ${y}`,
    `H ${right - radius}`,
    `Q ${right} ${y} ${right} ${y + radius}`,
    `V ${midY - notchRadius}`,
    `A ${notchRadius} ${notchRadius} 0 0 0 ${right} ${midY + notchRadius}`,
    `V ${bottom - radius}`,
    `Q ${right} ${bottom} ${right - radius} ${bottom}`,
    `H ${x + radius}`,
    `Q ${x} ${bottom} ${x} ${bottom - radius}`,
    `V ${midY + notchRadius}`,
    `A ${notchRadius} ${notchRadius} 0 0 0 ${x} ${midY - notchRadius}`,
    `V ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    "Z",
  ].join(" ");
}

function formatShortText(text: string, limit: number) {
  return Array.from(text.replace(/\s+/g, " ").trim()).slice(0, limit).join("");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
