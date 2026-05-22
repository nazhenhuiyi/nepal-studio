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
  startX: number;
  startY: number;
};

const closedProgress = 0;
const openProgress = 1;
const animationDurationMs = 4200;
const dragTriggerDistance = 6;

export function LoveLetterMailboxMechanism({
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
  const [isPlaying, setIsPlaying] = useState(false);
  const animationFrameRef = useRef<number | null>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = resolvedMechanismSlots(page.mechanism);

  const mailboxLabelText = slotText(slots, "mailboxLabel");
  const openHintText = slotText(slots, "openHint");
  const letterTitleText = slotText(slots, "letterTitle");
  const letterBodyText = slotText(slots, "letterBody");
  const signatureText = slotText(slots, "signature");
  const textNodeContext = createLoveLetterMailboxTextNodes(page, {
    letterBodyText,
    letterTitleText,
    mailboxLabelText,
    openHintText,
    signatureText,
  });

  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const letterPaperSource = slotAssetSource(assets, slots, "letterPaper");

  const boundedProgress = isCanvasEditing ? openProgress : clamp(progress, 0, 1);
  const flagProgress = easeOut(clamp(boundedProgress / 0.12, 0, 1));
  const doorProgress = easeInOut(clamp((boundedProgress - 0.08) / 0.16, 0, 1));
  const envelopeProgress = easeInOut(
    clamp((boundedProgress - 0.18) / 0.3, 0, 1)
  );
  const flapProgress = easeInOut(clamp((boundedProgress - 0.46) / 0.16, 0, 1));
  const foldedLetterProgress = easeInOut(
    clamp((boundedProgress - 0.5) / 0.28, 0, 1)
  );
  const letterUnfoldProgress = easeInOut(
    clamp((boundedProgress - 0.64) / 0.32, 0, 1)
  );
  const envelopeSettleProgress = easeOut(
    clamp((boundedProgress - 0.6) / 0.28, 0, 1)
  );
  const letterSettleProgress = easeOut(clamp((boundedProgress - 0.78) / 0.2, 0, 1));
  const textProgress = easeOut(clamp((boundedProgress - 0.78) / 0.2, 0, 1));
  const bounceProgress = Math.sin(clamp(boundedProgress / 0.13, 0, 1) * Math.PI);
  const mailboxLift = -4 * bounceProgress;
  const envelopeArc = Math.sin(envelopeProgress * Math.PI);
  const foldedLetterArc = Math.sin(foldedLetterProgress * Math.PI);
  const letterUnfoldArc = Math.sin(letterUnfoldProgress * Math.PI);

  useEffect(() => {
    return () => {
      cancelProgressAnimation();
    };
  }, []);

  function cancelProgressAnimation() {
    setIsPlaying(false);

    if (animationFrameRef.current === null) {
      return;
    }

    cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = null;
  }

  function playOpen() {
    if (isCanvasEditing || isPlaying) {
      return;
    }

    cancelProgressAnimation();
    setProgress(closedProgress);
    setIsPlaying(true);

    const startTime = performance.now();

    function tick(now: number) {
      const timeProgress = clamp((now - startTime) / animationDurationMs, 0, 1);
      setProgress(timeProgress);

      if (timeProgress < openProgress) {
        animationFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      animationFrameRef.current = null;
      setProgress(openProgress);
      setIsPlaying(false);
    }

    animationFrameRef.current = requestAnimationFrame(tick);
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

    dragStateRef.current = {
      pointerId: event.pointerId,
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

    if (distanceFromStart(dragState, event) > dragTriggerDistance) {
      didDragRef.current = true;
    }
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

    if (distanceFromStart(dragState, event) > dragTriggerDistance) {
      didDragRef.current = true;
      playOpen();
    }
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
      aria-label={`${fieldText(page.title) || "信箱情书"}，点开信箱取出情书`}
      className={cn(
        "select-none bg-[#f1dfbf] outline-none",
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
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(255,255,255,0.28),transparent_43%),linear-gradient(180deg,rgba(255,255,255,0.12),rgba(129,47,37,0.035))]" />

      <motion.div
        animate={{ y: mailboxLift }}
        className="pointer-events-none absolute inset-0 z-30"
        initial={false}
        transition={{ type: "spring", stiffness: 240, damping: 24 }}
      >
        <HorizontalMailboxSvg
          doorProgress={doorProgress}
          flagProgress={flagProgress}
        />
      </motion.div>

      <motion.div
        aria-hidden="true"
        animate={{
          opacity:
            smoothStep(0.12, 0.22, boundedProgress) *
            interpolate(1, 0.56, envelopeSettleProgress),
          rotate: interpolate(8, -2.5, envelopeProgress) - envelopeArc * 2.2,
          scale:
            interpolate(0.42, 0.94, envelopeProgress) *
            interpolate(1, 0.86, envelopeSettleProgress),
          x:
            interpolate(176, 0, envelopeProgress) -
            envelopeArc * 38 +
            interpolate(0, 42, envelopeSettleProgress),
          y:
            interpolate(-72, 226, envelopeProgress) -
            envelopeArc * 72 +
            interpolate(0, 34, envelopeSettleProgress),
        }}
        className="absolute left-[204px] top-[318px] z-[48] h-[252px] w-[318px]"
        data-mailbox-layer="envelope"
        initial={false}
        transition={{ type: "spring", stiffness: 135, damping: 20 }}
      >
        <div className="absolute left-[8px] top-[18px] h-[194px] w-[302px] rounded-[9px] border border-[#d5ad75]/75 bg-[#f6dda5] shadow-[0_10px_14px_rgba(73,45,27,0.14)]" />
        <motion.div
          animate={{
            opacity: smoothStep(0.08, 0.52, flapProgress),
            scaleY: interpolate(0.12, 1, flapProgress),
            y: interpolate(12, 0, flapProgress),
          }}
          className="absolute left-[24px] top-[-42px] z-20 h-[112px] w-[270px] origin-bottom"
          data-mailbox-layer="envelope-flap"
          initial={false}
          style={{ transformOrigin: "50% 100%" }}
          transition={{ type: "spring", stiffness: 135, damping: 20 }}
        >
          <div className="size-full [clip-path:polygon(0_100%,50%_0,100%_100%)] rounded-[4px] border border-[#d5ad75]/55 bg-[#f4d490] shadow-[0_-5px_12px_rgba(84,54,28,0.08)]" />
        </motion.div>
        <div className="absolute left-0 top-[70px] z-30 h-[154px] w-[318px] rounded-[9px] border border-[#d5ad75]/75 bg-[#f7dfaa] shadow-[inset_0_0_0_2px_rgba(255,249,221,0.35)]">
          <div className="absolute inset-x-0 top-0 h-full [clip-path:polygon(0_0,50%_52%,100%_0,100%_100%,0_100%)] border-t border-[#cfaa72]/45 bg-[#f3d59a]/48" />
        </div>
        <motion.div
          animate={{
            opacity: interpolate(1, 0, smoothStep(0.05, 0.5, flapProgress)),
            scaleY: interpolate(1, 0.08, flapProgress),
            y: interpolate(0, 6, flapProgress),
          }}
          className="absolute left-[24px] top-[70px] z-40 h-[112px] w-[270px] origin-top"
          initial={false}
          style={{ transformOrigin: "50% 0%" }}
          transition={{ type: "spring", stiffness: 150, damping: 20 }}
        >
          <div className="size-full [clip-path:polygon(0_0,100%_0,50%_100%)] rounded-[4px] border border-[#d5ad75]/55 bg-[#f6d99b]" />
        </motion.div>
      </motion.div>

      <motion.div
        aria-hidden="true"
        animate={{
          opacity:
            smoothStep(0.48, 0.58, boundedProgress) *
            (1 - smoothStep(0.68, 0.8, boundedProgress)),
          rotate: interpolate(4, -8, foldedLetterProgress) - foldedLetterArc * 3.5,
          scale: interpolate(0.48, 0.92, foldedLetterProgress),
          x: interpolate(48, -36, foldedLetterProgress),
          y: interpolate(164, -76, foldedLetterProgress) - foldedLetterArc * 42,
        }}
        className="absolute left-[230px] top-[410px] z-[58] h-[154px] w-[260px] overflow-hidden rounded-[8px] border border-[#d6ad73]/70 bg-[#fff0bd] shadow-[0_12px_18px_rgba(73,45,27,0.14),inset_0_0_0_4px_rgba(255,255,255,0.32)]"
        data-mailbox-layer="folded-letter"
        initial={false}
        style={{ transformOrigin: "50% 100%" }}
        transition={{ type: "spring", stiffness: 150, damping: 19 }}
      >
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover opacity-25 mix-blend-multiply"
          draggable={false}
          src={letterPaperSource}
        />
        <div className="absolute inset-x-6 top-[48px] h-px bg-[#c9a16f]/24" />
        <div className="absolute inset-x-6 top-[92px] h-px bg-[#c9a16f]/18" />
        <div className="absolute inset-x-0 top-0 h-1/2 border-b border-[#d2a66a]/34 bg-[#f8d99b]/34 [clip-path:polygon(0_0,100%_0,50%_100%)]" />
      </motion.div>

      <motion.div
        aria-hidden="true"
        animate={{
          opacity: smoothStep(0.62, 0.74, boundedProgress),
          rotate: interpolate(-5.5, 0, letterSettleProgress),
          scaleX: interpolate(0.5, 1, letterUnfoldProgress),
          scaleY: interpolate(0.34, 1, letterUnfoldProgress),
          x: interpolate(34, 0, letterSettleProgress),
          y: interpolate(122, 0, letterUnfoldProgress) - letterUnfoldArc * 34,
        }}
        className="absolute left-[136px] top-[342px] z-[68] h-[330px] w-[448px] rotate-[-0.8deg] overflow-hidden rounded-[10px] border border-[#d4aa72]/70 bg-[#fff3c8] shadow-[0_16px_24px_rgba(72,43,29,0.14),inset_0_0_0_5px_rgba(255,255,255,0.34)]"
        data-mailbox-layer="letter-paper"
        initial={false}
        style={{ transformOrigin: "center bottom" }}
        transition={{ type: "spring", stiffness: 132, damping: 20 }}
      >
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover opacity-25 mix-blend-multiply"
          draggable={false}
          src={letterPaperSource}
        />
        <div className="absolute inset-x-8 top-[84px] h-px bg-[#c9a16f]/28" />
        <div className="absolute inset-x-8 top-[158px] h-px bg-[#c9a16f]/20" />
        <div className="absolute inset-x-8 top-[236px] h-px bg-[#c9a16f]/18" />
        <motion.div
          aria-hidden="true"
          animate={{
            opacity: interpolate(0.5, 0, letterUnfoldProgress),
            scaleY: interpolate(1, 0.22, letterUnfoldProgress),
          }}
          className="absolute inset-x-0 top-0 h-1/2 origin-bottom border-b border-[#d1a15e]/35 bg-[linear-gradient(180deg,rgba(252,218,151,0.48),rgba(255,243,200,0.08))]"
          initial={false}
          transition={{ type: "spring", stiffness: 150, damping: 22 }}
        />
        <motion.div
          aria-hidden="true"
          animate={{ opacity: interpolate(0.3, 0, letterSettleProgress) }}
          className="absolute inset-y-7 left-1/2 w-px bg-[#bd935d]/30"
          initial={false}
          transition={{ type: "spring", stiffness: 150, damping: 22 }}
        />
      </motion.div>

      <motion.div
        animate={{
          opacity: textProgress,
          y: interpolate(18, 0, textProgress),
        }}
        className="pointer-events-none absolute inset-0 z-[82]"
        data-mailbox-layer="letter-text"
        initial={false}
        transition={{ type: "spring", stiffness: 170, damping: 20 }}
      >
        <PageTextLayer
          layerName="love-letter-mailbox-letter"
          nodes={textNodeContext.letterTextNodes}
        />
      </motion.div>

      <PageTextLayer
        layerName="love-letter-mailbox"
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

function createLoveLetterMailboxTextNodes(
  page: MechanismRendererProps["page"],
  {
    letterBodyText,
    letterTitleText,
    mailboxLabelText,
    openHintText,
    signatureText,
  }: {
    letterBodyText: string;
    letterTitleText: string;
    mailboxLabelText: string;
    openHintText: string;
    signatureText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  letterTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
} {
  const mailboxLabelBinding = mechanismSlotBinding("mailboxLabel");
  const openHintBinding = mechanismSlotBinding("openHint");
  const letterTitleBinding = mechanismSlotBinding("letterTitle");
  const letterBodyBinding = mechanismSlotBinding("letterBody");
  const signatureBinding = mechanismSlotBinding("signature");
  const stageTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: mailboxLabelBinding,
      hidden: hasMechanismSlotDoodle(page, "mailboxLabel"),
      label: "信箱标签",
      text: mailboxLabelText,
      variant: "mailbox-label",
    }),
    createTextNode(page, {
      binding: openHintBinding,
      hidden: hasMechanismSlotDoodle(page, "openHint"),
      label: "开信提示",
      text: openHintText,
      variant: "mailbox-hint",
    }),
  ];
  const letterTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: letterTitleBinding,
      hidden: hasMechanismSlotDoodle(page, "letterTitle"),
      label: "信纸标题",
      text: letterTitleText,
      variant: "mailbox-letter-title",
    }),
    createTextNode(page, {
      binding: letterBodyBinding,
      hidden: hasMechanismSlotDoodle(page, "letterBody"),
      label: "情书正文",
      text: letterBodyText,
      variant: "mailbox-letter-body",
    }),
    createTextNode(page, {
      binding: signatureBinding,
      hidden: hasMechanismSlotDoodle(page, "signature"),
      label: "落款",
      text: signatureText,
      variant: "mailbox-letter-signature",
    }),
  ];

  return {
    allTextNodes: [...stageTextNodes, ...letterTextNodes],
    letterTextNodes,
    stageTextNodes,
  };
}

function HorizontalMailboxSvg({
  doorProgress,
  flagProgress,
}: {
  doorProgress: number;
  flagProgress: number;
}) {
  const wakeY = Math.sin(flagProgress * Math.PI) * -5;
  const doorPath = mailboxDoorPath(doorProgress);
  const doorHighlightPath = mailboxDoorHighlightPath(doorProgress);

  return (
    <svg
      aria-hidden="true"
      className="absolute left-[82px] top-[130px] h-[404px] w-[556px] drop-shadow-[0_18px_22px_rgba(72,43,29,0.14)]"
      data-mailbox-layer="body"
      viewBox="0 0 556 404"
    >
      <defs>
        <linearGradient id="mailboxGreen" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2bbf8b" />
          <stop offset="0.54" stopColor="#18a578" />
          <stop offset="1" stopColor="#0f7e67" />
        </linearGradient>
        <linearGradient id="mailboxGreenShade" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#2ecf94" />
          <stop offset="1" stopColor="#0b705e" />
        </linearGradient>
        <linearGradient id="mailboxYellow" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#ffd65d" />
          <stop offset="1" stopColor="#d7a51d" />
        </linearGradient>
        <linearGradient id="mailboxPaper" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#f6d8a0" />
          <stop offset="1" stopColor="#deb477" />
        </linearGradient>
        <filter id="mailboxPaperNoise">
          <feTurbulence
            baseFrequency="0.86"
            numOctaves="2"
            result="noise"
            seed="17"
            type="fractalNoise"
          />
          <feColorMatrix
            in="noise"
            result="softNoise"
            type="matrix"
            values="0 0 0 0 0.4 0 0 0 0 0.31 0 0 0 0 0.19 0 0 0 .11 0"
          />
          <feBlend in="SourceGraphic" in2="softNoise" mode="multiply" />
        </filter>
      </defs>

      <g filter="url(#mailboxPaperNoise)" transform={`translate(0 ${wakeY})`}>
        <path
          d="M178 318 C190 306 207 300 224 306 C239 312 249 326 266 326 C285 326 294 311 312 309 C327 307 341 315 352 328"
          fill="none"
          opacity="0.9"
          stroke="#37a84a"
          strokeLinecap="round"
          strokeWidth="7"
        />
        <path
          d="M200 338 C212 324 228 323 242 336 C256 318 278 318 291 337 C304 319 324 322 338 341"
          fill="none"
          opacity="0.78"
          stroke="#42b64d"
          strokeLinecap="round"
          strokeWidth="7"
        />
        <path
          d="M220 232 H289 L302 340 C304 356 296 365 280 365 H244 C228 365 221 356 222 340 Z"
          fill="url(#mailboxYellow)"
          stroke="#272323"
          strokeLinejoin="round"
          strokeWidth="7"
        />
        <path
          d="M103 226 L101 137 C100 86 135 58 185 58 H312 C361 58 393 96 391 143 L388 226 Z"
          fill="url(#mailboxGreen)"
          stroke="#252222"
          strokeLinejoin="round"
          strokeWidth="8"
        />
        <path
          d="M122 212 L121 141 C120 102 145 79 188 79 H304 C342 79 366 109 366 143 L365 213"
          fill="none"
          opacity="0.34"
          stroke="#d7ed82"
          strokeLinecap="round"
          strokeWidth="9"
        />
        <path
          d="M353 64 C394 73 424 108 424 146 C424 184 396 217 357 226"
          fill="url(#mailboxYellow)"
          opacity={interpolate(0.94, 1, flagProgress)}
          stroke="#252222"
          strokeWidth="7"
        />
        <path
          d="M365 85 C394 94 413 119 413 147 C413 177 393 202 365 210"
          fill="none"
          stroke="#0e6f61"
          strokeLinecap="round"
          strokeWidth="9"
        />
        <path
          d="M373 102 C395 111 405 129 405 148 C405 168 393 187 374 195"
          fill="#261a16"
          opacity="0.88"
        />
        <path
          d="M126 240 H323 C337 240 346 249 346 262 V270 H102 V262 C102 249 112 240 126 240 Z"
          fill="#108066"
          opacity="0.82"
          stroke="#252222"
          strokeLinejoin="round"
          strokeWidth="7"
        />
        <rect
          fill="url(#mailboxPaper)"
          height="48"
          rx="9"
          stroke="#b17d3f"
          strokeWidth="3"
          width="178"
          x="135"
          y="136"
        />
        <path
          d="M151 158 C181 151 228 149 295 157"
          fill="none"
          opacity="0.26"
          stroke="#8d5a2e"
          strokeLinecap="round"
          strokeWidth="4"
        />
        <g
          data-mailbox-layer="door"
          opacity={interpolate(1, 0.96, doorProgress)}
        >
          <path
            d={doorPath}
            fill="url(#mailboxGreenShade)"
            stroke="#252222"
            strokeLinejoin="round"
            strokeWidth="7"
          />
          <path
            d={doorHighlightPath}
            fill="none"
            opacity="0.32"
            stroke="#d7ed82"
            strokeLinecap="round"
            strokeWidth="6"
          />
        </g>
        <path
          d="M92 227 C129 235 187 238 244 236 C293 234 335 231 389 226"
          fill="none"
          opacity="0.18"
          stroke="#f0f5b8"
          strokeLinecap="round"
          strokeWidth="9"
        />
        <path
          d="M105 236 C172 255 291 252 372 237"
          fill="none"
          opacity="0.12"
          stroke="#111"
          strokeLinecap="round"
          strokeWidth="11"
        />
        <path
          d="M178 54 C203 45 269 45 312 56"
          fill="none"
          opacity="0.22"
          stroke="#f3ffb2"
          strokeLinecap="round"
          strokeWidth="7"
        />
      </g>
    </svg>
  );
}

function mailboxDoorPath(progress: number) {
  return [
    `M ${interpolate(361, 366, progress)} ${interpolate(86, 216, progress)}`,
    `C ${interpolate(400, 400, progress)} ${interpolate(94, 224, progress)} ${interpolate(424, 433, progress)} ${interpolate(119, 250, progress)} ${interpolate(424, 456, progress)} ${interpolate(148, 282, progress)}`,
    `C ${interpolate(424, 445, progress)} ${interpolate(177, 314, progress)} ${interpolate(400, 421, progress)} ${interpolate(205, 337, progress)} ${interpolate(361, 388, progress)} ${interpolate(214, 334, progress)}`,
    `C ${interpolate(372, 379, progress)} ${interpolate(177, 296, progress)} ${interpolate(372, 373, progress)} ${interpolate(125, 255, progress)} ${interpolate(361, 366, progress)} ${interpolate(86, 216, progress)}`,
    "Z",
  ].join(" ");
}

function mailboxDoorHighlightPath(progress: number) {
  return [
    `M ${interpolate(374, 386, progress)} ${interpolate(107, 234, progress)}`,
    `C ${interpolate(397, 412, progress)} ${interpolate(115, 245, progress)} ${interpolate(411, 432, progress)} ${interpolate(130, 264, progress)} ${interpolate(413, 444, progress)} ${interpolate(148, 286, progress)}`,
    `C ${interpolate(414, 433, progress)} ${interpolate(168, 303, progress)} ${interpolate(398, 415, progress)} ${interpolate(188, 316, progress)} ${interpolate(374, 394, progress)} ${interpolate(197, 316, progress)}`,
  ].join(" ");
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
