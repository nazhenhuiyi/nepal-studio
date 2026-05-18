import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import {
  hasMechanismSlotDoodle,
  hasPageFieldDoodle,
} from "@/components/doodles/doodle-utils";
import filmTimelineImage from "@/assets/mechanisms/stop-motion-fireworks/film-timeline.png";
import finalSealImage from "@/assets/mechanisms/stop-motion-fireworks/final-seal.png";
import fuseStripImage from "@/assets/mechanisms/stop-motion-fireworks/fuse-strip.png";
import paperPageImage from "@/assets/mechanisms/stop-motion-fireworks/paper-page.png";
import sparkScrap01Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-01.png";
import sparkScrap02Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-02.png";
import sparkScrap03Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-03.png";
import sparkScrap04Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-04.png";
import sparkScrap05Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-05.png";
import sparkScrap06Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-06.png";
import sparkScrap07Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-07.png";
import sparkScrap08Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-08.png";
import sparkScrap09Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-09.png";
import sparkScrap10Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-10.png";
import sparkScrap11Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-11.png";
import sparkScrap12Image from "@/assets/mechanisms/stop-motion-fireworks/spark-scrap-12.png";
import { cn } from "@/lib/utils";
import type { Asset, PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  assetImageSource,
  fieldText,
  slotAssetGroup,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

type PlaybackState = "idle" | "playing" | "frozen" | "complete";

type FireworkItem = {
  color: string;
  description: string;
  id: string;
  imageSource: string;
  title: string;
};

type FireworkParticle = {
  angle: number;
  radius: number;
  rotation: number;
  scale: number;
  scrapIndex: number;
};

const maxFireworks = 8;
const fallbackFireworks = 4;
const frameCount = 36;
const lastFrame = frameCount - 1;
const fireworkFrameDelay = 2;
const playIntervalMs = 90;
const fireworkColors = [
  "#f7d365",
  "#ff8f70",
  "#73c4d8",
  "#f4efe0",
  "#9fd7bd",
  "#d8a6ef",
  "#f2ad4f",
  "#8ac7ff",
];
const sparkScrapImages = [
  sparkScrap01Image,
  sparkScrap02Image,
  sparkScrap03Image,
  sparkScrap04Image,
  sparkScrap05Image,
  sparkScrap06Image,
  sparkScrap07Image,
  sparkScrap08Image,
  sparkScrap09Image,
  sparkScrap10Image,
  sparkScrap11Image,
  sparkScrap12Image,
];
const fireworkPlacements = [
  { launchX: 96, launchY: 790, burstX: 158, burstY: 242 },
  { launchX: 196, launchY: 792, burstX: 330, burstY: 176 },
  { launchX: 304, launchY: 792, burstX: 552, burstY: 258 },
  { launchX: 412, launchY: 790, burstX: 226, burstY: 412 },
  { launchX: 512, launchY: 792, burstX: 452, burstY: 354 },
  { launchX: 608, launchY: 790, burstX: 614, burstY: 448 },
  { launchX: 150, launchY: 792, burstX: 104, burstY: 528 },
  { launchX: 570, launchY: 792, burstX: 374, burstY: 536 },
];

export function StopMotionFireworksMechanism({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDraftPageChange,
  onEditDoodle,
  onEditText,
  page,
}: MechanismRendererProps) {
  const [frame, setFrame] = useState(0);
  const [playbackState, setPlaybackState] = useState<PlaybackState>("idle");
  const timelineTrackRef = useRef<HTMLDivElement>(null);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = page.mechanism.slots;
  const fireworkItems = useMemo(
    () => createFireworkItems(assets, slots),
    [assets, slots]
  );
  const particles = useMemo(
    () => fireworkItems.map((_, index) => createParticlePlan(index)),
    [fireworkItems]
  );
  const displayFrame = isCanvasEditing ? lastFrame : frame;
  const currentProgress = displayFrame / lastFrame;
  const finalSealVisible = displayFrame >= lastFrame - 1;
  const textNodes = createFireworksTextNodes(page, {
    finalSealVisible: finalSealVisible || isCanvasEditing,
    freezeNoteText:
      slotText(slots, "freezeNote") ||
      fieldText(page.hiddenNote) ||
      "这些碎片先停在这一帧。",
    hasExplicitFreezeNote: Boolean(slotText(slots, "freezeNote")),
    hasExplicitIntro: Boolean(slotText(slots, "summaryIntro")),
    introText:
      slotText(slots, "summaryIntro") ||
      fieldText(page.caption) ||
      fieldText(page.story) ||
      "把做过的机关定格成一场烟花。",
    launchHintText: slotText(slots, "launchHint") || "点燃这一阶段",
    sealText: slotText(slots, "finalSealText") || "阶段完成",
  });

  useEffect(() => {
    if (playbackState !== "playing") {
      return;
    }

    const interval = window.setInterval(() => {
      setFrame((currentFrame) => {
        if (currentFrame >= lastFrame) {
          setPlaybackState("complete");
          return lastFrame;
        }

        return currentFrame + 1;
      });
    }, playIntervalMs);

    return () => window.clearInterval(interval);
  }, [playbackState]);

  function playFromCurrentState() {
    if (isCanvasEditing) {
      return;
    }

    if (playbackState === "playing") {
      setPlaybackState("frozen");
      return;
    }

    if (playbackState === "complete") {
      setFrame(0);
      setPlaybackState("playing");
      return;
    }

    if (playbackState === "idle") {
      setFrame(0);
    }

    setPlaybackState("playing");
  }

  function handleStageClick() {
    playFromCurrentState();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      playFromCurrentState();
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      setFrame((currentFrame) => clampFrame(currentFrame + 1));
      setPlaybackState("frozen");
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setFrame((currentFrame) => clampFrame(currentFrame - 1));
      setPlaybackState("frozen");
    }
  }

  function handleTimelineChange(nextFrame: number) {
    setFrame(clampFrame(nextFrame));
    setPlaybackState("frozen");
  }

  function setFrameFromTimelinePointer(event: PointerEvent<HTMLDivElement>) {
    const trackElement = timelineTrackRef.current;

    if (!trackElement) {
      return;
    }

    const rect = trackElement.getBoundingClientRect();
    const progress = (event.clientX - rect.left) / rect.width;
    handleTimelineChange(progress * lastFrame);
  }

  function handleTimelinePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    setFrameFromTimelinePointer(event);
  }

  function handleTimelinePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (isCanvasEditing || !event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }

    event.stopPropagation();
    setFrameFromTimelinePointer(event);
  }

  function handleTimelinePointerUp(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    event.stopPropagation();
    setFrameFromTimelinePointer(event);
  }

  return (
    <MechanismCanvasFrame
      aria-label={`${fieldText(page.title) || "定格烟花总结页"}，点燃后用时间轴定格每一帧`}
      className={cn(
        "select-none overflow-hidden bg-[#101723] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      outerClassName={canvasOuterClassName}
      role={isCanvasEditing ? "img" : "application"}
      style={{ touchAction: "none" }}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : handleStageClick}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 z-0 size-full object-cover"
        data-fireworks-layer="background"
        draggable={false}
        src={paperPageImage}
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 bg-[radial-gradient(circle_at_30%_14%,rgba(255,230,156,0.16),transparent_22%),radial-gradient(circle_at_82%_34%,rgba(103,190,207,0.14),transparent_24%),linear-gradient(180deg,rgba(2,6,15,0.08),rgba(2,4,9,0.34))]"
        data-fireworks-layer="sky-wash"
      />
      <PaperStars />

      <img
        alt=""
        aria-hidden="true"
        className="absolute z-20 h-auto opacity-95 drop-shadow-[0_14px_18px_rgba(0,0,0,0.3)]"
        data-fireworks-layer="fuse"
        draggable={false}
        src={fuseStripImage}
        style={{ bottom: 132, left: 64, width: 592 }}
      />

      <RocketTrailLayer frame={displayFrame} items={fireworkItems} />

      <div
        aria-hidden="true"
        className="absolute inset-0 z-40"
        data-fireworks-layer="particles"
      >
        {fireworkItems.map((item, itemIndex) => (
          <FireworkBurst
            itemIndex={itemIndex}
            key={item.id}
            particles={particles[itemIndex] ?? []}
            progress={burstProgressForFrame(displayFrame, itemIndex)}
            tint={item.color}
          />
        ))}
      </div>

      <div className="pointer-events-none absolute inset-0 z-[55]">
        {fireworkItems.map((item, itemIndex) => (
          <FrozenSummaryCard
            item={item}
            itemIndex={itemIndex}
            key={item.id}
            progress={burstProgressForFrame(displayFrame, itemIndex)}
          />
        ))}
      </div>

      <motion.div
        aria-hidden={!finalSealVisible}
        animate={{
          opacity: finalSealVisible ? 1 : 0,
          scale: finalSealVisible ? 1 : 0.82,
          rotate: finalSealVisible ? -2 : -8,
        }}
        className="pointer-events-none absolute z-[70]"
        data-fireworks-layer="final-seal"
        initial={false}
        style={{ height: 246, left: 237, top: 404, width: 246 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
      >
        <img
          alt=""
          aria-hidden="true"
          className="size-full object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.32)]"
          draggable={false}
          src={finalSealImage}
        />
      </motion.div>

      <PageTextLayer layerName="stop-motion-fireworks" nodes={textNodes} />

      <div
        className="absolute inset-x-0 bottom-0 z-[80] px-11 pb-7"
        data-fireworks-layer="timeline"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative h-[88px]">
          <img
            alt=""
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 mx-auto h-[76px] w-[628px] object-fill opacity-90 drop-shadow-[0_12px_20px_rgba(0,0,0,0.34)]"
            draggable={false}
            src={filmTimelineImage}
          />
          <div
            aria-hidden="true"
            className="absolute bottom-[32px] h-5 w-5 rounded-full border border-[#fff4c7]/75 bg-[#f7d365] shadow-[0_0_0_4px_rgba(247,211,101,0.18),0_4px_10px_rgba(0,0,0,0.34)]"
            style={{ left: `calc(${currentProgress * 100}% - 10px)` }}
          />
          <div
            ref={timelineTrackRef}
            aria-hidden="true"
            className={cn(
              "absolute bottom-[24px] left-3 right-3 z-10 h-11",
              isCanvasEditing ? "cursor-default" : "cursor-ew-resize"
            )}
            onPointerCancel={handleTimelinePointerUp}
            onPointerDown={handleTimelinePointerDown}
            onPointerMove={handleTimelinePointerMove}
            onPointerUp={handleTimelinePointerUp}
          />
          <input
            aria-label="定格烟花时间轴"
            className="pointer-events-none absolute bottom-[28px] left-3 right-3 h-8 opacity-0"
            disabled={isCanvasEditing}
            max={lastFrame}
            min={0}
            type="range"
            value={frame}
            onChange={(event) => handleTimelineChange(Number(event.currentTarget.value))}
          />
        </div>
      </div>

      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={textNodes}
          onCommitPageChange={onCommitPageChange}
          onDraftPageChange={onDraftPageChange}
          onEditDoodle={onEditDoodle}
          onEditText={onEditText}
        />
      ) : null}
    </MechanismCanvasFrame>
  );
}

function RocketTrailLayer({
  frame,
  items,
}: {
  frame: number;
  items: FireworkItem[];
}) {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30"
      data-fireworks-layer="launch-trails"
      viewBox="0 0 720 960"
    >
      {items.map((item, index) => {
        const localFrame = frame - index * fireworkFrameDelay;
        const progress = clamp(localFrame / 9, 0, 1);
        const burstProgress = burstProgressForFrame(frame, index);

        if (localFrame < 0 || burstProgress > 0.18) {
          return null;
        }

        const placement = fireworkPlacements[index % fireworkPlacements.length];
        const x = interpolate(placement.launchX, placement.burstX, easeOut(progress));
        const y = interpolate(placement.launchY, placement.burstY, easeOut(progress));

        return (
          <g key={item.id} opacity={0.34 + progress * 0.56}>
            <line
              stroke={item.color}
              strokeDasharray="4 10"
              strokeLinecap="round"
              strokeWidth="3"
              x1={placement.launchX}
              x2={x}
              y1={placement.launchY}
              y2={y}
            />
            <circle cx={x} cy={y} fill={item.color} r={6 + progress * 4} />
          </g>
        );
      })}
    </svg>
  );
}

function FireworkBurst({
  itemIndex,
  particles,
  progress,
  tint,
}: {
  itemIndex: number;
  particles: FireworkParticle[];
  progress: number;
  tint: string;
}) {
  const placement = fireworkPlacements[itemIndex % fireworkPlacements.length];
  const easedProgress = easeOut(progress);

  if (progress <= 0) {
    return null;
  }

  return (
    <>
      <div
        className="absolute rounded-full blur-[1px]"
        style={{
          background: tint,
          boxShadow: `0 0 ${28 + easedProgress * 42}px ${tint}`,
          height: 10 + easedProgress * 8,
          left: placement.burstX - 5,
          opacity: Math.max(0, 0.56 - progress * 0.34),
          top: placement.burstY - 5,
          width: 10 + easedProgress * 8,
        }}
      />
      {particles.map((particle, particleIndex) => {
        const radius = interpolate(10, particle.radius, easedProgress);
        const x = placement.burstX + Math.cos(particle.angle) * radius;
        const y = placement.burstY + Math.sin(particle.angle) * radius;
        const size = 20 * particle.scale + progress * 12;

        return (
          <img
            alt=""
            aria-hidden="true"
            className="absolute h-auto drop-shadow-[0_6px_8px_rgba(0,0,0,0.28)]"
            draggable={false}
            key={`${itemIndex}-${particleIndex}`}
            src={sparkScrapImages[particle.scrapIndex % sparkScrapImages.length]}
            style={{
              left: x - size / 2,
              opacity: clamp(progress * 1.35, 0, 1),
              top: y - size / 2,
              transform: `rotate(${particle.rotation + progress * 18}deg)`,
              width: size,
            }}
          />
        );
      })}
    </>
  );
}

function FrozenSummaryCard({
  item,
  itemIndex,
  progress,
}: {
  item: FireworkItem;
  itemIndex: number;
  progress: number;
}) {
  if (progress < 0.72) {
    return null;
  }

  const placement = fireworkPlacements[itemIndex % fireworkPlacements.length];
  const cardTop = placement.burstY + (placement.burstY < 260 ? 66 : -16);
  const cardLeft = clamp(placement.burstX - 78, 24, 536);
  const description = limitText(item.description, 48);

  return (
    <motion.div
      animate={{
        opacity: 1,
        scale: 1,
        y: 0,
      }}
      className="absolute grid w-40 gap-1 rounded-[6px] border border-[#f5e8bb]/36 bg-[#111723]/78 p-2 text-left shadow-[0_12px_22px_rgba(0,0,0,0.3)] backdrop-blur-[2px]"
      data-fireworks-layer="summary-card"
      initial={{ opacity: 0, scale: 0.92, y: 8 }}
      style={{
        left: cardLeft,
        top: clamp(cardTop, 86, 650),
      }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
    >
      <div className="flex items-center gap-2">
        {item.imageSource ? (
          <img
            alt=""
            aria-hidden="true"
            className="size-9 shrink-0 rounded-[4px] border border-[#fff3c9]/30 object-cover"
            draggable={false}
            src={item.imageSource}
          />
        ) : (
          <span
            aria-hidden="true"
            className="size-9 shrink-0 rounded-[4px] border border-[#fff3c9]/30"
            style={{
              background: `linear-gradient(135deg, ${item.color}, rgba(255,255,255,0.78))`,
            }}
          />
        )}
        <p className="m-0 line-clamp-2 text-[0.78rem] font-bold leading-[1.18] text-[#fff7d7]">
          {limitText(item.title, 18)}
        </p>
      </div>
      <p className="m-0 line-clamp-2 text-[0.68rem] font-medium leading-[1.28] text-[#e8ddbf]/76">
        {description}
      </p>
    </motion.div>
  );
}

function PaperStars() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
      data-fireworks-layer="paper-stars"
    >
      {Array.from({ length: 34 }, (_, index) => {
        const x = (index * 89 + 33) % 692;
        const y = (index * 137 + 48) % 702;
        const size = 2 + (index % 4);

        return (
          <span
            className="absolute rounded-full bg-[#f7e7b0]"
            key={index}
            style={{
              height: size,
              left: x,
              opacity: 0.14 + (index % 5) * 0.035,
              top: y,
              transform: `rotate(${index * 17}deg)`,
              width: size + (index % 2),
            }}
          />
        );
      })}
    </div>
  );
}

function createFireworkItems(
  assets: Asset[],
  slots: MechanismRendererProps["page"]["mechanism"]["slots"]
): FireworkItem[] {
  const summaryAssets = slotAssetGroup(assets, slots, "summaryItems").slice(
    0,
    maxFireworks
  );

  if (summaryAssets.length === 0) {
    return Array.from({ length: fallbackFireworks }, (_, index) => ({
      color: fireworkColors[index % fireworkColors.length],
      description: "等一个要被定格的瞬间。",
      id: `fallback-firework-${index + 1}`,
      imageSource: "",
      title: `待定机关 ${index + 1}`,
    }));
  }

  return summaryAssets.map((asset, index) => ({
    color: fireworkColors[index % fireworkColors.length],
    description: assetSummary(asset),
    id: asset.id,
    imageSource: assetImageSource(asset),
    title: fieldText(asset.title) || `机关烟花 ${index + 1}`,
  }));
}

function createParticlePlan(itemIndex: number): FireworkParticle[] {
  return Array.from({ length: 18 }, (_, particleIndex) => {
    const spread = (Math.PI * 2 * particleIndex) / 18;
    const wobble = ((itemIndex * 29 + particleIndex * 11) % 17) * 0.018;

    return {
      angle: spread + wobble,
      radius: 42 + ((itemIndex * 17 + particleIndex * 23) % 72),
      rotation: (itemIndex * 31 + particleIndex * 19) % 180,
      scale: 0.72 + ((itemIndex + particleIndex) % 5) * 0.09,
      scrapIndex: itemIndex * 3 + particleIndex,
    };
  });
}

function createFireworksTextNodes(
  page: MechanismRendererProps["page"],
  {
    finalSealVisible,
    freezeNoteText,
    hasExplicitFreezeNote,
    hasExplicitIntro,
    introText,
    launchHintText,
    sealText,
  }: {
    finalSealVisible: boolean;
    freezeNoteText: string;
    hasExplicitFreezeNote: boolean;
    hasExplicitIntro: boolean;
    introText: string;
    launchHintText: string;
    sealText: string;
  }
): PageTextLayerNode[] {
  const introBinding: PageTextBinding = hasExplicitIntro
    ? { type: "mechanismSlot", slotId: "summaryIntro" }
    : { type: "pageField", field: "caption" };
  const freezeNoteBinding: PageTextBinding = hasExplicitFreezeNote
    ? { type: "mechanismSlot", slotId: "freezeNote" }
    : { type: "pageField", field: "hiddenNote" };
  const launchHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "launchHint",
  };
  const sealBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "finalSealText",
  };

  return [
    textNode(page, {
      binding: introBinding,
      hidden: hasExplicitIntro
        ? hasMechanismSlotDoodle(page, "summaryIntro")
        : hasPageFieldDoodle(page, "caption"),
      label: "总结引言",
      text: limitText(introText, 70),
      variant: "fireworks-intro",
    }),
    textNode(page, {
      binding: freezeNoteBinding,
      hidden: hasExplicitFreezeNote
        ? hasMechanismSlotDoodle(page, "freezeNote")
        : hasPageFieldDoodle(page, "hiddenNote"),
      label: "定格短句",
      text: limitText(freezeNoteText, 56),
      variant: "fireworks-note",
    }),
    textNode(page, {
      binding: launchHintBinding,
      hidden: hasMechanismSlotDoodle(page, "launchHint"),
      label: "点燃提示",
      text: limitText(launchHintText, 16),
      variant: "fireworks-hint",
    }),
    textNode(page, {
      binding: sealBinding,
      hidden: hasMechanismSlotDoodle(page, "finalSealText") || !finalSealVisible,
      label: "完成章文字",
      text: limitText(sealText, 12),
      variant: "fireworks-seal",
    }),
  ];
}

function textNode(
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

function burstProgressForFrame(frame: number, itemIndex: number) {
  const localFrame = frame - itemIndex * fireworkFrameDelay;
  return clamp((localFrame - 8) / 14, 0, 1);
}

function assetSummary(asset: Asset) {
  return (
    fieldText(asset.description) ||
    fieldText(asset.text) ||
    fieldText(asset.dateHint) ||
    `${asset.type} 素材`
  );
}

function limitText(text: string, limit: number) {
  const normalized = text.trim();

  if (normalized.length <= limit) {
    return normalized;
  }

  return `${normalized.slice(0, limit)}...`;
}

function clampFrame(frame: number) {
  return Math.round(clamp(frame, 0, lastFrame));
}

function interpolate(from: number, to: number, progress: number) {
  return from + (to - from) * progress;
}

function easeOut(progress: number) {
  return 1 - Math.pow(1 - clamp(progress, 0, 1), 3);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
