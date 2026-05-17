import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type TouchEvent,
} from "react";
import { motion } from "motion/react";
import { PageDoodleLayer } from "@/components/doodles/PageDoodleLayer";
import {
  hasMechanismSlotDoodle,
  hasPageFieldDoodle,
} from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import {
  assetDescription,
  assetImageSource,
  fieldText,
  slotAsset,
  slotText,
} from "./mechanism-data";

type SpotlightPosition = {
  x: number;
  y: number;
};

type SpotlightStyle = CSSProperties & {
  "--reveal-x": string;
  "--reveal-y": string;
};

type RevealMaskStyle = CSSProperties;

const spotlightBounds = {
  maxX: 84,
  maxY: 80,
  minX: 16,
  minY: 18,
};

const spotlightMask =
  "radial-gradient(ellipse 122px 148px at var(--reveal-x) var(--reveal-y), black 0%, black 44%, rgba(0,0,0,0.72) 56%, transparent 76%)";

const handwrittenStyle: CSSProperties = {
  fontFamily: '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
};

export function LightRevealMechanism({
  assets,
  canvasOuterClassName,
  page,
}: MechanismRendererProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);
  const [spotlight, setSpotlight] = useState<SpotlightPosition>({
    x: 70,
    y: 35,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const slots = page.mechanism.slots;
  const backgroundAsset = slotAsset(assets, slots, "backgroundAsset");
  const backgroundImageSource = assetImageSource(backgroundAsset);
  const canRenderBackgroundImage = Boolean(backgroundImageSource) && !imageFailed;
  const surfaceText =
    slotText(slots, "darkLayerText") ||
    fieldText(page.caption) ||
    "只是普通的一天";
  const revealText =
    slotText(slots, "revealText") ||
    fieldText(page.hiddenNote) ||
    "但它后来会发光。";
  const hasExplicitRevealText = Boolean(slotText(slots, "revealText"));
  const revealHint = slotText(slots, "revealHint") || "移开这片光";
  const visibleText = surfaceText;
  const hasSurfaceTextDoodle =
    hasMechanismSlotDoodle(page, "darkLayerText") ||
    (!slotText(slots, "darkLayerText") && hasPageFieldDoodle(page, "caption"));
  const hasRevealTextDoodle =
    hasMechanismSlotDoodle(page, "revealText") ||
    (!hasExplicitRevealText && hasPageFieldDoodle(page, "hiddenNote"));
  const revealLayerDoodles = (page.doodles ?? []).filter((doodle) =>
    isRevealLayerDoodle(doodle, hasExplicitRevealText)
  );
  const stageDoodles = (page.doodles ?? []).filter(
    (doodle) => !isRevealLayerDoodle(doodle, hasExplicitRevealText)
  );
  const backgroundTitle = fieldText(backgroundAsset?.title) || "空教室和窗边光";
  const backgroundDetail =
    assetDescription(backgroundAsset) ||
    "等待真实照片后，这里会换成教室、窗光或课桌底图。";
  const spotlightStyle: SpotlightStyle = {
    "--reveal-x": `${spotlight.x}%`,
    "--reveal-y": `${spotlight.y}%`,
    touchAction: "none",
  };
  const revealStyle: RevealMaskStyle = {
    WebkitMaskImage: spotlightMask,
    maskImage: spotlightMask,
  };

  function updateSpotlight(next: SpotlightPosition) {
    const bounded = {
      x: clamp(next.x, spotlightBounds.minX, spotlightBounds.maxX),
      y: clamp(next.y, spotlightBounds.minY, spotlightBounds.maxY),
    };

    stageRef.current?.style.setProperty("--reveal-x", `${bounded.x}%`);
    stageRef.current?.style.setProperty("--reveal-y", `${bounded.y}%`);
    setSpotlight(bounded);
  }

  function moveSpotlight(
    clientX: number,
    clientY: number,
    element = stageRef.current
  ) {
    const rect = element?.getBoundingClientRect();

    if (!rect) {
      return;
    }

    updateSpotlight({
      x: ((clientX - rect.left) / rect.width) * 100,
      y: ((clientY - rect.top) / rect.height) * 100,
    });
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    isDraggingRef.current = true;
    setIsDragging(true);
    moveSpotlight(event.clientX, event.clientY, event.currentTarget);
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!isDraggingRef.current) {
      return;
    }

    event.preventDefault();
    moveSpotlight(event.clientX, event.clientY, event.currentTarget);
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    isDraggingRef.current = false;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    setIsDragging(false);
  }

  function handleMouseDown(event: MouseEvent<HTMLDivElement>) {
    event.preventDefault();
    isDraggingRef.current = true;
    setIsDragging(true);
    moveSpotlight(event.clientX, event.clientY, event.currentTarget);
  }

  function handleMouseMove(event: MouseEvent<HTMLDivElement>) {
    if (!isDraggingRef.current && event.buttons !== 1) {
      return;
    }

    event.preventDefault();
    moveSpotlight(event.clientX, event.clientY, event.currentTarget);
  }

  function handleMouseUp() {
    isDraggingRef.current = false;
    setIsDragging(false);
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];

    if (!touch) {
      return;
    }

    event.preventDefault();
    isDraggingRef.current = true;
    setIsDragging(true);
    moveSpotlight(touch.clientX, touch.clientY);
  }

  function handleTouchMove(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];

    if (!touch || !isDraggingRef.current) {
      return;
    }

    event.preventDefault();
    moveSpotlight(touch.clientX, touch.clientY);
  }

  function handleTouchEnd() {
    isDraggingRef.current = false;
    setIsDragging(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const delta = 4;
    const nextPosition: Record<string, SpotlightPosition> = {
      ArrowDown: { x: spotlight.x, y: spotlight.y + delta },
      ArrowLeft: { x: spotlight.x - delta, y: spotlight.y },
      ArrowRight: { x: spotlight.x + delta, y: spotlight.y },
      ArrowUp: { x: spotlight.x, y: spotlight.y - delta },
    };
    const next = nextPosition[event.key];

    if (!next) {
      return;
    }

    event.preventDefault();
    updateSpotlight(next);
  }

  return (
    <MechanismCanvasFrame
      ref={stageRef}
      aria-label={`${fieldText(page.title) || "光照揭示页"}，移动黄色光片查看隐藏文字`}
      className="cursor-grab select-none bg-[#eee3cf] outline-none active:cursor-grabbing"
      doodles={stageDoodles}
      outerClassName={canvasOuterClassName}
      role="application"
      style={spotlightStyle}
      tabIndex={0}
      onClick={(event) =>
        moveSpotlight(event.clientX, event.clientY, event.currentTarget)
      }
      onKeyDown={handleKeyDown}
      onMouseDown={handleMouseDown}
      onMouseLeave={handleMouseUp}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onPointerCancel={handlePointerUp}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onTouchCancel={handleTouchEnd}
      onTouchEnd={handleTouchEnd}
      onTouchMove={handleTouchMove}
      onTouchStart={handleTouchStart}
    >
      {canRenderBackgroundImage ? (
        <img
          alt={backgroundTitle}
          className="absolute inset-0 size-full object-cover opacity-[0.22] sepia saturate-[0.78]"
          src={backgroundImageSource}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <FallbackPaperBackground detail={backgroundDetail} title={backgroundTitle} />
      )}

      <PaperTexture />
      <SingleRevealPage
        hideRevealText={hasRevealTextDoodle}
        hideVisibleText={hasSurfaceTextDoodle}
        revealText={revealText}
        visibleText={visibleText}
      />
      <FlashlightPaper isDragging={isDragging} />
      <SpotlightGlow isDragging={isDragging} />
      <RevealTextLayer
        doodles={revealLayerDoodles}
        hideRevealText={hasRevealTextDoodle}
        revealStyle={revealStyle}
        revealText={revealText}
      />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex items-end justify-between gap-3 p-4">
        <p
          className="m-0 rotate-[-1deg] rounded-[5px] bg-[#17120d]/80 px-3 py-2 text-xs leading-5 text-white/[0.84] shadow-sm"
          style={handwrittenStyle}
        >
          {revealHint}
        </p>
        <p className="m-0 rounded-[5px] bg-[#fff8df]/80 px-2.5 py-1.5 text-[0.6875rem] text-[#6a5536] shadow-sm">
          方向键也可以移动
        </p>
      </div>
    </MechanismCanvasFrame>
  );
}

function SingleRevealPage({
  hideRevealText,
  hideVisibleText,
  revealText,
  visibleText,
}: {
  hideRevealText: boolean;
  hideVisibleText: boolean;
  revealText: string;
  visibleText: string;
}) {
  const hiddenLines = splitText(revealText, 10);
  const visibleLines = splitText(visibleText, 10).slice(0, 3);

  return (
    <section className="absolute inset-[5%] z-10 overflow-hidden rounded-[8px] border border-[#e2d0ad] bg-[#fff8ea] shadow-[0_26px_58px_rgba(74,52,26,0.24)]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_8%,rgba(255,255,255,0.86),transparent_23%),linear-gradient(180deg,rgba(255,252,239,0.96),rgba(249,239,216,0.98))]" />
      <div className="absolute inset-0 opacity-[0.5] [background-image:repeating-linear-gradient(0deg,rgba(111,82,41,0.1)_0_1px,transparent_1px_15px),repeating-linear-gradient(90deg,rgba(111,82,41,0.055)_0_1px,transparent_1px_18px)]" />
      <div className="absolute right-0 top-0 size-16 bg-[linear-gradient(135deg,rgba(218,196,152,0.32)_0%,rgba(218,196,152,0.32)_49%,transparent_50%)]" />

      <YellowStarField />

      <div className="absolute inset-x-[10%] top-[15%] h-[38%] rotate-[0.7deg] rounded-[3px] border border-[#675f4b]/45 bg-[#25241f] shadow-[inset_0_0_32px_rgba(0,0,0,0.48),0_12px_24px_rgba(49,40,22,0.14)]">
        <div className="absolute inset-0 rounded-[3px] bg-[radial-gradient(circle_at_54%_42%,rgba(255,255,255,0.07),transparent_26%),linear-gradient(135deg,rgba(255,255,255,0.1),transparent_18%,rgba(0,0,0,0.18)_76%)]" />
        <div className="absolute inset-[6%] overflow-hidden">
          <div
            className={cn(
              "absolute left-[30%] right-[8%] top-[18%] grid gap-1.5 text-[1.18rem] font-semibold leading-[1.24] text-black/24",
              hideRevealText ? "opacity-0" : ""
            )}
            style={handwrittenStyle}
          >
            {hiddenLines.map((line, index) => (
              <span key={`${line}-${index}`}>{line}</span>
            ))}
          </div>
        </div>
        <div className="absolute inset-x-[7%] bottom-[9%] h-px bg-white/10" />
      </div>

      <div className="absolute bottom-[15%] left-[15%] w-[42%] rotate-[-2deg]">
        <p
          className={cn(
            "m-0 grid gap-1 text-[1.24rem] font-semibold leading-[1.28] text-[#2a231b]",
            hideVisibleText ? "opacity-0" : ""
          )}
          style={handwrittenStyle}
        >
          {visibleLines.map((line, index) => (
            <span key={`${line}-${index}`}>{line}</span>
          ))}
          <span>也是我生命里的</span>
          <span>一束光</span>
        </p>
      </div>

      <div className="absolute bottom-[8%] left-[11%] h-px w-[78%] bg-[#e6d8ba]" />
      <DoodleStar className="bottom-[10%] left-[10%] h-5 w-5 rotate-[-14deg] text-[#f1cc23]" />
      <DoodleStar className="bottom-[9%] right-[12%] h-4 w-4 rotate-[12deg] text-[#f1cc23]" />
    </section>
  );
}

function RevealTextLayer({
  doodles,
  hideRevealText,
  revealStyle,
  revealText,
}: {
  doodles: NonNullable<MechanismRendererProps["page"]["doodles"]>;
  hideRevealText: boolean;
  revealStyle: RevealMaskStyle;
  revealText: string;
}) {
  const revealLines = splitText(revealText, 10);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[60]"
      style={revealStyle}
    >
      <div className="absolute left-[14%] right-[14%] top-[18.5%] h-[34.2%] rotate-[0.7deg] overflow-hidden rounded-[3px]">
        <div
          className={cn(
            "absolute left-[30%] right-[8%] top-[18%] grid gap-1.5 text-left text-[1.32rem] font-bold leading-[1.24] text-[#15120d] drop-shadow-[0_1px_0_rgba(255,249,183,0.65)]",
            hideRevealText ? "opacity-0" : ""
          )}
        >
          {revealLines.map((line, index) => (
            <span key={`${line}-${index}`} style={handwrittenStyle}>
              {line}
            </span>
          ))}
        </div>
        <DoodleStar className="bottom-[10%] right-[10%] h-6 w-6 rotate-[14deg] text-[#fff19d]" />
      </div>
      <PageDoodleLayer doodles={doodles} layerName="light-reveal" />
    </div>
  );
}

function FlashlightPaper({ isDragging }: { isDragging: boolean }) {
  return (
    <motion.div
      aria-hidden="true"
      animate={{
        opacity: isDragging ? 0.96 : 0.88,
        scale: isDragging ? 1.025 : 1,
      }}
      className="pointer-events-none absolute z-20 h-[43%] w-[16%] origin-top rounded-[4px] bg-[linear-gradient(180deg,rgba(255,231,61,0.96),rgba(255,208,26,0.82))] shadow-[0_18px_34px_rgba(126,89,0,0.24)]"
      initial={false}
      style={{
        clipPath: "polygon(28% 0%, 92% 2%, 72% 100%, 4% 96%)",
        left: "var(--reveal-x)",
        top: "var(--reveal-y)",
        rotate: 10,
        x: "-48%",
        y: "-7%",
      }}
      transition={{ type: "spring", stiffness: 360, damping: 31 }}
    >
      <span className="absolute inset-x-[18%] top-[5%] h-[28%] rounded-full bg-white/20 blur-sm" />
      <span className="absolute bottom-0 left-[12%] h-[18%] w-[58%] rounded-t-[6px] bg-[#df75a7]/85 shadow-[inset_0_1px_0_rgba(255,255,255,0.38)]" />
      <span className="absolute bottom-[5%] left-[22%] h-[7%] w-[38%] rounded-full bg-[#bd5d8a]/40" />
    </motion.div>
  );
}

function SpotlightGlow({ isDragging }: { isDragging: boolean }) {
  return (
    <motion.div
      aria-hidden="true"
      animate={{
        opacity: isDragging ? 0.62 : 0.46,
        scale: isDragging ? 1.04 : 1,
      }}
      className="pointer-events-none absolute z-[25] h-64 w-56 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,250,177,0.6)_0%,rgba(255,222,68,0.22)_48%,rgba(255,222,68,0.06)_72%,transparent_82%)] blur-[2px] mix-blend-screen"
      initial={false}
      style={{
        left: "var(--reveal-x)",
        top: "var(--reveal-y)",
      }}
      transition={{ type: "spring", stiffness: 420, damping: 38 }}
    />
  );
}

function PaperTexture() {
  return (
    <>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,var(--paper-wash-top),var(--paper-wash-bottom))]" />
      <div className="absolute inset-0 opacity-[var(--paper-speck-opacity)] [background-image:radial-gradient(circle_at_20%_18%,rgba(79,61,35,0.14)_0_1px,transparent_1px),radial-gradient(circle_at_70%_44%,rgba(79,61,35,0.12)_0_1px,transparent_1px),radial-gradient(circle_at_46%_82%,rgba(79,61,35,0.12)_0_1px,transparent_1px)] [background-size:18px_22px,24px_27px,20px_26px]" />
      <div className="absolute inset-x-0 bottom-0 h-[18%] bg-[linear-gradient(180deg,transparent,rgba(113,79,37,0.08))]" />
    </>
  );
}

function FallbackPaperBackground({
  detail,
  title,
}: {
  detail: string;
  title: string;
}) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#eee3cf]">
      <div className="absolute -left-[20%] top-[8%] h-[34%] w-[70%] rotate-[-18deg] rounded-full bg-white/40 blur-3xl" />
      <div className="absolute bottom-[11%] right-[-22%] h-[30%] w-[66%] rotate-[14deg] rounded-full bg-[#f4c958]/20 blur-3xl" />
      <div
        aria-label={`${title}：${detail}`}
        className="absolute right-[7%] top-[5%] h-[13%] w-[26%] rotate-[5deg] rounded-[4px] border border-[#e2d1ae]/70 bg-[#fff8e9]/46 shadow-sm"
      />
    </div>
  );
}

function YellowStarField() {
  return (
    <div aria-hidden="true" className="absolute inset-0 text-[#edcb22]">
      <DoodleStar className="left-[14%] top-[7%] h-4 w-4 rotate-[-10deg]" />
      <DoodleStar className="left-[29%] top-[8%] h-5 w-5 rotate-[8deg]" />
      <DoodleStar className="left-[45%] top-[7%] h-4 w-4 rotate-[18deg]" />
      <DoodleStar className="right-[28%] top-[8%] h-5 w-5 rotate-[-8deg]" />
      <DoodleStar className="right-[13%] top-[7%] h-4 w-4 rotate-[16deg]" />
      <DoodleStar className="left-[8%] top-[53%] h-4 w-4 rotate-[18deg]" />
      <DoodleStar className="right-[8%] top-[54%] h-4 w-4 rotate-[-14deg]" />
      <span className="absolute left-[20%] top-[11%] size-1.5 rounded-full bg-current" />
      <span className="absolute right-[21%] top-[13%] size-1 rounded-full bg-current" />
      <span className="absolute left-[12%] top-[59%] size-1 rounded-full bg-current" />
    </div>
  );
}

function DoodleStar({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("absolute", className)}
      style={{
        backgroundColor: "currentColor",
        clipPath:
          "polygon(50% 0%, 61% 35%, 98% 38%, 68% 58%, 80% 96%, 50% 73%, 20% 96%, 32% 58%, 2% 38%, 39% 35%)",
      }}
    />
  );
}

function splitText(text: string, size: number) {
  const cleanText = text.replace(/\s+/g, " ").trim();

  if (!cleanText) {
    return [];
  }

  const lines: string[] = [];

  for (let index = 0; index < cleanText.length; index += size) {
    const line = cleanText.slice(index, index + size).trim();

    if (/^[，。！？、,.!?]+$/.test(line) && lines.length > 0) {
      lines[lines.length - 1] += line;
    } else {
      lines.push(line);
    }
  }

  return lines;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function isRevealLayerDoodle(
  doodle: NonNullable<MechanismRendererProps["page"]["doodles"]>[number],
  hasExplicitRevealText: boolean
) {
  if (
    doodle.binding.type === "mechanismSlot" &&
    doodle.binding.slotId === "revealText"
  ) {
    return true;
  }

  return (
    !hasExplicitRevealText &&
    doodle.binding.type === "pageField" &&
    doodle.binding.field === "hiddenNote"
  );
}
