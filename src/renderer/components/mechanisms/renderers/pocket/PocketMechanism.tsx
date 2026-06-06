import { useState, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import { SurfaceAnchorSlot } from "@/components/mechanisms/canvas/PageSurfacePortal";
import { cn } from "@/lib/utils";
import type { Asset, PageTextBinding, SlotValue } from "@shared/types";
import { MechanismCanvasFrame } from "@/components/mechanisms/canvas/MechanismCanvasFrame";
import type { MechanismRendererProps } from "@/components/mechanisms/registry/mechanism-renderer-types";
import { PageSurfaceTextLayer } from "@/components/mechanisms/canvas/PageSurfaceTextLayer";
import type { PageTextLayerNode } from "@/components/mechanisms/canvas/PageTextLayer";
import {
  assetDescription,
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAssetCollection,
  slotText,
} from "@/components/mechanisms/data/mechanism-data";
import { createPageTextNode } from "@/components/mechanisms/canvas/page-text-node";
import {
  mechanismCollectionFieldBinding,
  mechanismSlotBinding,
} from "@shared/mechanisms/definition";
import { pocketParts } from "@shared/mechanisms/pocket/anchors";
import {
  pocketCollectionFieldIds,
  pocketSlots,
} from "@shared/mechanisms/pocket/content";
import { pocketSurfacePlacements } from "@shared/mechanisms/pocket/surface";
import {
  MechanismPrintGrain,
  MechanismStageMaterial,
  getMechanismMaterialPreset,
  mechanismContactShadowClassName,
  mechanismContactShadowVars,
  mechanismMaterialClassName,
  resolveMechanismMaterialPresetId,
} from "@/components/mechanisms/materials/mechanism-materials";
import { PocketMemoryCard, type PocketCard } from "./PocketMemoryCard";
import {
  PocketBackPanel,
  PocketDeskDecorations,
  PocketFront,
} from "./PocketPaperParts";
import {
  maxPocketCards,
  resolveDrawnCardAnimate,
  resolveDrawnCardTransition,
  tuckedCardInitialPose,
  tuckedCardStyle,
  type PocketMotionPhase,
} from "./pocket-layout";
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

const pocketCardStackAnchorStyle = {
  height: pocketSurfacePlacements.cardStack.height,
  left: 56,
  top: 452,
  width: pocketSurfacePlacements.cardStack.width,
};

export function PocketMechanism({
  assets,
  canvasMode,
  interactionState = "default",
  page,
}: MechanismRendererProps) {
  const [drawnCount, setDrawnCount] = useState(0);
  const [motionPhase, setMotionPhase] =
    useState<PocketMotionPhase>("closed");
  const isCanvasEditing = canvasMode === "edit";
  const materialPresetId = resolveMechanismMaterialPresetId(
    page.mechanism.variantId
  );
  const materialPreset = getMechanismMaterialPreset(materialPresetId);
  const paperEdge = materialPreset.edge;
  const hasTicketDetails = materialPreset.id === "printed-ticket";
  const slots = resolvedMechanismSlots(page.mechanism);
  const cards = createPocketCards(slots, assets);
  const hasCards = cards.length > 0;
  const forceAllCardsDrawn = interactionState === "activated" && hasCards;
  const effectiveDrawnCount = forceAllCardsDrawn
    ? cards.length
    : Math.min(drawnCount, cards.length);
  const effectiveMotionPhase: PocketMotionPhase =
    forceAllCardsDrawn
      ? "open"
      : motionPhase;
  const pocketState = hasCards
    ? effectiveDrawnCount > 0
      ? effectiveMotionPhase === "closed"
        ? "open"
        : effectiveMotionPhase
      : effectiveMotionPhase
    : "empty";
  const latestDrawnIndex =
    effectiveDrawnCount > 0 ? effectiveDrawnCount - 1 : -1;
  const activeCard =
    latestDrawnIndex >= 0 ? cards[latestDrawnIndex] : cards[0];
  const cardDetailsVisible = hasCards && effectiveDrawnCount > 0;
  const pocketIsMoving =
    hasCards &&
    (forceAllCardsDrawn ||
      effectiveMotionPhase === "drawing" ||
      effectiveMotionPhase === "returning");

  const labelText = slotText(slots, pocketSlots.pocketLabel.id);
  const labelBinding = mechanismSlotBinding(pocketSlots.pocketLabel);
  const labelHidden = false;

  const cardNoteText =
    activeCard?.detail || activeCard?.title || "";
  const cardNoteBinding = mechanismCollectionFieldBinding(
    pocketSlots.pocketItems,
    { id: pocketCollectionFieldIds.cardNote }
  );
  const cardNoteHidden = false;

  const hintText = slotText(slots, pocketSlots.pocketHint.id);
  const hintBinding = mechanismSlotBinding(pocketSlots.pocketHint);
  const hintHidden = false;
  const { cardTextNodes, stageTextNodes } =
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

  function drawNextCard() {
    if (
      !hasCards ||
      motionPhase === "drawing" ||
      motionPhase === "returning"
    ) {
      return;
    }

    if (drawnCount >= cards.length) {
      setMotionPhase("returning");
      return;
    }

    setDrawnCount((currentCount) => Math.min(currentCount + 1, cards.length));
    setMotionPhase("drawing");
  }

  function resetDrawnCards() {
    if (!hasCards || motionPhase === "drawing" || motionPhase === "returning") {
      return;
    }

    if (drawnCount <= 0) {
      setMotionPhase("closed");
      return;
    }

    setMotionPhase("returning");
  }

  function handleDrawnStackAnimationComplete() {
    if (isCanvasEditing || !hasCards) {
      return;
    }

    if (motionPhase === "drawing") {
      setMotionPhase("open");
      return;
    }

    if (motionPhase === "returning") {
      setDrawnCount(0);
      setMotionPhase("closed");
    }
  }

  function showPreviousCard() {
    resetDrawnCards();
  }

  function showNextCard() {
    drawNextCard();
  }

  function handleStageClick() {
    if (isCanvasEditing) {
      return;
    }

    drawNextCard();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      drawNextCard();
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
      resetDrawnCards();
    }
  }

  return (
    <MechanismCanvasFrame
      aria-label={`${fieldText(page.title) || "口袋页"}，点击从纸口袋里抽出记忆卡片`}
      className={cn(
        "select-none outline-none",
        mechanismMaterialClassName(materialPreset.id),
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      data-pocket-material={materialPreset.id}
      data-pocket-state={pocketState}
      data-pocket-structure="dom-svg"
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : handleStageClick}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <MechanismStageMaterial presetId={materialPreset.id} />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] bg-[radial-gradient(circle_at_24%_18%,rgba(255,255,255,0.32),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.12),rgba(94,62,22,0.045))]"
        data-pocket-layer="structure-base"
      />
      {hasTicketDetails ? <MechanismPrintGrain /> : null}
      <PocketDeskDecorations />
      <PocketBackPanel
        hasTicketDetails={hasTicketDetails}
        paperEdge={paperEdge}
        presetId={materialPreset.id}
      />

      <div
        className="pointer-events-none absolute inset-0 z-[38]"
        data-pocket-layer="pocket-hidden-stack"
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
            if (index < effectiveDrawnCount) {
              return null;
            }

            return (
              <PocketMemoryCard
                key={card.id}
                card={card}
                compact
                hasTicketDetails={hasTicketDetails}
                index={index}
                paperEdge={paperEdge}
                presetId={materialPreset.id}
                style={tuckedCardStyle(index, cards.length, effectiveMotionPhase)}
              >
                {isCanvasEditing && index === effectiveDrawnCount ? (
                  <SurfaceAnchorSlot anchor={pocketParts.card.anchor} />
                ) : null}
              </PocketMemoryCard>
            );
          })}
        </motion.div>
      </div>

      {isCanvasEditing ? (
        <div
          className="pointer-events-none absolute z-[70]"
          data-pocket-layer="card-stack-edit-anchor"
          style={pocketCardStackAnchorStyle}
        >
          <SurfaceAnchorSlot anchor={pocketParts.cardStack.anchor} />
        </div>
      ) : null}

      {effectiveDrawnCount > 0 ? (
        <div
          className="pointer-events-none absolute inset-0 z-30"
          data-pocket-drawn-count={effectiveDrawnCount}
          data-pocket-layer="drawn-cards"
        >
          {cards.slice(0, effectiveDrawnCount).map((card, index) => {
            const isLatestCard = index === latestDrawnIndex;
            const cardMotionPhase = forceAllCardsDrawn
              ? "open"
              : effectiveMotionPhase;

            return (
              <motion.div
                animate={resolveDrawnCardAnimate({
                  drawnCount: effectiveDrawnCount,
                  index,
                  isLatestCard,
                  phase: cardMotionPhase,
                  total: cards.length,
                })}
                className="absolute inset-0"
                data-pocket-drawn-index={index}
                data-pocket-layer={
                  isLatestCard ? "active-card" : "drawn-card"
                }
                initial={
                  cardMotionPhase === "drawing" && isLatestCard
                    ? tuckedCardInitialPose(index, cards.length)
                    : false
                }
                key={card.id}
                onAnimationComplete={
                  isLatestCard ? handleDrawnStackAnimationComplete : undefined
                }
                transition={resolveDrawnCardTransition(cardMotionPhase)}
                style={{ zIndex: 32 + index }}
              >
                <PocketMemoryCard
                  card={card}
                  hasTicketDetails={hasTicketDetails}
                  index={index}
                  paperEdge={paperEdge}
                  presetId={materialPreset.id}
                  showDetails={cardDetailsVisible && isLatestCard}
                >
                  {isLatestCard ? (
                    <SurfaceAnchorSlot anchor={pocketParts.card.anchor} />
                  ) : null}
                </PocketMemoryCard>
                {cardDetailsVisible && isLatestCard ? (
                  <PageSurfaceTextLayer
                    page={page}
                    className="z-[45]"
                    layerName="pocket-card"
                    nodes={cardTextNodes}
                  />
                ) : null}
              </motion.div>
            );
          })}
        </div>
      ) : null}

      <motion.div
        aria-hidden="true"
        className={cn(
          "left-[90px] top-[550px] z-[45] h-[76px] w-[540px]",
          mechanismContactShadowClassName
        )}
        data-pocket-layer="inner-shadow"
        style={mechanismContactShadowVars(
          pocketIsMoving ? 1 : 0,
          { blur: 16, opacity: 0.16, scaleX: 1, y: 0 },
          { blur: 22, opacity: 0.26, scaleX: 1.06, y: 4 }
        )}
      />

      <PocketFront
        hasTicketDetails={hasTicketDetails}
        isActive={pocketIsMoving}
        paperEdge={paperEdge}
        presetId={materialPreset.id}
      >
        <SurfaceAnchorSlot anchor={pocketParts.front.anchor} />
      </PocketFront>

      <PageSurfaceTextLayer page={page} layerName="pocket" nodes={stageTextNodes} />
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
  cardTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
} {
  const stageTextNodes: PageTextLayerNode[] = [
    createPageTextNode(page, {
      binding: labelBinding,
      hidden: labelHidden,
      label: "口袋标签",
      text: labelText,
      variant: "pocket-label",
    }),
    createPageTextNode(page, {
      binding: hintBinding,
      hidden: hintHidden,
      label: "抽卡提示",
      text: hintText,
      variant: "pocket-hint",
    }),
  ];
  const cardTextNodes: PageTextLayerNode[] = [
    createPageTextNode(page, {
      binding: cardNoteBinding,
      hidden: cardNoteHidden,
      label: "抽出卡片文字",
      text: cardNoteText,
      variant: "pocket-card-note",
    }),
  ];

  return {
    cardTextNodes,
    stageTextNodes,
  };
}

function createPocketCards(slots: Record<string, SlotValue>, assets: Asset[]): PocketCard[] {
  const collectionItems = slotAssetCollection(
    assets,
    slots,
    pocketSlots.pocketItems.id
  );
  const cards: PocketCard[] = [];

  for (const { asset, item } of collectionItems) {
    if (!asset || cards.length >= maxPocketCards) {
      continue;
    }

    cards.push(
      cardFromAsset(
        asset,
        cards.length,
        fieldText(item.fields?.[pocketCollectionFieldIds.cardNote])
      )
    );
  }

  return cards;
}

function cardFromAsset(
  asset: Asset,
  index: number,
  cardNote: string
): PocketCard {
  return {
    accent: cardAccents[index % cardAccents.length],
    detail:
      cardNote ||
      assetDescription(asset) ||
      fieldText(asset.dateHint) ||
      cardTypeLabels[asset.type] ||
      "",
    id: asset.id,
    imageSource: assetImageSource(asset),
    title: fieldText(asset.title) || asset.id,
    typeLabel: cardTypeLabels[asset.type] ?? "ITEM",
  };
}
