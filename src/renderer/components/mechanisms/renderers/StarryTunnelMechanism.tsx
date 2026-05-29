import {
  useEffect,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import {
  hasMechanismSlotDoodle,
  hasPageFieldDoodle,
} from "@/components/doodles/doodle-utils";
import defaultLeftCharacterImage from "@/assets/mechanisms/starry-tunnel/left-character-cutout.png";
import defaultRightCharacterImage from "@/assets/mechanisms/starry-tunnel/right-character-cutout.png";
import defaultSkyImage from "@/assets/mechanisms/starry-tunnel/starry-sky-backdrop.png";
import defaultMaskLayerImage from "@/assets/mechanisms/starry-tunnel/vellum-mask-layer.png";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import { MechanismSlotOverlay } from "../canvas/MechanismSlotOverlay";
import {
  PageTextLayer,
  type PageTextLayerNode,
} from "../canvas/PageTextLayer";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotAssetSource,
  slotText,
} from "../data/mechanism-data";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "../canvas/page-layout";

type StarPoint = {
  delay: number;
  duration: number;
  id: string;
  left: number;
  opacity: number;
  size: number;
  top: number;
};

type MeteorPath = {
  delay: number;
  id: string;
  length: number;
  rotate: number;
  top: number;
  x: number;
};

const burstDurationMs = 3800;
const starPoints: StarPoint[] = Array.from({ length: 78 }, (_, index) => ({
  delay: -((index * 19) % 70) / 10,
  duration: 2.6 + ((index * 17) % 22) / 10,
  id: `star-${index}`,
  left: 7 + ((index * 37) % 86),
  opacity: 0.32 + (((index * 13) % 42) / 100),
  size: 1.4 + ((index * 11) % 5) * 0.42,
  top: 7 + ((index * 53) % 62),
}));
const defaultMeteor: MeteorPath = {
  delay: -1.4,
  id: "default-meteor",
  length: 148,
  rotate: -18,
  top: 174,
  x: 518,
};
const showerMeteors: MeteorPath[] = [
  { delay: 0, id: "meteor-1", length: 172, rotate: -20, top: 132, x: 540 },
  { delay: 0.24, id: "meteor-2", length: 210, rotate: -24, top: 196, x: 612 },
  { delay: 0.48, id: "meteor-3", length: 152, rotate: -18, top: 266, x: 474 },
  { delay: 0.74, id: "meteor-4", length: 188, rotate: -22, top: 330, x: 592 },
  { delay: 0.96, id: "meteor-5", length: 138, rotate: -16, top: 232, x: 368 },
  { delay: 1.18, id: "meteor-6", length: 178, rotate: -25, top: 410, x: 506 },
  { delay: 1.42, id: "meteor-7", length: 156, rotate: -19, top: 118, x: 430 },
];

export function StarryTunnelMechanism({
  assets,
  canvasMode,
  canvasOuterClassName,
  editController,
  interactionState = "default",
  page,
  paperPreset,
}: MechanismRendererProps) {
  const [isBursting, setIsBursting] = useState(false);
  const isCanvasEditing = canvasMode === "edit";
  const isReviewActivated = interactionState === "activated";
  const showMeteorShower = isReviewActivated || isBursting;
  const slots = resolvedMechanismSlots(page.mechanism);
  const skySource = slotAssetSource(assets, slots, "skyImage");
  const leftCharacterSource = assetImageSource(
    slotAsset(assets, slots, "leftCharacter")
  );
  const rightCharacterSource = assetImageSource(
    slotAsset(assets, slots, "rightCharacter")
  );
  const maskLayerSource = slotAssetSource(assets, slots, "windowFrame");
  const titleText = slotText(slots, "sceneTitle") || fieldText(page.title);
  const captionText = slotText(slots, "captionText");
  const hintText = slotText(slots, "meteorHint");
  const textNodes = createStarryTunnelTextNodes(page, {
    captionText,
    hintText,
    titleText,
    titleUsesPageField: !slotText(slots, "sceneTitle"),
  });

  useEffect(() => {
    if (!isBursting) {
      return;
    }

    const timeout = window.setTimeout(() => setIsBursting(false), burstDurationMs);

    return () => window.clearTimeout(timeout);
  }, [isBursting]);

  function triggerMeteorShower() {
    if (isCanvasEditing) {
      return;
    }

    setIsBursting(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      triggerMeteorShower();
    }
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "星空隧道书"}，点击夜空触发流星雨`}
      className={cn(
        "select-none overflow-hidden bg-[#111827] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      data-starry-tunnel-state={showMeteorShower ? "meteor-shower" : "quiet"}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : triggerMeteorShower}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <StarryTunnelKeyframes />
      <div aria-hidden="true" className="absolute inset-0" data-starry-tunnel-layer="sky">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_52%_18%,rgba(117,143,210,0.28),transparent_30%),linear-gradient(180deg,#0c1630_0%,#122245_48%,#07111f_100%)]" />
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover opacity-95"
          data-starry-tunnel-layer={skySource ? "sky-image" : "sky-default-image"}
          draggable={false}
          src={skySource || defaultSkyImage}
        />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(3,7,18,0.02),rgba(3,7,18,0.48))]" />
        <StarField />
        <Meteor
          className={showMeteorShower ? "opacity-0" : "starry-default-meteor"}
          meteor={defaultMeteor}
        />
        <MeteorShower activated={isReviewActivated} visible={showMeteorShower} />
      </div>

      <MiddleMaskLayer imageSource={maskLayerSource} />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[76]"
        data-starry-tunnel-layer="foreground-characters"
      >
        <PaperCharacter
          defaultSource={defaultLeftCharacterImage}
          side="left"
          source={leftCharacterSource}
        />
        <PaperCharacter
          defaultSource={defaultRightCharacterImage}
          side="right"
          source={rightCharacterSource}
        />
      </div>

      <PageTextLayer layerName="starry-tunnel" nodes={textNodes} />
      <MechanismSlotOverlay editController={editController} page={page} />
      <MechanismCanvasEditLayer
        editController={editController}
        page={page}
        showEmptyTextHandles
        textNodes={textNodes}
      />
    </MechanismCanvasFrame>
  );
}

function StarField() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-10"
      data-starry-tunnel-layer="stars"
    >
      {starPoints.map((star) => (
        <span
          className="starry-star absolute rounded-full bg-[#fff8d8] shadow-[0_0_8px_rgba(252,240,194,0.82)]"
          data-starry-star={star.id}
          key={star.id}
          style={{
            animationDelay: `${star.delay}s`,
            animationDuration: `${star.duration}s`,
            height: star.size,
            left: `${star.left}%`,
            opacity: star.opacity,
            top: `${star.top}%`,
            width: star.size,
          }}
        />
      ))}
    </div>
  );
}

function MeteorShower({
  activated,
  visible,
}: {
  activated: boolean;
  visible: boolean;
}) {
  if (!visible) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 z-20"
      data-starry-tunnel-layer="meteor-shower"
      data-starry-tunnel-review={activated ? "activated" : undefined}
    >
      {showerMeteors.map((meteor) => (
        <Meteor
          className={activated ? "starry-review-meteor" : "starry-burst-meteor"}
          key={meteor.id}
          meteor={meteor}
          staticMeteor={activated}
        />
      ))}
    </div>
  );
}

function Meteor({
  className,
  meteor,
  staticMeteor = false,
}: {
  className?: string;
  meteor: MeteorPath;
  staticMeteor?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute block h-[2px] origin-right rounded-full bg-[linear-gradient(90deg,rgba(255,255,255,0),rgba(255,244,190,0.98),rgba(128,201,255,0.9))] shadow-[0_0_14px_rgba(158,211,255,0.72)]",
        className
      )}
      data-starry-tunnel-layer={meteor.id}
      style={{
        "--meteor-rotation": `${meteor.rotate}deg`,
        animationDelay: staticMeteor ? undefined : `${meteor.delay}s`,
        left: meteor.x,
        top: meteor.top,
        transform: `rotate(${meteor.rotate}deg)`,
        width: meteor.length,
      } as CSSProperties}
    />
  );
}

function MiddleMaskLayer({ imageSource }: { imageSource: string }) {
  const source = imageSource || defaultMaskLayerImage;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-40"
      data-starry-tunnel-layer="middle-mask"
    >
      <img
        alt=""
        aria-hidden="true"
        className={cn(
          "absolute inset-0 size-full object-cover",
          imageSource ? "opacity-60 mix-blend-screen" : "opacity-50 mix-blend-screen"
        )}
        data-starry-tunnel-layer={
          imageSource ? "middle-mask-image" : "middle-mask-default-image"
        }
        draggable={false}
        src={source}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_43%,rgba(0,0,0,0)_0%,rgba(0,0,0,0)_42%,rgba(5,10,22,0.22)_76%,rgba(5,10,22,0.55)_100%)]" />
      <div className="absolute left-[104px] top-[124px] h-[640px] w-[512px] rounded-[46%] bg-[radial-gradient(ellipse_at_center,rgba(250,228,186,0)_0%,rgba(250,228,186,0)_55%,rgba(250,228,186,0.12)_74%,rgba(30,20,18,0.22)_100%)] blur-[1px]" />
      <div className="absolute left-[150px] top-[678px] h-[124px] w-[420px] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(5,8,14,0.6),rgba(5,8,14,0)_70%)]" />
    </div>
  );
}

function PaperCharacter({
  defaultSource,
  side,
  source,
}: {
  defaultSource: string;
  side: "left" | "right";
  source: string;
}) {
  const isLeft = side === "left";
  const imageSource = source || defaultSource;
  const style: CSSProperties = {
    height: isLeft ? 232 : 242,
    left: isLeft ? 150 : 386,
    top: isLeft ? 542 : 534,
    transform: `rotate(${isLeft ? -2 : 2}deg)`,
    width: isLeft ? 190 : 192,
  };

  return (
    <div
      className="absolute"
      data-starry-tunnel-layer={`${side}-character`}
      style={style}
    >
      <img
        alt=""
        aria-hidden="true"
        className="size-full object-contain drop-shadow-[0_16px_14px_rgba(0,0,0,0.38)]"
        data-starry-tunnel-layer={
          source ? `${side}-character-image` : `${side}-character-default`
        }
        draggable={false}
        src={imageSource}
      />
    </div>
  );
}

function createStarryTunnelTextNodes(
  page: MechanismRendererProps["page"],
  {
    captionText,
    hintText,
    titleText,
    titleUsesPageField,
  }: {
    captionText: string;
    hintText: string;
    titleText: string;
    titleUsesPageField: boolean;
  }
): PageTextLayerNode[] {
  const titleBinding: PageTextBinding = titleUsesPageField
    ? { type: "pageField", field: "title" }
    : { type: "mechanismSlot", slotId: "sceneTitle" };
  const captionBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "captionText",
  };
  const hintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "meteorHint",
  };

  return [
    createTextNode(page, {
      binding: titleBinding,
      hidden: titleUsesPageField
        ? hasPageFieldDoodle(page, "title")
        : hasMechanismSlotDoodle(page, "sceneTitle"),
      label: "星空标题",
      text: titleText,
      variant: "starry-tunnel-title",
    }),
    createTextNode(page, {
      binding: captionBinding,
      hidden: hasMechanismSlotDoodle(page, "captionText"),
      label: "星空短句",
      text: captionText,
      variant: "starry-tunnel-caption",
    }),
    createTextNode(page, {
      binding: hintBinding,
      hidden: hasMechanismSlotDoodle(page, "meteorHint"),
      label: "流星提示",
      text: hintText,
      variant: "starry-tunnel-hint",
    }),
  ];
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

function StarryTunnelKeyframes() {
  return (
    <style>
      {`
        @keyframes starryTunnelTwinkle {
          0%, 100% { transform: scale(0.72); opacity: 0.34; }
          45% { transform: scale(1.18); opacity: 0.92; }
          70% { transform: scale(0.88); opacity: 0.52; }
        }

        @keyframes starryTunnelDefaultMeteor {
          0%, 76% { opacity: 0; transform: translate3d(0, 0, 0) rotate(-18deg); }
          80% { opacity: 0.9; }
          89% { opacity: 0; transform: translate3d(-230px, 78px, 0) rotate(-18deg); }
          100% { opacity: 0; transform: translate3d(-230px, 78px, 0) rotate(-18deg); }
        }

        @keyframes starryTunnelBurstMeteor {
          0% { opacity: 0; transform: translate3d(28px, -10px, 0) rotate(var(--meteor-rotation, -20deg)); }
          16% { opacity: 0.96; }
          72% { opacity: 0.8; }
          100% { opacity: 0; transform: translate3d(-330px, 116px, 0) rotate(var(--meteor-rotation, -20deg)); }
        }

        .starry-star {
          animation-name: starryTunnelTwinkle;
          animation-iteration-count: infinite;
          animation-timing-function: ease-in-out;
        }

        .starry-default-meteor {
          animation: starryTunnelDefaultMeteor 8.6s ease-in-out infinite;
        }

        .starry-burst-meteor {
          animation: starryTunnelBurstMeteor 1.86s cubic-bezier(0.16, 0.84, 0.32, 1) both;
        }

        .starry-review-meteor {
          opacity: 0.92;
          transform: translate3d(-150px, 52px, 0) rotate(var(--meteor-rotation, -20deg));
        }
      `}
    </style>
  );
}
