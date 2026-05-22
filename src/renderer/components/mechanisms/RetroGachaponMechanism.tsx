import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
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

type DragState = {
  pointerId: number;
  source: "lever" | "stage";
  startProgress: number;
  startX: number;
  startY: number;
};

const closedProgress = 0;
const openProgress = 1;
const capsuleTextLimit = 42;
const rollHoldDurationMs = 6000;
const rollStartupDurationMs = 2200;
const dispenseTailDurationMs = 3500;
const resetDurationMs = 720;
const dragTriggerDistance = 6;

export function RetroGachaponMechanism({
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
  const [isRolling, setIsRolling] = useState(false);
  const [rollingRamp, setRollingRamp] = useState(0);
  const [pullProgress, setPullProgress] = useState(closedProgress);
  const animationFrameRef = useRef<number | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = resolvedMechanismSlots(page.mechanism);

  const machineLabelText = slotText(slots, "machineLabel");
  const machineLabelBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "machineLabel",
  };
  const pullHintText = slotText(slots, "pullHint");
  const pullHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "pullHint",
  };
  const capsuleText = formatCapsuleText(slotText(slots, "capsuleText"));
  const capsuleTextBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "capsuleText",
  };
  const machineLabelHidden = hasMechanismSlotDoodle(page, "machineLabel");
  const pullHintHidden = hasMechanismSlotDoodle(page, "pullHint");
  const capsuleTextHidden = hasMechanismSlotDoodle(page, "capsuleText");
  const { allTextNodes, noteTextNodes, stageTextNodes } =
    createRetroGachaponTextNodes(page, {
      capsuleText,
      capsuleTextBinding,
      capsuleTextHidden,
      machineLabelBinding,
      machineLabelHidden,
      machineLabelText,
      pullHintBinding,
      pullHintHidden,
      pullHintText,
    });

  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const boundedProgress = isCanvasEditing ? openProgress : clamp(progress, 0, 1);
  const cycleLeverPullProgress = clamp(
    boundedProgress < 0.25
      ? easeOut(clamp(boundedProgress / 0.2, 0, 1))
      : 1 - easeOut(clamp((boundedProgress - 0.25) / 0.24, 0, 1)),
    0,
    1
  );
  const leverPullProgress = Math.max(
    cycleLeverPullProgress,
    isCanvasEditing ? 0 : pullProgress
  );
  const leverRotation = interpolate(-8, 38, leverPullProgress);
  const leverY = interpolate(0, 36, leverPullProgress);
  const rollProgress = easeInOut(clamp((boundedProgress - 0.04) / 0.68, 0, 1));
  const rollIntensity =
    smoothStep(0.04, 0.12, boundedProgress) *
    (1 - smoothStep(0.72, 0.78, boundedProgress));
  const dropProgress = easeInOut(clamp((boundedProgress - 0.78) / 0.1, 0, 1));
  const openCapsuleProgress = easeInOut(
    clamp((boundedProgress - 0.9) / 0.07, 0, 1)
  );
  const noteProgress = easeOut(clamp((boundedProgress - 0.96) / 0.04, 0, 1));
  const dropArc = Math.sin(dropProgress * Math.PI);
  const capsuleX = interpolate(300, 292, dropProgress) + dropArc * 12;
  const capsuleY = interpolate(560, 684, dropProgress) - dropArc * 26;
  const capsuleRotation =
    interpolate(-22, 338, dropProgress) - openCapsuleProgress * 354;
  const capsuleOpacity = smoothStep(0.54, 0.6, boundedProgress);
  const trayLift = interpolate(0, -8, dropProgress);
  const noteOpacity = noteProgress;
  const noteY = interpolate(42, 0, noteProgress);
  const noteScaleY = interpolate(0.16, 1, noteProgress);

  useEffect(() => {
    return () => {
      cancelProgressAnimation();
    };
  }, []);

  function setBoundedProgress(nextProgress: number) {
    cancelProgressAnimation();
    setPullProgress(closedProgress);
    setProgress(clamp(nextProgress, 0, 1));
  }

  function cancelProgressAnimation() {
    setIsRolling(false);
    setRollingRamp(0);

    if (animationFrameRef.current === null) {
      return;
    }

    cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
  }

  function animateProgressTo(
    targetProgress: number,
    durationMs: number,
    fromProgress = progress
  ) {
    cancelProgressAnimation();

    const startProgress = clamp(fromProgress, 0, 1);
    const endProgress = clamp(targetProgress, 0, 1);
    const distance = endProgress - startProgress;

    if (Math.abs(distance) < 0.002) {
      setProgress(endProgress);
      return;
    }

    const effectiveDuration = Math.max(360, durationMs * Math.abs(distance));
    const startTime = Date.now();

    function tick() {
      const timeProgress = clamp(
        (Date.now() - startTime) / effectiveDuration,
        0,
        1
      );
      const easedProgress = distance > 0 ? timeProgress : easeInOut(timeProgress);
      setProgress(startProgress + distance * easedProgress);

      if (timeProgress < 1) {
        animationFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      animationFrameRef.current = null;
      setProgress(endProgress);
    }

    setProgress(startProgress);
    animationFrameRef.current = requestAnimationFrame(tick);
  }

  function playDispense() {
    cancelProgressAnimation();
    setPullProgress(closedProgress);
    setProgress(closedProgress);
    setIsRolling(true);
    setRollingRamp(0);

    const startTime = Date.now();
    let didStartTail = false;

    function tick() {
      const elapsedMs = Date.now() - startTime;

      if (elapsedMs < rollHoldDurationMs) {
        setRollingRamp(
          easeInOut(clamp(elapsedMs / rollStartupDurationMs, 0, 1))
        );
        animationFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      if (!didStartTail) {
        didStartTail = true;
        setIsRolling(false);
        setRollingRamp(0);
      }

      const tailProgress = clamp(
        (elapsedMs - rollHoldDurationMs) / dispenseTailDurationMs,
        0,
        1
      );
      setProgress(tailProgress);

      if (tailProgress < openProgress) {
        animationFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      animationFrameRef.current = null;
      setProgress(openProgress);
    }

    animationFrameRef.current = requestAnimationFrame(tick);
  }

  function toggleOpen() {
    if (!isRolling && progress > 0.94) {
      animateProgressTo(closedProgress, resetDurationMs);
      return;
    }

    playDispense();
  }

  function handleStageClick() {
    if (isCanvasEditing || didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    toggleOpen();
  }

  function handleStagePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (isCanvasEditing || event.button !== 0) {
      return;
    }

    dragStateRef.current = {
      pointerId: event.pointerId,
      source: "stage",
      startProgress: closedProgress,
      startX: event.clientX,
      startY: event.clientY,
    };
    didDragRef.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleStagePointerMove(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (
      !dragState ||
      dragState.source !== "stage" ||
      dragState.pointerId !== event.pointerId
    ) {
      return;
    }

    if (distanceFromStart(dragState, event) > dragTriggerDistance) {
      didDragRef.current = true;
    }
  }

  function handleStagePointerUp(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (
      !dragState ||
      dragState.source !== "stage" ||
      dragState.pointerId !== event.pointerId
    ) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragStateRef.current = null;

    if (distanceFromStart(dragState, event) > dragTriggerDistance) {
      didDragRef.current = true;
      playDispense();
    }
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

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setBoundedProgress(progress + 0.12);
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setBoundedProgress(progress - 0.12);
    }
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (isCanvasEditing) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    cancelProgressAnimation();
    event.currentTarget.setPointerCapture(event.pointerId);
    didDragRef.current = false;
    dragStateRef.current = {
      pointerId: event.pointerId,
      source: "lever",
      startProgress: pullProgress,
      startX: event.clientX,
      startY: event.clientY,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const dragState = dragStateRef.current;

    if (
      !dragState ||
      dragState.source !== "lever" ||
      dragState.pointerId !== event.pointerId
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const delta = event.clientY - dragState.startY;
    if (distanceFromStart(dragState, event) > dragTriggerDistance) {
      didDragRef.current = true;
    }

    setPullProgress(clamp(dragState.startProgress + delta / 116, 0, 1));
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    const dragState = dragStateRef.current;

    if (
      !dragState ||
      dragState.source !== "lever" ||
      dragState.pointerId !== event.pointerId
    ) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const finalProgress =
      dragState.startProgress + (event.clientY - dragState.startY) / 116;
    dragStateRef.current = null;
    const clampedFinalProgress = clamp(finalProgress, 0, 1);

    if (
      didDragRef.current ||
      clampedFinalProgress > 0.08 ||
      distanceFromStart(dragState, event) > dragTriggerDistance
    ) {
      playDispense();
      return;
    }

    setPullProgress(closedProgress);
  }

  function handleLeverClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }

    toggleOpen();
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "复古扭蛋机"}，向下拖动拉杆取出胶囊纸条`}
      className={cn(
        "select-none bg-[#f2dfbd] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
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
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(132,40,31,0.035))]" />

      <motion.div
        animate={{ y: interpolate(0, -3, boundedProgress) }}
        className="pointer-events-none absolute left-[126px] top-[118px] z-30 h-[640px] w-[468px] drop-shadow-[0_22px_26px_rgba(79,43,27,0.18)]"
        initial={false}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
      >
            <RetroGachaponMachineSvg
              dropProgress={dropProgress}
              isRolling={isRolling}
              rollingRamp={rollingRamp}
              rollIntensity={rollIntensity}
              rollProgress={rollProgress}
            />
      </motion.div>

      <motion.div
        aria-hidden="true"
        animate={{ y: trayLift }}
        className="absolute left-[226px] top-[704px] z-[54] h-[88px] w-[268px] rounded-b-[32px] rounded-t-[10px] border border-[#873d2c]/45 bg-[linear-gradient(180deg,#d65d48_0%,#9d3b30_82%)] shadow-[0_15px_20px_rgba(84,45,25,0.2),inset_0_5px_0_rgba(255,231,181,0.32)]"
        initial={false}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
      >
        <div className="absolute left-[26px] top-[14px] h-[42px] w-[216px] rounded-b-[24px] rounded-t-[7px] border border-[#7a432b]/28 bg-[#f5d29a]/86 shadow-inner" />
      </motion.div>

      <motion.div
        animate={{
          opacity: capsuleOpacity,
          rotate: capsuleRotation,
          x: capsuleX,
          y: capsuleY,
        }}
        className="absolute left-0 top-0 z-[66] h-[104px] w-[124px]"
        data-gachapon-capsule="openable"
        initial={false}
        transition={{ type: "spring", stiffness: 170, damping: 18 }}
      >
        <motion.div
          aria-hidden="true"
          animate={{
            rotate: interpolate(0, -56, openCapsuleProgress),
            x: interpolate(0, -196, openCapsuleProgress),
            y: interpolate(0, -28, openCapsuleProgress),
          }}
          className="absolute left-0 top-0 h-[54px] w-[124px] overflow-hidden rounded-t-full border border-[#9a4334]/65 bg-[linear-gradient(180deg,#df604e_0%,#b94236_100%)] shadow-[0_8px_12px_rgba(88,45,25,0.18),inset_0_6px_0_rgba(255,226,190,0.32)]"
          data-gachapon-capsule-half="top"
          initial={false}
          style={{ transformOrigin: "58% 100%" }}
          transition={{ type: "spring", stiffness: 170, damping: 16 }}
        >
          <div className="absolute left-[18px] top-[9px] h-[16px] w-[38px] rounded-full bg-white/30 blur-[1px]" />
        </motion.div>
        <motion.div
          aria-hidden="true"
          animate={{
            rotate: interpolate(0, 42, openCapsuleProgress),
            x: interpolate(0, 214, openCapsuleProgress),
            y: interpolate(0, 82, openCapsuleProgress),
          }}
          className="absolute left-0 top-[50px] h-[54px] w-[124px] overflow-hidden rounded-b-full border border-[#b89861]/70 bg-[linear-gradient(180deg,#fff0c3_0%,#d9ba82_100%)] shadow-[0_8px_12px_rgba(88,45,25,0.16),inset_0_-5px_0_rgba(139,84,40,0.16)]"
          data-gachapon-capsule-half="bottom"
          initial={false}
          style={{ transformOrigin: "42% 0%" }}
          transition={{ type: "spring", stiffness: 170, damping: 16 }}
        />
        <div className="absolute left-[3px] top-[49px] h-[6px] w-[118px] rounded-full bg-[#aa6a48]/55" />
      </motion.div>

      <motion.div
        aria-hidden="true"
        animate={{ opacity: noteOpacity, scaleY: noteScaleY, y: noteY }}
        className="absolute left-[205px] top-[640px] z-[72] h-[152px] w-[310px] rotate-[-1.2deg] rounded-[6px] border border-[#d7ba82]/80 bg-[#fff8dd] shadow-[0_10px_18px_rgba(72,44,25,0.14),inset_0_0_0_5px_rgba(255,255,255,0.35)]"
        data-gachapon-note="paper"
        initial={false}
        style={{ transformOrigin: "center bottom" }}
        transition={{ type: "spring", stiffness: 190, damping: 19 }}
      />
      <motion.div
        animate={{ opacity: noteOpacity, y: noteY }}
        className="pointer-events-none absolute inset-0 z-[84]"
        data-gachapon-note="text"
        initial={false}
        transition={{ type: "spring", stiffness: 190, damping: 19 }}
      >
        <PageTextLayer
          layerName="retro-gachapon-note"
          nodes={noteTextNodes}
        />
      </motion.div>

      <button
        aria-label="拉动扭蛋机拉杆"
        className="absolute left-[454px] top-[392px] z-[74] h-[246px] w-[158px] border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#bf3e34]/50"
        data-gachapon-lever="mounted"
        disabled={isCanvasEditing}
        type="button"
        onClick={handleLeverClick}
        onPointerCancel={handlePointerUp}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      >
        <span
          aria-hidden="true"
          className="absolute left-[12px] top-[74px] h-[116px] w-[84px] rounded-[18px] border border-[#81372f]/60 bg-[linear-gradient(135deg,#dc604b_0%,#a63830_76%)] shadow-[0_12px_18px_rgba(62,35,24,0.16),inset_0_5px_0_rgba(255,232,184,0.22)]"
        />
        <span
          aria-hidden="true"
          className="absolute left-[33px] top-[103px] size-[42px] rounded-full border border-[#7a542b]/50 bg-[radial-gradient(circle_at_35%_30%,#ffe3a1_0_16%,#c9984c_54%,#7f5d34_100%)] shadow-[inset_0_0_0_7px_rgba(92,59,30,0.15)]"
        />
        <motion.span
          aria-hidden="true"
          animate={{ rotate: leverRotation, y: leverY }}
          className="absolute left-[44px] top-[38px] h-[178px] w-[86px]"
          initial={false}
          style={{ transformOrigin: "22px 86px" }}
          transition={{ type: "spring", stiffness: 240, damping: 19 }}
        >
          <span className="absolute left-[14px] top-[58px] h-[112px] w-[20px] rounded-full border border-[#7a542b]/45 bg-[linear-gradient(90deg,#b78e4a,#f1c36c_45%,#8d682f)] shadow-[0_8px_12px_rgba(64,45,24,0.18)]" />
          <span className="absolute left-0 top-0 size-[58px] rounded-full border border-[#943b33]/55 bg-[radial-gradient(circle_at_35%_30%,#ff9980_0_18%,#d84f40_42%,#aa382f_100%)] shadow-[0_8px_12px_rgba(64,45,24,0.2)]" />
          <span className="absolute left-[7px] top-[142px] size-[70px] rounded-full border border-[#815a31]/60 bg-[radial-gradient(circle_at_48%_42%,#f3cc79_0_16%,#c09242_44%,#846035_100%)] shadow-[0_9px_13px_rgba(64,45,24,0.18),inset_0_0_0_8px_rgba(90,56,28,0.15)]" />
        </motion.span>
      </button>

      <PageTextLayer layerName="retro-gachapon" nodes={stageTextNodes} />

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

function createRetroGachaponTextNodes(
  page: MechanismRendererProps["page"],
  {
    capsuleText,
    capsuleTextBinding,
    capsuleTextHidden,
    machineLabelBinding,
    machineLabelHidden,
    machineLabelText,
    pullHintBinding,
    pullHintHidden,
    pullHintText,
  }: {
    capsuleText: string;
    capsuleTextBinding: PageTextBinding;
    capsuleTextHidden: boolean;
    machineLabelBinding: PageTextBinding;
    machineLabelHidden: boolean;
    machineLabelText: string;
    pullHintBinding: PageTextBinding;
    pullHintHidden: boolean;
    pullHintText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  noteTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
} {
  const stageTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: machineLabelBinding,
      hidden: machineLabelHidden,
      label: "机器标签",
      text: machineLabelText,
      variant: "gachapon-label",
    }),
    createTextNode(page, {
      binding: pullHintBinding,
      hidden: pullHintHidden,
      label: "拉杆提示",
      text: pullHintText,
      variant: "gachapon-hint",
    }),
  ];
  const noteTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: capsuleTextBinding,
      hidden: capsuleTextHidden,
      label: "胶囊纸条",
      text: capsuleText,
      variant: "gachapon-capsule-note",
    }),
  ];

  return {
    allTextNodes: [...stageTextNodes, ...noteTextNodes],
    noteTextNodes,
    stageTextNodes,
  };
}

function RetroGachaponMachineSvg({
  dropProgress,
  isRolling,
  rollingRamp,
  rollIntensity,
  rollProgress,
}: {
  dropProgress: number;
  isRolling: boolean;
  rollingRamp: number;
  rollIntensity: number;
  rollProgress: number;
}) {
  const balls = [
    { cx: 188, cy: 178, fill: "#d95546", phase: 0.4, r: 24 },
    { cx: 235, cy: 164, fill: "#f0d491", phase: 1.7, r: 26 },
    { cx: 282, cy: 184, fill: "#cd493d", phase: 2.6, r: 24 },
    { cx: 160, cy: 222, fill: "#e9d4a4", phase: 3.8, r: 25 },
    { cx: 216, cy: 220, fill: "#d84f42", phase: 5.1, r: 28 },
    { cx: 270, cy: 232, fill: "#f0cb54", phase: 6.2, r: 27 },
    { cx: 316, cy: 220, fill: "#e8d0a2", phase: 7.4, r: 24 },
    { cx: 188, cy: 274, fill: "#e8cf9f", phase: 8.2, r: 28 },
    { cx: 246, cy: 280, fill: "#d74d3f", phase: 9.5, r: 30 },
    { cx: 302, cy: 274, fill: "#6fae8c", phase: 10.4, r: 26 },
  ];
  const rollWave = rollProgress * Math.PI * 9.2;
  const activeRollingRamp = isRolling ? interpolate(0.08, 0.68, rollingRamp) : 0;
  const rollingCycleDuration = interpolate(1.9, 1.28, rollingRamp);

  return (
    <svg
      aria-hidden="true"
      className="size-full"
      data-gachapon-machine="svg"
      viewBox="0 0 468 640"
    >
      <defs>
        <linearGradient id="gachaponRed" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#e66a54" />
          <stop offset="0.52" stopColor="#bd4438" />
          <stop offset="1" stopColor="#8f2f2b" />
        </linearGradient>
        <linearGradient id="gachaponBrass" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f2d596" />
          <stop offset="0.56" stopColor="#c9954a" />
          <stop offset="1" stopColor="#7b5630" />
        </linearGradient>
        <radialGradient id="gachaponGlass" cx="35%" cy="26%" r="75%">
          <stop offset="0" stopColor="#f2ffff" stopOpacity="0.72" />
          <stop offset="0.4" stopColor="#8ac7cb" stopOpacity="0.5" />
          <stop offset="1" stopColor="#236c88" stopOpacity="0.42" />
        </radialGradient>
        <filter id="gachaponGrain">
          <feTurbulence
            baseFrequency="0.9"
            numOctaves="2"
            result="noise"
            seed="7"
            type="fractalNoise"
          />
          <feColorMatrix
            in="noise"
            result="softNoise"
            type="matrix"
            values="0 0 0 0 0.55 0 0 0 0 0.42 0 0 0 0 0.28 0 0 0 .13 0"
          />
          <feBlend in="SourceGraphic" in2="softNoise" mode="multiply" />
        </filter>
        <clipPath id="gachaponDomeClip">
          <circle cx="234" cy="198" r="136" />
        </clipPath>
      </defs>

      <g filter="url(#gachaponGrain)">
        <ellipse cx="234" cy="610" fill="#7a392d" opacity="0.18" rx="176" ry="20" />
        <path
          d="M135 286 C128 370 120 470 135 548 L333 548 C348 470 340 370 333 286 Z"
          fill="url(#gachaponRed)"
          stroke="#8e3b31"
          strokeWidth="4"
        />
        <path
          d="M118 540 H350 C364 540 374 552 370 566 L366 584 C363 596 352 604 338 604 H130 C116 604 105 596 102 584 L98 566 C94 552 104 540 118 540 Z"
          fill="url(#gachaponRed)"
          stroke="#81372f"
          strokeWidth="4"
        />

        <circle
          cx="234"
          cy="198"
          fill="#8dc1c5"
          opacity="0.34"
          r="148"
          stroke="#315f6e"
          strokeOpacity="0.5"
          strokeWidth="5"
        />
        <circle
          cx="234"
          cy="198"
          fill="url(#gachaponGlass)"
          r="148"
          stroke="#6ba6ad"
          strokeWidth="8"
        />
        <path
          d="M128 150 C156 72 250 52 313 100"
          fill="none"
          opacity="0.5"
          stroke="#fff8e3"
          strokeLinecap="round"
          strokeWidth="16"
        />

        <motion.g
          animate={
            isRolling
              ? {
                  rotate: [
                    -2.2 * activeRollingRamp,
                    2.5 * activeRollingRamp,
                    -2.4 * activeRollingRamp,
                    1.6 * activeRollingRamp,
                    -1.3 * activeRollingRamp,
                  ],
                  x: [
                    -1.5 * activeRollingRamp,
                    2 * activeRollingRamp,
                    -2 * activeRollingRamp,
                    1.3 * activeRollingRamp,
                    -0.8 * activeRollingRamp,
                  ],
                  y: [
                    1 * activeRollingRamp,
                    -1.2 * activeRollingRamp,
                    1.4 * activeRollingRamp,
                    -0.8 * activeRollingRamp,
                    0.6 * activeRollingRamp,
                  ],
                }
              : {
                  rotate: rollIntensity * 13 * Math.sin(rollWave),
                  x: rollIntensity * 9 * Math.cos(rollWave * 0.8),
                  y: rollIntensity * 8 * Math.sin(rollWave * 1.1),
                }
          }
          data-gachapon-roll-layer="internal-capsules"
          initial={false}
          opacity="0.94"
          clipPath="url(#gachaponDomeClip)"
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          transition={
            isRolling
              ? { duration: rollingCycleDuration, ease: "easeInOut", repeat: Infinity }
              : { duration: 0.12, ease: "linear" }
          }
        >
          {balls.map((ball, index) => {
            const cx =
              ball.cx +
              (isRolling
                ? 0
                : rollIntensity *
                  Math.cos(rollWave + ball.phase) *
                  (18 + index * 0.7));
            const cy =
              ball.cy +
              (isRolling
                ? 0
                : rollIntensity *
                  Math.sin(rollWave * 1.15 + ball.phase) *
                  (16 + (index % 4) * 2.2));
            const r =
              ball.r +
              (isRolling
                ? 0
                : rollIntensity * Math.sin(rollWave * 1.3 + ball.phase) * 2.4);
            const direction = index % 2 === 0 ? 1 : -1;
            const ballRollX = (6 + (index % 4) * 1.8) * activeRollingRamp;
            const ballRollY = (5 + (index % 3) * 1.8) * activeRollingRamp;
            const ballRollRotation = 10 * activeRollingRamp * direction;

            return (
            <motion.g
              key={index}
              animate={
                isRolling
                  ? {
                      rotate: [
                        0,
                        ballRollRotation * 0.55,
                        -ballRollRotation * 0.82,
                        ballRollRotation * 0.42,
                        0,
                      ],
                      x: [
                        0,
                        ballRollX * 0.45 * direction,
                        -ballRollX * 0.3 * direction,
                        ballRollX * 0.55 * direction,
                        0,
                      ],
                      y: [
                        0,
                        -ballRollY * 0.25,
                        ballRollY * 0.48,
                        -ballRollY * 0.18,
                        0,
                      ],
                    }
                  : { rotate: 0, x: 0, y: 0 }
              }
              initial={false}
              style={{
                transformBox: "fill-box",
                transformOrigin: `${cx}px ${cy}px`,
              }}
              transition={
                isRolling
                  ? {
                      duration:
                        interpolate(1.62, 1.08, rollingRamp) +
                        (index % 3) * 0.09,
                      delay: -(index % 4) * 0.12,
                      ease: "easeInOut",
                      repeat: Infinity,
                    }
                  : { duration: 0.12, ease: "linear" }
              }
            >
              <circle
                cx={cx}
                cy={cy}
                fill={ball.fill}
                r={r}
                stroke="#7f6f53"
                strokeOpacity="0.45"
                strokeWidth="2"
              />
              <path
                d={`M${cx - r + 4} ${cy + 1} C${cx - 10} ${cy + 9} ${cx + 10} ${cy + 9} ${cx + r - 4} ${cy + 1}`}
                fill="none"
                stroke="#f8e8bf"
                strokeOpacity="0.65"
                strokeWidth="3"
              />
              <circle
                cx={cx - r * 0.3}
                cy={cy - r * 0.34}
                fill="#fff7dc"
                opacity="0.34"
                r={r * 0.22}
              />
            </motion.g>
            );
          })}
        </motion.g>

        <rect
          fill="url(#gachaponRed)"
          height="38"
          rx="16"
          stroke="#8e3b31"
          strokeWidth="4"
          width="224"
          x="122"
          y="318"
        />
        <rect
          fill="url(#gachaponBrass)"
          height="136"
          rx="16"
          stroke="#8d6736"
          strokeWidth="4"
          width="142"
          x="163"
          y="358"
        />
        <circle
          cx="234"
          cy="407"
          fill="#7b5630"
          r="34"
          stroke="#f0d48e"
          strokeWidth="5"
        />
        <rect fill="#1f1a14" height="47" rx="8" width="14" x="227" y="383" />
        <path
          d="M154 464 C154 424 184 400 234 400 C284 400 314 424 314 464 V522 H154 Z"
          fill="#421915"
          stroke="#84382f"
          strokeWidth="5"
        />
        <path
          d="M176 498 C196 486 272 486 292 498 V536 H176 Z"
          fill="#6b2a22"
          opacity="0.75"
        />
        <motion.path
          animate={{
            opacity: interpolate(0.1, 0.68, dropProgress),
            y: interpolate(0, 10, dropProgress),
          }}
          d="M185 508 C204 498 264 498 283 508 V529 H185 Z"
          data-gachapon-gate="dispense"
          fill="#1e120f"
          initial={false}
          transition={{ duration: 0.16, ease: "easeOut" }}
        />
      </g>
    </svg>
  );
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

function formatCapsuleText(text: string) {
  return Array.from(text.trim()).slice(0, capsuleTextLimit).join("");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function interpolate(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

function distanceFromStart(
  dragState: DragState,
  event: PointerEvent<HTMLElement>
) {
  return Math.hypot(event.clientX - dragState.startX, event.clientY - dragState.startY);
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
