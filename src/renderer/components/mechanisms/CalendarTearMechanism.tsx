import {
  useEffect,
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
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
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
  startX: number;
  startY: number;
};

const closedProgress = 0;
const openProgress = 1;
const animationDurationMs = 1200;
const dragTriggerDistance = 6;
const fallingScrapLayouts = [
  { left: 170, rotate: -9, top: 650, x: -26, y: 96 },
  { left: 244, rotate: 7, top: 666, x: -8, y: 132 },
  { left: 344, rotate: -4, top: 658, x: 12, y: 112 },
  { left: 438, rotate: 11, top: 670, x: 32, y: 142 },
  { left: 516, rotate: -7, top: 648, x: 46, y: 104 },
];

export function CalendarTearMechanism({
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
  const animationFrameRef = useRef<number | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const progressRef = useRef(progress);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = resolvedMechanismSlots(page.mechanism);

  const dateLabelText = slotText(slots, "dateLabel");
  const revealText = slotText(slots, "revealText");
  const tearHintText = slotText(slots, "tearHint");
  const revealPhotoSource = assetImageSource(slotAsset(assets, slots, "revealPhoto"));
  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const calendarPaperSource = slotAssetSource(assets, slots, "calendarPaper");
  const bindingStripSource = slotAssetSource(assets, slots, "bindingStrip");
  const textNodeContext = createCalendarTearTextNodes(page, {
    dateLabelText,
    revealText,
    tearHintText,
  });

  const boundedProgress = isCanvasEditing
    ? openProgress
    : clamp(progress, closedProgress, openProgress);
  const cornerProgress = easeOut(clamp(boundedProgress / 0.2, 0, 1));
  const tearProgress = easeInOut(clamp((boundedProgress - 0.1) / 0.52, 0, 1));
  const fallProgress = easeIn(clamp((boundedProgress - 0.58) / 0.42, 0, 1));
  const revealProgress = smoothStep(0.16, 0.58, boundedProgress);
  const pageArc = Math.sin(tearProgress * Math.PI);
  const pageX =
    interpolate(0, 32, tearProgress) + interpolate(0, 174, fallProgress);
  const pageY =
    interpolate(0, 58, tearProgress) +
    interpolate(0, 388, fallProgress) -
    pageArc * 22;
  const pageRotate =
    interpolate(0, -4, cornerProgress) +
    interpolate(0, 28, fallProgress) +
    pageArc * 4;
  const pageScale = interpolate(1, 0.86, fallProgress);

  useEffect(() => {
    return () => {
      cancelProgressAnimation();
    };
  }, []);

  function setStoredProgress(nextProgress: number) {
    const boundedNextProgress = clamp(nextProgress, closedProgress, openProgress);
    progressRef.current = boundedNextProgress;
    setProgress(boundedNextProgress);
  }

  function cancelProgressAnimation() {
    if (animationFrameRef.current === null) {
      return;
    }

    cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
  }

  function animateTo(targetProgress: number) {
    if (isCanvasEditing) {
      return;
    }

    cancelProgressAnimation();
    const sourceProgress = progressRef.current;
    const startTime = performance.now();
    const distance = Math.abs(targetProgress - sourceProgress);
    const duration = Math.max(420, animationDurationMs * distance);

    function tick(now: number) {
      const timeProgress = clamp((now - startTime) / duration, 0, 1);
      const easedProgress = easeInOut(timeProgress);
      setStoredProgress(
        interpolate(sourceProgress, targetProgress, easedProgress)
      );

      if (timeProgress < 1) {
        animationFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      animationFrameRef.current = null;
      setStoredProgress(targetProgress);
    }

    animationFrameRef.current = requestAnimationFrame(tick);
  }

  function playOpen() {
    if (isCanvasEditing) {
      return;
    }

    if (progressRef.current > 0.98) {
      setStoredProgress(closedProgress);
    }

    animateTo(openProgress);
  }

  function handleStageClick() {
    if (isCanvasEditing || didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    playOpen();
  }

  function handleStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (isCanvasEditing || event.button !== 0) {
      return;
    }

    cancelProgressAnimation();
    dragStateRef.current = {
      pointerId: event.pointerId,
      startProgress: progressRef.current > 0.98 ? closedProgress : progressRef.current,
      startX: event.clientX,
      startY: event.clientY,
    };
    didDragRef.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    const distance = distanceFromStart(dragState, event);

    if (distance <= dragTriggerDistance) {
      return;
    }

    didDragRef.current = true;
    const dragProgress =
      (event.clientX - dragState.startX + (event.clientY - dragState.startY) * 0.72) /
      190;
    setStoredProgress(dragState.startProgress + dragProgress);
  }

  function handleStagePointerUp(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragStateRef.current = null;

    if (!didDragRef.current) {
      return;
    }

    animateTo(progressRef.current > 0.28 ? openProgress : closedProgress);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      playOpen();
    }
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "日历撕页"}，点击或拖动撕下日期查看隐藏内容`}
      className={cn(
        "select-none bg-[#efe1c5] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-grab active:cursor-grabbing"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      style={{ touchAction: "none" }}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : handleStageClick}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
      onPointerDown={isCanvasEditing ? undefined : handleStagePointerDown}
      onPointerMove={isCanvasEditing ? undefined : handleStagePointerMove}
      onPointerUp={isCanvasEditing ? undefined : handleStagePointerUp}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={backgroundSource}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(255,255,255,0.34),transparent_42%),linear-gradient(180deg,rgba(255,255,255,0.14),rgba(99,66,39,0.04))]" />
      <CalendarWallRitualLayer progress={boundedProgress} />

      <motion.div
        animate={{
          opacity: interpolate(0.18, 1, revealProgress),
          scale: interpolate(0.98, 1, revealProgress),
          y: interpolate(18, 0, revealProgress),
        }}
        className="absolute left-[108px] top-[222px] z-20 h-[470px] w-[504px] rotate-[-0.8deg] overflow-hidden rounded-[8px] border border-[#d2b482]/55 bg-[#fff5d7] shadow-[0_18px_30px_rgba(75,50,26,0.13),inset_0_0_0_7px_rgba(255,255,255,0.28)]"
        data-calendar-tear-layer="reveal-card"
        initial={false}
        transition={{ type: "spring", stiffness: 150, damping: 21 }}
      >
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.22),rgba(219,169,104,0.08)),repeating-linear-gradient(0deg,transparent_0_34px,rgba(154,111,70,0.12)_34px_35px)]" />
        <CalendarRevealRitualDetails />
        {revealPhotoSource ? (
          <div className="absolute left-[74px] top-[50px] h-[170px] w-[356px] rotate-[1.1deg] overflow-hidden rounded-[6px] border-[8px] border-[#fffaf0] bg-[#f7e1bd] shadow-[0_10px_18px_rgba(81,52,29,0.16)]">
            <img
              alt=""
              className="size-full object-cover"
              draggable={false}
              src={revealPhotoSource}
            />
          </div>
        ) : (
          <div className="absolute left-[94px] top-[56px] h-[142px] w-[316px] rotate-[0.6deg] rounded-[6px] border border-dashed border-[#c9a16f]/45 bg-[#fff9e8]/64 shadow-inner" />
        )}
        <div className="absolute left-[72px] top-[268px] h-px w-[360px] bg-[#cda46f]/24" />
        <div className="absolute left-[72px] top-[332px] h-px w-[360px] bg-[#cda46f]/18" />
      </motion.div>

      <motion.div
        animate={{
          opacity: revealProgress,
          y: interpolate(16, 0, revealProgress),
        }}
        className="pointer-events-none absolute inset-0 z-[28]"
        data-calendar-tear-layer="reveal-text"
        initial={false}
        transition={{ type: "spring", stiffness: 170, damping: 20 }}
      >
        <PageTextLayer
          layerName="calendar-tear-reveal"
          nodes={textNodeContext.revealTextNodes}
        />
      </motion.div>

      <motion.div
        animate={{
          rotate: pageRotate,
          scale: pageScale,
          x: pageX,
          y: pageY,
        }}
        className="pointer-events-none absolute inset-0 z-40"
        data-calendar-tear-layer="tear-page"
        initial={false}
        style={{
          clipPath: tornPageClipPath(tearProgress),
          transformOrigin: "78% 78%",
        }}
        transition={{ type: "spring", stiffness: 120, damping: 18 }}
      >
        <img
          alt=""
          aria-hidden="true"
          className="absolute left-[104px] top-[176px] h-[492px] w-[512px] rounded-[7px] object-cover shadow-[0_24px_34px_rgba(71,48,27,0.16)]"
          draggable={false}
          src={calendarPaperSource}
        />
        <div className="absolute left-[128px] top-[246px] h-[340px] w-[464px] rounded-[4px] border border-[#d6b683]/30 bg-[linear-gradient(180deg,rgba(255,255,255,0.18),rgba(246,225,179,0.06))]" />
        <TearGuideSvg progress={tearProgress} />
        <CalendarFrontRitualMarks progress={boundedProgress} />
        <motion.div
          aria-hidden="true"
          animate={{
            opacity: 1 - smoothStep(0.44, 0.74, boundedProgress),
            rotate: interpolate(0, -18, cornerProgress),
            scale: interpolate(0.15, 1, cornerProgress),
          }}
          className="absolute left-[522px] top-[565px] size-[72px] origin-bottom-right overflow-hidden rounded-br-[7px]"
          initial={false}
        >
          <div className="size-full [clip-path:polygon(100%_0,100%_100%,0_100%)] bg-[linear-gradient(135deg,#e4c18a_0%,#fff4d7_58%,#d3a774_100%)] shadow-[-8px_-8px_12px_rgba(78,51,28,0.1)]" />
        </motion.div>
        <PageTextLayer
          layerName="calendar-tear-date"
          nodes={textNodeContext.dateTextNodes}
        />
      </motion.div>
      <CalendarFallingScraps progress={fallProgress} />

      <img
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-[90px] top-[150px] z-50 h-[88px] w-[540px] object-contain drop-shadow-[0_10px_12px_rgba(77,52,30,0.14)]"
        draggable={false}
        src={bindingStripSource}
      />
      <div className="pointer-events-none absolute left-[114px] top-[180px] z-[52] flex w-[492px] justify-around">
        {Array.from({ length: 7 }).map((_, index) => (
          <span
            key={index}
            className="size-[15px] rounded-full border border-[#b89462]/35 bg-[#efe0bd] shadow-[inset_0_2px_2px_rgba(101,64,32,0.15)]"
          />
        ))}
      </div>

      <PageTextLayer
        layerName="calendar-tear"
        nodes={textNodeContext.stageTextNodes}
      />

      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={textNodeContext.allTextNodes}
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

function CalendarWallRitualLayer({ progress }: { progress: number }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
      data-calendar-tear-layer="ritual-wall"
    >
      <div className="absolute left-[96px] top-[142px] h-[590px] w-[528px] rounded-[14px] border border-[#b9d0d8]/20 bg-[#eff8fb]/18 shadow-[inset_0_0_0_8px_rgba(255,255,255,0.12)]" />
      <div className="absolute left-[132px] top-[136px] h-[2px] w-[456px] rotate-[-0.5deg] bg-[#b84840]/38 shadow-[0_2px_3px_rgba(92,54,34,0.08)]" />
      <span className="absolute left-[128px] top-[126px] size-[20px] rounded-full border border-[#9b6a38]/28 bg-[#e8c98e] shadow-[inset_0_2px_2px_rgba(255,255,255,0.42),0_4px_8px_rgba(80,50,28,0.12)]" />
      <span className="absolute right-[128px] top-[126px] size-[20px] rounded-full border border-[#9b6a38]/28 bg-[#e8c98e] shadow-[inset_0_2px_2px_rgba(255,255,255,0.42),0_4px_8px_rgba(80,50,28,0.12)]" />
      <div
        className="absolute left-[156px] top-[704px] h-[22px] w-[112px] rotate-[3deg] rounded-[3px] bg-[#d9b160]/30 shadow-[0_4px_8px_rgba(91,59,27,0.08)]"
        style={{ opacity: interpolate(0.45, 0.72, progress) }}
      />
      <div
        className="absolute right-[150px] top-[692px] h-[42px] w-[96px] rotate-[-5deg] rounded-[7px] border border-[#b84840]/20 bg-[#fff6da]/42 shadow-[0_6px_12px_rgba(82,50,29,0.08)]"
        style={{ opacity: interpolate(0.44, 0.76, progress) }}
      >
        <span className="absolute left-[16px] top-[20px] h-[3px] w-[62px] rounded-full bg-[#b84840]/28" />
      </div>
    </div>
  );
}

function CalendarRevealRitualDetails() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[2]"
      data-calendar-tear-layer="reveal-ritual-details"
    >
      <span className="absolute left-[40px] top-[34px] h-[72px] w-[24px] rotate-[-10deg] rounded-[4px] bg-[#d9b160]/42 shadow-[0_5px_10px_rgba(82,50,29,0.08)]" />
      <span className="absolute right-[42px] top-[38px] h-[70px] w-[24px] rotate-[9deg] rounded-[4px] bg-[#d9b160]/36 shadow-[0_5px_10px_rgba(82,50,29,0.08)]" />
      <div className="absolute right-[56px] top-[246px] size-[58px] rounded-full bg-[#b84a42]/82 shadow-[0_8px_14px_rgba(94,48,38,0.16),inset_0_2px_0_rgba(255,215,180,0.22)]">
        <span className="absolute left-[14px] top-[27px] h-[3px] w-[30px] rotate-[-9deg] rounded-full bg-[#ffdca6]/45" />
        <span className="absolute left-[17px] top-[18px] h-[22px] w-[22px] rounded-full border border-[#ffdca6]/28" />
      </div>
      <div className="absolute left-[54px] top-[226px] h-[96px] w-[72px] rotate-[-7deg]">
        <span className="absolute left-[34px] top-[18px] h-[72px] w-[3px] origin-bottom rotate-[14deg] rounded-full bg-[#7f9a68]/44" />
        <span className="absolute left-[26px] top-[8px] h-[28px] w-[16px] rotate-[-22deg] rounded-full bg-[#cf9a8c]/48" />
        <span className="absolute left-[42px] top-[12px] h-[26px] w-[16px] rotate-[18deg] rounded-full bg-[#c78f82]/44" />
        <span className="absolute left-[34px] top-[2px] h-[26px] w-[15px] rounded-full bg-[#d6a497]/44" />
      </div>
    </div>
  );
}

function CalendarFrontRitualMarks({ progress }: { progress: number }) {
  const opacity = 1 - smoothStep(0.62, 0.92, progress);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[46]"
      data-calendar-tear-layer="front-ritual-marks"
      style={{ opacity }}
    >
      <svg
        className="absolute left-[162px] top-[244px] h-[230px] w-[396px]"
        viewBox="0 0 396 230"
      >
        <path
          d="M90 92 C112 28 276 20 312 82 C354 154 248 210 146 180 C58 154 50 112 90 92 Z"
          fill="none"
          opacity="0.58"
          stroke="#b84840"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="5"
        />
        <path
          d="M102 98 C130 48 262 38 300 90 C330 132 268 178 170 168 C94 160 76 124 102 98 Z"
          fill="none"
          opacity="0.2"
          stroke="#7a3a2d"
          strokeLinecap="round"
          strokeWidth="3"
        />
        <path
          d="M70 196 C92 202 110 198 128 184"
          fill="none"
          opacity="0.36"
          stroke="#b84840"
          strokeLinecap="round"
          strokeWidth="4"
        />
        <path
          d="M280 36 L292 48 L318 22"
          fill="none"
          opacity="0.44"
          stroke="#b84840"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="5"
        />
      </svg>
      <div className="absolute left-[170px] top-[222px] h-[68px] w-[24px] rotate-[-11deg] rounded-[4px] bg-[#d8b05f]/38 shadow-[0_5px_10px_rgba(82,50,29,0.08)]" />
      <div className="absolute right-[150px] top-[226px] h-[28px] w-[82px] rotate-[8deg] rounded-[4px] bg-[#f3d99f]/34 shadow-[0_5px_10px_rgba(82,50,29,0.08)]" />
      <div className="absolute left-[508px] top-[214px] h-[64px] w-[28px] rotate-[14deg] rounded-full border-[4px] border-[#aebec2]/56 border-l-transparent" />
    </div>
  );
}

function CalendarFallingScraps({ progress }: { progress: number }) {
  const opacity = smoothStep(0.08, 0.86, progress);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[44]"
      data-calendar-tear-layer="falling-scraps"
    >
      {fallingScrapLayouts.map((scrap, index) => (
        <motion.span
          key={index}
          animate={{
            opacity,
            rotate: scrap.rotate + progress * (index % 2 === 0 ? -18 : 22),
            x: scrap.x * progress,
            y: scrap.y * progress,
          }}
          className="absolute h-[18px] w-[42px] bg-[#f3e3bd] shadow-[0_5px_8px_rgba(80,50,29,0.08)]"
          initial={false}
          style={{
            clipPath:
              "polygon(0 28%, 14% 8%, 31% 32%, 49% 12%, 65% 36%, 82% 14%, 100% 34%, 100% 100%, 0 100%)",
            left: scrap.left,
            top: scrap.top,
          }}
          transition={{ type: "spring", stiffness: 120, damping: 18 }}
        />
      ))}
    </div>
  );
}

function TearGuideSvg({ progress }: { progress: number }) {
  const opacity = 1 - smoothStep(0.32, 0.72, progress);

  return (
    <svg
      aria-hidden="true"
      className="absolute left-[110px] top-[178px] h-[486px] w-[500px]"
      viewBox="0 0 500 486"
    >
      <path
        d="M28 76 C120 65 208 72 278 62 C352 52 421 56 470 44"
        fill="none"
        opacity={0.38 * opacity}
        stroke="#b34b42"
        strokeDasharray="10 12"
        strokeLinecap="round"
        strokeWidth="3"
      />
      <path
        d="M28 78 C114 70 192 74 278 64 C354 56 420 57 470 47"
        fill="none"
        opacity={0.13 * opacity}
        stroke="#4b3024"
        strokeLinecap="round"
        strokeWidth="7"
      />
    </svg>
  );
}

function createCalendarTearTextNodes(
  page: MechanismRendererProps["page"],
  {
    dateLabelText,
    revealText,
    tearHintText,
  }: {
    dateLabelText: string;
    revealText: string;
    tearHintText: string;
  }
) {
  const dateBinding = mechanismSlotBinding("dateLabel");
  const revealBinding = mechanismSlotBinding("revealText");
  const hintBinding = mechanismSlotBinding("tearHint");
  const dateTextNodes = [
    createTextNode(page, {
      binding: dateBinding,
      hidden: hasMechanismSlotDoodle(page, "dateLabel"),
      label: "日历日期",
      text: dateLabelText,
      variant: "calendar-date",
    }),
  ];
  const revealTextNodes = [
    createTextNode(page, {
      binding: revealBinding,
      hidden: hasMechanismSlotDoodle(page, "revealText"),
      label: "隐藏留言",
      text: revealText,
      variant: "calendar-reveal",
    }),
  ];
  const stageTextNodes = [
    createTextNode(page, {
      binding: hintBinding,
      hidden: hasMechanismSlotDoodle(page, "tearHint"),
      label: "撕页提示",
      text: tearHintText,
      variant: "calendar-hint",
    }),
  ];

  return {
    allTextNodes: [...dateTextNodes, ...revealTextNodes, ...stageTextNodes],
    dateTextNodes,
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

function mechanismSlotBinding(slotId: string): PageTextBinding {
  return {
    slotId,
    type: "mechanismSlot",
  };
}

function tornPageClipPath(progress: number) {
  const bite = interpolate(0, 34, progress);
  const lift = interpolate(0, 24, progress);

  return [
    "polygon(",
    `0% 0%, 100% 0%, 100% 100%, 0% 100%,`,
    `0% ${14 + lift}%,`,
    `${6 + bite * 0.04}% ${12 + lift * 0.55}%,`,
    `${12 + bite * 0.03}% ${15 + lift * 0.3}%,`,
    `${18 + bite * 0.02}% ${12 + lift * 0.2}%,`,
    `${26 + bite * 0.02}% ${14 + lift * 0.12}%,`,
    "0% 0%",
    ")",
  ].join(" ");
}

function distanceFromStart(
  dragState: DragState,
  event: PointerEvent<HTMLElement>
) {
  return Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function interpolate(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

function easeIn(value: number) {
  return value * value * value;
}

function easeOut(value: number) {
  return 1 - (1 - value) ** 3;
}

function easeInOut(value: number) {
  return value < 0.5
    ? 4 * value * value * value
    : 1 - (-2 * value + 2) ** 3 / 2;
}

function smoothStep(edge0: number, edge1: number, value: number) {
  const stepProgress = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return stepProgress * stepProgress * (3 - 2 * stepProgress);
}
