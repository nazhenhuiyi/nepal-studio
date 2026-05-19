import {
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { motion } from "motion/react";
import {
  hasMechanismSlotDoodle,
  hasPageFieldDoodle,
} from "@/components/doodles/doodle-utils";
import paperPageImage from "@/assets/mechanisms/pocket/paper-page.png";
import pocketFrontImage from "@/assets/mechanisms/pocket/pocket-front.png";
import { cn } from "@/lib/utils";
import type { Asset, PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import {
  PageTextLayer,
  type PageTextLayerNode,
} from "./PageTextLayer";
import {
  assetDescription,
  assetImageSource,
  fieldText,
  findAsset,
  slotAsset,
  slotAssetGroup,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

type PocketCard = {
  accent: string;
  detail: string;
  id: string;
  imageSource: string;
  title: string;
  typeLabel: string;
};

type PocketMotionPhase = "closed" | "drawing" | "open" | "returning";

const minPocketCards = 7;
const maxPocketCards = 7;
const pocketCardPosition = {
  height: 276,
  left: 155,
  top: 370,
  width: 414,
};
const pocketCardStackClipPath =
  "polygon(10.8% 38%, 89.2% 38%, 89.2% 100%, 10.8% 100%)";
const tuckedRotations = [-9, -6, -3, 0.5, 4, 7, 10];
const tuckedOffsets = [
  { x: -104, y: 238 },
  { x: -70, y: 220 },
  { x: -38, y: 228 },
  { x: -6, y: 206 },
  { x: 34, y: 222 },
  { x: 70, y: 232 },
  { x: 104, y: 244 },
];
const drawnCardPosition = {
  rotate: -3.8,
  x: -18,
  y: -224,
};
const fallbackCards: PocketCard[] = [
  {
    accent: "#d85f53",
    detail: "一张还没贴上的照片。",
    id: "fallback-photo",
    imageSource: "",
    title: "照片角",
    typeLabel: "PHOTO",
  },
  {
    accent: "#2f79a8",
    detail: "一小段没来得及保存的聊天。",
    id: "fallback-chat",
    imageSource: "",
    title: "截图",
    typeLabel: "CHAT",
  },
  {
    accent: "#7c9b52",
    detail: "一张被夹住的旧车票。",
    id: "fallback-ticket",
    imageSource: "",
    title: "票根",
    typeLabel: "TICKET",
  },
  {
    accent: "#d2a646",
    detail: "一枚晒得发亮的小贴纸。",
    id: "fallback-sticker",
    imageSource: "",
    title: "贴纸",
    typeLabel: "STICKER",
  },
  {
    accent: "#8b6ab3",
    detail: "一张写着日期的便签。",
    id: "fallback-note",
    imageSource: "",
    title: "便签",
    typeLabel: "NOTE",
  },
  {
    accent: "#c87342",
    detail: "半截冰棒包装纸。",
    id: "fallback-wrapper",
    imageSource: "",
    title: "包装纸",
    typeLabel: "WRAP",
  },
  {
    accent: "#459184",
    detail: "一小片海边的蓝色。",
    id: "fallback-shell",
    imageSource: "",
    title: "贝壳签",
    typeLabel: "SHELL",
  },
];

const cardTypeLabels: Partial<Record<Asset["type"], string>> = {
  chat: "CHAT",
  decoration: "ITEM",
  other: "ITEM",
  photo: "PHOTO",
  place: "PLACE",
  text: "NOTE",
  ticket: "TICKET",
  "voice-note": "VOICE",
};

const cardAccents = [
  "#d85f53",
  "#2f79a8",
  "#d2a646",
  "#7c9b52",
  "#8b6ab3",
  "#c87342",
  "#459184",
];

export function PocketMechanism({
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
  const [activeIndex, setActiveIndex] = useState(0);
  const [advanceDirection, setAdvanceDirection] = useState<1 | -1>(1);
  const [motionPhase, setMotionPhase] =
    useState<PocketMotionPhase>("closed");
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = page.mechanism.slots;
  const cards = createPocketCards(page, assets);
  const normalizedActiveIndex = activeIndex % cards.length;
  const activeCard = cards[normalizedActiveIndex] ?? cards[0];
  const cardDetailsVisible =
    isCanvasEditing ||
    motionPhase === "drawing" ||
    motionPhase === "open" ||
    motionPhase === "returning";
  const pocketIsMoving =
    isCanvasEditing ||
    motionPhase === "drawing" ||
    motionPhase === "returning";
  const activeCardAnimate = resolveActiveCardAnimate(
    normalizedActiveIndex,
    isCanvasEditing ? "open" : motionPhase
  );
  const activeCardTransition = resolveActiveCardTransition(
    isCanvasEditing ? "open" : motionPhase
  );

  const explicitLabelText = slotText(slots, "pocketLabel");
  const labelText =
    explicitLabelText || fieldText(page.caption) || "今天的小收纳";
  const labelBinding: PageTextBinding = explicitLabelText
    ? { type: "mechanismSlot", slotId: "pocketLabel" }
    : { type: "pageField", field: "caption" };
  const labelHidden = explicitLabelText
    ? hasMechanismSlotDoodle(page, "pocketLabel")
    : hasPageFieldDoodle(page, "caption");

  const explicitCardNote = slotText(slots, "cardNote");
  const cardNoteText =
    explicitCardNote ||
    fieldText(page.hiddenNote) ||
    activeCard.detail ||
    "把这张也收进去。";
  const cardNoteBinding: PageTextBinding = explicitCardNote
    ? { type: "mechanismSlot", slotId: "cardNote" }
    : { type: "pageField", field: "hiddenNote" };
  const cardNoteHidden = explicitCardNote
    ? hasMechanismSlotDoodle(page, "cardNote")
    : hasPageFieldDoodle(page, "hiddenNote");

  const hintText =
    slotText(slots, "pocketHint") ||
    (cards.length > 1 ? "点一点抽一张" : "点一点抽出来");
  const hintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "pocketHint",
  };
  const hintHidden = hasMechanismSlotDoodle(page, "pocketHint");
  const { allTextNodes, cardTextNodes, stageTextNodes } =
    createPocketTextNodes(page, {
      cardNoteBinding,
      cardNoteHidden,
      cardNoteText,
      hintBinding,
      hintHidden,
      hintText,
      labelBinding,
      labelHidden,
      labelText,
    });

  const backgroundSource = assetImageSource(
    slotAsset(assets, slots, "backgroundAsset")
  );
  const paperSource = backgroundSource || paperPageImage;
  const pocketFrontSource =
    assetImageSource(slotAsset(assets, slots, "pocketFront")) || pocketFrontImage;
  const cardFrameSource = assetImageSource(slotAsset(assets, slots, "cardFrame"));

  function drawOrCycle(direction: 1 | -1 = 1) {
    if (motionPhase === "drawing" || motionPhase === "returning") {
      return;
    }

    if (motionPhase === "closed") {
      setAdvanceDirection(direction);
      setMotionPhase("drawing");
      return;
    }

    setAdvanceDirection(direction);
    setMotionPhase("returning");
  }

  function handleActiveCardAnimationComplete() {
    if (isCanvasEditing) {
      return;
    }

    if (motionPhase === "drawing") {
      setMotionPhase("open");
      return;
    }

    if (motionPhase === "returning") {
      if (cards.length <= 1) {
        setMotionPhase("closed");
        return;
      }

      setActiveIndex(
        (currentIndex) =>
          (currentIndex + advanceDirection + cards.length) % cards.length
      );
      setMotionPhase("drawing");
    }
  }

  function showPreviousCard() {
    drawOrCycle(-1);
  }

  function showNextCard() {
    drawOrCycle(1);
  }

  function handleStageClick() {
    if (isCanvasEditing) {
      return;
    }

    drawOrCycle(1);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      drawOrCycle(1);
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      showPreviousCard();
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      showNextCard();
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setMotionPhase((currentPhase) =>
        currentPhase === "open" || currentPhase === "drawing"
          ? "returning"
          : "closed"
      );
    }
  }

  return (
    <MechanismCanvasFrame
      aria-label={`${fieldText(page.title) || "口袋页"}，点击从纸口袋里抽出记忆卡片`}
      className={cn(
        "select-none bg-[#f3ead8] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : handleStageClick}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={paperSource}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.18),rgba(213,175,109,0.06))]" />
      <PocketDeskDecorations />

      <PocketInteriorDepth isActive={pocketIsMoving} />

      <div
        className="pointer-events-none absolute inset-0 z-20"
        data-pocket-layer="pocket-card-window"
        style={{ clipPath: pocketCardStackClipPath }}
      >
        <motion.div
          animate={{
            rotate: pocketIsMoving ? -0.2 : 0,
            y: pocketIsMoving ? 3 : 0,
          }}
          className="absolute inset-0"
          data-pocket-layer="fan-cards"
          initial={false}
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        >
          {cards.map((card, index) => {
            if (index === normalizedActiveIndex) {
              return null;
            }

            return (
              <PocketMemoryCard
                key={card.id}
                card={card}
                cardFrameSource={cardFrameSource}
                compact
                index={index}
                style={tuckedCardStyle(index, motionPhase)}
              />
            );
          })}
        </motion.div>
      </div>

      <motion.div
        animate={activeCardAnimate}
        className="pointer-events-none absolute inset-0 z-30"
        data-pocket-layer="active-card"
        initial={false}
        onAnimationComplete={handleActiveCardAnimationComplete}
        style={
          motionPhase === "closed" ? { clipPath: pocketCardStackClipPath } : undefined
        }
        transition={activeCardTransition}
      >
        <PocketMemoryCard
          card={activeCard}
          cardFrameSource={cardFrameSource}
          index={normalizedActiveIndex}
          showDetails={cardDetailsVisible}
        />
        {cardDetailsVisible ? (
          <PageTextLayer
            className="z-[45]"
            layerName="pocket-card"
            nodes={cardTextNodes}
          />
        ) : null}
      </motion.div>

      <motion.div
        animate={{
          opacity: pocketIsMoving ? 0.72 : 0.54,
          scaleX: pocketIsMoving ? 1.035 : 1,
          y: pocketIsMoving ? 3 : 0,
        }}
        aria-hidden="true"
        className="pointer-events-none absolute left-[92px] top-[540px] z-[45] h-[104px] w-[536px] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(75,43,20,0.35)_0%,rgba(75,43,20,0.18)_42%,rgba(75,43,20,0)_72%)] blur-[2px]"
        data-pocket-layer="inner-shadow"
        initial={false}
        transition={{ type: "spring", stiffness: 360, damping: 30 }}
      />

      <motion.img
        alt=""
        aria-hidden="true"
        animate={{
          scaleY: pocketIsMoving ? 1.012 : 1,
          y: pocketIsMoving ? 3 : 0,
        }}
        className="pointer-events-none absolute left-[46px] top-[496px] z-50 h-auto w-[628px] origin-top select-none drop-shadow-[0_22px_22px_rgba(77,47,22,0.14)]"
        data-pocket-layer="pocket-front"
        draggable={false}
        initial={false}
        src={pocketFrontSource}
        transition={{ type: "spring", stiffness: 360, damping: 30 }}
      />

      <PageTextLayer layerName="pocket" nodes={stageTextNodes} />

      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={allTextNodes}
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

function createPocketTextNodes(
  page: MechanismRendererProps["page"],
  {
    cardNoteBinding,
    cardNoteHidden,
    cardNoteText,
    hintBinding,
    hintHidden,
    hintText,
    labelBinding,
    labelHidden,
    labelText,
  }: {
    cardNoteBinding: PageTextBinding;
    cardNoteHidden: boolean;
    cardNoteText: string;
    hintBinding: PageTextBinding;
    hintHidden: boolean;
    hintText: string;
    labelBinding: PageTextBinding;
    labelHidden: boolean;
    labelText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  cardTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
} {
  const stageTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: labelBinding,
      hidden: labelHidden,
      label: "口袋标签",
      text: labelText,
      variant: "pocket-label",
    }),
    createTextNode(page, {
      binding: hintBinding,
      hidden: hintHidden,
      label: "抽卡提示",
      text: hintText,
      variant: "pocket-hint",
    }),
  ];
  const cardTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: cardNoteBinding,
      hidden: cardNoteHidden,
      label: "抽出卡片文字",
      text: cardNoteText,
      variant: "pocket-card-note",
    }),
  ];

  return {
    allTextNodes: [...stageTextNodes, ...cardTextNodes],
    cardTextNodes,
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

function createPocketCards(
  page: MechanismRendererProps["page"],
  assets: Asset[]
): PocketCard[] {
  const groupedAssets = slotAssetGroup(
    assets,
    page.mechanism.slots,
    "pocketItems"
  );
  const pageAssets = page.assetIds
    .map((assetId) => findAsset(assets, assetId))
    .filter((asset): asset is Asset => Boolean(asset));
  const sourceAssets = groupedAssets.length > 0 ? groupedAssets : pageAssets;
  const cards = sourceAssets
    .slice(0, maxPocketCards)
    .map((asset, index) => cardFromAsset(asset, index));

  if (cards.length >= minPocketCards) {
    return cards;
  }

  const supportCards = fallbackCards
    .filter((fallbackCard) => !cards.some((card) => card.id === fallbackCard.id))
    .slice(0, minPocketCards - cards.length);

  return [...cards, ...supportCards].slice(0, maxPocketCards);
}

function cardFromAsset(asset: Asset, index: number): PocketCard {
  return {
    accent: cardAccents[index % cardAccents.length],
    detail:
      assetDescription(asset) ||
      fieldText(asset.dateHint) ||
      cardTypeLabels[asset.type] ||
      "被收进来的记忆碎片",
    id: asset.id,
    imageSource: assetImageSource(asset),
    title: fieldText(asset.title) || asset.id,
    typeLabel: cardTypeLabels[asset.type] ?? "ITEM",
  };
}

function PocketMemoryCard({
  card,
  cardFrameSource,
  compact = false,
  index,
  showDetails = false,
  style,
}: {
  card: PocketCard;
  cardFrameSource?: string;
  compact?: boolean;
  index: number;
  showDetails?: boolean;
  style?: CSSProperties;
}) {
  const tabLeft = compact ? 36 + (index % 4) * 26 : 42;

  return (
    <div
      className={cn("absolute", compact ? "opacity-95" : "")}
      data-pocket-card={card.id}
      style={{
        height: pocketCardPosition.height,
        left: pocketCardPosition.left,
        top: pocketCardPosition.top,
        width: pocketCardPosition.width,
        ...style,
      }}
    >
      <span
        aria-hidden="true"
        className="absolute top-[2px] h-[36px] w-[82px] rounded-t-[12px] border border-white/35 shadow-[0_4px_8px_rgba(72,47,23,0.14)]"
        style={{
          backgroundColor: card.accent,
          left: tabLeft,
          opacity: compact ? 0.76 : 0.86,
        }}
      />
      <div
        aria-hidden="true"
        className="absolute left-[8px] top-[18px] h-[242px] w-[398px] rounded-[13px] border border-[#bca77c]/88 bg-[#f8efd9] shadow-[0_18px_22px_rgba(70,47,25,0.22),inset_0_1px_0_rgba(255,255,255,0.82)]"
      />
      <div
        aria-hidden="true"
        className="absolute left-[13px] top-[23px] h-[232px] w-[388px] rounded-[10px] border border-white/55 bg-[radial-gradient(circle_at_22%_18%,rgba(255,255,255,0.66),transparent_34%),linear-gradient(180deg,rgba(255,251,238,0.76),rgba(232,216,177,0.3))]"
      />
      <div
        aria-hidden="true"
        className="absolute left-[16px] top-[28px] h-[222px] w-[382px] rounded-[9px] bg-[repeating-linear-gradient(0deg,rgba(92,63,34,0.055)_0px,rgba(92,63,34,0.055)_1px,transparent_1px,transparent_5px)] opacity-35 mix-blend-multiply"
      />
      {cardFrameSource ? (
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full select-none object-fill opacity-55 mix-blend-multiply"
          draggable={false}
          src={cardFrameSource}
        />
      ) : null}
      <span
        aria-hidden="true"
        className="absolute left-[166px] top-[9px] h-[20px] w-[88px] rotate-[-2deg] rounded-[2px] bg-[#dcc48c]/68 shadow-[0_2px_4px_rgba(100,73,34,0.14)]"
      />
      <div className="absolute left-[35px] top-[52px] h-[106px] w-[344px] overflow-hidden rounded-[8px] border border-[#ae986f]/78 bg-[#f7efd8] shadow-[inset_0_2px_9px_rgba(80,55,28,0.2),0_1px_0_rgba(255,255,255,0.78)]">
        {card.imageSource ? (
          <img
            alt=""
            aria-hidden="true"
            className="size-full object-cover opacity-90"
            draggable={false}
            src={card.imageSource}
          />
        ) : (
          <FallbackCardVisual card={card} compact={compact} />
        )}
        <div className="absolute inset-x-0 bottom-0 h-[30px] bg-[linear-gradient(180deg,rgba(246,239,218,0),rgba(246,239,218,0.88))]" />
        <span
          className="absolute left-[16px] top-[14px] text-[0.62rem] font-bold tracking-[0.18em] drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]"
          style={{ color: card.accent }}
        >
          {card.typeLabel}
        </span>
        {!compact ? (
          <span className="absolute bottom-[13px] left-[16px] max-w-[190px] truncate text-[0.68rem] font-semibold tracking-[0.08em] text-[#6a573b]/78">
            {card.title}
          </span>
        ) : null}
      </div>
      <div
        aria-hidden="true"
        className="absolute left-[36px] top-[183px] h-[60px] w-[342px] rounded-[7px] border border-[#d5c49e]/82 bg-[#fff7e4]/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.82),0_5px_10px_rgba(85,59,31,0.08)]"
      />
      <span
        aria-hidden="true"
        className="absolute left-[45px] top-[172px] h-[3px] w-[322px] rounded-full opacity-55"
        style={{ backgroundColor: card.accent }}
      />
      {showDetails && !compact ? (
        <span
          className="absolute right-[23px] top-[164px] rounded-[6px] border border-white/30 px-2 py-1 text-[0.58rem] font-bold tracking-[0.12em] text-white shadow-[0_4px_8px_rgba(68,45,22,0.16)]"
          style={{ backgroundColor: card.accent }}
        >
          {String(index + 1).padStart(2, "0")}
        </span>
      ) : null}
      {!compact ? (
        <span
          aria-hidden="true"
          className="absolute bottom-[25px] right-[42px] h-[10px] w-[54px] rotate-[-2deg] rounded-full opacity-[0.18]"
          style={{ backgroundColor: card.accent }}
        />
      ) : null}
    </div>
  );
}

function FallbackCardVisual({
  card,
  compact,
}: {
  card: PocketCard;
  compact: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className="relative size-full bg-[linear-gradient(135deg,rgba(255,253,243,0.74),rgba(226,211,178,0.22))]"
    >
      <div
        className={cn(
          "absolute left-[118px] top-[20px] grid h-[58px] w-[108px] rotate-[-5deg] place-items-center rounded-[6px] border border-white/70 bg-[#fffdf4]/78 px-2 text-center text-[0.62rem] font-bold tracking-[0.16em] shadow-[0_6px_10px_rgba(79,53,24,0.11)]",
          compact ? "opacity-75" : ""
        )}
        style={{ color: card.accent }}
      >
        <span className="max-w-[88px] truncate">
          {compact ? card.typeLabel : card.title}
        </span>
      </div>
      <span
        className="absolute left-[42px] top-[74px] h-[3px] w-[98px] rounded-full opacity-28"
        style={{ backgroundColor: card.accent }}
      />
      <span
        className="absolute right-[44px] top-[38px] h-[24px] w-[24px] rounded-full border opacity-30"
        style={{ borderColor: card.accent }}
      />
    </div>
  );
}

function resolveActiveCardAnimate(
  index: number,
  phase: PocketMotionPhase
) {
  const tucked = tuckedCardPosition(index);

  if (phase === "drawing") {
    return {
      rotate: [tucked.rotate, tucked.rotate - 1.2, drawnCardPosition.rotate],
      scale: [0.985, 1.01, 1],
      x: [tucked.x, tucked.x + 14, drawnCardPosition.x],
      y: [tucked.y, tucked.y - 122, drawnCardPosition.y],
    };
  }

  if (phase === "open") {
    return {
      rotate: drawnCardPosition.rotate,
      scale: 1,
      x: drawnCardPosition.x,
      y: drawnCardPosition.y,
    };
  }

  if (phase === "returning") {
    return {
      rotate: [drawnCardPosition.rotate, tucked.rotate + 2.4, tucked.rotate],
      scale: [1, 0.995, 0.985],
      x: [drawnCardPosition.x, tucked.x + 18, tucked.x],
      y: [drawnCardPosition.y, tucked.y - 110, tucked.y],
    };
  }

  return {
    rotate: tucked.rotate,
    scale: 0.985,
    x: tucked.x,
    y: tucked.y,
  };
}

function resolveActiveCardTransition(phase: PocketMotionPhase) {
  if (phase === "drawing") {
    return {
      duration: 0.92,
      ease: [0.16, 0.88, 0.2, 1],
      times: [0, 0.56, 1],
    };
  }

  if (phase === "returning") {
    return {
      duration: 0.62,
      ease: [0.34, 0, 0.24, 1],
      times: [0, 0.58, 1],
    };
  }

  return { type: "spring", stiffness: 310, damping: 31 };
}

function tuckedCardPosition(index: number) {
  const offset = tuckedOffsets[index % tuckedOffsets.length];

  return {
    rotate: tuckedRotations[index % tuckedRotations.length],
    x: offset.x,
    y: offset.y,
  };
}

function tuckedCardStyle(
  index: number,
  phase: PocketMotionPhase
): CSSProperties {
  const tucked = tuckedCardPosition(index);
  const movementLift = phase === "drawing" ? -6 : phase === "returning" ? 4 : 0;

  return {
    opacity: phase === "closed" ? 0.9 : 0.95,
    transformOrigin: "center bottom",
    zIndex: 18 + index,
    transform: `translate(${tucked.x}px, ${tucked.y + movementLift}px) rotate(${
      tucked.rotate
    }deg)`,
  };
}

function PocketInteriorDepth({ isActive }: { isActive: boolean }) {
  return (
    <motion.div
      animate={{
        opacity: isActive ? 0.86 : 0.72,
        scaleX: isActive ? 1.015 : 1,
        y: isActive ? 4 : 0,
      }}
      aria-hidden="true"
      className="pointer-events-none absolute left-[72px] top-[520px] z-[12] h-[186px] w-[576px] overflow-hidden"
      data-pocket-layer="pocket-interior"
      initial={false}
      transition={{ type: "spring", stiffness: 360, damping: 32 }}
    >
      <div className="absolute left-[22px] top-[20px] h-[124px] w-[532px] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(94,55,24,0.36)_0%,rgba(116,76,35,0.18)_46%,rgba(116,76,35,0)_74%)]" />
      <div className="absolute left-[66px] top-[66px] h-[74px] w-[444px] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(58,35,18,0.2)_0%,rgba(58,35,18,0.08)_44%,rgba(58,35,18,0)_76%)] blur-[3px]" />
    </motion.div>
  );
}

function PocketDeskDecorations() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5]"
      data-pocket-layer="desk-decorations"
    >
      <div className="absolute left-[72px] top-[74px] h-[74px] w-[188px] rotate-[-5deg] rounded-[5px] border border-[#d5bf92]/60 bg-[#fff9e8]/55 shadow-[0_5px_12px_rgba(96,66,33,0.08)]">
        <span className="absolute left-[18px] top-[20px] text-[0.62rem] font-bold tracking-[0.18em] text-[#bd6b55]/75">
          SUMMER
        </span>
        <span className="absolute bottom-[16px] left-[18px] h-[2px] w-[126px] bg-[#cbb68b]/45" />
      </div>
      <div className="absolute right-[76px] top-[126px] h-[56px] w-[164px] rotate-[4deg] rounded-[5px] border border-[#a8bd84]/55 bg-[#eef4dd]/52 shadow-[0_5px_12px_rgba(73,88,43,0.08)]">
        <span className="absolute left-[18px] top-[18px] text-[0.62rem] font-bold tracking-[0.16em] text-[#62804e]/72">
          KEEP
        </span>
      </div>
      <div className="absolute left-[330px] top-[248px] h-[22px] w-[88px] rotate-[-3deg] rounded-[3px] bg-[#e3c995]/62 shadow-[0_4px_8px_rgba(100,74,37,0.12)]" />
      <div className="absolute left-[486px] top-[214px] h-[44px] w-[78px] rotate-[9deg] rounded-[5px] border border-[#d9a25a]/50 bg-[#fff2c2]/45 shadow-[0_5px_10px_rgba(102,73,31,0.08)]">
        <span className="absolute left-[13px] top-[16px] h-[6px] w-[48px] rounded-full bg-[#d58a60]/55" />
      </div>
      <div className="absolute left-[286px] top-[144px] h-[30px] w-[30px] rotate-[11deg] rounded-full border border-[#b9c5ca]/60 bg-[#e4f2f5]/50 shadow-[0_4px_8px_rgba(66,89,93,0.08)]" />
    </div>
  );
}
