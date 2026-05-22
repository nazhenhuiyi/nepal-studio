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
const animationDurationMs = 2450;
const dragTriggerDistance = 6;

const sparkles = [
  { delay: 0.02, left: 210, top: 246, travel: -38 },
  { delay: 0.08, left: 506, top: 282, travel: -50 },
  { delay: 0.16, left: 266, top: 194, travel: -32 },
  { delay: 0.22, left: 462, top: 184, travel: -44 },
  { delay: 0.3, left: 370, top: 222, travel: -56 },
  { delay: 0.38, left: 530, top: 398, travel: -40 },
];

export function WishBottleMechanism({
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

  const wishText = slotText(slots, "wishText");
  const bottleLabelText = slotText(slots, "bottleLabel");
  const openHintText = slotText(slots, "openHint");
  const signatureText = slotText(slots, "signature");
  const wishPhotoSource = assetImageSource(slotAsset(assets, slots, "wishPhoto"));
  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const bottleBackSource = slotAssetSource(assets, slots, "bottleBack");
  const bottleFrontSource = slotAssetSource(assets, slots, "bottleFront");
  const corkSource = slotAssetSource(assets, slots, "cork");
  const scrollPaperSource = slotAssetSource(assets, slots, "scrollPaper");
  const textNodeContext = createWishBottleTextNodes(page, {
    bottleLabelText,
    openHintText,
    signatureText,
    wishText,
  });

  const boundedProgress = isCanvasEditing
    ? openProgress
    : clamp(progress, closedProgress, openProgress);
  const corkProgress = easeOut(clamp(boundedProgress / 0.24, 0, 1));
  const neckReleaseProgress = easeInOut(
    clamp((boundedProgress - 0.18) / 0.34, 0, 1)
  );
  const flightProgress = easeInOut(clamp((boundedProgress - 0.34) / 0.36, 0, 1));
  const unfoldProgress = easeInOut(clamp((boundedProgress - 0.64) / 0.28, 0, 1));
  const textProgress = smoothStep(0.8, 0.98, boundedProgress);
  const glowProgress = smoothStep(0.12, 0.72, boundedProgress);
  const corkArc = Math.sin(corkProgress * Math.PI);
  const neckArc = Math.sin(neckReleaseProgress * Math.PI);
  const flightArc = Math.sin(flightProgress * Math.PI);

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
      (dragState.startY - event.clientY + Math.abs(event.clientX - dragState.startX) * 0.18) /
      170;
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

    animateTo(progressRef.current > 0.26 ? openProgress : closedProgress);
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
      aria-label={`${fieldText(page.title) || "许愿瓶"}，点击瓶身或向上拖动瓶塞展开愿望纸卷`}
      className={cn(
        "select-none bg-[#e9e4d2] outline-none",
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
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(255,255,255,0.34),transparent_42%),linear-gradient(180deg,rgba(255,255,255,0.1),rgba(50,92,99,0.06))]" />

      <motion.div
        aria-hidden="true"
        animate={{
          opacity: interpolate(0.1, 0.7, glowProgress),
          scale: interpolate(0.78, 1.04, glowProgress),
        }}
        className="absolute left-[126px] top-[222px] z-10 h-[540px] w-[468px] rounded-full bg-[radial-gradient(circle,rgba(255,231,156,0.35),rgba(131,205,207,0.16)_48%,transparent_73%)] blur-[2px]"
        initial={false}
      />
      <div
        aria-hidden="true"
        className="absolute left-[170px] top-[776px] z-[12] h-[42px] w-[380px] rounded-full bg-[rgba(55,86,90,0.16)] blur-[9px]"
      />

      <img
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-[130px] top-[236px] z-20 h-[594px] w-[460px] object-contain"
        draggable={false}
        src={bottleBackSource}
      />

      <motion.div
        aria-hidden="true"
        animate={{
          opacity: 0.68 - smoothStep(0.18, 0.42, boundedProgress) * 0.68,
          rotate: interpolate(-5, 3, neckReleaseProgress),
          scale: interpolate(1, 0.72, neckReleaseProgress),
          y: interpolate(0, -64, neckReleaseProgress) - neckArc * 16,
        }}
        className="absolute left-[306px] top-[354px] z-[34] h-[34px] w-[108px] overflow-hidden rounded-full border border-[#c7a66e]/42 bg-[#f7df9f] shadow-[0_8px_14px_rgba(52,47,28,0.1),inset_0_0_0_6px_rgba(255,250,224,0.3)]"
        initial={false}
      >
        <img
          alt=""
          aria-hidden="true"
          className="size-full rounded-[24px] object-cover opacity-65 mix-blend-multiply"
          draggable={false}
          src={scrollPaperSource}
        />
        <div className="absolute inset-y-1 left-4 w-4 rounded-full border border-[#b6814c]/32 bg-[#fff4cd]/60" />
        <div className="absolute inset-y-1 right-4 w-4 rounded-full border border-[#b6814c]/24 bg-[#fff4cd]/48" />
      </motion.div>

      <motion.div
        aria-hidden="true"
        animate={{
          opacity:
            smoothStep(0.2, 0.34, boundedProgress) *
            (1 - smoothStep(0.58, 0.72, boundedProgress)),
          rotate: interpolate(-7, -1.6, flightProgress) - flightArc * 5,
          scale: interpolate(0.72, 1, flightProgress),
          x: interpolate(0, -54, flightProgress),
          y: interpolate(0, -190, flightProgress) - flightArc * 46,
        }}
        className="absolute left-[300px] top-[330px] z-[44] h-[54px] w-[126px] overflow-hidden rounded-full border border-[#c49a61]/45 bg-[#f6dfa1] shadow-[0_12px_18px_rgba(52,43,27,0.16),inset_0_0_0_7px_rgba(255,248,216,0.34)]"
        data-wish-bottle-layer="flying-roll"
        initial={false}
        transition={{ type: "spring", stiffness: 160, damping: 18 }}
      >
        <img
          alt=""
          aria-hidden="true"
          className="size-full rounded-full object-cover opacity-65 mix-blend-multiply"
          draggable={false}
          src={scrollPaperSource}
        />
        <div className="absolute inset-y-1 left-4 w-5 rounded-full border border-[#b6814c]/36 bg-[#fff4cd]/62" />
        <div className="absolute inset-y-1 right-4 w-5 rounded-full border border-[#b6814c]/28 bg-[#fff4cd]/5" />
      </motion.div>

      <motion.div
        animate={{
          opacity: smoothStep(0.5, 0.66, boundedProgress),
          rotate: interpolate(-7, -1.4, unfoldProgress) + flightArc * 1.2,
          x: interpolate(-54, -6, unfoldProgress),
          y: interpolate(92, 0, unfoldProgress) - flightArc * 20,
        }}
        className="pointer-events-none absolute inset-0 z-[60]"
        data-wish-bottle-layer="scroll"
        initial={false}
        transition={{ type: "spring", stiffness: 130, damping: 20 }}
      >
        <motion.div
          animate={{
            scaleX: interpolate(0.18, 1, unfoldProgress),
            scaleY: interpolate(0.16, 1, unfoldProgress),
          }}
          className="absolute left-[94px] top-[172px] h-[324px] w-[532px] overflow-hidden rounded-[16px] border border-[#d0a872]/60 bg-[#fff0bd] shadow-[0_24px_36px_rgba(61,48,28,0.16),inset_0_0_0_7px_rgba(255,255,255,0.32)]"
          initial={false}
          style={{ transformOrigin: "center bottom" }}
        >
          <img
            alt=""
            aria-hidden="true"
            className="absolute inset-0 size-full object-cover opacity-42 mix-blend-multiply"
            draggable={false}
            src={scrollPaperSource}
          />
          <div className="absolute inset-x-12 top-[96px] h-px bg-[#c8a06c]/24" />
          <div className="absolute inset-x-12 top-[166px] h-px bg-[#c8a06c]/19" />
          <div className="absolute inset-x-12 top-[236px] h-px bg-[#c8a06c]/16" />
          {wishPhotoSource ? (
            <div className="absolute left-[42px] top-[46px] h-[174px] w-[158px] rotate-[-2deg] overflow-hidden rounded-[7px] border-[7px] border-[#fff9e9] bg-[#f5d8a4] shadow-[0_10px_16px_rgba(62,43,25,0.14)]">
              <img
                alt=""
                className="size-full object-cover"
                draggable={false}
                src={wishPhotoSource}
              />
            </div>
          ) : null}
        </motion.div>
        <motion.div
          animate={{
            opacity: textProgress,
            y: interpolate(14, 0, textProgress),
          }}
          className="absolute inset-0"
          initial={false}
        >
          <PageTextLayer
            layerName="wish-bottle-scroll"
            nodes={textNodeContext.scrollTextNodes}
          />
        </motion.div>
      </motion.div>

      <img
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-[130px] top-[236px] z-50 h-[594px] w-[460px] object-contain drop-shadow-[0_22px_32px_rgba(53,69,71,0.16)]"
        draggable={false}
        src={bottleFrontSource}
      />

      <motion.img
        alt=""
        aria-hidden="true"
        animate={{
          rotate: interpolate(0, 30, corkProgress),
          x: interpolate(0, 92, corkProgress),
          y: interpolate(0, -134, corkProgress) - corkArc * 38,
        }}
        className="pointer-events-none absolute left-[284px] top-[212px] z-[70] h-[118px] w-[152px] object-contain drop-shadow-[0_12px_12px_rgba(74,56,31,0.18)]"
        draggable={false}
        initial={false}
        src={corkSource}
        style={{ transformOrigin: "42% 78%" }}
        transition={{ type: "spring", stiffness: 210, damping: 18 }}
      />

      {sparkles.map((sparkle, index) => {
        const sparkleProgress = smoothStep(
          sparkle.delay,
          sparkle.delay + 0.46,
          boundedProgress
        );

        return (
          <motion.span
            key={index}
            aria-hidden="true"
            animate={{
              opacity: Math.sin(sparkleProgress * Math.PI) * 0.85,
              scale: interpolate(0.45, 1.15, sparkleProgress),
              y: sparkle.travel * sparkleProgress,
            }}
            className="absolute z-[58] size-[6px] rounded-full bg-[#ffe99b] shadow-[0_0_12px_rgba(255,222,119,0.82)]"
            initial={false}
            style={{ left: sparkle.left, top: sparkle.top }}
          />
        );
      })}

      <PageTextLayer
        layerName="wish-bottle"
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

function createWishBottleTextNodes(
  page: MechanismRendererProps["page"],
  {
    bottleLabelText,
    openHintText,
    signatureText,
    wishText,
  }: {
    bottleLabelText: string;
    openHintText: string;
    signatureText: string;
    wishText: string;
  }
) {
  const wishTextNode = createTextNode(page, {
    binding: mechanismSlotBinding("wishText"),
    hidden: hasMechanismSlotDoodle(page, "wishText"),
    label: "愿望文字",
    text: wishText,
    variant: "wish-bottle-text",
  });
  const signatureTextNode = createTextNode(page, {
    binding: mechanismSlotBinding("signature"),
    hidden: hasMechanismSlotDoodle(page, "signature"),
    label: "纸卷落款",
    text: signatureText,
    variant: "wish-bottle-signature",
  });
  const stageTextNodes = [
    createTextNode(page, {
      binding: mechanismSlotBinding("bottleLabel"),
      hidden: hasMechanismSlotDoodle(page, "bottleLabel"),
      label: "瓶身标签",
      text: bottleLabelText,
      variant: "wish-bottle-label",
    }),
    createTextNode(page, {
      binding: mechanismSlotBinding("openHint"),
      hidden: hasMechanismSlotDoodle(page, "openHint"),
      label: "开瓶提示",
      text: openHintText,
      variant: "wish-bottle-hint",
    }),
  ];
  const scrollTextNodes = [wishTextNode, signatureTextNode];

  return {
    allTextNodes: [...stageTextNodes, ...scrollTextNodes],
    scrollTextNodes,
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
