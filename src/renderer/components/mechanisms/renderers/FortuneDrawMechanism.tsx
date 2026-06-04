import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
import { clamp, interpolate } from "@/lib/math";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "../canvas/PageTextLayer";
import {
  fieldText,
  resolvedMechanismSlots,
  slotAssetSource,
  slotText,
} from "../data/mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
  textBindingKey,
} from "../canvas/page-layout";
import { styleForPageText } from "../canvas/page-text-style";

type DragState = {
  pointerId: number;
  startProgress: number;
  startY: number;
};

type FortuneTextLayout = {
  bodyText: string;
  displayText: string;
  heading: string;
};

const closedProgress = 0;
const openProgress = 1;
const stickOpenTop = 84;
const stickClosedTop = 472;
const stickLeft = 324;
const stickWidth = 72;
const stickHeight = 520;
const boxLeft = 86;
const boxWidth = 548;
const boxFrontTop = 428;
const boxFrontHeight = 286;
const boxLidTop = 330;
const boxLidHeight = 166;
const stickClipBottom = 652;
const fortuneTextLimit = 24;
const fortuneTextColumnLimit = 9;
const fortuneTextMaxColumns = 3;
const fortuneTextMinColumnLength = 3;
const fortuneTextMaxColumnLength = 11;
const fortuneTextPrefixes = [
  "上上签",
  "上签",
  "中签",
  "下签",
  "大吉",
  "小吉",
  "吉签",
  "幸运签",
  "生日签",
  "今日签",
];
const fortuneTextBreakPunctuation = new Set([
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
const waitingStickLayouts = [
  { height: 244, left: 28, rotate: -18, top: 48 },
  { height: 282, left: 76, rotate: -11, top: 16 },
  { height: 258, left: 124, rotate: -5, top: 38 },
  { height: 292, left: 174, rotate: -1, top: 8 },
  { height: 270, left: 222, rotate: 5, top: 28 },
  { height: 286, left: 270, rotate: 10, top: 12 },
  { height: 248, left: 318, rotate: 17, top: 50 },
];

export function FortuneDrawMechanism({
  assets,
  canvasOuterClassName,
  canvasMode,
  editController,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const [progress, setProgress] = useState(closedProgress);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const isCanvasEditing = canvasMode === "edit";
  const slots = resolvedMechanismSlots(page.mechanism);

  const drawHintText = slotText(slots, "drawHint");
  const drawHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "drawHint",
  };
  const drawHintHidden = hasMechanismSlotDoodle(page, "drawHint");
  const fortuneTextLayout = formatFortuneText(slotText(slots, "fortuneText"));
  const fortuneTextBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "fortuneText",
  };
  const fortuneTextHidden = hasMechanismSlotDoodle(page, "fortuneText");
  const { allTextNodes, stageTextNodes, stickTextNodes } =
    createFortuneDrawTextNodes(page, {
      drawHintBinding,
      drawHintHidden,
      drawHintText,
      fortuneText: fortuneTextLayout.displayText,
      fortuneTextBinding,
      fortuneTextHidden,
    });

  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");

  const boundedProgress = clamp(progress, 0, 1);
  const stickOffsetY = interpolate(
    stickClosedTop - stickOpenTop,
    0,
    boundedProgress
  );
  const boxLift = interpolate(0, -8, boundedProgress);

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
      page={page}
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

      <FortuneDeskRitual progress={boundedProgress} />
      <FortuneWaitingSticks boxLift={boxLift} progress={boundedProgress} />

      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-30 overflow-hidden"
        data-fortune-draw-layer="stick-window"
        style={{ height: stickClipBottom }}
      >
        <motion.div
          animate={{ y: stickOffsetY }}
          className="absolute inset-0"
          initial={false}
          transition={{ type: "spring", stiffness: 330, damping: 33 }}
        >
          <FortuneMovingStick>
            <PageDecorationLayer
              anchor={{ type: "mechanismPart", partId: "fortune-stick" }}
              page={page}
            />
          </FortuneMovingStick>
          <FortuneStickTextLayer
            layout={fortuneTextLayout}
            nodes={stickTextNodes}
          />
        </motion.div>
      </div>

      <FortuneBoxFront boxLift={boxLift} progress={boundedProgress}>
        <PageDecorationLayer
          anchor={{ type: "mechanismPart", partId: "fortune-box-front" }}
          page={page}
        />
      </FortuneBoxFront>
      <FortuneBoxLid boxLift={boxLift} progress={boundedProgress} />

      <PageTextLayer layerName="fortune-draw" nodes={stageTextNodes} />

      <MechanismCanvasEditLayer
        editController={editController}
        page={page}
        textNodes={allTextNodes}
      />
    </MechanismCanvasFrame>
  );
}

function FortuneDeskRitual({ progress }: { progress: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
      data-fortune-draw-layer="ritual-desk"
    >
      <div className="absolute left-[118px] top-[696px] h-[68px] w-[484px] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(75,48,31,0.16)_0%,rgba(75,48,31,0.055)_52%,rgba(75,48,31,0)_76%)] blur-[1px]" />
      <div className="absolute left-[114px] top-[160px] h-[116px] w-[498px] rotate-[-1deg] rounded-[14px] border border-[#d6b985]/22 bg-[#fff8e4]/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.38)]" />
      <div className="absolute left-[164px] top-[218px] h-[2px] w-[388px] rotate-[-1deg] rounded-full bg-[#b95c52]/18" />
      <div className="absolute left-[214px] top-[154px] h-[24px] w-[94px] rotate-[-7deg] rounded-[3px] bg-[#d6b56f]/22 shadow-[0_4px_8px_rgba(97,59,25,0.06)]" />
      <div
        className="absolute right-[120px] top-[218px] h-[38px] w-[80px] rotate-[7deg] rounded-[6px] border border-[#b75d51]/18 bg-[#fff9e7]/38 shadow-[0_5px_10px_rgba(92,55,28,0.055)]"
        style={{ opacity: interpolate(0.64, 0.9, progress) }}
      >
        <span className="absolute left-[13px] top-[18px] h-[3px] w-[54px] rounded-full bg-[#b95b52]/24" />
      </div>
      <svg
        className="absolute left-[132px] top-[312px] h-[82px] w-[456px] opacity-55"
        viewBox="0 0 480 92"
      >
        <path
          d="M18 66 C88 42 144 40 202 56 C270 74 340 66 462 30"
          fill="none"
          stroke="#d9b060"
          strokeDasharray="7 15"
          strokeLinecap="round"
          strokeWidth="2.6"
        />
        <path
          d="M34 32 C104 50 164 48 222 26 C282 6 354 8 432 34"
          fill="none"
          opacity="0.3"
          stroke="#a94b41"
          strokeDasharray="2 12"
          strokeLinecap="round"
          strokeWidth="3.4"
        />
      </svg>
    </div>
  );
}

function FortuneWaitingSticks({
  boxLift,
  progress,
}: {
  boxLift: number;
  progress: number;
}) {
  return (
    <motion.div
      animate={{
        opacity: interpolate(0.98, 0.72, progress),
        y: boxLift + interpolate(0, -5, progress),
      }}
      aria-hidden="true"
      className="absolute left-[154px] top-[238px] z-[26] h-[302px] w-[412px]"
      data-fortune-draw-layer="waiting-sticks"
      initial={false}
      transition={{ type: "spring", stiffness: 300, damping: 31 }}
    >
      {waitingStickLayouts.map((stick, index) => (
        <span
          key={index}
          className="absolute w-[17px] origin-bottom rounded-t-full border border-[#8a5b31]/14 bg-[linear-gradient(90deg,#d7ad65_0%,#f9e6ad_32%,#fff4c8_52%,#d9b06b_100%)] shadow-[0_9px_13px_rgba(70,42,22,0.1)]"
          style={{
            height: stick.height,
            left: stick.left,
            top: stick.top,
            transform: `rotate(${stick.rotate}deg)`,
          }}
        >
          <span className="absolute left-[5px] top-[26px] h-[74px] w-[2px] rounded-full bg-[#9d5b3d]/18" />
          <span className="absolute inset-x-[4px] top-[8px] h-[10px] rounded-full bg-[#c36a56]/22" />
        </span>
      ))}
    </motion.div>
  );
}

function FortuneMovingStick({ children }: { children?: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="absolute overflow-hidden rounded-t-[34px] border border-[#8a5c33]/18 bg-[linear-gradient(90deg,#c59658_0%,#edd18e_20%,#fff1bd_46%,#e0b86e_75%,#b87941_100%)] shadow-[0_15px_18px_rgba(64,38,19,0.15),inset_7px_0_12px_rgba(255,246,198,0.32),inset_-7px_0_10px_rgba(102,55,24,0.12)]"
      data-fortune-draw-layer="moving-stick"
      style={{
        height: stickHeight,
        left: stickLeft,
        top: stickOpenTop,
        width: stickWidth,
      }}
    >
      <div className="absolute inset-0 bg-[repeating-linear-gradient(92deg,rgba(112,71,34,0.045)_0_1px,transparent_1px_13px)] opacity-65" />
      <div className="absolute inset-x-[10px] top-[15px] h-[44px] rounded-t-[24px] bg-[linear-gradient(180deg,rgba(255,248,206,0.74),rgba(182,96,72,0.12))]" />
      <div className="absolute left-[13px] top-[82px] h-[324px] w-[2px] rounded-full bg-[#9d5b3d]/18" />
      <div className="absolute right-[14px] top-[108px] h-[298px] w-[2px] rounded-full bg-[#7d4727]/10" />
      <div className="absolute inset-x-[9px] bottom-[34px] h-[26px] rounded-[4px] bg-[#b96a4e]/14" />
      <div className="absolute inset-x-[13px] bottom-[88px] h-px bg-[#7c4827]/12" />
      {children}
    </div>
  );
}

function FortuneBoxFront({
  boxLift,
  children,
  progress,
}: {
  boxLift: number;
  children?: ReactNode;
  progress: number;
}) {
  return (
    <motion.div
      animate={{
        scale: interpolate(1, 1.012, progress),
        y: boxLift,
      }}
      aria-hidden="true"
      className="absolute z-40 drop-shadow-[0_22px_24px_rgba(70,41,23,0.18)]"
      data-fortune-box-layer="front"
      initial={false}
      style={{
        height: boxFrontHeight,
        left: boxLeft,
        top: boxFrontTop,
        transformOrigin: "50% 72%",
        width: boxWidth,
      }}
      transition={{ type: "spring", stiffness: 300, damping: 31 }}
    >
      <svg className="size-full" viewBox="0 0 548 286">
        <defs>
          <linearGradient id="fortuneFrontLacquer" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#e27664" />
            <stop offset="0.5" stopColor="#bc514b" />
            <stop offset="1" stopColor="#913c39" />
          </linearGradient>
          <radialGradient id="fortuneFrontGlow" cx="50%" cy="16%" r="78%">
            <stop offset="0" stopColor="#fff0bd" stopOpacity="0.34" />
            <stop offset="0.52" stopColor="#d96d5c" stopOpacity="0.16" />
            <stop offset="1" stopColor="#7d292b" stopOpacity="0.1" />
          </radialGradient>
        </defs>
        <path
          d="M46 44 C96 74 452 74 502 44 L480 236 C476 268 448 278 406 260 C328 226 220 226 142 260 C100 278 72 268 68 236 Z"
          fill="url(#fortuneFrontLacquer)"
        />
        <path
          d="M46 44 C96 74 452 74 502 44 L480 236 C476 268 448 278 406 260 C328 226 220 226 142 260 C100 278 72 268 68 236 Z"
          fill="url(#fortuneFrontGlow)"
        />
        <path
          d="M78 78 C148 102 400 102 470 78"
          fill="none"
          opacity="0.22"
          stroke="#ffe4a2"
          strokeLinecap="round"
          strokeWidth="8"
        />
        <path
          d="M104 128 C178 154 370 154 444 128"
          fill="none"
          opacity="0.12"
          stroke="#5e211e"
          strokeDasharray="6 16"
          strokeLinecap="round"
          strokeWidth="3.4"
        />
        <path
          d="M168 188 C230 206 318 206 380 188"
          fill="none"
          opacity="0.18"
          stroke="#fff2c4"
          strokeLinecap="round"
          strokeWidth="3.6"
        />
      </svg>
      {children}
    </motion.div>
  );
}

function FortuneBoxLid({
  boxLift,
  progress,
}: {
  boxLift: number;
  progress: number;
}) {
  return (
    <motion.div
      animate={{
        rotate: interpolate(0, -0.7, progress),
        y: boxLift + interpolate(0, -4, progress),
      }}
      aria-hidden="true"
      className="absolute z-50 drop-shadow-[0_10px_12px_rgba(73,42,24,0.15)]"
      data-fortune-box-layer="lid"
      initial={false}
      style={{
        height: boxLidHeight,
        left: boxLeft,
        top: boxLidTop,
        transformOrigin: "50% 78%",
        width: boxWidth,
      }}
      transition={{ type: "spring", stiffness: 300, damping: 31 }}
    >
      <svg className="size-full" viewBox="0 0 548 166">
        <defs>
          <linearGradient id="fortuneLidRed" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#e88270" />
            <stop offset="0.48" stopColor="#c55b50" />
            <stop offset="1" stopColor="#963d3a" />
          </linearGradient>
        </defs>
        <path
          d="M48 112 C122 138 426 138 500 112 L486 166 H62 Z"
          fill="url(#fortuneLidRed)"
          opacity="0.92"
        />
        <rect fill="url(#fortuneLidRed)" height="70" rx="34" width="488" x="30" y="76" />
        <rect
          fill="rgba(255,239,174,0.32)"
          height="17"
          rx="8.5"
          width="422"
          x="61"
          y="88"
        />
      </svg>
    </motion.div>
  );
}

function FortuneStickTextLayer({
  layout,
  nodes,
}: {
  layout: FortuneTextLayout;
  nodes: PageTextLayerNode[];
}) {
  const node = nodes[0];

  if (!node || !layout.displayText.trim()) {
    return null;
  }

  const { placement } = node;
  const textStyle = styleForPageText(node.style);
  const layerStyle: CSSProperties = {
    height: placement.height,
    left: placement.x,
    top: placement.y,
    transform: `rotate(${placement.rotation}deg)`,
    transformOrigin: "center",
    width: placement.width,
    zIndex: 100 + placement.zIndex,
  };
  const sharedTextStyle: CSSProperties = {
    fontFamily: textStyle.fontFamily,
  };
  const bodyTextStyle: CSSProperties = {
    ...sharedTextStyle,
    color: textStyle.color,
    fontSize: textStyle.fontSize,
    fontWeight: textStyle.fontWeight,
    lineHeight: textStyle.lineHeight,
    textAlign: textStyle.textAlign,
    textOrientation: "mixed",
    writingMode: "vertical-rl",
  };
  const headingTextStyle: CSSProperties = {
    ...sharedTextStyle,
    color: textStyle.color,
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[45]"
      data-text-layer="fortune-draw-stick"
    >
      <div
        aria-label={node.label}
        className={cn(
          "absolute m-0 grid justify-items-center overflow-hidden text-center tracking-normal transition-opacity",
          node.hidden ? "opacity-0" : ""
        )}
        data-text-binding={textBindingKey(node.binding)}
        style={layerStyle}
      >
        {layout.heading ? (
          <span
            className="rounded-[5px] border border-[#9b4c3e]/24 bg-[#f5d28e]/72 px-1.5 py-[3px] text-[0.74rem] font-bold leading-none text-[#7b342d] shadow-[0_2px_5px_rgba(87,52,29,0.1)]"
            data-fortune-draw-text-part="heading"
            style={headingTextStyle}
          >
            {layout.heading}
          </span>
        ) : null}
        {layout.bodyText ? (
          <span
            className={cn(
              "mt-3 block h-[250px] max-w-full whitespace-pre-wrap text-center text-[1.02rem] font-semibold leading-[1.16] text-[#5d3229] drop-shadow-[0_1px_0_rgba(255,244,205,0.72)]",
              layout.heading ? "" : "mt-7"
            )}
            data-fortune-draw-text-part="body"
            style={bodyTextStyle}
          >
            {layout.bodyText}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function createFortuneDrawTextNodes(
  page: MechanismRendererProps["page"],
  {
    drawHintBinding,
    drawHintHidden,
    drawHintText,
    fortuneText,
    fortuneTextBinding,
    fortuneTextHidden,
  }: {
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

function formatFortuneText(text: string): FortuneTextLayout {
  const manualColumns = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (manualColumns.length > 1) {
    let remaining = fortuneTextLimit;
    const columns = manualColumns
      .slice(0, fortuneTextMaxColumns)
      .map((line) => {
        const nextColumn = sliceGraphemes(line.replace(/\s+/g, ""), remaining);
        remaining -= Array.from(nextColumn).length;
        return nextColumn;
      })
      .filter(Boolean);

    return fortuneTextLayoutFromColumns(columns);
  }

  return chunkFortuneText((manualColumns[0] ?? text).replace(/\s+/g, ""));
}

function chunkFortuneText(text: string): FortuneTextLayout {
  const compactText = sliceGraphemes(text.trim(), fortuneTextLimit);

  if (!compactText) {
    return {
      bodyText: "",
      displayText: "",
      heading: "",
    };
  }

  const prefix = fortuneTextPrefixes.find(
    (candidate) =>
      compactText.startsWith(candidate) && compactText.length > candidate.length
  );

  if (prefix) {
    const remaining = Array.from(compactText.slice(prefix.length));
    const remainingColumnCount = Math.min(
      fortuneTextMaxColumns - 1,
      Math.max(1, Math.ceil(remaining.length / fortuneTextColumnLimit))
    );

    const bodyColumns = splitBalancedFortuneColumns(
      remaining,
      remainingColumnCount
    );

    return {
      bodyText: bodyColumns.join("\n"),
      displayText: [prefix, ...bodyColumns].join("\n"),
      heading: prefix,
    };
  }

  const graphemes = Array.from(compactText);
  const columnCount = Math.min(
    fortuneTextMaxColumns,
    Math.max(1, Math.ceil(graphemes.length / fortuneTextColumnLimit))
  );
  const bodyColumns = splitBalancedFortuneColumns(graphemes, columnCount);

  return {
    bodyText: bodyColumns.join("\n"),
    displayText: bodyColumns.join("\n"),
    heading: "",
  };
}

function fortuneTextLayoutFromColumns(columns: string[]): FortuneTextLayout {
  const firstColumn = columns[0] ?? "";
  const heading = fortuneTextPrefixes.find(
    (candidate) => firstColumn === candidate || firstColumn.startsWith(candidate)
  );

  if (!heading) {
    return {
      bodyText: columns.join("\n"),
      displayText: columns.join("\n"),
      heading: "",
    };
  }

  const firstBodyColumn = firstColumn.slice(heading.length);
  const bodyColumns = [
    ...(firstBodyColumn ? [firstBodyColumn] : []),
    ...columns.slice(1),
  ];

  return {
    bodyText: bodyColumns.join("\n"),
    displayText: [heading, ...bodyColumns].filter(Boolean).join("\n"),
    heading,
  };
}

function splitBalancedFortuneColumns(graphemes: string[], columnCount: number) {
  const columns: string[] = [];
  let remaining = graphemes;
  let remainingColumns = columnCount;

  while (remainingColumns > 1 && remaining.length > 0) {
    const breakIndex = bestFortuneColumnBreakIndex(remaining, remainingColumns);

    columns.push(remaining.slice(0, breakIndex).join(""));
    remaining = remaining.slice(breakIndex);
    remainingColumns -= 1;
  }

  if (remaining.length > 0) {
    columns.push(remaining.join(""));
  }

  return columns;
}

function bestFortuneColumnBreakIndex(
  graphemes: string[],
  remainingColumns: number
) {
  const idealLength = Math.ceil(graphemes.length / remainingColumns);
  const remainingSlots = remainingColumns - 1;
  const minIndex = Math.max(
    fortuneTextMinColumnLength,
    graphemes.length - remainingSlots * fortuneTextMaxColumnLength
  );
  const maxIndex = Math.min(
    fortuneTextMaxColumnLength,
    graphemes.length - remainingSlots * fortuneTextMinColumnLength
  );
  let bestIndex = clamp(Math.min(idealLength, maxIndex), minIndex, maxIndex);
  let bestScore = Number.POSITIVE_INFINITY;

  for (let index = minIndex; index <= maxIndex; index += 1) {
    const score = fortuneColumnBreakScore(graphemes, index, idealLength);

    if (score < bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }

  return bestIndex;
}

function fortuneColumnBreakScore(
  graphemes: string[],
  breakIndex: number,
  idealLength: number
) {
  const previous = graphemes[breakIndex - 1];
  const next = graphemes[breakIndex];
  let score = Math.abs(breakIndex - idealLength) * 4;

  if (fortuneTextBreakPunctuation.has(previous)) {
    score -= 12;
  }

  if (next && fortuneTextBreakPunctuation.has(next)) {
    score += 10;
  }

  return score;
}

function sliceGraphemes(value: string, limit: number) {
  return Array.from(value).slice(0, Math.max(0, limit)).join("");
}
