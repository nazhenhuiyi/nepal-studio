import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { Music2 } from "lucide-react";
import { motion } from "motion/react";
import pianoNightStagePaperImage from "@/assets/mechanisms/piano/night-stage-paper.png";
import {
  hasMechanismSlotDoodle,
  hasPageFieldDoodle,
} from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import { fieldText, resolvedMechanismSlots, slotText } from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";
import {
  createPianoPlaybackSteps,
  getPianoSong,
  type MelodyStep,
  type PianoNoteId,
  type PianoPlaybackStep,
  type PianoSong,
} from "./piano-songs";

type PianoKey = {
  frequency: number;
  id: PianoNoteId;
  kind: "white" | "black";
  label: string;
  left: number;
  symbol: string;
  top: number;
  width: number;
};

type PianoParticle = {
  color: string;
  driftX: number;
  floatY?: number;
  id: string;
  left: number;
  rotation: number;
  scale: number;
  symbol: string;
  top: number;
};

type ScoreNote = {
  duration: number;
  index: number;
  noteId: MelodyStep["noteId"];
  row: number;
  x: number;
  y: number;
};

type WebAudioWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

const keyboardLeft = 98;
const keyboardTop = 571;
const whiteKeyWidth = 52;
const whiteKeyGap = 2;
const whiteKeyHeight = 260;
const blackKeyWidth = 34;
const particleSymbols = ["♪", "♫", "♬", "♩"];
const scoreNotesPerRow = 16;
const scoreRows = [
  { clefY: 62, lineY: 34, noteBaseY: 80 },
  { clefY: 138, lineY: 110, noteBaseY: 156 },
  { clefY: 214, lineY: 186, noteBaseY: 232 },
];
const scoreStaffStartY = scoreRows[0].lineY;
const scoreStaffEndY = scoreRows[scoreRows.length - 1].lineY + 48;
const scoreNoteOffsets: Record<PianoNoteId, number> = {
  A4: -30,
  "A#4": -33,
  B4: -36,
  C4: 0,
  "C#4": -3,
  C5: -42,
  D4: -6,
  "D#4": -9,
  E4: -12,
  F4: -18,
  "F#4": -21,
  G4: -24,
  "G#4": -27,
};

const whiteKeys: PianoKey[] = [
  createWhiteKey("C4", "C", "do", 261.63, 0),
  createWhiteKey("D4", "D", "re", 293.66, 1),
  createWhiteKey("E4", "E", "mi", 329.63, 2),
  createWhiteKey("F4", "F", "fa", 349.23, 3),
  createWhiteKey("G4", "G", "sol", 392, 4),
  createWhiteKey("A4", "A", "la", 440, 5),
  createWhiteKey("B4", "B", "si", 493.88, 6),
  createWhiteKey("C5", "C", "do", 523.25, 7),
];

const blackKeys: PianoKey[] = [
  createBlackKey("C#4", "C#", "di", 277.18, 0),
  createBlackKey("D#4", "D#", "ri", 311.13, 1),
  createBlackKey("F#4", "F#", "fi", 369.99, 3),
  createBlackKey("G#4", "G#", "si", 415.3, 4),
  createBlackKey("A#4", "A#", "li", 466.16, 5),
];

const pianoKeys = [...whiteKeys, ...blackKeys];
const pianoKeyMap = new Map(pianoKeys.map((key) => [key.id, key]));

const staticParticles: PianoParticle[] = [
  createStaticParticle("static-note-1", "♪", 174, 388, -26, "#147d83", -8, 1.08),
  createStaticParticle("static-note-2", "♫", 322, 342, 18, "#d45b4e", 7, 0.96),
  createStaticParticle("static-note-3", "♬", 506, 388, 30, "#3668a4", -4, 1.14),
  createStaticParticle("static-note-4", "♩", 590, 456, -14, "#b48725", 5, 0.9),
];
const defaultPianoActiveColor = "#147d83";
const defaultPianoParticleColors = [
  "#147d83",
  "#d6a53c",
  "#d45b4e",
  "#3668a4",
];
const pianoPlaybackFinaleDelay = 260;

export function PianoMechanism({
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
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = resolvedMechanismSlots(page.mechanism);
  const pianoSong = getPianoSong(page.mechanism.settings?.songId);
  const pianoParticleColors =
    pianoSong?.particleColors ?? defaultPianoParticleColors;
  const pianoPlaybackSteps = useMemo(
    () => createPianoPlaybackSteps(pianoSong?.melody ?? []),
    [pianoSong]
  );
  const scoreNotes = useMemo(
    () => createScoreNotes(pianoPlaybackSteps),
    [pianoPlaybackSteps]
  );
  const staticSongParticles = useMemo(
    () => createStaticParticlesForColors(pianoParticleColors),
    [pianoParticleColors]
  );
  const [activeNoteId, setActiveNoteId] = useState<PianoNoteId | null>(null);
  const [activeScoreIndex, setActiveScoreIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [particles, setParticles] = useState<PianoParticle[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const playbackTimeoutsRef = useRef<number[]>([]);
  const visualTimeoutsRef = useRef<number[]>([]);
  const particleIndexRef = useRef(0);
  const displayActiveNoteId = isCanvasEditing ? "G4" : activeNoteId;
  const displayActiveScoreIndex =
    isCanvasEditing && scoreNotes.length > 0
      ? Math.min(10, scoreNotes.length - 1)
      : activeScoreIndex;
  const displayIsPlaying = isPlaying;
  const displayParticles =
    isCanvasEditing && particles.length === 0 ? staticSongParticles : particles;
  const playHintText = slotText(slots, "playHint");
  const scorePlayHintText = playHintText || pianoSong?.playHint || "";
  const songTitleText = slotText(slots, "songTitle");
  const scoreSongTitleText = songTitleText || pianoSong?.title || "";
  const pageTitleText = fieldText(page.title);
  const textNodes = createPianoTextNodes(page, {
    captionText: slotText(slots, "captionText"),
    playHintText,
    songTitleText,
    titleText: pageTitleText,
  });

  useEffect(
    () => () => {
      clearTimeouts(playbackTimeoutsRef);
      clearTimeouts(visualTimeoutsRef);

      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        void audioContextRef.current?.close();
      }
    },
    []
  );

  useEffect(() => {
    if (!isCanvasEditing) {
      return;
    }

    clearTimeouts(playbackTimeoutsRef);
    setIsPlaying(false);
    setActiveNoteId(null);
    setActiveScoreIndex(null);
  }, [isCanvasEditing]);

  useEffect(() => {
    clearTimeouts(playbackTimeoutsRef);
    clearTimeouts(visualTimeoutsRef);
    setIsPlaying(false);
    setActiveNoteId(null);
    setActiveScoreIndex(null);
    setParticles([]);
  }, [pianoSong?.id]);

  function handleKeyPress(noteId: PianoNoteId) {
    if (isCanvasEditing) {
      return;
    }

    setActiveScoreIndex(null);
    triggerNote(noteId, 0.46);
  }

  function handlePlayToggle() {
    if (isCanvasEditing) {
      return;
    }

    if (isPlaying) {
      stopPlayback();
      return;
    }

    startPlayback();
  }

  function startPlayback() {
    if (!pianoSong) {
      return;
    }

    clearTimeouts(playbackTimeoutsRef);
    setIsPlaying(true);

    const audioContext = getAudioContext(audioContextRef);
    if (audioContext?.state === "suspended") {
      void audioContext.resume();
    }

    let elapsed = 0;

    pianoPlaybackSteps.forEach((playbackStep) => {
      elapsed += playbackStep.delayBefore;

      const timeoutId = window.setTimeout(() => {
        setActiveScoreIndex(playbackStep.scoreIndex);
        triggerNote(
          playbackStep.step.noteId,
          playbackToneDurationSeconds(playbackStep.step.duration)
        );
      }, elapsed);

      playbackTimeoutsRef.current.push(timeoutId);
      elapsed += playbackStep.step.duration;
    });

    const endTimeoutId = window.setTimeout(() => {
      spawnFinaleParticles(pianoSong);
      setIsPlaying(false);
      setActiveNoteId(null);
      setActiveScoreIndex(null);
      clearTimeouts(playbackTimeoutsRef);
    }, elapsed + pianoPlaybackFinaleDelay);

    playbackTimeoutsRef.current.push(endTimeoutId);
  }

  function stopPlayback() {
    clearTimeouts(playbackTimeoutsRef);
    setIsPlaying(false);
    setActiveNoteId(null);
    setActiveScoreIndex(null);
  }

  function triggerNote(noteId: PianoNoteId, durationSeconds: number) {
    const key = pianoKeyMap.get(noteId);

    if (!key) {
      return;
    }

    playTone(audioContextRef, key.frequency, durationSeconds);
    setActiveNoteId(noteId);
    spawnParticles(key);

    const clearActiveTimeoutId = window.setTimeout(() => {
      setActiveNoteId((currentNoteId) =>
        currentNoteId === noteId ? null : currentNoteId
      );
    }, 260);

    visualTimeoutsRef.current.push(clearActiveTimeoutId);
  }

  function spawnParticles(key: PianoKey) {
    const colors = pianoParticleColors;
    const nextParticles = Array.from({ length: 2 }, (_, index) => {
      const particleIndex = particleIndexRef.current + index;

      return {
        color: colors[particleIndex % colors.length],
        driftX: index === 0 ? -34 - (particleIndex % 3) * 8 : 24 + (particleIndex % 4) * 7,
        id: `piano-note-${Date.now()}-${particleIndex}`,
        left: key.left + key.width / 2,
        rotation: index === 0 ? -18 - (particleIndex % 4) * 6 : 15 + (particleIndex % 5) * 5,
        scale: 0.92 + (particleIndex % 4) * 0.08,
        symbol: particleSymbols[particleIndex % particleSymbols.length],
        top: key.top - 24 - index * 12,
      };
    });

    particleIndexRef.current += nextParticles.length;
    setParticles((currentParticles) => [
      ...currentParticles.slice(-28),
      ...nextParticles,
    ]);

    nextParticles.forEach((particle) => {
      const timeoutId = window.setTimeout(() => {
        setParticles((currentParticles) =>
          currentParticles.filter((candidate) => candidate.id !== particle.id)
        );
      }, 1450);

      visualTimeoutsRef.current.push(timeoutId);
    });
  }

  function spawnFinaleParticles(song: PianoSong) {
    const nextParticles = Array.from({ length: 7 }, (_, index) => {
      const particleIndex = particleIndexRef.current + index;

      return {
        color: song.particleColors[particleIndex % song.particleColors.length],
        driftX: -122 + index * 38,
        floatY: -225 - (index % 3) * 24,
        id: `piano-finale-${Date.now()}-${particleIndex}`,
        left: 234 + index * 20,
        rotation: -22 + index * 7,
        scale: 0.86 + (index % 3) * 0.12,
        symbol: particleSymbols[(particleIndex + 1) % particleSymbols.length],
        top: 494 - (index % 2) * 18,
      };
    });

    particleIndexRef.current += nextParticles.length;
    setParticles((currentParticles) => [
      ...currentParticles.slice(-22),
      ...nextParticles,
    ]);

    nextParticles.forEach((particle) => {
      const timeoutId = window.setTimeout(() => {
        setParticles((currentParticles) =>
          currentParticles.filter((candidate) => candidate.id !== particle.id)
        );
      }, 1800);

      visualTimeoutsRef.current.push(timeoutId);
    });
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={createPianoCanvasLabel({
        interactionText: scorePlayHintText,
        titleText: pageTitleText,
      })}
      className={cn(
        "select-none bg-[#f7efd9] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-auto"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        data-piano-layer="background"
      >
        <img
          alt=""
          className="absolute inset-0 size-full object-cover opacity-80"
          src={pianoNightStagePaperImage}
        />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_8%,rgba(255,235,174,0.3),transparent_36%),linear-gradient(180deg,rgba(255,247,222,0.34),rgba(29,36,38,0.12))]" />
        <div className="absolute inset-x-0 top-0 h-[188px] bg-[linear-gradient(180deg,rgba(16,31,35,0.14),transparent)]" />
        <div className="absolute left-[118px] top-[484px] h-[86px] w-[430px] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(240,188,82,0.2),transparent_68%)]" />
      </div>

      <div
        className="absolute left-[58px] top-[196px] z-20 h-[260px] w-[604px]"
        data-piano-layer="score"
      >
        <PianoScoreSheet
          activeScoreIndex={displayActiveScoreIndex}
          activeColor={pianoSong?.activeColor ?? defaultPianoActiveColor}
          canPlay={Boolean(pianoSong)}
          disabled={isCanvasEditing}
          isPlaying={displayIsPlaying}
          playHintText={scorePlayHintText}
          scoreNotes={scoreNotes}
          songTitle={scoreSongTitleText}
          onPlayToggle={handlePlayToggle}
        />
      </div>

      <div
        className="absolute left-[72px] top-[504px] z-20 h-[356px] w-[468px]"
        data-piano-layer="instrument"
      >
        <div className="absolute inset-x-0 top-0 h-[118px] rounded-t-lg border border-[#4f3425]/42 bg-[linear-gradient(180deg,#7b5947,#453029)] shadow-[0_18px_30px_rgba(56,37,25,0.18)]" />
        <div className="absolute left-[24px] top-[28px] h-[54px] w-[420px] rounded-md border border-[#f8e8ba]/18 bg-[#241b19]/42 shadow-[inset_0_0_24px_rgba(0,0,0,0.2)]" />
        <div className="absolute left-[42px] top-[42px] flex items-center gap-2 text-[#f5dfad]">
          <Music2 className="size-5" aria-hidden="true" />
          <span className="text-xs font-semibold tracking-normal">
            paper piano
          </span>
        </div>

        <div
          className="absolute bottom-0 left-[20px] h-[270px] w-[428px] rounded-b-lg border border-[#49352c]/38 bg-[#34251f] p-[6px] shadow-[0_18px_24px_rgba(42,29,20,0.18)]"
          data-piano-layer="keyboard"
        >
          <div className="relative size-full">
            {whiteKeys.map((key) => (
              <PianoKeyButton
                key={key.id}
                active={displayActiveNoteId === key.id}
                disabled={isCanvasEditing}
                pianoKey={key}
                onPress={handleKeyPress}
              />
            ))}
            {blackKeys.map((key) => (
              <PianoKeyButton
                key={key.id}
                active={displayActiveNoteId === key.id}
                disabled={isCanvasEditing}
                pianoKey={key}
                onPress={handleKeyPress}
              />
            ))}
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[70]"
        data-piano-layer="floating-notes"
      >
        {displayParticles.map((particle) => (
          <motion.span
            key={particle.id}
            animate={{
              opacity: isCanvasEditing ? 0.72 : [0, 1, 0],
              rotate: particle.rotation,
              scale: particle.scale,
              x: isCanvasEditing ? particle.driftX * 0.45 : particle.driftX,
              y: isCanvasEditing ? -46 : particle.floatY ?? -138,
            }}
            className="absolute text-[2.3rem] font-black leading-none drop-shadow-[0_2px_0_rgba(255,255,255,0.58)]"
            initial={{
              opacity: isCanvasEditing ? 0.72 : 0,
              x: 0,
              y: 0,
            }}
            style={{
              color: particle.color,
              left: particle.left,
              top: particle.top,
            }}
            transition={{
              duration: isCanvasEditing ? 0 : 1.28,
              ease: [0.2, 0.72, 0.18, 1],
            }}
          >
            {particle.symbol}
          </motion.span>
        ))}
      </div>

      <PageTextLayer layerName="piano" nodes={textNodes} />
      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={textNodes}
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

function PianoScoreSheet({
  activeScoreIndex,
  activeColor,
  canPlay,
  disabled,
  isPlaying,
  onPlayToggle,
  playHintText,
  scoreNotes,
  songTitle,
}: {
  activeScoreIndex: number | null;
  activeColor: string;
  canPlay: boolean;
  disabled: boolean;
  isPlaying: boolean;
  onPlayToggle: () => void;
  playHintText: string;
  scoreNotes: ScoreNote[];
  songTitle: string;
}) {
  return (
    <>
      <div className="absolute inset-0 rounded-md border border-[#8ca5a0]/28 bg-[#eef4ee]/42 shadow-[inset_0_0_36px_rgba(34,83,92,0.08),0_10px_18px_rgba(74,58,36,0.08)]" />
      <svg
        aria-hidden="true"
        className="absolute inset-0 overflow-visible"
        data-piano-layer="score-sheet"
        viewBox="0 0 604 260"
      >
        <defs>
          <filter id="piano-score-pencil" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence
              baseFrequency="0.8"
              numOctaves="2"
              result="grain"
              seed="7"
              type="fractalNoise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="grain"
              scale="0.35"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
        <g
          data-piano-layer="score-staff"
          filter="url(#piano-score-pencil)"
          opacity="0.74"
        >
          {scoreRows.map((row) =>
            Array.from({ length: 5 }).map((_, index) => (
              <line
                key={`${row.lineY}-${index}`}
                data-piano-layer="staff-line"
                stroke="#36515c"
                strokeOpacity="0.34"
                strokeWidth="1.1"
                x1="56"
                x2="462"
                y1={row.lineY + index * 12}
                y2={row.lineY + index * 12}
              />
            ))
          )}
          {[1, 2, 3].map((barIndex) => (
            <line
              key={`bar-${barIndex}`}
              stroke="#36515c"
              strokeOpacity="0.2"
              strokeWidth="1"
              x1={56 + barIndex * 112}
              x2={56 + barIndex * 112}
              y1={scoreStaffStartY}
              y2={scoreStaffEndY}
            />
          ))}
        </g>

        <g
          className="font-serif"
          data-piano-layer="score-notes"
          filter="url(#piano-score-pencil)"
        >
          {scoreRows.map((row, index) => (
            <text
              key={`clef-${index}`}
              fill="#3c514f"
              fontSize="44"
              opacity="0.42"
              x="23"
              y={row.clefY}
            >
              ♪
            </text>
          ))}
          {scoreNotes.map((note) => {
            const isActive = activeScoreIndex === note.index;

            return (
              <g
                key={note.index}
                data-active={isActive ? "true" : undefined}
                data-piano-layer="score-note"
              >
                <line
                  stroke={isActive ? activeColor : "#2f403d"}
                  strokeLinecap="round"
                  strokeOpacity={isActive ? "0.82" : "0.46"}
                  strokeWidth={isActive ? "2.2" : "1.5"}
                  x1={note.x + 7}
                  x2={note.x + 7}
                  y1={note.y - 38}
                  y2={note.y - 4}
                />
                <ellipse
                  cx={note.x}
                  cy={note.y}
                  fill={isActive ? "#f3cc62" : "#f7edcf"}
                  rx={note.duration >= 600 ? 8.8 : 7.2}
                  ry="5.2"
                  stroke={isActive ? activeColor : "#2f403d"}
                  strokeOpacity={isActive ? "0.86" : "0.56"}
                  strokeWidth={isActive ? "2.2" : "1.4"}
                  transform={`rotate(-18 ${note.x} ${note.y})`}
                />
              </g>
            );
          })}
        </g>
      </svg>

      {canPlay ? (
        <button
          aria-label={isPlaying ? createStopLabel(songTitle) : playHintText}
          className={cn(
            "absolute right-[30px] top-[40px] z-40 h-[104px] w-[112px] border-0 bg-transparent p-0 text-[#8a5527] transition",
            disabled ? "opacity-85" : "cursor-pointer active:translate-y-0.5"
          )}
          data-piano-layer="play-button"
          disabled={disabled}
          type="button"
          onClick={onPlayToggle}
        >
          <HandDrawnPlayMark isPlaying={isPlaying} />
        </button>
      ) : null}
    </>
  );
}

function createStopLabel(songTitle: string) {
  return songTitle ? `停止播放${songTitle}` : "停止播放";
}

function createPianoCanvasLabel({
  interactionText,
  titleText,
}: {
  interactionText: string;
  titleText: string;
}) {
  const title = titleText || "钢琴机关";

  return interactionText
    ? `${title}，点击琴键弹奏或${interactionText}`
    : `${title}，点击琴键弹奏`;
}

function HandDrawnPlayMark({ isPlaying }: { isPlaying: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className="size-full overflow-visible drop-shadow-[0_8px_12px_rgba(85,55,28,0.12)]"
      data-piano-layer="handdrawn-play-mark"
      viewBox="0 0 112 104"
    >
      <g transform="rotate(-5 56 52)">
        <path
          d="M19 49 C17 24 37 10 61 14 C87 18 102 37 96 62 C90 87 65 98 39 88 C22 81 13 66 19 49 Z"
          fill={isPlaying ? "#d48f83" : "#e1b24b"}
          opacity="0.86"
        />
        <path
          d="M17 51 C16 28 35 12 58 13 C83 14 101 34 98 59 C95 84 70 99 42 91 C23 85 12 70 17 51 Z"
          fill="none"
          stroke={isPlaying ? "#8d433b" : "#8c6420"}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.6"
        />
        <path
          d="M21 46 C22 22 42 9 66 16 C91 23 101 44 91 67 C82 88 56 96 34 84 C17 75 12 59 21 46 Z"
          fill="none"
          stroke="#fff1bc"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity="0.56"
          strokeWidth="1.6"
        />
        {isPlaying ? (
          <g fill="none" stroke="#fff8dd" strokeLinecap="round" strokeWidth="6">
            <path d="M45 36 C43 46 43 57 44 68" />
            <path d="M65 35 C64 46 64 58 65 69" />
          </g>
        ) : (
          <path
            d="M44 34 C58 42 70 50 80 59 C67 66 56 72 43 77 C45 62 45 48 44 34 Z"
            fill="none"
            stroke="#fff8dd"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="5.2"
          />
        )}
        <path
          d="M35 92 C48 99 69 98 83 88"
          fill="none"
          stroke="#8a5527"
          strokeLinecap="round"
          strokeOpacity="0.42"
          strokeWidth="1.3"
        />
      </g>
    </svg>
  );
}

function PianoKeyButton({
  active,
  disabled,
  onPress,
  pianoKey,
}: {
  active: boolean;
  disabled: boolean;
  onPress: (noteId: PianoNoteId) => void;
  pianoKey: PianoKey;
}) {
  const isBlackKey = pianoKey.kind === "black";

  return (
    <button
      aria-label={`弹奏 ${pianoKey.label}`}
      className={cn(
        "absolute grid place-items-end rounded-b-[6px] border text-center text-[0.68rem] font-bold tracking-normal transition",
        isBlackKey
          ? "z-20 border-[#14110f] bg-[linear-gradient(180deg,#2a2421,#11100f)] pb-3 text-[#f8e9bf] shadow-[0_8px_14px_rgba(0,0,0,0.28)]"
          : "z-10 border-[#d8c9ab] bg-[linear-gradient(180deg,#fffdf3,#efe2c9)] pb-5 text-[#645140] shadow-[inset_0_-10px_14px_rgba(89,61,34,0.08)]",
        active && isBlackKey
          ? "translate-y-1 bg-[linear-gradient(180deg,#116c72,#0b3439)] shadow-[0_4px_8px_rgba(20,125,131,0.32)]"
          : "",
        active && !isBlackKey
          ? "translate-y-1 border-[#d7a94b] bg-[linear-gradient(180deg,#fff7d7,#f2c760)] shadow-[inset_0_-6px_10px_rgba(183,122,30,0.18)]"
          : "",
        disabled ? "cursor-default" : "cursor-pointer active:translate-y-1"
      )}
      data-active={active ? "true" : undefined}
      data-piano-key={pianoKey.id}
      disabled={disabled}
      style={{
        height: isBlackKey ? 156 : whiteKeyHeight,
        left: pianoKey.left - keyboardLeft,
        top: pianoKey.top - keyboardTop,
        width: pianoKey.width,
      }}
      type="button"
      onClick={() => onPress(pianoKey.id)}
    >
      <span>{pianoKey.label}</span>
    </button>
  );
}

function createPianoTextNodes(
  page: MechanismRendererProps["page"],
  {
    captionText,
    playHintText,
    songTitleText,
    titleText,
  }: {
    captionText: string;
    playHintText: string;
    songTitleText: string;
    titleText: string;
  }
): PageTextLayerNode[] {
  const titleBinding: PageTextBinding = { type: "pageField", field: "title" };
  const captionBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "captionText",
  };
  const songTitleBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "songTitle",
  };
  const playHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "playHint",
  };

  return [
    {
      binding: titleBinding,
      hidden: hasPageFieldDoodle(page, "title"),
      label: "标题",
      placement: resolvePageTextPlacement(
        page,
        titleBinding,
        defaultPageTextPlacement(page, titleBinding)
      ),
      style: resolvePageTextStyle(page, titleBinding),
      text: titleText,
      variant: "piano-title",
    },
    {
      binding: captionBinding,
      hidden: hasMechanismSlotDoodle(page, "captionText"),
      label: "旋律短句",
      placement: resolvePageTextPlacement(
        page,
        captionBinding,
        defaultPageTextPlacement(page, captionBinding)
      ),
      style: resolvePageTextStyle(page, captionBinding),
      text: captionText,
      variant: "piano-caption",
    },
    {
      binding: songTitleBinding,
      hidden: hasMechanismSlotDoodle(page, "songTitle"),
      label: "曲名",
      placement: resolvePageTextPlacement(
        page,
        songTitleBinding,
        defaultPageTextPlacement(page, songTitleBinding)
      ),
      style: resolvePageTextStyle(page, songTitleBinding),
      text: songTitleText,
      variant: "piano-song-title",
    },
    {
      binding: playHintBinding,
      hidden: hasMechanismSlotDoodle(page, "playHint"),
      label: "播放提示",
      placement: resolvePageTextPlacement(
        page,
        playHintBinding,
        defaultPageTextPlacement(page, playHintBinding)
      ),
      style: resolvePageTextStyle(page, playHintBinding),
      text: playHintText,
      variant: "piano-hint",
    },
  ];
}

function playTone(
  audioContextRef: MutableRefObject<AudioContext | null>,
  frequency: number,
  durationSeconds: number
) {
  const audioContext = getAudioContext(audioContextRef);

  if (!audioContext) {
    return;
  }

  try {
    const now = audioContext.currentTime;
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    const body = audioContext.createOscillator();
    const shimmer = audioContext.createOscillator();

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(0.7, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSeconds);

    body.type = "triangle";
    body.frequency.setValueAtTime(frequency, now);
    shimmer.type = "sine";
    shimmer.frequency.setValueAtTime(frequency * 2, now);
    shimmer.detune.setValueAtTime(3, now);

    body.connect(filter);
    shimmer.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);

    body.start(now);
    shimmer.start(now);
    body.stop(now + durationSeconds + 0.05);
    shimmer.stop(now + durationSeconds + 0.05);

    body.onended = () => {
      body.disconnect();
      shimmer.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
  } catch {
    audioContextRef.current = null;
  }
}

function getAudioContext(
  audioContextRef: MutableRefObject<AudioContext | null>
) {
  if (typeof window === "undefined") {
    return null;
  }

  const existingAudioContext = audioContextRef.current;

  if (existingAudioContext && existingAudioContext.state !== "closed") {
    return existingAudioContext;
  }

  const AudioContextConstructor =
    window.AudioContext ?? (window as WebAudioWindow).webkitAudioContext;

  if (!AudioContextConstructor) {
    return null;
  }

  audioContextRef.current = new AudioContextConstructor();

  return audioContextRef.current;
}

function clearTimeouts(ref: MutableRefObject<number[]>) {
  ref.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
  ref.current = [];
}

function playbackToneDurationSeconds(stepDuration: number) {
  return Math.min(0.62, Math.max(0.28, (stepDuration / 1000) * 0.9));
}

function createWhiteKey(
  id: PianoNoteId,
  label: string,
  symbol: string,
  frequency: number,
  index: number
): PianoKey {
  return {
    frequency,
    id,
    kind: "white",
    label,
    left: keyboardLeft + index * whiteKeyWidth,
    symbol,
    top: keyboardTop,
    width: whiteKeyWidth - whiteKeyGap,
  };
}

function createBlackKey(
  id: PianoNoteId,
  label: string,
  symbol: string,
  frequency: number,
  previousWhiteKeyIndex: number
): PianoKey {
  return {
    frequency,
    id,
    kind: "black",
    label,
    left:
      keyboardLeft +
      (previousWhiteKeyIndex + 1) * whiteKeyWidth -
      blackKeyWidth / 2 -
      whiteKeyGap,
    symbol,
    top: keyboardTop,
    width: blackKeyWidth,
  };
}

function createStaticParticle(
  id: string,
  symbol: string,
  left: number,
  top: number,
  driftX: number,
  color: string,
  rotation: number,
  scale: number
): PianoParticle {
  return {
    color,
    driftX,
    id,
    left,
    rotation,
    scale,
    symbol,
    top,
  };
}

function createStaticParticlesForColors(colors: string[]): PianoParticle[] {
  return staticParticles.map((particle, index) => ({
    ...particle,
    color: colors[index % colors.length],
  }));
}

function createScoreNotes(playbackSteps: PianoPlaybackStep[]): ScoreNote[] {
  return playbackSteps.map((playbackStep, index) => {
    const row = Math.min(
      scoreRows.length - 1,
      Math.floor(index / scoreNotesPerRow)
    );
    const column = index % scoreNotesPerRow;

    return {
      duration: playbackStep.step.duration,
      index: playbackStep.scoreIndex,
      noteId: playbackStep.step.noteId,
      row,
      x: 78 + column * 24,
      y: scoreRows[row].noteBaseY + scoreNoteOffsets[playbackStep.step.noteId],
    };
  });
}
