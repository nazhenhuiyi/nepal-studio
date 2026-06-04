import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
import { cn } from "@/lib/utils";
import type { Asset, PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "../canvas/PageTextLayer";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotAssetSource,
  slotText,
} from "../data/mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "../canvas/page-layout";

const cameraLeft = 130;
const cameraTop = 110;
const cameraWidth = 460;
const cameraHeight = 360;
const cameraBodyPath =
  "M70 24H390C424 24 438 42 442 77L456 263C462 323 428 352 382 352H78C32 352-2 323 4 263L18 77C22 42 36 24 70 24Z";
const slotMouthOffsetY = 34;
const slotMouthFrameX = 54;
const slotMouthFrameY = 288 + slotMouthOffsetY;
const slotMouthFrameWidth = 352;
const slotMouthFrameHeight = 48;
const slotMouthFrameRadius = 20;
const slotMouthInsideX = 70;
const slotMouthInsideY = 302 + slotMouthOffsetY;
const slotMouthInsideWidth = 320;
const slotMouthInsideHeight = 25;
const slotMouthSeamY = 316 + slotMouthOffsetY;
const slotMouthLayerHeight = slotMouthFrameY + slotMouthFrameHeight + 12;
const cardWidth = 340;
const cardHeight = 430;
const cardLeft = cameraLeft + (cameraWidth - cardWidth) / 2;
const cardTop = cameraTop + 314 + slotMouthOffsetY;
const stageWidth = 720;
const stageHeight = 960;
const cardHiddenOffsetY = -176;
const photoCaptionLimit = 24;
const backNoteLimit = 64;
const dateLabelLimit = 12;

export function PolaroidMechanism({
  assets,
  canvasOuterClassName,
  canvasMode,
  editController,
  interactionState = "default",
  page,
  paperPreset,
}: MechanismRendererProps) {
  const isCanvasEditing = canvasMode === "edit";
  const slots = resolvedMechanismSlots(page.mechanism);
  const backNoteText = limitText(slotText(slots, "backNote"), backNoteLimit);
  const isReviewActivated = interactionState === "activated";
  const shouldShowActivatedBack = isReviewActivated && Boolean(backNoteText);
  const [isPrinted, setIsPrinted] = useState(isReviewActivated);
  const [isFlipped, setIsFlipped] = useState(shouldShowActivatedBack);
  const [flashPulse, setFlashPulse] = useState(0);
  const isCardVisible = isCanvasEditing || isPrinted;
  const cameraSvgId = useId().replace(/:/g, "");

  const captionText = limitText(slotText(slots, "photoCaption"), photoCaptionLimit);
  const captionBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "photoCaption",
  };
  const captionHidden = hasMechanismSlotDoodle(page, "photoCaption");

  const dateText = limitText(slotText(slots, "dateLabel"), dateLabelLimit);
  const dateBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "dateLabel",
  };
  const dateHidden = hasMechanismSlotDoodle(page, "dateLabel");

  const backNoteBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "backNote",
  };
  const backNoteHidden = hasMechanismSlotDoodle(page, "backNote");

  const hintText = slotText(slots, "shutterHint");
  const hintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "shutterHint",
  };
  const hintHidden = hasMechanismSlotDoodle(page, "shutterHint");
  const { allTextNodes, backTextNodes, frontTextNodes, hintTextNodes } =
    createPolaroidTextNodes(page, {
      backNoteBinding,
      backNoteHidden,
      backNoteText,
      captionBinding,
      captionHidden,
      captionText,
      dateBinding,
      dateHidden,
      dateText,
      hintBinding,
      hintHidden,
      hintText,
    });

  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const photoAsset = slotAsset(assets, slots, "photoAsset");
  const photoSource = assetImageSource(photoAsset);
  const photoDisplayMode = resolvePolaroidPhotoDisplayMode(photoAsset);

  useEffect(() => {
    if (interactionState === "activated") {
      setIsPrinted(true);
      setIsFlipped(Boolean(backNoteText));
      return;
    }

    setIsPrinted(false);
    setIsFlipped(false);
  }, [backNoteText, interactionState, page.id]);

  function printPhoto() {
    if (isCanvasEditing) {
      return;
    }

    setFlashPulse((current) => current + 1);
    setIsFlipped(false);
    setIsPrinted(true);
  }

  function toggleFlip() {
    if (isCanvasEditing || !isCardVisible) {
      return;
    }

    setIsFlipped((current) => !current);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing || (event.key !== "Enter" && event.key !== " ")) {
      return;
    }

    event.preventDefault();

    if (isCardVisible) {
      toggleFlip();
      return;
    }

    printPhoto();
  }

  function handleShutterClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    printPhoto();
  }

  function handleCardClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    toggleFlip();
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "拍立得页"}，按下快门洗出照片，点击相纸查看背面留言`}
      className={cn(
        "select-none bg-[#eef4f6] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      data-polaroid-review={isReviewActivated ? "activated" : "default"}
      data-polaroid-state={
        isCardVisible ? (isFlipped ? "printed-back" : "printed-front") : "camera"
      }
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={backgroundSource}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.1),rgba(37,89,159,0.05))]" />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-10 select-none"
        data-polaroid-layer="camera-shadow-card"
        style={{
          height: slotMouthLayerHeight,
          left: cameraLeft,
          top: cameraTop,
          width: cameraWidth,
        }}
      >
        <PolaroidCameraShadowCard idPrefix={`${cameraSvgId}-shadow-card`} />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-20 select-none"
        style={{
          height: cameraHeight,
          left: cameraLeft,
          top: cameraTop,
          width: cameraWidth,
        }}
      >
        <PolaroidCameraBackLayer idPrefix={`${cameraSvgId}-back`} />
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-[75] select-none"
        data-polaroid-layer="slot-upper-lip"
        style={{
          height: slotMouthLayerHeight,
          left: cameraLeft,
          top: cameraTop,
          width: cameraWidth,
        }}
      >
        <PolaroidSlotMouthLipLayer idPrefix={`${cameraSvgId}-mouth-upper`} lip="upper" />
      </div>

      <motion.button
        aria-label="按下拍立得快门"
        className="absolute z-[60] grid place-items-center border-0 bg-transparent p-0 outline-none"
        data-polaroid-layer="camera"
        disabled={isCanvasEditing}
        style={{
          height: cameraHeight,
          left: cameraLeft,
          top: cameraTop,
          width: cameraWidth,
        }}
        type="button"
        whileTap={isCanvasEditing ? undefined : { scale: 0.985 }}
        onClick={handleShutterClick}
      >
        <div
          aria-hidden="true"
          className="size-full select-none"
        >
          <PolaroidCameraFrontLayer
            flashPulse={flashPulse}
            idPrefix={`${cameraSvgId}-front`}
          />
        </div>
      </motion.button>

      <motion.button
        aria-hidden={!isCardVisible}
        aria-label={isFlipped ? "翻回拍立得正面" : "翻到拍立得背面"}
        className="absolute z-50 border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#2459bc]/45"
        data-polaroid-layer="paper"
        disabled={isCanvasEditing || !isCardVisible}
        animate={{
          opacity: isCardVisible ? 1 : 0,
          rotate: isCardVisible ? -0.8 : -2.4,
          y: isCardVisible ? 0 : cardHiddenOffsetY,
        }}
        initial={false}
        style={{
          height: cardHeight,
          left: cardLeft,
          perspective: 1100,
          pointerEvents: isCardVisible ? "auto" : "none",
          top: cardTop,
          width: cardWidth,
        }}
        transition={{
          opacity: { duration: isCardVisible ? 0.22 : 0.12 },
          rotate: { damping: 19, stiffness: 92, type: "spring" },
          y: { damping: 18, stiffness: 76, type: "spring" },
        }}
        type="button"
        onClick={handleCardClick}
      >
        <div
          className="relative size-full transition-transform duration-500 ease-out"
          style={{
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
            transformStyle: "preserve-3d",
          }}
        >
          <div className="absolute inset-0 overflow-hidden rounded-[6px] border border-[#886f4c]/15 bg-[#fffaf0] p-[18px_18px_34px] shadow-[0_18px_28px_rgba(86,58,35,0.17),0_7px_10px_rgba(86,58,35,0.08),inset_0_0_0_6px_rgba(255,255,255,0.34)] [backface-visibility:hidden]">
            <div
              className="relative h-[292px] overflow-hidden rounded-[4px] bg-[#ddd5c1] shadow-[inset_0_0_0_1px_rgba(47,38,31,0.14)]"
              data-polaroid-layer="photo-frame"
            >
              {photoSource ? (
                <motion.img
                  alt={captionText || fieldText(photoAsset?.title) || "拍立得照片"}
                  animate={{
                    filter: isCardVisible
                      ? [
                          "brightness(1.24) contrast(0.82) saturate(0.62) sepia(0.14)",
                          "brightness(1.08) contrast(0.94) saturate(0.86) sepia(0.06)",
                          "brightness(1) contrast(1) saturate(1) sepia(0.02)",
                        ]
                      : "brightness(1.24) contrast(0.82) saturate(0.62) sepia(0.14)",
                  }}
                  className={cn(
                    "size-full",
                    photoDisplayMode === "contain" ? "object-contain p-1" : "object-cover"
                  )}
                  data-polaroid-fit={photoDisplayMode}
                  data-polaroid-layer="photo-image"
                  draggable={false}
                  initial={false}
                  src={photoSource}
                  transition={{ duration: 3.1, ease: "easeOut", times: [0, 0.45, 1] }}
                />
              ) : null}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-30 mix-blend-overlay"
                style={{
                  background:
                    "radial-gradient(circle at 16% 22%, rgba(255, 247, 218, 0.42), transparent 32%), radial-gradient(circle at 82% 72%, rgba(58, 122, 164, 0.22), transparent 34%), linear-gradient(180deg, rgba(255,255,255,0.1), rgba(112,84,55,0.18))",
                }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-multiply"
                style={{
                  background:
                    "repeating-radial-gradient(circle at 28% 32%, rgba(38, 29, 20, 0.14) 0 1px, transparent 1px 5px), repeating-linear-gradient(0deg, rgba(255,255,255,0.12) 0 1px, transparent 1px 9px)",
                }}
              />
              <motion.span
                aria-hidden="true"
                animate={{
                  opacity: isCardVisible ? [0.76, 0.48, 0.14, 0.04] : 0.76,
                }}
                className="pointer-events-none absolute inset-0 mix-blend-lighten"
                initial={false}
                style={{
                  background:
                    "radial-gradient(circle at 48% 34%, rgba(255,255,255,0.86), transparent 118px), linear-gradient(180deg, rgba(255,253,244,0.96), rgba(235,232,220,0.82) 58%, rgba(54,45,32,0.12))",
                }}
                transition={{
                  duration: 2.8,
                  ease: "easeOut",
                  times: [0, 0.35, 0.72, 1],
                }}
              />
              <motion.span
                aria-hidden="true"
                animate={{
                  opacity: isCardVisible ? [0, 0.58, 0.16] : 0,
                  y: isCardVisible ? [18, 2, -8] : 18,
                }}
                className="pointer-events-none absolute inset-x-[-14px] top-[-24px] h-[112px] blur-[9px] mix-blend-screen"
                initial={false}
                style={{
                  background:
                    "linear-gradient(105deg, transparent 0 18%, rgba(255,255,255,0.46) 36%, rgba(179,211,229,0.28) 50%, transparent 72% 100%)",
                }}
                transition={{ duration: 2.4, delay: 0.18, ease: "easeOut" }}
              />
            </div>
            <CanvasOffsetLayer>
              <PageTextLayer layerName="polaroid-front" nodes={frontTextNodes} />
            </CanvasOffsetLayer>
            <PageDecorationLayer
              anchor={{
                type: "mechanismPart",
                partId: "polaroid-paper",
                side: "front",
              }}
              page={page}
            />
          </div>

          <div
            className="absolute inset-0 overflow-hidden rounded-[6px] border border-[#886f4c]/15 bg-[linear-gradient(135deg,#fffdf4,#f3ead8_72%,#e6d6ba)] shadow-[0_18px_28px_rgba(86,58,35,0.17),0_7px_10px_rgba(86,58,35,0.08),inset_0_0_0_6px_rgba(255,255,255,0.34)] [backface-visibility:hidden]"
            style={{ transform: "rotateY(180deg)" }}
          >
            <div
              aria-hidden="true"
              className="absolute inset-[20px] rounded-[5px] border border-dashed border-[#7a4f32]/25"
            />
            <span
              aria-hidden="true"
              className="absolute left-[28px] top-[34px] rounded-full border border-[#2459bc]/20 bg-[#2459bc]/10 px-2.5 py-1 text-[0.62rem] font-bold tracking-[0.08em] text-[#2459bc]"
            >
              MEMORY SNAPSHOT
            </span>
            <CanvasOffsetLayer>
              <PageTextLayer layerName="polaroid-back" nodes={backTextNodes} />
            </CanvasOffsetLayer>
            <PageDecorationLayer
              anchor={{
                type: "mechanismPart",
                partId: "polaroid-paper",
                side: "back",
              }}
              page={page}
            />
          </div>
        </div>
      </motion.button>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-[40] select-none"
        data-polaroid-layer="slot-lower-lip"
        style={{
          height: slotMouthLayerHeight,
          left: cameraLeft,
          top: cameraTop,
          width: cameraWidth,
        }}
      >
        <PolaroidSlotMouthLipLayer idPrefix={`${cameraSvgId}-mouth-lower`} lip="lower" />
      </div>

      <PolaroidFlashLayer flashPulse={flashPulse} />

      {!isCardVisible || isCanvasEditing ? (
        <PageTextLayer layerName="polaroid" nodes={hintTextNodes} />
      ) : null}

      <MechanismCanvasEditLayer
        editController={editController}
        page={page}
        textNodes={allTextNodes}
      />
    </MechanismCanvasFrame>
  );
}

function PolaroidFlashLayer({ flashPulse }: { flashPulse: number }) {
  const shouldFlash = flashPulse > 0;

  return (
    <motion.div
      aria-hidden="true"
      animate={
        shouldFlash
          ? {
              opacity: [0, 0.96, 0.48, 0.18, 0],
            }
          : { opacity: 0 }
      }
      className="pointer-events-none absolute inset-0 z-[90] overflow-hidden"
      data-polaroid-layer="flash"
      initial={{ opacity: 0 }}
      key={flashPulse}
      style={{
        background:
          "radial-gradient(circle at 50% 31%, rgba(255,255,255,0.98) 0 7%, rgba(255,248,218,0.86) 11%, rgba(255,236,167,0.36) 25%, transparent 50%), radial-gradient(circle at 50% 40%, rgba(180,226,255,0.42), transparent 48%), linear-gradient(180deg, rgba(255,255,255,0.26), transparent 68%)",
      }}
      transition={{
        duration: 1.45,
        ease: [0.16, 1, 0.3, 1],
        times: [0, 0.06, 0.2, 0.72, 1],
      }}
    >
      <motion.span
        aria-hidden="true"
        animate={
          shouldFlash
            ? {
                opacity: [0, 1, 0.52, 0],
                scale: [0.32, 1.18, 1.7, 2.2],
              }
            : { opacity: 0, scale: 0.32 }
        }
        className="absolute rounded-full blur-[2px]"
        initial={{ opacity: 0, scale: 0.32 }}
        style={{
          background:
            "radial-gradient(circle, rgba(255,255,255,1) 0 18%, rgba(255,246,194,0.82) 28%, rgba(255,221,126,0.32) 46%, transparent 68%)",
          height: 170,
          left: cameraLeft + 145,
          mixBlendMode: "screen",
          top: cameraTop + 42,
          width: 170,
        }}
        transition={{
          duration: 0.72,
          ease: "easeOut",
          times: [0, 0.12, 0.42, 1],
        }}
      />
    </motion.div>
  );
}

function PolaroidCameraShadowCard({ idPrefix }: { idPrefix: string }) {
  return (
    <svg
      aria-hidden="true"
      className="block size-full"
      focusable="false"
      preserveAspectRatio="none"
      viewBox={`0 0 460 ${slotMouthLayerHeight}`}
    >
      <defs>
        <filter id={`${idPrefix}-shadow`} x="-16%" y="-14%" width="132%" height="132%">
          <feDropShadow dx="0" dy="14" floodColor="#255a9f" floodOpacity="0.12" stdDeviation="12" />
          <feDropShadow dx="0" dy="4" floodColor="#5d402b" floodOpacity="0.08" stdDeviation="4" />
        </filter>
      </defs>
      <path d={cameraBodyPath} fill="#fff8ee" filter={`url(#${idPrefix}-shadow)`} />
    </svg>
  );
}

function PolaroidCameraBackLayer({ idPrefix }: { idPrefix: string }) {
  return (
    <svg
      aria-hidden="true"
      className="block size-full"
      focusable="false"
      preserveAspectRatio="none"
      viewBox="0 0 460 360"
    >
      <defs>
        <linearGradient id={`${idPrefix}-body`} x1="70" x2="410" y1="24" y2="352">
          <stop offset="0" stopColor="#fff8ee" />
          <stop offset="0.58" stopColor="#d9edf8" />
          <stop offset="1" stopColor="#98c9e8" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-slot`} x1="70" x2="390" y1="302" y2="325">
          <stop offset="0" stopColor="#111923" />
          <stop offset="0.5" stopColor="#02070b" />
          <stop offset="1" stopColor="#1b2734" />
        </linearGradient>
      </defs>
      <path
        d={cameraBodyPath}
        fill={`url(#${idPrefix}-body)`}
        opacity="0.88"
      />
      <path
        d="M24 160H436L450 278C452 292 445 300 431 300H29C15 300 8 292 10 278L24 160Z"
        fill="#b7ddf3"
        opacity="0.72"
      />
      <rect
        fill="#6da9d4"
        height="48"
        opacity="0.84"
        rx="20"
        stroke="#437da9"
        strokeOpacity="0.35"
        width="352"
        x="54"
        y="288"
      />
      <rect fill={`url(#${idPrefix}-slot)`} height="24" rx="7" width="320" x="70" y="302" />
      <path
        d="M88 326H372L360 347H100Z"
        fill="#1c2c3c"
        opacity="0.18"
      />
    </svg>
  );
}

function PolaroidCameraFrontLayer({
  flashPulse,
  idPrefix,
}: {
  flashPulse: number;
  idPrefix: string;
}) {
  const shouldFlash = flashPulse > 0;

  return (
    <svg
      aria-hidden="true"
      className="block size-full"
      focusable="false"
      preserveAspectRatio="none"
      viewBox="0 0 460 360"
    >
      <defs>
        <linearGradient id={`${idPrefix}-cream`} x1="76" x2="382" y1="18" y2="170">
          <stop offset="0" stopColor="#fff9ef" />
          <stop offset="0.58" stopColor="#efe5d8" />
          <stop offset="1" stopColor="#d9c9b4" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-blue`} x1="26" x2="430" y1="154" y2="340">
          <stop offset="0" stopColor="#d8effb" />
          <stop offset="0.46" stopColor="#a8d4ee" />
          <stop offset="1" stopColor="#79b1d7" />
        </linearGradient>
        <radialGradient id={`${idPrefix}-lensGlass`} cx="42%" cy="36%" r="62%">
          <stop offset="0" stopColor="#7f8f98" />
          <stop offset="0.18" stopColor="#25313a" />
          <stop offset="0.58" stopColor="#090b0e" />
          <stop offset="1" stopColor="#4f463e" />
        </radialGradient>
        <filter id={`${idPrefix}-paperLift`} x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="3" floodColor="#4b3827" floodOpacity="0.18" stdDeviation="1.8" />
        </filter>
        <filter id={`${idPrefix}-deepShadow`} x="-15%" y="-15%" width="130%" height="130%">
          <feDropShadow dx="0" dy="8" floodColor="#44301e" floodOpacity="0.24" stdDeviation="5" />
        </filter>
        <filter id={`${idPrefix}-flashGlow`} x="-55%" y="-75%" width="210%" height="250%">
          <feGaussianBlur in="SourceGraphic" result="blur" stdDeviation="8" />
          <feColorMatrix
            in="blur"
            result="warmGlow"
            values="1 0 0 0 0.08 0 1 0 0 0.04 0 0 1 0 -0.08 0 0 0 0.86 0"
          />
          <feMerge>
            <feMergeNode in="warmGlow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <clipPath id={`${idPrefix}-bodyClip`}>
          <path d={cameraBodyPath} />
        </clipPath>
        <mask id={`${idPrefix}-frontCutout`} maskUnits="userSpaceOnUse">
          <rect fill="white" height="360" width="460" />
          <rect
            fill="black"
            height={slotMouthInsideHeight}
            rx="7"
            width={slotMouthInsideWidth}
            x={slotMouthInsideX}
            y={slotMouthInsideY}
          />
        </mask>
      </defs>

      <g mask={`url(#${idPrefix}-frontCutout)`}>
        <path
          d={cameraBodyPath}
          fill={`url(#${idPrefix}-cream)`}
          stroke="#b7a58d"
          strokeOpacity="0.4"
          strokeWidth="1.4"
        />
        <g clipPath={`url(#${idPrefix}-bodyClip)`}>
        <path
          d="M24 154H436L449 274C451 288 444 297 430 297H30C16 297 9 288 11 274L24 154Z"
          fill={`url(#${idPrefix}-blue)`}
        />
        <path d="M19 269H441L444 289H16Z" fill="#fff8ed" opacity="0.92" />
        <path d="M15 292H445L453 354H7Z" fill="#9bcae6" opacity="0.88" />
        <g fill="none" strokeLinecap="round" strokeWidth="16">
          <path d="M446 188C396 216 361 266 346 344" stroke="#d35e52" />
          <path d="M462 200C411 229 378 275 363 348" stroke="#f0ca5d" />
          <path d="M478 212C428 241 396 283 382 350" stroke="#9eb86e" />
        </g>
        </g>

        <path
          d="M188 29H272C289 29 298 39 300 56L307 132C309 151 298 164 280 164H180C162 164 151 151 153 132L160 56C162 39 171 29 188 29Z"
          fill="#f6eee1"
          filter={`url(#${idPrefix}-paperLift)`}
          stroke="#d7c7b2"
          strokeOpacity="0.66"
        />
        <rect fill="#2f7eb8" height="67" rx="14" width="72" x="194" y="55" />
        <rect fill="#162535" height="45" rx="8" width="48" x="206" y="66" />
        <rect fill="#bdb4a6" height="21" rx="3" width="22" x="219" y="78" />

        <g filter={`url(#${idPrefix}-paperLift)`}>
          <rect fill="#282421" height="48" rx="6" width="42" x="66" y="92" />
          <rect fill="#f5efe4" height="18" rx="2" width="17" x="79" y="107" />
          <rect fill="#111111" height="10" rx="1.5" width="9" x="83" y="111" />
        </g>

        <g filter={`url(#${idPrefix}-paperLift)`}>
          <rect fill="#eee9df" height="45" rx="10" stroke="#786d60" strokeOpacity="0.58" width="86" x="326" y="82" />
          <rect fill="#b8b2a7" height="31" rx="6" width="70" x="334" y="89" />
          {Array.from({ length: 9 }).map((_, index) => (
            <rect
              fill="#f7f0e4"
              height="29"
              key={index}
              opacity={index % 2 === 0 ? 0.68 : 0.36}
              rx="2"
              width="4"
              x={340 + index * 7}
              y="90"
            />
          ))}
        </g>
        <motion.g
          animate={
            shouldFlash
              ? {
                  opacity: [0, 1, 0.98, 0.44, 0],
                }
              : { opacity: 0 }
          }
          data-polaroid-layer="flash-bulb"
          filter={`url(#${idPrefix}-flashGlow)`}
          initial={{ opacity: 0 }}
          key={`flash-bulb-${flashPulse}`}
          transition={{
            duration: 1.8,
            ease: [0.16, 1, 0.3, 1],
            times: [0, 0.04, 0.46, 0.76, 1],
          }}
        >
          <ellipse cx="369" cy="106" fill="#fff6bf" opacity="0.5" rx="62" ry="44" />
          <rect fill="#fffefa" height="45" rx="10" width="86" x="326" y="82" />
          <rect fill="#ffffff" height="31" rx="6" width="70" x="334" y="89" />
          {Array.from({ length: 9 }).map((_, index) => (
            <rect
              fill="#ffffff"
              height="29"
              key={index}
              opacity={index % 2 === 0 ? 0.98 : 0.78}
              rx="2"
              width="4"
              x={340 + index * 7}
              y="90"
            />
          ))}
        </motion.g>
        <circle cx="340" cy="143" fill="#2d2925" r="9" />
        <circle cx="374" cy="142" fill="#d9d0c3" r="5" />

        <g filter={`url(#${idPrefix}-paperLift)`}>
          <circle cx="92" cy="186" fill="#fbf5ea" r="31" />
          <circle cx="92" cy="186" fill="#6fa7d1" r="23" />
        </g>
        <rect fill="#70abd3" height="18" rx="7" width="42" x="76" y="17" />

        <g filter={`url(#${idPrefix}-deepShadow)`}>
          <circle cx="230" cy="209" fill="#f8f0e4" r="89" />
          <circle cx="230" cy="209" fill="#acd7ef" r="74" />
          <circle cx="230" cy="209" fill="#f7efe2" r="58" />
          <circle cx="230" cy="209" fill="#6fa9d2" r="43" />
          {Array.from({ length: 28 }).map((_, index) => (
            <line
              key={index}
              opacity="0.28"
              stroke="#2f74aa"
              strokeWidth="1"
              transform={`rotate(${index * 12.857} 230 209)`}
              x1="230"
              x2="230"
              y1="168"
              y2="186"
            />
          ))}
          <circle cx="230" cy="209" fill={`url(#${idPrefix}-lensGlass)`} r="28" />
          <circle cx="230" cy="209" fill="#1a1d20" r="18" />
          <ellipse cx="218" cy="194" fill="#fff4df" opacity="0.75" rx="8" ry="12" transform="rotate(35 218 194)" />
        </g>
      </g>
    </svg>
  );
}

type PolaroidSlotMouthLip = "upper" | "lower";

function PolaroidSlotMouthLipLayer({
  idPrefix,
  lip,
}: {
  idPrefix: string;
  lip: PolaroidSlotMouthLip;
}) {
  const clipY = lip === "upper" ? 0 : slotMouthSeamY;
  const clipHeight =
    lip === "upper" ? slotMouthSeamY : slotMouthLayerHeight - slotMouthSeamY;

  return (
    <svg
      aria-hidden="true"
      className="block size-full"
      focusable="false"
      preserveAspectRatio="none"
      viewBox={`0 0 460 ${slotMouthLayerHeight}`}
    >
      <defs>
        <linearGradient
          id={`${idPrefix}-frame`}
          x1={slotMouthFrameX}
          x2={slotMouthFrameX + slotMouthFrameWidth}
          y1={slotMouthFrameY}
          y2={slotMouthFrameY + slotMouthFrameHeight}
        >
          <stop offset="0" stopColor="#93cdeb" />
          <stop offset="0.48" stopColor="#438bbe" />
          <stop offset="1" stopColor="#75b1d6" />
        </linearGradient>
        <linearGradient
          id={`${idPrefix}-lowerFrame`}
          x1={slotMouthFrameX}
          x2={slotMouthFrameX + slotMouthFrameWidth}
          y1={slotMouthSeamY}
          y2={slotMouthFrameY + slotMouthFrameHeight}
        >
          <stop offset="0" stopColor="#93cdeb" />
          <stop offset="0.58" stopColor="#89c6e5" />
          <stop offset="1" stopColor="#7fbddd" />
        </linearGradient>
        <linearGradient
          id={`${idPrefix}-inside`}
          x1={slotMouthInsideX + 6}
          x2={slotMouthInsideX + slotMouthInsideWidth - 6}
          y1={slotMouthInsideY - 2}
          y2={slotMouthInsideY + slotMouthInsideHeight}
        >
          <stop offset="0" stopColor="#283746" />
          <stop offset="0.4" stopColor="#060b12" />
          <stop offset="0.74" stopColor="#141f2a" />
          <stop offset="1" stopColor="#03070c" />
        </linearGradient>
        <filter id={`${idPrefix}-lowerShadow`} x="-12%" y="-45%" width="124%" height="210%">
          <feGaussianBlur in="SourceAlpha" result="blur" stdDeviation="4" />
          <feOffset dy="5" in="blur" result="offsetBlur" />
          <feFlood floodColor="#111820" floodOpacity="0.18" result="shadowColor" />
          <feComposite in="shadowColor" in2="offsetBlur" operator="in" />
        </filter>
        <clipPath id={`${idPrefix}-clip`}>
          <rect height={clipHeight} width="460" x="0" y={clipY} />
        </clipPath>
      </defs>

      <g clipPath={`url(#${idPrefix}-clip)`}>
        {lip === "lower" ? (
          <rect
            fill="#111820"
            filter={`url(#${idPrefix}-lowerShadow)`}
            height={slotMouthFrameHeight}
            rx={slotMouthFrameRadius}
            width={slotMouthFrameWidth}
            x={slotMouthFrameX}
            y={slotMouthFrameY}
          />
        ) : null}
        <g>
          <rect
            fill={`url(#${idPrefix}-${lip === "lower" ? "lowerFrame" : "frame"})`}
            height={slotMouthFrameHeight}
            rx={slotMouthFrameRadius}
            stroke="#2d6f9e"
            strokeOpacity="0.4"
            width={slotMouthFrameWidth}
            x={slotMouthFrameX}
            y={slotMouthFrameY}
          />
          <rect
            fill={`url(#${idPrefix}-inside)`}
            height={slotMouthInsideHeight}
            rx="7"
            width={slotMouthInsideWidth}
            x={slotMouthInsideX}
            y={slotMouthInsideY}
          />
          <rect
            fill="#01050a"
            height="11"
            opacity="0.9"
            rx="4"
            width="306"
            x={slotMouthInsideX + 7}
            y={slotMouthInsideY + 2}
          />
          <path
            d={`M88 ${317 + slotMouthOffsetY}H372`}
            fill="none"
            opacity="0.34"
            stroke="#9fb4c1"
            strokeLinecap="round"
            strokeWidth="2"
          />
          <rect
            fill="#121923"
            height="26"
            rx="6"
            width="15"
            x={slotMouthInsideX}
            y={301 + slotMouthOffsetY}
          />
          <rect
            fill="#121923"
            height="26"
            rx="6"
            width="15"
            x={slotMouthInsideX + slotMouthInsideWidth - 15}
            y={301 + slotMouthOffsetY}
          />
          <path
            d={`M83 ${327 + slotMouthOffsetY}H377`}
            fill="none"
            opacity="0.42"
            stroke="#d7effc"
            strokeLinecap="round"
            strokeWidth="3"
          />
        </g>
      </g>
    </svg>
  );
}

function CanvasOffsetLayer({ children }: { children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute z-[70]"
      style={{
        height: stageHeight,
        left: -cardLeft,
        top: -cardTop,
        width: stageWidth,
      }}
    >
      {children}
    </div>
  );
}

function createPolaroidTextNodes(
  page: MechanismRendererProps["page"],
  {
    backNoteBinding,
    backNoteHidden,
    backNoteText,
    captionBinding,
    captionHidden,
    captionText,
    dateBinding,
    dateHidden,
    dateText,
    hintBinding,
    hintHidden,
    hintText,
  }: {
    backNoteBinding: PageTextBinding;
    backNoteHidden: boolean;
    backNoteText: string;
    captionBinding: PageTextBinding;
    captionHidden: boolean;
    captionText: string;
    dateBinding: PageTextBinding;
    dateHidden: boolean;
    dateText: string;
    hintBinding: PageTextBinding;
    hintHidden: boolean;
    hintText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  backTextNodes: PageTextLayerNode[];
  frontTextNodes: PageTextLayerNode[];
  hintTextNodes: PageTextLayerNode[];
} {
  const frontTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: captionBinding,
      hidden: captionHidden,
      label: "照片短句",
      text: captionText,
      variant: "polaroid-caption",
    }),
    createTextNode(page, {
      binding: dateBinding,
      hidden: dateHidden,
      label: "日期标签",
      text: dateText,
      variant: "polaroid-date",
    }),
  ];
  const backTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: backNoteBinding,
      hidden: backNoteHidden,
      label: "背面隐藏话",
      text: backNoteText,
      variant: "polaroid-back-note",
    }),
  ];
  const hintTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: hintBinding,
      hidden: hintHidden,
      label: "快门提示",
      text: hintText,
      variant: "polaroid-hint",
    }),
  ];

  return {
    allTextNodes: [...frontTextNodes, ...backTextNodes, ...hintTextNodes],
    backTextNodes,
    frontTextNodes,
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

function limitText(value: string, limit: number) {
  return Array.from(value.trim()).slice(0, limit).join("");
}

type ImageDisplayMode = "contain" | "cover";

const detailPreservingCapabilities = new Set<NonNullable<Asset["capabilities"]>[number]>([
  "comic-panel",
  "label-card",
  "magnet-card",
  "photo-card",
  "stamp",
  "transparent-cutout",
]);

function resolvePolaroidPhotoDisplayMode(asset?: Asset): ImageDisplayMode {
  if (hasDetailPreservingCapability(asset)) {
    return "contain";
  }

  const aspectRatio = assetAspectRatio(asset);

  if (aspectRatio && (aspectRatio < 0.72 || aspectRatio > 1.42)) {
    return "contain";
  }

  return "cover";
}

function hasDetailPreservingCapability(asset?: Asset) {
  return Boolean(
    asset?.capabilities?.some((capability) =>
      detailPreservingCapabilities.has(capability)
    )
  );
}

function assetAspectRatio(asset?: Asset) {
  const width = asset?.file?.width;
  const height = asset?.file?.height;

  if (!width || !height || width <= 0 || height <= 0) {
    return undefined;
  }

  return width / height;
}
