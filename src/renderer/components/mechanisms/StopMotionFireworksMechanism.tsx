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
  delay: number;
  glow: number;
  radius: number;
  ring: "inner" | "outer" | "spark" | "scrap";
  rotation: number;
  scale: number;
  scrapIndex: number;
  trail: number;
};

const maxFireworks = 8;
const fallbackFireworks = 4;
const frameCount = 36;
const lastFrame = frameCount - 1;
const fireworkFrameDelay = 1;
const playIntervalMs = 90;
const ignitionFrames = 9;
const rocketTravelFrames = 6;
const burstDurationFrames = 14;
const fusePathLength = 620;
const particlesPerFirework = 22;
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
const fusePath = "M78 800 C180 776 298 822 410 801 C494 786 574 792 642 780";

export function StopMotionFireworksMechanism({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDeleteDoodle,
  onDraftPageChange,
  onEditDoodle,
  onEditText,
  onSelectCanvasNode,
  page,
  paperPreset,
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
  const displayPlaybackState = isCanvasEditing ? "complete" : playbackState;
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
    launchHintText: slotText(slots, "launchHint") || "点燃引线",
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
      paperPreset={paperPreset}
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
      <IgnitionFuseLayer
        frame={displayFrame}
        itemCount={fireworkItems.length}
        playbackState={displayPlaybackState}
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
        style={{ height: 178, left: 271, top: 432, width: 178 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
      >
        <span className="absolute inset-[22px] rounded-full border border-[#8d6542]/20 bg-[#f4dfbc]/92 shadow-[inset_0_2px_10px_rgba(255,255,255,0.45),0_10px_20px_rgba(0,0,0,0.18)]" />
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-contain drop-shadow-[0_14px_20px_rgba(0,0,0,0.26)]"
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
          onDeleteDoodle={onDeleteDoodle}
          onDraftPageChange={onDraftPageChange}
          onEditDoodle={onEditDoodle}
          onEditText={onEditText}
          onSelectNode={onSelectCanvasNode}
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
        const localFrame = fireworkLocalFrame(frame, index);
        const progress = clamp(localFrame / rocketTravelFrames, 0, 1);
        const burstProgress = burstProgressForFrame(frame, index);

        if (localFrame < 0 || burstProgress > 0.18) {
          return null;
        }

        const placement = fireworkPlacements[index % fireworkPlacements.length];
        const x = interpolate(placement.launchX, placement.burstX, easeOut(progress));
        const y = interpolate(placement.launchY, placement.burstY, easeOut(progress));

        return (
          <g key={item.id} opacity={0.34 + progress * 0.62}>
            <line
              stroke="#f8ecd0"
              strokeLinecap="round"
              strokeOpacity="0.22"
              strokeWidth="8"
              x1={placement.launchX}
              x2={x}
              y1={placement.launchY}
              y2={y}
            />
            <line
              stroke={item.color}
              strokeDasharray="5 9"
              strokeLinecap="round"
              strokeWidth="3"
              x1={placement.launchX}
              x2={x}
              y1={placement.launchY}
              y2={y}
            />
            {Array.from({ length: 4 }, (_, sparkIndex) => {
              const sparkProgress = clamp(progress - sparkIndex * 0.1, 0, 1);
              const sparkX = interpolate(
                placement.launchX,
                placement.burstX,
                easeOut(sparkProgress)
              );
              const sparkY = interpolate(
                placement.launchY,
                placement.burstY,
                easeOut(sparkProgress)
              );

              return (
                <circle
                  cx={sparkX}
                  cy={sparkY}
                  fill={sparkIndex % 2 === 0 ? "#fff2bc" : item.color}
                  key={sparkIndex}
                  opacity={0.24 + (1 - sparkIndex / 4) * 0.34}
                  r={2.2 + (1 - sparkIndex / 4) * 3.8}
                />
              );
            })}
            <circle cx={x} cy={y} fill="#fff7d3" r={3 + progress * 2} />
            <circle cx={x} cy={y} fill={item.color} opacity="0.86" r={7 + progress * 5} />
          </g>
        );
      })}
    </svg>
  );
}

function IgnitionFuseLayer({
  frame,
  itemCount,
  playbackState,
}: {
  frame: number;
  itemCount: number;
  playbackState: PlaybackState;
}) {
  const hasStarted = playbackState !== "idle" || frame > 0;
  const burnProgress = hasStarted ? clamp((frame + 1) / ignitionFrames, 0, 1) : 0.035;
  const emberProgress = hasStarted
    ? easeOut(clamp(frame / (ignitionFrames - 1), 0, 1))
    : 0;
  const emberX = interpolate(78, 642, emberProgress);
  const emberY = 800 - emberProgress * 18 + Math.sin(emberProgress * Math.PI * 4) * 9;
  const emberVisible = playbackState !== "complete" || frame < lastFrame;
  const stationTotal = Math.max(itemCount, fallbackFireworks);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30"
      data-fireworks-layer="ignition"
    >
      <svg className="absolute inset-0" viewBox="0 0 720 960">
        <path
          d={fusePath}
          fill="none"
          opacity="0.42"
          stroke="#5d4630"
          strokeLinecap="round"
          strokeWidth="9"
        />
        <path
          d={fusePath}
          fill="none"
          pathLength={fusePathLength}
          stroke="#1d1714"
          strokeDasharray={`${burnProgress * fusePathLength} ${fusePathLength}`}
          strokeLinecap="round"
          strokeWidth="11"
        />
        <path
          d={fusePath}
          fill="none"
          opacity={hasStarted ? 0.86 : 0}
          pathLength={fusePathLength}
          stroke="#ffcf6a"
          strokeDasharray={`${Math.max(18, burnProgress * fusePathLength)} ${fusePathLength}`}
          strokeLinecap="round"
          strokeWidth="3"
        />
        {Array.from({ length: stationTotal }, (_, index) => {
          const placement = fireworkPlacements[index % fireworkPlacements.length];
          const litProgress = clamp((fireworkLocalFrame(frame, index) + 1) / 5, 0, 1);
          const isLit = playbackState === "complete" || litProgress > 0;

          return (
            <g key={index} opacity={isLit ? 0.72 + litProgress * 0.26 : 0.32}>
              <circle
                cx={placement.launchX}
                cy={placement.launchY}
                fill={isLit ? fireworkColors[index % fireworkColors.length] : "#413326"}
                r={isLit ? 4 + litProgress * 4 : 3.5}
              />
              <circle
                cx={placement.launchX}
                cy={placement.launchY}
                fill="none"
                r={isLit ? 10 + litProgress * 8 : 8}
                stroke={isLit ? fireworkColors[index % fireworkColors.length] : "#f2d18a"}
                strokeOpacity={isLit ? 0.38 * (1 - litProgress * 0.24) : 0.18}
                strokeWidth="2"
              />
            </g>
          );
        })}
      </svg>

      <div
        className="absolute h-12 w-12"
        style={{
          left: emberX - 24,
          opacity: emberVisible ? (hasStarted ? 1 : 0.74) : 0,
          top: emberY - 30,
          transform: `rotate(${-12 + emberProgress * 22}deg)`,
        }}
      >
        <span className="absolute left-[17px] top-[15px] h-6 w-4 rounded-[50%_50%_42%_42%] bg-[#ffe08a] shadow-[0_0_18px_rgba(255,202,90,0.92)]" />
        <span className="absolute left-[20px] top-[8px] h-8 w-5 rounded-[58%_42%_54%_46%] bg-[#ff784d] opacity-85 blur-[0.2px]" />
        <span className="absolute left-[14px] top-[24px] h-2 w-16 origin-left rounded-full bg-gradient-to-r from-[#ffe8a6] via-[#ff9e5a] to-transparent opacity-80" />
        {Array.from({ length: 8 }, (_, index) => {
          const angle = -42 + index * 12;
          const distance = 14 + (index % 3) * 6;

          return (
            <span
              className="absolute left-6 top-7 size-1 rounded-full bg-[#ffe7a8]"
              key={index}
              style={{
                opacity: hasStarted ? 0.34 + (index % 4) * 0.11 : 0.18,
                transform: `rotate(${angle}deg) translateX(${distance}px)`,
              }}
            />
          );
        })}
      </div>

      {hasStarted && playbackState !== "playing" ? (
        <div
          className="absolute h-14 w-28"
          style={{ left: emberX - 22, opacity: 0.24, top: emberY - 52 }}
        >
          <span className="absolute left-2 top-5 h-5 w-8 rounded-full bg-[#d8d0bc] blur-[4px]" />
          <span className="absolute left-8 top-1 h-6 w-10 rounded-full bg-[#d8d0bc] blur-[5px]" />
          <span className="absolute left-16 top-6 h-5 w-8 rounded-full bg-[#d8d0bc] blur-[5px]" />
        </div>
      ) : null}
    </div>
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
  const flashProgress = clamp(progress / 0.34, 0, 1);
  const ringProgress = clamp((progress - 0.1) / 0.64, 0, 1);

  if (progress <= 0 || progress >= 0.94) {
    return null;
  }

  const burstOpacity = 1 - clamp((progress - 0.72) / 0.22, 0, 1);

  return (
    <>
      <svg
        aria-hidden="true"
        className="absolute inset-0"
        data-fireworks-layer="burst-streaks"
        style={{ opacity: burstOpacity }}
        viewBox="0 0 720 960"
      >
        {particles.map((particle, particleIndex) => {
          const localProgress = clamp(
            (progress - particle.delay) / (1 - particle.delay),
            0,
            1
          );

          if (localProgress <= 0) {
            return null;
          }

          const particleEase = easeOut(localProgress);
          const radius = interpolate(18, particle.radius, particleEase);
          const innerRadius = Math.max(12, radius - particle.trail);
          const x1 = placement.burstX + Math.cos(particle.angle) * innerRadius;
          const y1 = placement.burstY + Math.sin(particle.angle) * innerRadius;
          const x2 = placement.burstX + Math.cos(particle.angle) * radius;
          const y2 = placement.burstY + Math.sin(particle.angle) * radius;

          return (
            <line
              key={`${itemIndex}-streak-${particleIndex}`}
              opacity={
                particle.ring === "spark" || particle.ring === "outer"
                  ? 0.34 + particle.glow * 0.34
                  : 0.18 + particle.glow * 0.28
              }
              stroke={particle.ring === "inner" ? "#fff6cf" : tint}
              strokeLinecap="round"
              strokeWidth={particle.ring === "scrap" ? 2.4 : 1.4}
              x1={x1}
              x2={x2}
              y1={y1}
              y2={y2}
            />
          );
        })}
        <circle
          cx={placement.burstX}
          cy={placement.burstY}
          fill="none"
          opacity={Math.max(0, 0.42 - ringProgress * 0.26)}
          r={24 + ringProgress * 92}
          stroke="#fff3bd"
          strokeDasharray="3 9"
          strokeLinecap="round"
          strokeWidth="2.2"
        />
        <circle
          cx={placement.burstX}
          cy={placement.burstY}
          fill="none"
          opacity={Math.max(0, 0.36 - ringProgress * 0.18)}
          r={42 + ringProgress * 142}
          stroke={tint}
          strokeDasharray="1 11"
          strokeLinecap="round"
          strokeWidth="2"
        />
      </svg>
      <div
        className="absolute rounded-full blur-[1px]"
        style={{
          background: `radial-gradient(circle, #fff7d2 0%, ${tint} 52%, transparent 72%)`,
          boxShadow: `0 0 ${34 + easedProgress * 62}px ${tint}`,
          height: 34 + flashProgress * 42,
          left: placement.burstX - 17 - flashProgress * 21,
          opacity: Math.max(0.12, 0.72 - progress * 0.42) * burstOpacity,
          top: placement.burstY - 17 - flashProgress * 21,
          width: 34 + flashProgress * 42,
        }}
      />
      {particles.map((particle, particleIndex) => {
        const localProgress = clamp(
          (progress - particle.delay) / (1 - particle.delay),
          0,
          1
        );

        if (localProgress <= 0) {
          return null;
        }

        const particleEase = easeOut(localProgress);
        const radius = interpolate(12, particle.radius, particleEase);
        const x = placement.burstX + Math.cos(particle.angle) * radius;
        const y = placement.burstY + Math.sin(particle.angle) * radius;
        const size =
          particle.ring === "scrap"
            ? 18 * particle.scale + localProgress * 18
            : 7 + particle.scale * 13 + localProgress * 8;

        if (particle.ring !== "scrap") {
          const isInner = particle.ring === "inner";
          const isOuter = particle.ring === "outer";

          return (
            <span
              aria-hidden="true"
              className="absolute"
              key={`${itemIndex}-${particleIndex}`}
              style={{
                background: isInner
                  ? "#fff6cf"
                  : `radial-gradient(circle, #fffbe3 0%, ${tint} 62%, transparent 74%)`,
                borderRadius: isOuter ? "2px" : "999px",
                boxShadow: `0 0 ${6 + particle.glow * 12}px ${tint}`,
                height: isOuter ? size * 0.58 : size,
                left: x - size / 2,
                opacity: clamp(localProgress * 1.5, 0, isInner ? 0.74 : 0.88) * burstOpacity,
                top: y - size / 2,
                transform: isOuter
                  ? `rotate(${particle.rotation + localProgress * 42}deg)`
                  : undefined,
                width: size,
              }}
            />
          );
        }

        return (
          <span key={`${itemIndex}-${particleIndex}`}>
            <span
              aria-hidden="true"
              className="absolute rounded-full"
              style={{
                background: tint,
                height: size * 0.72,
                left: x - size * 0.36,
                opacity: (0.12 + particle.glow * 0.12) * burstOpacity,
                top: y - size * 0.36,
                width: size * 0.72,
              }}
            />
            <img
              alt=""
              aria-hidden="true"
              className="absolute h-auto drop-shadow-[0_8px_10px_rgba(0,0,0,0.3)]"
              draggable={false}
              src={sparkScrapImages[particle.scrapIndex % sparkScrapImages.length]}
              style={{
                left: x - size / 2,
                opacity: clamp(localProgress * 1.45, 0, 0.96) * burstOpacity,
                top: y - size / 2,
                transform: `rotate(${particle.rotation + localProgress * 42}deg)`,
                width: size,
              }}
            />
          </span>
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
        rotate: itemIndex % 2 === 0 ? -2 : 2,
        scale: 1,
        y: 0,
      }}
      className="absolute grid w-40 gap-1 rounded-[6px] border border-[#836748]/35 bg-[#f6ecd3]/94 p-2 text-left shadow-[0_14px_24px_rgba(0,0,0,0.34)]"
      data-fireworks-layer="summary-card"
      initial={{
        opacity: 0,
        rotate: itemIndex % 2 === 0 ? -7 : 7,
        scale: 0.9,
        y: 10,
      }}
      style={{
        left: cardLeft,
        top: clamp(cardTop, 86, 650),
      }}
      transition={{ type: "spring", stiffness: 260, damping: 22 }}
    >
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-[-9px] h-4 w-16 -translate-x-1/2 rotate-[-2deg] rounded-[2px] border border-[#d9bd84]/55 bg-[#ffe2a4]/72 shadow-[0_3px_8px_rgba(0,0,0,0.16)]"
      />
      <div className="flex items-center gap-2">
        {item.imageSource ? (
          <img
            alt=""
            aria-hidden="true"
            className="size-9 shrink-0 rounded-[4px] border border-[#9c7b55]/28 object-cover"
            draggable={false}
            src={item.imageSource}
          />
        ) : (
          <span
            aria-hidden="true"
            className="size-9 shrink-0 rounded-[4px] border border-[#9c7b55]/28"
            style={{
              background: `linear-gradient(135deg, ${item.color}, rgba(255,255,255,0.78))`,
            }}
          />
        )}
        <p className="m-0 line-clamp-2 text-[0.78rem] font-bold leading-[1.18] text-[#473422]">
          {limitText(item.title, 18)}
        </p>
      </div>
      <p className="m-0 line-clamp-2 text-[0.68rem] font-semibold leading-[1.28] text-[#6b5438]/82">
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
  return Array.from({ length: particlesPerFirework }, (_, particleIndex) => {
    const ring =
      particleIndex % 5 === 0
        ? "scrap"
        : particleIndex % 3 === 0
          ? "outer"
          : particleIndex % 2 === 0
            ? "spark"
            : "inner";
    const spread = (Math.PI * 2 * particleIndex) / particlesPerFirework;
    const wobble = ((itemIndex * 29 + particleIndex * 11) % 17) * 0.021;
    const radiusBase =
      ring === "inner" ? 54 : ring === "spark" ? 134 : ring === "outer" ? 102 : 118;

    return {
      angle: spread + wobble,
      delay: ring === "inner" ? 0 : ((itemIndex + particleIndex) % 4) * 0.035,
      glow: 0.55 + ((itemIndex * 13 + particleIndex * 7) % 38) / 100,
      radius: radiusBase + ((itemIndex * 17 + particleIndex * 23) % 46),
      ring,
      rotation: (itemIndex * 31 + particleIndex * 19) % 180,
      scale:
        ring === "spark" || ring === "outer"
          ? 0.24 + ((itemIndex + particleIndex) % 4) * 0.04
          : 0.58 + ((itemIndex + particleIndex) % 5) * 0.08,
      scrapIndex: itemIndex * 3 + particleIndex,
      trail: 18 + ((itemIndex * 7 + particleIndex * 13) % 34),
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

function fireworkLocalFrame(frame: number, itemIndex: number) {
  return frame - ignitionFrames - itemIndex * fireworkFrameDelay;
}

function burstProgressForFrame(frame: number, itemIndex: number) {
  const localFrame = fireworkLocalFrame(frame, itemIndex);
  return clamp((localFrame - rocketTravelFrames) / burstDurationFrames, 0, 1);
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
