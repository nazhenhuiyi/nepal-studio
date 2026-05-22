import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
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

type DragState = {
  pointerId: number;
  startProgress: number;
  startY: number;
};

const closedProgress = 0;
const openProgress = 1;
const stickOpenTop = 84;
const stickClosedTop = 472;
const stickLeft = 324;
const stickWidth = 72;
const stickHeight = 520;
const boxLeft = 86;
const boxTop = 344;
const boxWidth = 548;
const boxBackHeight = 294;
const boxFrontTop = 428;
const boxFrontHeight = 286;
const boxLidTop = 330;
const boxLidHeight = 166;
const stickClipBottom = 652;
const fortuneTextLimit = 18;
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

  const drawHintText = slotText(slots, "drawHint");
  const drawHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "drawHint",
  };
  const drawHintHidden = hasMechanismSlotDoodle(page, "drawHint");
  const fortuneText = formatFortuneText(slotText(slots, "fortuneText"));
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
      fortuneText,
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
      <FortuneBoxBack boxLift={boxLift} />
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
          <PageTextLayer
            className="z-[45]"
            layerName="fortune-draw-stick"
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

function FortuneDeskRitual({ progress }: { progress: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
      data-fortune-draw-layer="ritual-desk"
    >
      <div className="absolute left-[92px] top-[678px] h-[72px] w-[536px] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(70,41,23,0.22)_0%,rgba(70,41,23,0.08)_48%,rgba(70,41,23,0)_74%)] blur-[1px]" />
      <div className="absolute left-[112px] top-[164px] h-[118px] w-[496px] rotate-[-1.2deg] rounded-[12px] border border-[#d1ad75]/28 bg-[#fff4d6]/26 shadow-[inset_0_1px_0_rgba(255,255,255,0.42)]" />
      <div className="absolute left-[154px] top-[218px] h-[2px] w-[412px] rotate-[-1.2deg] bg-[#c55645]/24" />
      <div className="absolute left-[210px] top-[154px] h-[24px] w-[96px] rotate-[-8deg] rounded-[3px] bg-[#d9b05f]/28 shadow-[0_4px_9px_rgba(97,59,25,0.08)]" />
      <div
        className="absolute right-[118px] top-[218px] h-[40px] w-[82px] rotate-[8deg] rounded-[5px] border border-[#a8483e]/24 bg-[#fff7df]/48 shadow-[0_6px_12px_rgba(92,55,28,0.08)]"
        style={{ opacity: interpolate(0.64, 0.9, progress) }}
      >
        <span className="absolute left-[12px] top-[18px] h-[3px] w-[56px] rounded-full bg-[#b94d43]/32" />
      </div>
      <svg
        className="absolute left-[120px] top-[306px] h-[92px] w-[480px] opacity-65"
        viewBox="0 0 480 92"
      >
        <path
          d="M16 70 C86 36 142 34 202 54 C272 78 336 70 462 24"
          fill="none"
          stroke="#d9b060"
          strokeDasharray="8 14"
          strokeLinecap="round"
          strokeWidth="3"
        />
        <path
          d="M30 28 C102 50 162 48 222 24 C282 0 354 4 432 34"
          fill="none"
          opacity="0.38"
          stroke="#a94b41"
          strokeDasharray="2 12"
          strokeLinecap="round"
          strokeWidth="4"
        />
      </svg>
    </div>
  );
}

function FortuneBoxBack({ boxLift }: { boxLift: number }) {
  return (
    <motion.div
      animate={{ y: boxLift }}
      aria-hidden="true"
      className="absolute z-20 drop-shadow-[0_16px_20px_rgba(69,41,24,0.14)]"
      data-fortune-box-layer="back"
      initial={false}
      style={{
        height: boxBackHeight,
        left: boxLeft,
        top: boxTop,
        width: boxWidth,
      }}
      transition={{ type: "spring", stiffness: 300, damping: 31 }}
    >
      <svg className="size-full" viewBox="0 0 548 294">
        <defs>
          <linearGradient id="fortuneBackWood" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#f0c681" />
            <stop offset="0.52" stopColor="#c85d4f" />
            <stop offset="1" stopColor="#8f3933" />
          </linearGradient>
          <linearGradient id="fortuneBackInside" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#7e302d" />
            <stop offset="1" stopColor="#4a241f" />
          </linearGradient>
        </defs>
        <path
          d="M64 58 C86 22 134 16 186 34 C238 52 308 52 362 34 C420 14 474 20 500 58 L468 238 C462 268 430 276 388 262 C316 238 230 238 158 262 C116 276 84 268 78 238 Z"
          fill="url(#fortuneBackWood)"
          opacity="0.88"
        />
        <path
          d="M92 76 C142 42 196 58 242 70 C294 84 354 70 408 52 C438 42 468 54 482 78 L456 216 C382 186 166 186 92 216 Z"
          fill="url(#fortuneBackInside)"
          opacity="0.78"
        />
        <path
          d="M104 88 C166 112 382 112 446 88"
          fill="none"
          opacity="0.2"
          stroke="#fff2ce"
          strokeLinecap="round"
          strokeWidth="12"
        />
      </svg>
    </motion.div>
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
          className="absolute w-[18px] origin-bottom rounded-t-full border border-[#8a4b26]/18 bg-[linear-gradient(90deg,#e8c982_0%,#fff1b8_44%,#d5a65f_100%)] shadow-[0_10px_14px_rgba(70,42,22,0.13)]"
          style={{
            height: stick.height,
            left: stick.left,
            top: stick.top,
            transform: `rotate(${stick.rotate}deg)`,
          }}
        >
          <span className="absolute left-[5px] top-[24px] h-[72px] w-[3px] rounded-full bg-[#b64e41]/24" />
          <span className="absolute inset-x-[4px] top-[8px] h-[10px] rounded-full bg-[#c64f42]/32" />
        </span>
      ))}
    </motion.div>
  );
}

function FortuneMovingStick({ children }: { children?: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="absolute overflow-hidden rounded-t-[36px] border border-[#8b5629]/22 bg-[linear-gradient(90deg,#c28a4f_0%,#f3d796_20%,#fff1ba_48%,#dcab63_76%,#a85f35_100%)] shadow-[0_16px_20px_rgba(64,38,19,0.19),inset_8px_0_13px_rgba(255,245,190,0.32),inset_-8px_0_11px_rgba(102,55,24,0.14)]"
      data-fortune-draw-layer="moving-stick"
      style={{
        height: stickHeight,
        left: stickLeft,
        top: stickOpenTop,
        width: stickWidth,
      }}
    >
      <div className="absolute inset-x-[10px] top-[16px] h-[42px] rounded-t-[24px] bg-[linear-gradient(180deg,rgba(255,248,206,0.76),rgba(192,78,65,0.18))]" />
      <div className="absolute left-[13px] top-[78px] h-[342px] w-[3px] rounded-full bg-[#b34a3e]/22" />
      <div className="absolute right-[14px] top-[102px] h-[312px] w-[2px] rounded-full bg-[#7d4727]/14" />
      <div className="absolute inset-x-[8px] bottom-[32px] h-[28px] rounded-[3px] bg-[#b94e41]/18" />
      <div className="absolute inset-x-[12px] bottom-[88px] h-px bg-[#7c4827]/16" />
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
            <stop offset="0" stopColor="#e98068" />
            <stop offset="0.48" stopColor="#c94d43" />
            <stop offset="1" stopColor="#8f302f" />
          </linearGradient>
          <radialGradient id="fortuneFrontGlow" cx="50%" cy="16%" r="78%">
            <stop offset="0" stopColor="#fff1b2" stopOpacity="0.44" />
            <stop offset="0.5" stopColor="#d56a53" stopOpacity="0.22" />
            <stop offset="1" stopColor="#7d292b" stopOpacity="0.14" />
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
          d="M78 78 C148 104 400 104 470 78"
          fill="none"
          opacity="0.3"
          stroke="#ffe4a2"
          strokeLinecap="round"
          strokeWidth="9"
        />
        <path
          d="M104 128 C178 154 370 154 444 128"
          fill="none"
          opacity="0.16"
          stroke="#5e211e"
          strokeDasharray="7 13"
          strokeLinecap="round"
          strokeWidth="4"
        />
        <path
          d="M168 188 C230 206 318 206 380 188"
          fill="none"
          opacity="0.22"
          stroke="#fff2c4"
          strokeLinecap="round"
          strokeWidth="4"
        />
        <rect
          fill="#fff2c4"
          height="42"
          opacity="0.72"
          rx="8"
          width="144"
          x="202"
          y="118"
        />
        <path
          d="M228 139 H320"
          opacity="0.34"
          stroke="#8f302f"
          strokeLinecap="round"
          strokeWidth="4"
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
            <stop offset="0" stopColor="#f08b74" />
            <stop offset="0.46" stopColor="#ca5548" />
            <stop offset="1" stopColor="#913331" />
          </linearGradient>
          <linearGradient id="fortuneSlot" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#6b2926" />
            <stop offset="1" stopColor="#341a18" />
          </linearGradient>
        </defs>
        <rect fill="url(#fortuneLidRed)" height="70" rx="34" width="488" x="30" y="42" />
        <rect
          fill="rgba(255,239,174,0.32)"
          height="18"
          rx="9"
          width="426"
          x="61"
          y="54"
        />
        <rect fill="url(#fortuneSlot)" height="34" rx="17" width="352" x="98" y="88" />
        <rect fill="#f8db96" height="28" rx="6" width="78" x="235" y="18" />
        <path
          d="M248 32 H300"
          opacity="0.38"
          stroke="#b84b42"
          strokeLinecap="round"
          strokeWidth="4"
        />
        {Array.from({ length: 7 }).map((_, index) => (
          <g key={index} transform={`translate(${82 + index * 64} 86)`}>
            <circle cx="0" cy="0" fill="#7d302c" opacity="0.42" r="17" />
            <circle cx="0" cy="0" fill="#f6ddb0" r="10" />
            <path
              d="M-4 -2 C-2 4 2 4 5 -2"
              fill="none"
              opacity="0.35"
              stroke="#6f3529"
              strokeLinecap="round"
              strokeWidth="2"
            />
          </g>
        ))}
      </svg>
    </motion.div>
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
