import { motion } from "motion/react";
import type { ReactNode } from "react";
import { SurfaceAnchorSlot } from "@/components/mechanisms/canvas/PageSurfacePortal";
import { interpolate } from "@/lib/math";
import { cn } from "@/lib/utils";
import { MechanismCanvasFrame } from "@/components/mechanisms/canvas/MechanismCanvasFrame";
import { PageSurfaceTextLayer } from "@/components/mechanisms/canvas/PageSurfaceTextLayer";
import type { PageTextLayerNode } from "@/components/mechanisms/canvas/PageTextLayer";
import type { MechanismRendererProps } from "@/components/mechanisms/registry/mechanism-renderer-types";
import { createPageTextNode } from "@/components/mechanisms/canvas/page-text-node";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotText,
} from "@/components/mechanisms/data/mechanism-data";
import { formatMechanismSurfaceText } from "@shared/mechanisms/surface-text-formatters";
import { pullTabParts } from "@shared/mechanisms/pull-tab/anchors";
import { pullTabSlots } from "@shared/mechanisms/pull-tab/content";
import {
  pullTabSurfacePlacements,
  pullTabTextBindings,
  pullTabTextPlacements,
} from "@shared/mechanisms/pull-tab/surface";
import {
  pullTabGeometry,
  pullTabMotion,
} from "@/components/mechanisms/renderers/pull-tab/pull-tab-layout";
import {
  MechanismCreaseLine,
  MechanismImageMaterialOverlay,
  MechanismPaperPart,
  MechanismPrintGrain,
  MechanismStageMaterial,
  MechanismTicketPerforation,
  type MechanismPaperEdge,
  getMechanismMaterialPreset,
  mechanismContactShadowClassName,
  mechanismContactShadowVars,
  mechanismMaterialClassName,
  resolveMechanismMaterialPresetId,
} from "@/components/mechanisms/materials/mechanism-materials";
import {
  resolveInteractionProgress,
  useDragToOpen,
} from "@/components/mechanisms/motion/mechanism-motion";
import type { MechanismMaterialPresetId } from "@shared/types";

const closedProgress = pullTabMotion.initialProgress;
const openProgress = pullTabMotion.openProgress;
const { card, lid, revealTrack, stage } = pullTabGeometry;

export function PullTabMechanism({
  assets,
  canvasMode,
  interactionState = "default",
  page,
}: MechanismRendererProps) {
  const isCanvasEditing = canvasMode === "edit";
  const pullMotion = useDragToOpen({
    disabled: isCanvasEditing,
    dragDistance: pullTabMotion.dragDistance,
    initialProgress: closedProgress,
    keyboardStep: pullTabMotion.keyboardStep,
    snapOpenThreshold: pullTabMotion.snapOpenThreshold,
    toggleOpenThreshold: pullTabMotion.toggleOpenThreshold,
  });
  const materialPresetId = resolveMechanismMaterialPresetId(
    page.mechanism.variantId
  );
  const materialPreset = getMechanismMaterialPreset(materialPresetId);
  const paperEdge = materialPreset.edge;
  const hasTicketDetails = materialPreset.id === "printed-ticket";
  const slots = resolvedMechanismSlots(page.mechanism);
  const cardAsset = slotAsset(assets, slots, pullTabSlots.card.id);
  const cardSource = assetImageSource(cardAsset);
  const { cardTextNodes, hintTextNodes } = createPullTabTextNodes(page, {
    cardText: slotText(slots, pullTabSlots.cardText.id),
    hint: slotText(slots, pullTabSlots.hint.id),
  });

  const boundedProgress = resolveInteractionProgress({
    interactionState,
    localProgress: isCanvasEditing ? openProgress : pullMotion.progress,
    openProgress,
  });
  const cardOffsetY = interpolate(
    card.closedTop - card.openTop,
    0,
    boundedProgress
  );
  const lidTop = interpolate(lid.closedTop, lid.openTop, boundedProgress);
  const lidRotation = interpolate(-0.6, -4.8, boundedProgress);
  const pullState =
    boundedProgress >= 0.99
      ? "open"
      : boundedProgress <= 0.01
        ? "closed"
        : "dragging";

  return (
    <MechanismCanvasFrame
      aria-label={`${fieldText(page.title) || "抽拉票根页"}，拉动盒盖查看口袋里的票根`}
      className={cn(
        "select-none outline-none",
        mechanismMaterialClassName(materialPreset.id),
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      data-pull-tab-material={materialPreset.id}
      data-pull-tab-state={pullState}
      data-pull-tab-structure="dom-svg"
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : pullMotion.stageHandlers.onClick}
      onKeyDown={
        isCanvasEditing ? undefined : pullMotion.stageHandlers.onKeyDown
      }
    >
      <MechanismStageMaterial presetId={materialPreset.id} />
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[2] bg-[radial-gradient(circle_at_24%_18%,rgba(255,255,255,0.34),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.13),rgba(94,62,22,0.045))]"
        data-pull-tab-layer="structure-base"
      />
      {hasTicketDetails ? <MechanismPrintGrain /> : null}
      <div
        aria-hidden="true"
        className={cn(
          "left-[174px] top-[460px] h-[54px] w-[372px]",
          mechanismContactShadowClassName
        )}
        data-pull-tab-layer="slot-shadow"
        style={mechanismContactShadowVars(
          boundedProgress,
          { blur: 10, opacity: 0.1, scaleX: 0.86, y: 0 },
          { blur: 20, opacity: 0.24, scaleX: 1.14, y: 8 }
        )}
      />

      <div
        className="pointer-events-none absolute inset-x-0 z-20 overflow-hidden"
        style={{ height: revealTrack.height, top: revealTrack.top }}
      >
        <motion.div
          animate={{ y: cardOffsetY }}
          className="absolute left-0"
          initial={false}
          style={{
            height: stage.height,
            top: -revealTrack.top,
            width: stage.width,
          }}
          transition={{ type: "spring", stiffness: 330, damping: 33 }}
        >
          <div
            aria-hidden="true"
            className="absolute"
            data-pull-tab-layer="card-anchor"
            style={{
              height: card.height,
              left: card.left,
              top: card.openTop,
              width: card.width,
            }}
          >
            <div
              aria-hidden="true"
              className={cn(
                "left-[22px] top-[298px] h-[46px] w-[172px]",
                mechanismContactShadowClassName
              )}
              data-pull-tab-layer="card-shadow"
              style={mechanismContactShadowVars(
                boundedProgress,
                { blur: 8, opacity: 0.08, scaleX: 0.72, y: 0 },
                { blur: 18, opacity: 0.24, scaleX: 1.1, y: 13 }
              )}
            />
            <PullTabCard
              hasTicketDetails={hasTicketDetails}
              paperEdge={paperEdge}
              cardSource={cardSource}
              presetId={materialPreset.id}
            />
            <SurfaceAnchorSlot
              anchor={pullTabParts.card.anchor}
              surface="decorations"
            />
            <PageSurfaceTextLayer
              anchor={pullTabParts.card.anchor}
              className="z-[46]"
              layerName="pull-tab-card"
              nodes={cardTextNodes}
              page={page}
              renderEditOverlays={false}
            />
          </div>
        </motion.div>
      </div>
      <PullTabPocket
        hasTicketDetails={hasTicketDetails}
        paperEdge={paperEdge}
        presetId={materialPreset.id}
        progress={boundedProgress}
      >
        <SurfaceAnchorSlot anchor={pullTabParts.pocket.anchor} />
      </PullTabPocket>
      <div
        className="pointer-events-none absolute inset-x-0 z-[520] overflow-visible"
        data-pull-tab-layer="card-edit-overlay-track"
        style={{ height: revealTrack.height, top: revealTrack.top }}
      >
        <motion.div
          animate={{ y: cardOffsetY }}
          className="absolute left-0"
          initial={false}
          style={{
            height: stage.height,
            top: -revealTrack.top,
            width: stage.width,
          }}
          transition={{ type: "spring", stiffness: 330, damping: 33 }}
        >
          <div
            className="pointer-events-none absolute"
            data-pull-tab-layer="card-edit-overlay-anchor"
            style={{
              height: card.height,
              left: card.left,
              top: card.openTop,
              width: card.width,
            }}
          >
            <SurfaceAnchorSlot
              anchor={pullTabParts.card.anchor}
              surface="editOverlays"
            />
          </div>
        </motion.div>
      </div>
      <motion.button
        aria-label="拉动盒盖"
        animate={{ rotate: lidRotation, top: lidTop }}
        className="absolute z-[60] border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#7b4d21]/45"
        disabled={isCanvasEditing}
        initial={false}
        style={{
          height: lid.height,
          left: lid.left,
          touchAction: "none",
          width: lid.width,
        }}
        type="button"
        transition={{ type: "spring", stiffness: 320, damping: 30 }}
        {...pullMotion.controlHandlers}
      >
        <PullTabLid
          hasTicketDetails={hasTicketDetails}
          isCanvasEditing={isCanvasEditing}
          paperEdge={paperEdge}
          presetId={materialPreset.id}
        />
      </motion.button>
      <PageSurfaceTextLayer
        page={page}
        layerName="pull-tab"
        nodes={hintTextNodes}
      />
    </MechanismCanvasFrame>
  );
}

type PullTabMaterialProps = {
  hasTicketDetails: boolean;
  paperEdge: MechanismPaperEdge;
  presetId: MechanismMaterialPresetId;
};

function createPullTabTextNodes(
  page: MechanismRendererProps["page"],
  {
    cardText,
    hint,
  }: {
    cardText: string;
    hint: string;
  }
): {
  cardTextNodes: PageTextLayerNode[];
  hintTextNodes: PageTextLayerNode[];
} {
  return {
    cardTextNodes: [
      createPageTextNode(page, {
        anchor: pullTabParts.card.anchor,
        binding: pullTabTextBindings.cardText,
        label: "票根竖排文字",
        placement: pullTabTextPlacements.cardText,
        text: formatMechanismSurfaceText(
          cardText,
          "pull-card-vertical-columns"
        ),
        variant: "pull-card-vertical",
      }),
    ],
    hintTextNodes: [
      createPageTextNode(page, {
        binding: pullTabTextBindings.hint,
        label: "抽拉提示",
        placement: pullTabTextPlacements.hint,
        text: hint,
        variant: "gift-hint",
      }),
    ],
  };
}

function PullTabCard({
  hasTicketDetails,
  paperEdge,
  cardSource,
  presetId,
}: PullTabMaterialProps & {
  cardSource?: string;
}) {
  return (
    <MechanismPaperPart
      className="absolute inset-0 rounded-[10px] shadow-[0_16px_20px_rgba(56,39,18,0.18)]"
      data-pull-tab-layer="card-surface"
      edge={paperEdge}
      presetId={presetId}
    >
      <TicketPerforations
        enabled={hasTicketDetails}
        edges={["bottom", "left", "right", "top"]}
      />
      <div
        aria-hidden="true"
        className="absolute inset-[12px] rounded-[7px] border border-white/45 shadow-[inset_0_0_0_1px_rgba(96,62,29,0.07)]"
        data-pull-tab-layer="ticket-print-border"
      />
      <div
        aria-hidden="true"
        className="absolute left-[18px] right-[18px] top-[30px] h-[34px] rounded-[6px] border border-[rgba(82,54,24,0.09)] bg-[linear-gradient(180deg,rgba(255,255,255,0.3),rgba(84,52,22,0.04))]"
        data-pull-tab-layer="ticket-grip-panel"
      />
      <div
        aria-hidden="true"
        className="absolute overflow-hidden rounded-[6px]"
        data-pull-tab-layer="ticket-asset-window"
        style={{
          height: pullTabSurfacePlacements.card.height,
          left: pullTabSurfacePlacements.card.x,
          top: pullTabSurfacePlacements.card.y,
          width: pullTabSurfacePlacements.card.width,
        }}
      >
        {cardSource ? (
          <>
            <img
              alt=""
              className="absolute inset-0 size-full object-contain"
              draggable={false}
              src={cardSource}
            />
            <MechanismImageMaterialOverlay
              className="opacity-[0.1]"
              presetId={presetId}
              source={cardSource}
            />
          </>
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_50%_26%,rgba(255,255,255,0.45),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.24),rgba(116,72,30,0.05))]"
            data-pull-tab-layer="card-placeholder"
          />
        )}
      </div>
      <div
        aria-hidden="true"
        className="absolute bottom-[24px] left-[26px] right-[26px] grid gap-[10px]"
        data-pull-tab-layer="ticket-print-lines"
      >
        <span className="h-[5px] rounded-full bg-[rgba(76,49,22,0.13)]" />
        <span className="h-[5px] w-[82%] rounded-full bg-[rgba(76,49,22,0.1)]" />
        <span className="h-[5px] w-[64%] rounded-full bg-[rgba(76,49,22,0.08)]" />
      </div>
      <MechanismCreaseLine className="left-[16px] right-[16px] top-[68px] opacity-75" />
      <MechanismCreaseLine className="bottom-[78px] left-[18px] right-[18px] opacity-60" />
      {hasTicketDetails ? <MechanismPrintGrain /> : null}
    </MechanismPaperPart>
  );
}

function PullTabPocket({
  children,
  hasTicketDetails,
  paperEdge,
  presetId,
  progress,
}: PullTabMaterialProps & {
  children: ReactNode;
  progress: number;
}) {
  return (
    <div
      aria-hidden="true"
      className="absolute z-40"
      data-pull-tab-layer="pocket-anchor"
      style={{
        height: pullTabGeometry.pocket.height,
        left: pullTabGeometry.pocket.left,
        top: pullTabGeometry.pocket.top,
        width: pullTabGeometry.pocket.width,
      }}
    >
      <div
        aria-hidden="true"
        className={cn(
          "left-[18px] top-[274px] h-[54px] w-[428px]",
          mechanismContactShadowClassName
        )}
        data-pull-tab-layer="pocket-shadow"
        style={mechanismContactShadowVars(
          progress,
          { blur: 17, opacity: 0.18, scaleX: 1, y: 0 },
          { blur: 24, opacity: 0.23, scaleX: 1.08, y: 4 }
        )}
      />
      <MechanismPaperPart
        className="absolute inset-0 rounded-[11px] shadow-[0_18px_20px_rgba(56,39,18,0.18)]"
        data-pull-tab-layer="pocket-surface"
        edge={paperEdge}
        presetId={presetId}
      >
        <TicketPerforations
          enabled={hasTicketDetails}
          edges={["bottom", "left", "right"]}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-[42px] top-[28px] h-[42px] rounded-full border border-[rgba(74,48,23,0.13)] bg-[rgba(54,34,17,0.1)] shadow-[inset_0_8px_18px_rgba(42,26,12,0.18),0_1px_0_rgba(255,255,255,0.54)]"
          data-pull-tab-layer="pocket-inner-slot"
          style={{ opacity: interpolate(0.52, 0.78, progress) }}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-[18px] top-[74px] h-[1px] bg-white/45 shadow-[0_1px_0_rgba(58,39,18,0.08)]"
          data-pull-tab-layer="pocket-mouth-highlight"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-[20px] bottom-[26px] h-[78px] rounded-[8px] bg-[linear-gradient(180deg,rgba(255,255,255,0.16),rgba(83,52,23,0.065))] shadow-[inset_0_1px_0_rgba(255,255,255,0.34)]"
          data-pull-tab-layer="pocket-front-lip"
        />
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-full opacity-[0.34] mix-blend-multiply"
          data-pull-tab-layer="pocket-fold-lines"
          focusable="false"
          viewBox="0 0 464 330"
        >
          <path
            d="M38 102 C128 154 164 176 232 220 C300 176 338 154 426 102"
            fill="none"
            stroke="rgb(var(--mechanism-shadow-rgb, 58 39 18) / 0.18)"
            strokeLinecap="round"
            strokeWidth="2"
          />
          <path
            d="M42 276 C150 254 315 254 422 276"
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </svg>
        <MechanismCreaseLine className="left-[28px] right-[28px] top-[86px]" />
        <MechanismCreaseLine className="bottom-[82px] left-[34px] right-[34px] opacity-65" />
        {hasTicketDetails ? <MechanismPrintGrain /> : null}
      </MechanismPaperPart>
      {children}
    </div>
  );
}

function PullTabLid({
  hasTicketDetails,
  isCanvasEditing,
  paperEdge,
  presetId,
}: PullTabMaterialProps & {
  isCanvasEditing: boolean;
}) {
  return (
    <div
      className={cn(
        "absolute inset-0",
        isCanvasEditing ? "" : "cursor-grab active:cursor-grabbing"
      )}
      data-pull-tab-layer="box-lid-anchor"
    >
      <div
        aria-hidden="true"
        className={cn(
          "left-[20px] top-[104px] h-[30px] w-[424px]",
          mechanismContactShadowClassName
        )}
        data-pull-tab-layer="box-lid-shadow"
        style={mechanismContactShadowVars(
          0.65,
          { blur: 10, opacity: 0.12, scaleX: 0.9, y: 0 },
          { blur: 14, opacity: 0.18, scaleX: 1.04, y: 4 }
        )}
      />
      <MechanismPaperPart
        className="absolute inset-0 rounded-[11px] shadow-[0_11px_16px_rgba(42,27,13,0.18)]"
        data-pull-tab-layer="box-lid"
        edge={paperEdge}
        presetId={presetId}
      >
        <TicketPerforations enabled={hasTicketDetails} edges={["left", "right"]} />
        <div
          aria-hidden="true"
          className="absolute inset-x-[22px] top-[20px] h-[58px] rounded-[8px] bg-[linear-gradient(180deg,rgba(255,255,255,0.22),rgba(82,53,24,0.04))] shadow-[inset_0_1px_0_rgba(255,255,255,0.38)]"
          data-pull-tab-layer="box-lid-top-plane"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-[34px] rounded-b-[11px] bg-[linear-gradient(180deg,rgba(255,255,255,0.06),rgba(70,44,18,0.055))] shadow-[inset_0_1px_0_rgba(255,255,255,0.42)]"
          data-pull-tab-layer="box-lid-front-edge"
        />
        <div
          aria-hidden="true"
          className="absolute bottom-[20px] left-1/2 h-[16px] w-[78px] -translate-x-1/2 rounded-full border border-[rgba(74,48,23,0.12)] bg-[rgba(54,34,17,0.055)] shadow-[inset_0_3px_8px_rgba(42,26,12,0.1),0_1px_0_rgba(255,255,255,0.44)]"
          data-pull-tab-layer="box-lid-pull-slot"
        />
        <MechanismCreaseLine className="left-[26px] right-[26px] top-[82px] opacity-70" />
        <MechanismCreaseLine
          className="left-[54px] top-[22px] h-[90px] opacity-45"
          orientation="vertical"
        />
        <MechanismCreaseLine
          className="right-[54px] top-[22px] h-[90px] opacity-45"
          orientation="vertical"
        />
        {hasTicketDetails ? <MechanismPrintGrain /> : null}
      </MechanismPaperPart>
    </div>
  );
}

function TicketPerforations({
  edges,
  enabled,
}: {
  edges: Array<"bottom" | "left" | "right" | "top">;
  enabled: boolean;
}) {
  if (!enabled) {
    return null;
  }

  return (
    <>
      {edges.map((edge) => (
        <MechanismTicketPerforation edge={edge} key={edge} />
      ))}
    </>
  );
}
