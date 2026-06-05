import type {
  MechanismMaterialPresetId,
  PageLayoutPlacement,
} from "@shared/types";
import type { PageSurfaceContract } from "../canvas/page-surface-items";

export const pullTabCardSurfaceOrigin = {
  x: 252,
  y: 188,
};

export const pullTabCardAssetWindowPlacement = {
  height: 178,
  rotation: 0,
  width: 180,
  x: 18,
  y: 76,
  zIndex: 32,
} satisfies PageLayoutPlacement;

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

type PullTabSurfaceContractOptions = {
  materialPresetId: MechanismMaterialPresetId;
};

export function createPullTabSurfaceContract({
  materialPresetId,
}: PullTabSurfaceContractOptions): PageSurfaceContract {
  const pullCardAnchor = {
    type: "mechanismPart" as const,
    partId: "pull-tab-card",
  };

  return {
    includeLayoutDecorations: true,
    items: [
      {
        anchor: pullCardAnchor,
        id: "surface-item-pull-card",
        imageFit: "contain",
        label: "抽出的票根内容",
        materialPresetId,
        placement: pullTabCardAssetWindowPlacement,
        placeholderLayerName: "card-placeholder",
        renderAs: "asset-window",
        slotId: "pullCard",
      },
      {
        anchor: pullCardAnchor,
        binding: { type: "mechanismSlot", slotId: "pullCardText" },
        formatText: formatPullCardText,
        id: "surface-item-pull-card-text",
        label: "票根竖排文字",
        renderAs: "text",
        toPagePlacement: pullTabCardLocalPlacementToCanvas,
        toSurfacePlacement: canvasPlacementToPullTabCardLocal,
        variant: "pull-card-vertical",
      },
      {
        anchor: { type: "page" },
        binding: { type: "mechanismSlot", slotId: "pullHint" },
        id: "surface-item-pull-hint",
        label: "抽拉提示",
        renderAs: "text",
        variant: "gift-hint",
      },
    ],
  };
}

export function canvasPlacementToPullTabCardLocal(
  placement: PageLayoutPlacement
): PageLayoutPlacement {
  return {
    ...placement,
    x: placement.x - pullTabCardSurfaceOrigin.x,
    y: placement.y - pullTabCardSurfaceOrigin.y,
  };
}

export function pullTabCardLocalPlacementToCanvas(
  placement: PageLayoutPlacement
): PageLayoutPlacement {
  return {
    ...placement,
    x: placement.x + pullTabCardSurfaceOrigin.x,
    y: placement.y + pullTabCardSurfaceOrigin.y,
  };
}

export function formatPullCardText(text: string) {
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

  const graphemes = Array.from(text.trim()).slice(0, pullCardTextLimit);
  const columnCount = Math.min(
    pullCardTextMaxColumns,
    Math.max(1, Math.ceil(graphemes.length / pullCardTextColumnLimit))
  );
  const columns: string[] = [];
  let cursor = 0;

  for (let columnIndex = 0; columnIndex < columnCount; columnIndex += 1) {
    const remainingGraphemes = graphemes.length - cursor;
    const remainingColumns = columnCount - columnIndex;
    const nextLength = preferredColumnLength(
      graphemes,
      cursor,
      remainingGraphemes,
      remainingColumns
    );

    columns.push(graphemes.slice(cursor, cursor + nextLength).join(""));
    cursor += nextLength;
  }

  return columns.filter(Boolean).join("\n");
}

function sliceGraphemes(text: string, limit: number) {
  return Array.from(text).slice(0, Math.max(0, limit)).join("");
}

function preferredColumnLength(
  graphemes: string[],
  cursor: number,
  remainingGraphemes: number,
  remainingColumns: number
) {
  if (remainingColumns <= 1) {
    return remainingGraphemes;
  }

  const remainingSlots = remainingColumns - 1;
  const minLength = Math.max(
    pullCardTextMinColumnLength,
    remainingGraphemes - remainingSlots * pullCardTextMaxColumnLength
  );
  const maxLength = Math.min(
    pullCardTextMaxColumnLength,
    remainingGraphemes - remainingSlots * pullCardTextMinColumnLength
  );
  const targetLength = Math.min(
    maxLength,
    Math.max(minLength, Math.ceil(remainingGraphemes / remainingColumns))
  );

  return adjustColumnBreak(graphemes, cursor, targetLength, minLength, maxLength);
}

function adjustColumnBreak(
  graphemes: string[],
  cursor: number,
  targetLength: number,
  minLength: number,
  maxLength: number
) {
  const previous = graphemes[cursor + targetLength - 1];
  const next = graphemes[cursor + targetLength];

  if (pullCardTextBreakPunctuation.has(previous)) {
    return targetLength;
  }

  if (next && pullCardTextBreakPunctuation.has(next)) {
    return Math.min(maxLength, targetLength + 1);
  }

  return Math.max(minLength, Math.min(maxLength, targetLength));
}
