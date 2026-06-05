import { motion } from "motion/react";
import type { ReactNode } from "react";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
import { clamp, interpolate } from "@/lib/math";
import { cn } from "@/lib/utils";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import { MechanismSlotOverlay } from "../canvas/MechanismSlotOverlay";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "../canvas/PageTextLayer";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotText,
} from "../data/mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "../canvas/page-layout";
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
} from "../materials/mechanism-materials";
import {
  resolveInteractionProgress,
  useDragToOpen,
} from "../motion/mechanism-motion";
import type { MechanismMaterialPresetId, PageTextBinding } from "@shared/types";

const closedProgress = 0;
const openProgress = 1;
const cardRevealTop = 130;
const cardRevealHeight = 610;
const cardLeft = 252;
const cardWidth = 216;
const cardHeight = 360;
const cardClosedTop = 420;
const cardOpenTop = 188;
const lidLeft = 128;
const lidWidth = 464;
const lidHeight = 138;
const lidClosedTop = 310;
const lidOpenTop = 20;
const pullCardTextColumnLimit = 10;
const pullCardTextMaxColumnLength = 12;
const pullCardTextMinColumnLength = 3;
const pullCardTextLimit = 30;
const pullCardTextMaxColumns = 3;
const pullCardTextBreakPunctuation = new Set([
  "，",
  "。",
  "、",
  "；",
  "：",
  "！",
  "？",
  ",",
  ".",
  ";",
  ":",
  "!",
  "?",
]);

export function PullTabMechanism({
  assets,
  canvasOuterClassName,
  canvasMode,
  editController,
  interactionState = "default",
  page,
  paperPreset,
}: MechanismRendererProps) {
  const isCanvasEditing = canvasMode === "edit";
  const pullMotion = useDragToOpen({
    disabled: isCanvasEditing,
    dragDistance: 300,
    initialProgress: closedProgress,
    keyboardStep: 0.12,
    snapOpenThreshold: 0.58,
    toggleOpenThreshold: 0.56,
  });
  const materialPresetId = resolveMechanismMaterialPresetId(
    page.mechanism.skin.id
  );
  const materialPreset = getMechanismMaterialPreset(materialPresetId);

  const slots = resolvedMechanismSlots(page.mechanism);
  const hintText = slotText(slots, "pullHint");
  const hintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "pullHint",
  };
  const hintHidden = hasMechanismSlotDoodle(page, "pullHint");
  const cardText = formatPullCardText(slotText(slots, "pullCardText"));
  const cardTextBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "pullCardText",
  };
  const cardTextHidden = hasMechanismSlotDoodle(page, "pullCardText");
  const { allTextNodes, cardTextNodes, hintTextNodes } = createPullTabTextNodes(page, {
    cardText,
    cardTextBinding,
    cardTextHidden,
    hintBinding,
    hintHidden,
    hintText,
  });

  const cardSource = assetImageSource(slotAsset(assets, slots, "pullCard"));
  const paperEdge = paperEdgeForMaterial(materialPreset.id);
  const hasTicketDetails = materialPreset.id === "printed-ticket";

  const boundedProgress = resolveInteractionProgress({
    interactionState,
    localProgress: pullMotion.progress,
    openProgress,
  });
  const cardOffsetY = interpolate(
    cardClosedTop - cardOpenTop,
    0,
    boundedProgress
  );
  const lidTop = interpolate(
    lidClosedTop,
    lidOpenTop,
    boundedProgress
  );
  const lidRotation = interpolate(-0.6, -4.8, boundedProgress);
  const pullState =
    boundedProgress >= 0.99
      ? "open"
      : boundedProgress <= 0.01
        ? "closed"
        : "dragging";

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "抽拉票根页"}，拉动盒盖查看口袋里的票根`}
      className={cn(
        "select-none outline-none",
        mechanismMaterialClassName(materialPreset.id),
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      data-pull-tab-material={materialPreset.id}
      data-pull-tab-state={pullState}
      data-pull-tab-structure="dom-svg"
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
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
        style={{ height: cardRevealHeight, top: cardRevealTop }}
      >
        <motion.div
          animate={{ y: cardOffsetY }}
          className="absolute left-0 h-[960px] w-[720px]"
          initial={false}
          style={{ top: -cardRevealTop }}
          transition={{ type: "spring", stiffness: 330, damping: 33 }}
        >
          <div
            aria-hidden="true"
            className="absolute"
            data-pull-tab-layer="card-anchor"
            style={{
              height: cardHeight,
              left: cardLeft,
              top: cardOpenTop,
              width: cardWidth,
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
              cardSource={cardSource}
              hasTicketDetails={hasTicketDetails}
              paperEdge={paperEdge}
              presetId={materialPreset.id}
            />
            <PageDecorationLayer
              anchor={{ type: "mechanismPart", partId: "pull-tab-card" }}
              page={page}
            />
          </div>
          <PageTextLayer
            className="z-[45]"
            layerName="pull-tab-card"
            nodes={cardTextNodes}
          />
        </motion.div>
      </div>
      <PullTabPocket
        hasTicketDetails={hasTicketDetails}
        paperEdge={paperEdge}
        presetId={materialPreset.id}
        progress={boundedProgress}
      >
        <PageDecorationLayer
          anchor={{ type: "mechanismPart", partId: "pull-tab-pocket" }}
          page={page}
        />
      </PullTabPocket>
      <motion.button
        aria-label="拉动盒盖"
        animate={{ rotate: lidRotation, top: lidTop }}
        className="absolute z-[60] border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#7b4d21]/45"
        disabled={isCanvasEditing}
        initial={false}
        style={{
          height: lidHeight,
          left: lidLeft,
          touchAction: "none",
          width: lidWidth,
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

      <PageTextLayer layerName="pull-tab" nodes={hintTextNodes} />
      <MechanismSlotOverlay editController={editController} page={page} />

      <MechanismCanvasEditLayer
        editController={editController}
        page={page}
        textNodes={allTextNodes}
      />
    </MechanismCanvasFrame>
  );
}

type PullTabMaterialProps = {
  hasTicketDetails: boolean;
  paperEdge: MechanismPaperEdge;
  presetId: MechanismMaterialPresetId;
};

function PullTabCard({
  cardSource,
  hasTicketDetails,
  paperEdge,
  presetId,
}: PullTabMaterialProps & {
  cardSource: string;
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
        className="absolute left-[18px] right-[18px] top-[76px] h-[178px] overflow-hidden rounded-[6px]"
        data-pull-tab-layer="ticket-asset-window"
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
      className="absolute left-[128px] top-[430px] z-40 h-[330px] w-[464px]"
      data-pull-tab-layer="pocket-anchor"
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

function paperEdgeForMaterial(
  presetId: MechanismMaterialPresetId
): MechanismPaperEdge {
  if (presetId === "printed-ticket") {
    return "ticket";
  }

  if (presetId === "soft-fiber") {
    return "deckled";
  }

  return "soft";
}

function createPullTabTextNodes(
  page: MechanismRendererProps["page"],
  {
    cardText,
    cardTextBinding,
    cardTextHidden,
    hintBinding,
    hintHidden,
    hintText,
  }: {
    cardText: string;
    cardTextBinding: PageTextBinding;
    cardTextHidden: boolean;
    hintBinding: PageTextBinding;
    hintHidden: boolean;
    hintText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  cardTextNodes: PageTextLayerNode[];
  hintTextNodes: PageTextLayerNode[];
} {
  const hintTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: hintBinding,
      hidden: hintHidden,
      label: "抽拉提示",
      text: hintText,
      variant: "gift-hint",
    }),
  ];
  const cardTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: cardTextBinding,
      hidden: cardTextHidden,
      label: "票根竖排文字",
      text: cardText,
      variant: "pull-card-vertical",
    }),
  ];

  return {
    allTextNodes: [...hintTextNodes, ...cardTextNodes],
    cardTextNodes,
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

function formatPullCardText(text: string) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 1) {
    let remaining = pullCardTextLimit;

    return lines
      .slice(0, pullCardTextMaxColumns)
      .map((line) => {
        const nextLine = sliceGraphemes(line, remaining);
        remaining -= Array.from(nextLine).length;
        return nextLine;
      })
      .filter(Boolean)
      .join("\n");
  }

  return chunkPullCardText(lines[0] ?? text.trim());
}

function chunkPullCardText(text: string) {
  const graphemes = Array.from(text).slice(0, pullCardTextLimit);
  const columnCount = Math.min(
    pullCardTextMaxColumns,
    Math.max(1, Math.ceil(graphemes.length / pullCardTextColumnLimit))
  );

  return splitBalancedColumns(graphemes, columnCount).join("\n");
}

function splitBalancedColumns(graphemes: string[], columnCount: number) {
  const chunks: string[] = [];
  let remaining = graphemes;
  let remainingColumns = columnCount;

  while (remainingColumns > 1 && remaining.length > 0) {
    const breakIndex = bestColumnBreakIndex(remaining, remainingColumns);

    chunks.push(remaining.slice(0, breakIndex).join(""));
    remaining = remaining.slice(breakIndex);
    remainingColumns -= 1;
  }

  if (remaining.length > 0) {
    chunks.push(remaining.join(""));
  }

  return chunks;
}

function bestColumnBreakIndex(graphemes: string[], remainingColumns: number) {
  const idealLength = Math.ceil(graphemes.length / remainingColumns);
  const remainingSlots = remainingColumns - 1;
  const minIndex = Math.max(
    pullCardTextMinColumnLength,
    graphemes.length - remainingSlots * pullCardTextMaxColumnLength
  );
  const maxIndex = Math.min(
    pullCardTextMaxColumnLength,
    graphemes.length - remainingSlots * pullCardTextMinColumnLength
  );
  let bestIndex = clamp(Math.min(idealLength, maxIndex), minIndex, maxIndex);
  let bestScore = Number.POSITIVE_INFINITY;

  for (let index = minIndex; index <= maxIndex; index += 1) {
    const score = columnBreakScore(graphemes, index, idealLength);

    if (score < bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  }

  return bestIndex;
}

function columnBreakScore(
  graphemes: string[],
  breakIndex: number,
  idealLength: number
) {
  const previous = graphemes[breakIndex - 1];
  const next = graphemes[breakIndex];
  let score = Math.abs(breakIndex - idealLength) * 4;

  if (pullCardTextBreakPunctuation.has(previous)) {
    score -= 12;
  }

  if (next && pullCardTextBreakPunctuation.has(next)) {
    score += 10;
  }

  return score;
}

function sliceGraphemes(value: string, limit: number) {
  return Array.from(value).slice(0, Math.max(0, limit)).join("");
}
