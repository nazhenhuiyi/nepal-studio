import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import projectorDarkMetalTexture from "@/assets/mechanisms/film-projector/projector-dark-metal-texture.jpg";
import screenCanvasTexture from "@/assets/mechanisms/film-projector/screen-canvas-texture.jpg";
import { Play } from "lucide-react";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import type { Page, PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

type PlaybackState = "idle" | "playing";

const frameIntervalMs = 2800;
const fallbackHint = "点击播放";
const projectorTextureStyle = {
  backgroundImage: `url(${projectorDarkMetalTexture})`,
  backgroundSize: "150px 150px",
  borderRadius: "inherit",
} satisfies CSSProperties;
const screenTextureStyle = {
  backgroundImage: `url(${screenCanvasTexture})`,
  backgroundSize: "190px 190px",
} satisfies CSSProperties;
const dustSpecks = [
  { left: 46, top: 18, size: 2, opacity: 0.22 },
  { left: 58, top: 26, size: 3, opacity: 0.18 },
  { left: 70, top: 42, size: 2, opacity: 0.2 },
  { left: 34, top: 55, size: 2, opacity: 0.14 },
  { left: 81, top: 61, size: 3, opacity: 0.16 },
  { left: 52, top: 73, size: 2, opacity: 0.2 },
  { left: 64, top: 84, size: 2, opacity: 0.15 },
  { left: 42, top: 37, size: 3, opacity: 0.12 },
];

export function FilmProjectorMechanism({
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
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const [playbackState, setPlaybackState] = useState<PlaybackState>("idle");
  const [frameIndex, setFrameIndex] = useState(0);
  const [imageFailed, setImageFailed] = useState(false);
  const slots = resolvedMechanismSlots(page.mechanism);
  const projectedPhoto = slotAsset(assets, slots, "projectedPhoto");
  const projectedPhotoSource = assetImageSource(projectedPhoto);
  const canShowPhoto = Boolean(projectedPhotoSource) && !imageFailed;
  const filmLinesText = slotText(slots, "filmLines");
  const filmLines = useMemo(() => splitFilmLines(filmLinesText), [filmLinesText]);
  const playHint = slotText(slots, "playHint") || fallbackHint;
  const isPlaying = playbackState === "playing";
  const projectionStarted = isCanvasEditing || isPlaying;
  const activeLine =
    projectionStarted && filmLines.length > 0
      ? filmLines[frameIndex % filmLines.length]
      : "";
  const lineText = isCanvasEditing ? filmLines[0] ?? "" : activeLine;
  const hasFilmLinesDoodle = hasMechanismSlotDoodle(page, "filmLines");
  const hasPlayHintDoodle = hasMechanismSlotDoodle(page, "playHint");
  const textNodes = createFilmProjectorTextNodes(page, {
    filmLineHidden:
      hasFilmLinesDoodle || (!isCanvasEditing && playbackState === "idle"),
    filmLineText: lineText,
    playHintHidden: hasPlayHintDoodle || (!isCanvasEditing && isPlaying),
    playHintText: playHint,
  });
  const stageLabel = `${fieldText(page.title) || "老式放映机页"}，点击播放键观看投影`;

  useEffect(() => {
    setImageFailed(false);
  }, [projectedPhotoSource]);

  useEffect(() => {
    if (!isPlaying || filmLines.length <= 1) {
      return;
    }

    const interval = window.setInterval(() => {
      setFrameIndex((currentFrame) => currentFrame + 1);
    }, frameIntervalMs);

    return () => window.clearInterval(interval);
  }, [filmLines.length, isPlaying]);

  function startPlayback() {
    if (isCanvasEditing) {
      return;
    }

    setFrameIndex(0);
    setPlaybackState("playing");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    startPlayback();
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={stageLabel}
      className={cn(
        "select-none overflow-hidden bg-[#130f0d] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-default"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <FilmProjectorStyle />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_24%_18%,rgba(230,190,119,0.12),transparent_24%),radial-gradient(circle_at_74%_34%,rgba(255,231,178,0.08),transparent_30%),linear-gradient(180deg,#211915_0%,#120e0c_56%,#0b0908_100%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 opacity-45 mix-blend-screen"
        data-film-layer="room-grain"
        style={{
          backgroundImage:
            "repeating-linear-gradient(0deg,rgba(255,244,214,0.025)_0_1px,transparent_1px_4px),repeating-linear-gradient(90deg,rgba(255,244,214,0.018)_0_1px,transparent_1px_5px)",
        }}
      />
      <LightBeam active={projectionStarted} />
      <Screen
        imageSource={canShowPhoto ? projectedPhotoSource : ""}
        isPlaying={projectionStarted}
        photoTitle={fieldText(projectedPhoto?.title)}
        onImageError={() => setImageFailed(true)}
      />
      <Projector
        isPlaying={projectionStarted}
        onPlay={startPlayback}
        playDisabled={isCanvasEditing}
      />
      <DustLayer active={projectionStarted} />
      <PageTextLayer layerName="film-projector" nodes={textNodes} />
      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          showEmptyTextHandles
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

function Screen({
  imageSource,
  isPlaying,
  onImageError,
  photoTitle,
}: {
  imageSource: string;
  isPlaying: boolean;
  onImageError: () => void;
  photoTitle: string;
}) {
  return (
    <div
      className="absolute z-40"
      data-film-layer="screen"
      style={{ height: 538, left: 256, top: 116, width: 414 }}
    >
      <div className="absolute -top-8 left-2 right-2 h-3 rounded-full bg-[#4b3526] shadow-[0_8px_16px_rgba(0,0,0,0.36)]" />
      <div className="absolute -top-8 left-0 h-10 w-4 rounded-full bg-[#2a1d17]" />
      <div className="absolute -top-8 right-0 h-10 w-4 rounded-full bg-[#2a1d17]" />
      <div className="absolute inset-x-5 top-[-22px] h-7 bg-gradient-to-b from-[#8b714d] to-[#d9c08c] opacity-70" />
      <div className="relative size-full overflow-hidden rounded-[6px] border border-[#7b603b]/72 bg-[#d9c59d] shadow-[inset_0_0_28px_rgba(69,48,28,0.24),0_24px_32px_rgba(0,0,0,0.36)]">
        <div
          aria-hidden="true"
          className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_50%_30%,rgba(255,246,210,0.48),rgba(203,181,132,0.28)_48%,rgba(85,61,38,0.16)_100%)]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[1] opacity-70 mix-blend-multiply"
          data-film-layer="screen-fabric-base"
          style={screenTextureStyle}
        />
        {imageSource ? (
          <img
            alt={photoTitle}
            className={cn(
              "absolute inset-[22px] z-10 rounded-[4px] object-cover opacity-0 sepia transition-opacity duration-700",
              isPlaying ? "opacity-75" : ""
            )}
            data-film-layer="projection-photo"
            draggable={false}
            src={imageSource}
            style={{
              filter: "sepia(0.6) contrast(0.92) brightness(1.05) saturate(0.76)",
            }}
            onError={onImageError}
          />
        ) : (
          <div
            aria-hidden="true"
            className={cn(
              "absolute inset-[22px] z-10 rounded-[4px] bg-[linear-gradient(135deg,rgba(82,61,43,0.16),rgba(246,228,182,0.24)),repeating-linear-gradient(90deg,rgba(72,52,33,0.08)_0_1px,transparent_1px_18px)] opacity-0 transition-opacity duration-700",
              isPlaying ? "opacity-70" : ""
            )}
            data-film-layer="empty-screen"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-[24] opacity-35 mix-blend-multiply"
          data-film-layer="screen-fabric-overlay"
          style={screenTextureStyle}
        />
        <div
          aria-hidden="true"
          className={cn(
            "absolute inset-0 z-20 opacity-0 mix-blend-screen",
            isPlaying ? "film-projector-flicker opacity-100" : ""
          )}
          data-film-layer="screen-flicker"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-30 opacity-45"
          data-film-layer="screen-scratches"
          style={{
            backgroundImage:
              "linear-gradient(90deg,transparent 4%,rgba(255,248,220,0.2) 4.4%,transparent 4.8%,transparent 47%,rgba(42,26,14,0.12) 47.3%,transparent 47.7%,transparent 82%,rgba(255,248,220,0.18) 82.4%,transparent 82.8%)",
          }}
        />
        <div className="absolute inset-0 z-40 shadow-[inset_0_0_36px_rgba(37,24,13,0.34)]" />
      </div>
      <div className="absolute bottom-[-22px] left-1/2 h-16 w-3 -translate-x-1/2 bg-[#4b3526]" />
      <div
        className="absolute bottom-[-48px] left-[118px] h-3 rounded-full bg-[#3a291e]"
        style={{ width: 180 }}
      />
    </div>
  );
}

function LightBeam({ active }: { active: boolean }) {
  return (
    <svg
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-[35] opacity-0 transition-opacity duration-700",
        active ? "opacity-100" : ""
      )}
      data-film-layer="light-beam"
      viewBox="0 0 720 960"
    >
      <defs>
        <linearGradient
          gradientUnits="userSpaceOnUse"
          id="film-projector-beam"
          x1="241"
          x2="470"
          y1="661"
          y2="386"
        >
          <stop offset="0" stopColor="#ffe094" stopOpacity="0.24" />
          <stop offset="0.52" stopColor="#ffecb8" stopOpacity="0.12" />
          <stop offset="1" stopColor="#fff4cc" stopOpacity="0.035" />
        </linearGradient>
        <filter
          height="124%"
          id="film-projector-beam-soft"
          width="124%"
          x="-12%"
          y="-12%"
        >
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <polygon
        fill="#f9d88d"
        filter="url(#film-projector-beam-soft)"
        opacity="0.08"
        points="241,661 282,170 668,624"
      />
      <polygon
        fill="url(#film-projector-beam)"
        filter="url(#film-projector-beam-soft)"
        points="241,661 282,170 668,624"
      />
      <polygon
        fill="url(#film-projector-beam)"
        filter="url(#film-projector-beam-soft)"
        opacity="0.32"
        points="241,661 354,244 628,596"
      />
      <path
        d="M241 661 L470 386"
        fill="none"
        filter="url(#film-projector-beam-soft)"
        opacity="0.18"
        stroke="#fff2c8"
        strokeLinecap="round"
        strokeWidth="28"
      />
      <path
        d="M241 661 L470 386"
        fill="none"
        opacity="0.2"
        stroke="#ffe5a1"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <path
        d="M241 661 L668 624"
        fill="none"
        filter="url(#film-projector-beam-soft)"
        opacity="0.07"
        stroke="#fff0bf"
        strokeLinecap="round"
        strokeWidth="10"
      />
    </svg>
  );
}

function Projector({
  isPlaying,
  onPlay,
  playDisabled,
}: {
  isPlaying: boolean;
  onPlay: () => void;
  playDisabled: boolean;
}) {
  return (
    <div
      className={cn(
        "absolute z-[60]",
        isPlaying ? "film-projector-machine-running" : ""
      )}
      data-film-layer="projector"
      style={{ height: 316, left: 4, top: 598, width: 300 }}
    >
      <div
        aria-hidden="true"
        className="film-projector-reel absolute overflow-hidden rounded-full border border-[#9e7b4a]/60 bg-[conic-gradient(from_0deg,#2a211b_0_18deg,#c49b5d_18deg_30deg,#2a211b_30deg_72deg,#ead193_72deg_84deg,#2a211b_84deg_144deg,#b07e43_144deg_158deg,#2a211b_158deg_360deg)] shadow-[0_10px_20px_rgba(0,0,0,0.34)]"
        data-playing={isPlaying}
        style={{ height: 118, left: 12, top: 0, width: 118 }}
      >
        <span
          className="absolute inset-0 opacity-45 mix-blend-screen"
          style={projectorTextureStyle}
        />
        <span className="absolute inset-[39px] rounded-full border border-[#e7c789]/35 bg-[#17110e]" />
        <span className="absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#d9b16c]" />
      </div>
      <div
        aria-hidden="true"
        className="film-projector-reel absolute overflow-hidden rounded-full border border-[#9e7b4a]/55 bg-[conic-gradient(from_20deg,#261d18_0_24deg,#d0a563_24deg_38deg,#261d18_38deg_96deg,#ead193_96deg_110deg,#261d18_110deg_184deg,#a87640_184deg_198deg,#261d18_198deg_360deg)] shadow-[0_10px_20px_rgba(0,0,0,0.34)]"
        data-playing={isPlaying}
        style={{ height: 96, left: 114, top: 22, width: 96 }}
      >
        <span
          className="absolute inset-0 opacity-[0.42] mix-blend-screen"
          style={projectorTextureStyle}
        />
        <span className="absolute inset-[31px] rounded-full border border-[#e7c789]/35 bg-[#17110e]" />
        <span className="absolute left-1/2 top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#d9b16c]" />
      </div>
      <div className="absolute left-[42px] top-[104px] h-[126px] w-[160px] overflow-hidden rounded-[24px_24px_16px_16px] border border-[#8f6c3d]/60 bg-[linear-gradient(145deg,#453326,#17120f_64%,#0d0a09)] shadow-[inset_0_1px_0_rgba(255,224,161,0.2),inset_-18px_-20px_28px_rgba(0,0,0,0.34),0_18px_24px_rgba(0,0,0,0.42)]">
        <span
          className="absolute inset-0 opacity-55 mix-blend-screen"
          style={projectorTextureStyle}
        />
        <span className="absolute left-5 top-5 h-1.5 w-20 rounded-full bg-[#f2d28b]/16" />
        <span className="absolute bottom-5 left-5 size-2 rounded-full bg-[#c59b5c]/75 shadow-[96px_0_0_rgba(197,155,92,0.6)]" />
      </div>
      <div className="absolute left-[160px] top-[149px] h-5 w-16 rounded-full border border-[#8f6c3d]/35 bg-[#211812] shadow-[inset_0_1px_0_rgba(255,224,161,0.12)]" />
      <div
        className="absolute left-[163px] top-[124px] h-[62px] w-[132px]"
        style={{
          transform: "rotate(-55deg)",
          transformOrigin: "10px 31px",
        }}
      >
        <div className="absolute left-0 top-[22px] h-[20px] w-12 rounded-full border border-[#8f6c3d]/40 bg-[linear-gradient(90deg,#38291f,#1a120e)] shadow-[inset_0_1px_0_rgba(255,224,161,0.14)]" />
        <div className="absolute left-[28px] top-2 h-[46px] w-[88px] overflow-hidden rounded-[16px_32px_32px_16px] border border-[#9f7a42]/55 bg-[linear-gradient(90deg,#3a2a20,#120d0b)] shadow-[inset_0_1px_0_rgba(255,233,181,0.16),0_12px_18px_rgba(0,0,0,0.34)]">
          <span
            className="absolute inset-0 opacity-[0.46] mix-blend-screen"
            style={projectorTextureStyle}
          />
          <span className="absolute left-4 top-2 h-1 w-9 rounded-full bg-[#f4d38b]/18" />
        </div>
        <span
          className={cn(
            "absolute left-[98px] top-1/2 size-12 -translate-y-1/2 rounded-full border border-[#e4bc73]/42 bg-[radial-gradient(circle_at_42%_38%,#3a2a1d_0_20%,#100c0a_48%,#020201_100%)] shadow-[0_0_0_rgba(255,214,135,0)] transition-shadow duration-500",
            isPlaying ? "shadow-[0_0_16px_rgba(255,214,135,0.34)]" : ""
          )}
        />
      </div>
      <div className="absolute left-[68px] top-[214px] h-20 w-[124px] overflow-hidden rounded-[12px] bg-[linear-gradient(180deg,#2f241d,#120e0c)] shadow-[0_12px_18px_rgba(0,0,0,0.38)]">
        <span
          className="absolute inset-0 opacity-45 mix-blend-screen"
          style={projectorTextureStyle}
        />
      </div>
      <button
        aria-label="播放老式放映机"
        className={cn(
          "absolute left-[88px] top-[236px] grid size-14 place-items-center rounded-full border border-[#efc878]/40 bg-[#c59145] text-[#22150e] shadow-[0_0_0_5px_rgba(197,145,69,0.16),0_8px_14px_rgba(0,0,0,0.36)] transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f5d892]",
          isPlaying ? "translate-y-1 bg-[#f1cf84]" : ""
        )}
        data-film-layer="play-button"
        disabled={playDisabled}
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onPlay();
        }}
      >
        <Play className="ml-1 size-7 fill-current" aria-hidden="true" />
      </button>
      <div className="absolute bottom-0 left-[26px] h-5 w-[210px] rounded-full bg-[#0a0807] opacity-80 blur-[1px]" />
    </div>
  );
}

function DustLayer({ active }: { active: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-50 opacity-0 transition-opacity duration-700",
        active ? "opacity-100" : ""
      )}
      data-film-layer="dust"
    >
      {dustSpecks.map((speck, index) => (
        <span
          className="film-projector-dust absolute rounded-full bg-[#fff4cd]"
          key={index}
          style={
            {
              "--dust-delay": `${index * 0.37}s`,
              height: speck.size,
              left: `${speck.left}%`,
              opacity: speck.opacity,
              top: `${speck.top}%`,
              width: speck.size,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function createFilmProjectorTextNodes(
  page: Page,
  {
    filmLineHidden,
    filmLineText,
    playHintHidden,
    playHintText,
  }: {
    filmLineHidden: boolean;
    filmLineText: string;
    playHintHidden: boolean;
    playHintText: string;
  }
) {
  const filmLinesBinding = mechanismSlotBinding("filmLines");
  const playHintBinding = mechanismSlotBinding("playHint");
  const nodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: filmLinesBinding,
      hidden: filmLineHidden,
      label: "胶片短句",
      text: filmLineText,
      variant: "film-projector-line",
    }),
    createTextNode(page, {
      binding: playHintBinding,
      hidden: playHintHidden,
      label: "播放提示",
      text: playHintText,
      variant: "film-projector-hint",
    }),
  ];

  return nodes;
}

function createTextNode(
  page: Page,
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
    type: "mechanismSlot",
    slotId,
  };
}

function splitFilmLines(value: string) {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 5);
}

function FilmProjectorStyle() {
  return (
    <style>{`
      @keyframes filmProjectorSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      @keyframes filmProjectorMachine {
        0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
        30% { transform: translate3d(0.7px, -0.4px, 0) rotate(-0.15deg); }
        62% { transform: translate3d(-0.6px, 0.5px, 0) rotate(0.12deg); }
      }

      @keyframes filmProjectorFlicker {
        0%, 100% { background: rgba(255, 244, 206, 0.04); }
        12% { background: rgba(255, 244, 206, 0.22); }
        18% { background: rgba(35, 22, 12, 0.12); }
        42% { background: rgba(255, 244, 206, 0.1); }
        58% { background: rgba(255, 244, 206, 0.28); }
        64% { background: rgba(35, 22, 12, 0.16); }
      }

      @keyframes filmProjectorDust {
        from { transform: translate3d(-8px, 8px, 0); }
        to { transform: translate3d(14px, -18px, 0); }
      }

      .film-projector-reel[data-playing="true"] {
        animation: filmProjectorSpin 1.35s linear infinite;
      }

      .film-projector-machine-running {
        animation: filmProjectorMachine 0.18s steps(2, end) infinite;
      }

      .film-projector-flicker {
        animation: filmProjectorFlicker 2.2s steps(6, end) infinite;
      }

      .film-projector-dust {
        animation: filmProjectorDust 4.8s ease-in-out infinite alternate;
        animation-delay: var(--dust-delay);
      }
    `}</style>
  );
}
