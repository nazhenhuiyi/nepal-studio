import type { CSSProperties, ReactNode } from "react";
import rough from "roughjs";
import { cn } from "@/lib/utils";
import type {
  PageLayoutPlacement,
  PageTextBinding,
  PageTextEmphasisTreatment,
  PageTextExpression,
  PageTextStyle,
} from "@shared/types";
import { normalizePageTextExpression } from "@shared/page-text-expression";
import { textBindingKey } from "./page-layout";
import { styleForPageText } from "./page-text-style";

export type PageTextLayerVariant =
  | "accordion-closing-note"
  | "accordion-hint"
  | "accordion-title"
  | "title"
  | "body"
  | "birthday-cake-hint"
  | "birthday-cake-title"
  | "birthday-cake-wish"
  | "cover-hint"
  | "cover-subtitle"
  | "cover-title"
  | "emotion-static-body"
  | "emotion-static-headline"
  | "emotion-static-note"
  | "fortune-caption"
  | "fortune-hint"
  | "fortune-stick-vertical"
  | "fireworks-hint"
  | "fireworks-intro"
  | "fireworks-note"
  | "fireworks-seal"
  | "film-projector-hint"
  | "film-projector-line"
  | "gachapon-capsule-note"
  | "gachapon-hint"
  | "gachapon-label"
  | "gift-hint"
  | "scratch-date"
  | "scratch-hidden-text"
  | "scratch-hint"
  | "scratch-prize"
  | "scratch-title"
  | "wheel-hint"
  | "wheel-options"
  | "wheel-result"
  | "wheel-title"
  | "like-hint"
  | "like-prompt"
  | "like-response"
  | "like-title"
  | "wish-bottle-hint"
  | "wish-bottle-label"
  | "wish-bottle-signature"
  | "wish-bottle-text"
  | "pull-card-vertical"
  | "light-surface"
  | "light-reveal"
  | "hint"
  | "open-window-door"
  | "open-window-hint"
  | "open-window-inside-note"
  | "open-window-title"
  | "piano-caption"
  | "piano-hint"
  | "piano-song-title"
  | "piano-title"
  | "starry-tunnel-caption"
  | "starry-tunnel-hint"
  | "starry-tunnel-title"
  | "pocket-card-note"
  | "pocket-hint"
  | "pocket-label"
  | "polaroid-back-note"
  | "polaroid-caption"
  | "polaroid-date"
  | "polaroid-hint";

export type PageTextLayerNode = {
  binding: PageTextBinding;
  hidden?: boolean;
  label: string;
  placement: PageLayoutPlacement;
  expression?: PageTextExpression;
  style?: PageTextStyle;
  text: string;
  variant: PageTextLayerVariant;
};

type PageTextLayerProps = {
  className?: string;
  layerName?: string;
  nodes: PageTextLayerNode[];
};

const variantClassNames: Record<PageTextLayerVariant, string> = {
  "accordion-closing-note":
    "rounded-[5px] border border-[#d8c49f]/55 bg-[#fffdf4]/82 px-2 py-2 text-center text-[0.78rem] font-semibold leading-[1.42] text-[#30271d] shadow-sm",
  "accordion-hint":
    "rounded-full border border-[#b54b46]/25 bg-[#fff8df]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#9c3935] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "accordion-title":
    "text-center text-[1.55rem] font-bold leading-tight text-[#2f281f] drop-shadow-[0_1px_0_rgba(255,255,255,0.72)]",
  body: "text-center text-sm leading-6 text-muted-foreground",
  "birthday-cake-hint":
    "rounded-full border border-[#f08aa0]/26 bg-[#fff8de]/76 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#9c3c4d] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "birthday-cake-title":
    "grid place-items-center text-center text-[1.92rem] font-bold leading-tight text-[#783a45] drop-shadow-[0_1px_0_rgba(255,249,224,0.78)]",
  "birthday-cake-wish":
    "grid place-items-center rounded-[8px] border border-[#f2b2a4]/36 bg-[#fff8df]/76 px-5 py-3 text-center text-[1.18rem] font-bold leading-[1.42] text-[#63352d] shadow-[0_10px_18px_rgba(118,73,38,0.1)]",
  "cover-hint":
    "rounded-full border border-white/28 bg-[#15100c]/62 px-3 py-1 text-center text-[0.88rem] font-semibold leading-5 text-[#fff8df] shadow-[0_8px_18px_rgba(0,0,0,0.24)] backdrop-blur-[2px]",
  "cover-subtitle":
    "text-center text-[1.2rem] font-semibold leading-[1.42] text-[#fff5dc] drop-shadow-[0_2px_6px_rgba(0,0,0,0.58)]",
  "cover-title":
    "text-center text-[2.7rem] font-bold leading-tight text-[#fff7df] drop-shadow-[0_3px_8px_rgba(0,0,0,0.64)]",
  "emotion-static-body":
    "px-3 py-2 text-left text-[1.18rem] font-semibold leading-[1.52] text-[#35281d] drop-shadow-[0_1px_0_rgba(255,252,230,0.72)]",
  "emotion-static-headline":
    "text-center text-[1.68rem] font-bold leading-tight text-[#2f251b] drop-shadow-[0_1px_0_rgba(255,252,230,0.82)]",
  "emotion-static-note":
    "text-center text-[0.98rem] font-semibold leading-[1.36] text-[#5d4632] drop-shadow-[0_1px_0_rgba(255,252,230,0.74)]",
  "fortune-caption":
    "text-center text-[2rem] font-bold leading-tight text-[#114f9d] drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]",
  "fortune-hint":
    "rounded-full border border-[#b84a42]/24 bg-[#fff7dc]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#9d3b32] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "fortune-stick-vertical":
    "grid place-items-center px-2 py-6 text-center text-[1.04rem] font-semibold leading-[1.12] text-[#5d3229] drop-shadow-[0_1px_0_rgba(255,244,205,0.72)] [&>span]:mx-auto [&>span]:h-full [&>span]:w-auto",
  "fireworks-hint":
    "rounded-full border border-[#f7d365]/35 bg-[#101723]/78 px-3 py-1 text-center text-[0.78rem] font-bold leading-5 text-[#ffe9a8] shadow-[0_6px_14px_rgba(0,0,0,0.28)]",
  "fireworks-intro":
    "text-center text-[1.45rem] font-bold leading-[1.22] text-[#fff4ca] drop-shadow-[0_2px_5px_rgba(0,0,0,0.38)]",
  "fireworks-note":
    "rounded-[6px] border border-[#fff3c9]/24 bg-[#101723]/62 px-3 py-2 text-center text-[0.9rem] font-semibold leading-[1.46] text-[#e9ddbf] shadow-[0_8px_16px_rgba(0,0,0,0.24)]",
  "fireworks-seal":
    "grid place-items-center text-center text-[1.2rem] font-bold leading-tight text-[#4f261e] drop-shadow-[0_1px_0_rgba(255,249,221,0.78)]",
  "film-projector-hint":
    "rounded-full border border-[#e2be78]/35 bg-[#120e0b]/78 px-3 py-1 text-center text-[0.8rem] font-bold leading-5 text-[#ffe8ac] shadow-[0_8px_16px_rgba(0,0,0,0.3)]",
  "film-projector-line":
    "grid place-items-center px-6 py-3 text-center text-[1.24rem] font-bold leading-[1.42] text-[#f8ecd2] drop-shadow-[0_2px_5px_rgba(0,0,0,0.62)]",
  "gachapon-capsule-note":
    "grid place-items-center px-5 py-3 text-center text-[1.05rem] font-bold leading-[1.38] text-[#4a2a1f] drop-shadow-[0_1px_0_rgba(255,250,224,0.78)]",
  "gachapon-hint":
    "rounded-full border border-[#bb493d]/25 bg-[#fff7dc]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#9d382f] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "gachapon-label":
    "grid place-items-center rounded-[5px] border border-[#8f5e2c]/20 bg-[#f8e0a8]/70 px-2 py-1 text-center text-[0.9rem] font-bold leading-tight text-[#573325] shadow-sm",
  "gift-hint":
    "text-center text-[2.25rem] font-bold leading-tight text-[#0b4e9f] drop-shadow-[0_1px_0_rgba(255,255,255,0.72)]",
  hint: "rounded-[5px] bg-[#17120d]/80 px-3 py-2 text-xs leading-5 text-white/[0.84] shadow-sm",
  "scratch-date":
    "rounded-full border border-[#c99255]/32 bg-[#fff9e8]/76 px-3 py-1 text-center text-[0.86rem] font-bold leading-5 text-[#8e5530] shadow-sm",
  "scratch-hidden-text":
    "grid place-items-center px-4 text-center text-[1.48rem] font-bold leading-[1.28] text-[#5b2f2b] drop-shadow-[0_1px_0_rgba(255,249,224,0.78)]",
  "scratch-hint":
    "rounded-full border border-[#b74d43]/25 bg-[#fff7dc]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#9d3b32] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "scratch-prize":
    "rounded-[5px] border border-[#8fb0a4]/36 bg-[#f5fff2]/72 px-3 py-1 text-center text-[0.95rem] font-bold leading-5 text-[#2f6c61] shadow-sm",
  "scratch-title":
    "grid place-items-center text-center text-[1.72rem] font-bold leading-tight text-[#7f3f34] drop-shadow-[0_1px_0_rgba(255,249,224,0.76)]",
  "wheel-hint":
    "rounded-full border border-[#2f7481]/22 bg-[#fff7dc]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#2e7180] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "wheel-options":
    "rounded-[6px] border border-[#c99255]/30 bg-[#fff9e8]/70 px-3 py-2 text-center text-[0.86rem] font-bold leading-[1.35] text-[#5a3a2a] shadow-sm",
  "wheel-result":
    "grid place-items-center px-8 py-4 text-center text-[1.22rem] font-bold leading-[1.38] text-[#5b2f2b] drop-shadow-[0_1px_0_rgba(255,249,224,0.78)]",
  "wheel-title":
    "grid place-items-center text-center text-[1.76rem] font-bold leading-tight text-[#7f3f34] drop-shadow-[0_1px_0_rgba(255,249,224,0.76)]",
  "like-hint":
    "rounded-full border border-[#b84a42]/24 bg-[#fff7dc]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#96352f] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "like-prompt":
    "grid place-items-center rounded-[4px] border border-[#9d4b30]/22 bg-[#fff0b6]/58 px-3 py-1 text-center text-[0.92rem] font-bold leading-[1.3] text-[#6d3b24] shadow-sm backdrop-blur-[1px]",
  "like-response":
    "grid place-items-center px-7 py-3 text-center text-[1.22rem] font-bold leading-[1.32] text-[#5b2f2b] drop-shadow-[0_1px_0_rgba(255,249,224,0.78)]",
  "like-title":
    "grid place-items-center text-center text-[1.72rem] font-bold leading-tight text-[#7f382f] drop-shadow-[0_1px_0_rgba(255,249,224,0.76)]",
  "light-reveal":
    "text-left text-[1.32rem] font-bold leading-[1.24] text-[#15120d] drop-shadow-[0_1px_0_rgba(255,249,183,0.65)]",
  "light-surface":
    "grid gap-1 text-[1.24rem] font-semibold leading-[1.28] text-[#2a231b]",
  "wish-bottle-hint":
    "rounded-full border border-[#6eafb6]/24 bg-[#fff7dd]/64 px-3 py-1 text-center text-[0.78rem] font-bold leading-5 text-[#287584] shadow-[0_5px_10px_rgba(49,78,83,0.08)] backdrop-blur-[1px]",
  "wish-bottle-label":
    "grid place-items-center rounded-[5px] border border-[#b58d5e]/28 bg-[#fff1bf]/62 px-2 py-1 text-center text-[0.78rem] font-bold leading-tight text-[#6b4a35] shadow-[0_4px_8px_rgba(68,55,32,0.07)] backdrop-blur-[1px]",
  "wish-bottle-signature":
    "px-3 py-1 text-right text-[0.98rem] font-bold leading-tight text-[#8b604b] drop-shadow-[0_1px_0_rgba(255,250,224,0.72)]",
  "wish-bottle-text":
    "px-5 py-3 text-left text-[1.03rem] font-semibold leading-[1.44] text-[#3c2a20] drop-shadow-[0_1px_0_rgba(255,250,224,0.76)]",
  "open-window-door":
    "grid place-items-center text-center text-[1.28rem] font-bold leading-tight text-[#2b241d] drop-shadow-[0_1px_0_rgba(255,249,224,0.72)]",
  "open-window-hint":
    "rounded-full border border-[#7aa9c2]/35 bg-[#fff7dd]/70 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#286f99] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "open-window-inside-note":
    "grid place-items-center px-4 text-center text-[0.94rem] font-semibold leading-[1.34] text-[#3b2a1d] drop-shadow-[0_1px_0_rgba(255,249,224,0.72)]",
  "open-window-title":
    "text-center text-[1.85rem] font-bold leading-tight text-[#2f281f] drop-shadow-[0_1px_0_rgba(255,255,255,0.76)]",
  "piano-caption":
    "text-center text-[0.8rem] font-semibold leading-[1.35] text-[#38514d] drop-shadow-[0_1px_0_rgba(255,250,224,0.72)]",
  "piano-hint":
    "text-center text-[0.78rem] font-bold leading-5 text-[#8a5527] drop-shadow-[0_1px_0_rgba(255,250,224,0.8)]",
  "piano-song-title":
    "text-center text-[1.35rem] font-bold leading-tight text-[#fff1be] drop-shadow-[0_2px_4px_rgba(0,0,0,0.32)]",
  "piano-title":
    "text-center text-[1.9rem] font-bold leading-tight text-[#2e332d] drop-shadow-[0_1px_0_rgba(255,255,255,0.76)]",
  "starry-tunnel-caption":
    "text-center text-[1.25rem] font-semibold leading-[1.42] text-[#f5e7d0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.62)]",
  "starry-tunnel-hint":
    "rounded-full border border-[#f5e7d0]/18 bg-[#081224]/52 px-3 py-1 text-center text-[0.86rem] font-semibold leading-5 text-[#d8c5a6] shadow-[0_8px_18px_rgba(0,0,0,0.24)]",
  "starry-tunnel-title":
    "text-center text-[1.7rem] font-bold leading-tight text-[#f7ead1] drop-shadow-[0_3px_8px_rgba(0,0,0,0.68)]",
  "pocket-card-note":
    "px-2 py-1 text-left text-[0.9rem] font-semibold leading-[1.36] text-[#2f251c] drop-shadow-[0_1px_0_rgba(255,255,255,0.5)]",
  "pocket-hint":
    "rounded-full border border-[#6c9dbf]/35 bg-[#fff7d9]/58 px-3 py-1 text-center text-[0.78rem] font-bold leading-5 text-[#2d73a8] shadow-[0_4px_8px_rgba(87,60,24,0.08)]",
  "pocket-label":
    "text-center text-[1.1rem] font-bold leading-tight tracking-[0.12em] text-[#593b2a] drop-shadow-[0_1px_0_rgba(255,255,255,0.62)]",
  "polaroid-back-note":
    "rounded-[5px] bg-[#fffdf4]/82 px-3 py-2 text-left text-[1.22rem] font-semibold leading-[1.64] text-[#2d281f] shadow-sm",
  "polaroid-caption":
    "rounded-[4px] bg-[#fffdf4]/82 px-2 py-1 text-left text-[1.02rem] font-semibold leading-[1.28] text-[#2c241a] shadow-sm [&>span]:line-clamp-2",
  "polaroid-date":
    "rounded-[4px] bg-[#fffdf4]/72 px-2 py-1 text-right text-[0.82rem] font-semibold leading-tight text-[#2459bc] shadow-sm",
  "polaroid-hint":
    "text-center text-sm font-semibold leading-5 text-[#1f5ca8] drop-shadow-[0_1px_0_rgba(255,255,255,0.72)]",
  "pull-card-vertical":
    "text-[0.82rem] font-semibold leading-[1.18] text-[#2b241d] drop-shadow-[0_1px_0_rgba(255,255,255,0.62)]",
  title: "text-center text-2xl font-semibold leading-tight text-foreground",
};

const variantStyles: Partial<Record<PageTextLayerVariant, CSSProperties>> = {
  "fortune-stick-vertical": {
    textOrientation: "mixed",
    writingMode: "vertical-rl",
  },
  "open-window-door": {
    textOrientation: "mixed",
    writingMode: "vertical-rl",
  },
  "pull-card-vertical": {
    textOrientation: "mixed",
    writingMode: "vertical-rl",
  },
};

const expressionPresetClassNames: Record<
  NonNullable<PageTextExpression["preset"]>,
  string
> = {
  "birthday-bright": "drop-shadow-[0_1px_0_rgba(255,248,214,0.82)]",
  "farewell-muted": "opacity-90 saturate-[0.86]",
  "playful-note": "drop-shadow-[0_1px_0_rgba(255,255,255,0.78)]",
  "quiet-confession": "drop-shadow-[0_1px_0_rgba(255,252,230,0.8)]",
  "soft-letter": "drop-shadow-[0_1px_0_rgba(255,252,230,0.72)]",
};

const emphasisTreatmentClassNames: Record<PageTextEmphasisTreatment, string> = {
  "coral-strong": "font-bold text-[color:var(--page-text-strong-color)]",
  "hero-underline":
    "inline-block bg-[linear-gradient(transparent_70%,var(--page-text-underline-background)_0)] px-[0.06em] text-[1.1em] font-bold leading-[1.04] text-[color:var(--page-text-strong-color)]",
  "rough-circle":
    "relative isolate inline-block px-[0.08em] font-bold text-[color:var(--page-text-strong-color)]",
  "rough-underline":
    "relative isolate inline-block px-[0.04em] font-bold text-[color:var(--page-text-strong-color)]",
  "quiet-aside": "text-[0.9em] font-medium text-[color:var(--page-text-muted-color)]",
  "soft-label":
    "relative isolate inline-block px-[0.14em] font-semibold text-[color:var(--page-text-strong-color)]",
  "warm-marker":
    "relative isolate inline-block px-[0.08em] font-semibold text-[color:var(--page-text-strong-color)]",
};

const roughGenerator = rough.generator({
  options: {
    bowing: 1.8,
    curveStepCount: 10,
    maxRandomnessOffset: 1.4,
    roughness: 1.25,
  },
});

export function PageTextLayer({
  className,
  layerName = "page",
  nodes,
}: PageTextLayerProps) {
  const visibleNodes = nodes.filter((node) => node.text.trim());

  if (visibleNodes.length === 0) {
    return null;
  }

  return (
    <div
      className={cn("pointer-events-none absolute inset-0", className)}
      data-text-layer={layerName}
    >
      {visibleNodes.map((node) => (
        <RenderedTextNode key={textBindingKey(node.binding)} node={node} />
      ))}
    </div>
  );
}

function RenderedTextNode({ node }: { node: PageTextLayerNode }) {
  const { placement } = node;
  const style: CSSProperties = {
    height: placement.height,
    left: placement.x,
    top: placement.y,
    transform: `rotate(${placement.rotation}deg)`,
    transformOrigin: "center",
    width: placement.width,
    zIndex: 100 + placement.zIndex,
    ...variantStyles[node.variant],
  };
  const nodeTextStyle = styleForPageText(node.style);
  const expression = normalizePageTextExpression(node.expression);
  const nodeExpressionColorStyle =
    (expression.emphasis?.length ?? 0) > 0
      ? textExpressionColorStyle(node.style?.color)
      : {};

  return (
    <div
      aria-label={node.label}
      className={cn(
        "absolute m-0 overflow-hidden whitespace-pre-wrap tracking-normal transition-opacity",
        variantClassNames[node.variant],
        node.hidden ? "opacity-0" : ""
      )}
      data-text-binding={textBindingKey(node.binding)}
      style={style}
    >
      <span
        className={cn(
          "block w-full",
          expression.preset ? expressionPresetClassNames[expression.preset] : ""
        )}
        data-text-expression-preset={expression.preset}
        style={{ ...nodeTextStyle, ...nodeExpressionColorStyle }}
      >
        {renderExpressiveText(node.text, expression)}
      </span>
    </div>
  );
}

type EmphasisRange = {
  end: number;
  start: number;
  treatment: PageTextEmphasisTreatment;
};

function renderExpressiveText(
  text: string,
  expression: PageTextExpression
): ReactNode {
  const ranges = collectEmphasisRanges(text, expression);

  if (ranges.length === 0) {
    return text;
  }

  const segments: ReactNode[] = [];
  let cursor = 0;

  ranges.forEach((range, index) => {
    if (cursor < range.start) {
      segments.push(text.slice(cursor, range.start));
    }

    segments.push(
      <span
        className={emphasisTreatmentClassNames[range.treatment]}
        data-text-emphasis-treatment={range.treatment}
        key={`${range.start}-${range.end}-${index}`}
      >
        {roughTextMark(range.treatment, range.start, range.end)}
        {text.slice(range.start, range.end)}
      </span>
    );
    cursor = range.end;
  });

  if (cursor < text.length) {
    segments.push(text.slice(cursor));
  }

  return segments;
}

function collectEmphasisRanges(
  text: string,
  expression: PageTextExpression
): EmphasisRange[] {
  const ranges: EmphasisRange[] = [];

  for (const emphasis of expression.emphasis ?? []) {
    const needle = emphasis.text.trim();

    if (!needle) {
      continue;
    }

    const start = findOccurrence(text, needle, emphasis.occurrence ?? 1);

    if (start < 0) {
      continue;
    }

    const range = {
      end: start + needle.length,
      start,
      treatment: emphasis.treatment,
    };

    if (ranges.some((current) => rangesOverlap(current, range))) {
      continue;
    }

    ranges.push(range);
  }

  return ranges.sort((first, second) => first.start - second.start);
}

function findOccurrence(text: string, needle: string, occurrence: number) {
  const targetOccurrence = Math.max(1, Math.round(occurrence));
  let foundCount = 0;
  let fromIndex = 0;

  while (fromIndex <= text.length) {
    const index = text.indexOf(needle, fromIndex);

    if (index < 0) {
      return -1;
    }

    foundCount += 1;

    if (foundCount === targetOccurrence) {
      return index;
    }

    fromIndex = index + needle.length;
  }

  return -1;
}

function rangesOverlap(first: EmphasisRange, second: EmphasisRange) {
  return first.start < second.end && second.start < first.end;
}

function roughTextMark(
  treatment: PageTextEmphasisTreatment,
  start: number,
  end: number
) {
  if (!roughMarkTreatments.has(treatment)) {
    return null;
  }

  const paths = roughTextMarkPaths(treatment, stableRoughSeed(treatment, start, end));
  const className = roughTextMarkClassNames[treatment];

  if (!className) {
    return null;
  }

  return (
    <svg
      aria-hidden="true"
      className={className}
      focusable="false"
      preserveAspectRatio="none"
      viewBox="0 0 100 100"
    >
      {paths.map((path, index) => (
        <path
          d={path.d}
          fill={path.fill ?? "none"}
          key={`${path.d}-${index}`}
          stroke={path.stroke}
          strokeWidth={path.strokeWidth}
        />
      ))}
    </svg>
  );
}

const roughMarkTreatments = new Set<PageTextEmphasisTreatment>([
  "rough-circle",
  "rough-underline",
  "soft-label",
  "warm-marker",
]);

const roughTextMarkClassNames: Partial<Record<PageTextEmphasisTreatment, string>> = {
  "rough-circle":
    "pointer-events-none absolute -inset-x-[0.18em] -inset-y-[0.28em] z-10 h-[calc(100%+0.56em)] w-[calc(100%+0.36em)] overflow-visible",
  "rough-underline":
    "pointer-events-none absolute -bottom-[0.28em] left-[-0.1em] z-0 h-[0.82em] w-[calc(100%+0.2em)] overflow-visible",
  "soft-label":
    "pointer-events-none absolute -inset-x-[0.12em] -inset-y-[0.16em] -z-10 h-[calc(100%+0.32em)] w-[calc(100%+0.24em)] overflow-visible",
  "warm-marker":
    "pointer-events-none absolute -inset-x-[0.08em] bottom-[0.02em] -z-10 h-[0.92em] w-[calc(100%+0.16em)] overflow-visible",
};

function roughTextMarkPaths(treatment: PageTextEmphasisTreatment, seed: number) {
  const commonStrokeOptions = {
    fixedDecimalPlaceDigits: 2,
    roughness: 1.25,
    seed,
    stroke: "var(--page-text-strong-color)",
  };

  if (treatment === "rough-circle") {
    return roughGenerator.toPaths(
      roughGenerator.ellipse(50, 51, 94, 70, {
        ...commonStrokeOptions,
        bowing: 1.8,
        stroke: "var(--page-text-mark-stroke)",
        strokeWidth: 2.25,
      })
    );
  }

  if (treatment === "rough-underline") {
    const underlineStrokes: Array<{
      points: Array<[number, number]>;
      seedOffset: number;
      strokeWidth: number;
    }> = [
      {
        points: [
          [4, 60],
          [28, 67],
          [55, 60],
          [96, 65],
        ],
        seedOffset: 0,
        strokeWidth: 2.15,
      },
      {
        points: [
          [3, 69],
          [31, 76],
          [58, 68],
          [97, 72],
        ],
        seedOffset: 101,
        strokeWidth: 2.35,
      },
      {
        points: [
          [5, 78],
          [26, 83],
          [52, 77],
          [94, 81],
        ],
        seedOffset: 211,
        strokeWidth: 1.95,
      },
    ];

    return underlineStrokes.flatMap(({ points, seedOffset, strokeWidth }) =>
      roughGenerator.toPaths(
        roughGenerator.curve(points, {
          ...commonStrokeOptions,
          bowing: 1.35,
          roughness: 1.45,
          seed: seed + seedOffset,
          stroke: "var(--page-text-underline-stroke)",
          strokeWidth,
        })
      )
    );
  }

  if (treatment === "soft-label") {
    return roughGenerator.toPaths(
      roughGenerator.rectangle(3, 13, 94, 74, {
        ...commonStrokeOptions,
        fill: "var(--page-text-label-background)",
        fillStyle: "solid",
        roughness: 1.45,
        stroke: "var(--page-text-label-border)",
        strokeWidth: 1.15,
      })
    );
  }

  return roughGenerator.toPaths(
    roughGenerator.rectangle(3, 25, 94, 52, {
      ...commonStrokeOptions,
      fill: "var(--page-text-marker-background)",
      fillStyle: "solid",
      roughness: 1.55,
      stroke: "var(--page-text-marker-border)",
      strokeWidth: 1,
    })
  );
}

function stableRoughSeed(
  treatment: PageTextEmphasisTreatment,
  start: number,
  end: number
) {
  let seed = 17;

  for (const character of treatment) {
    seed = (seed * 31 + character.charCodeAt(0)) % 2147483647;
  }

  return (seed + start * 97 + end * 193) % 2147483647;
}

type ExpressionColorStyle = CSSProperties & {
  "--page-text-label-background"?: string;
  "--page-text-label-border"?: string;
  "--page-text-mark-stroke"?: string;
  "--page-text-marker-background"?: string;
  "--page-text-marker-border"?: string;
  "--page-text-muted-color"?: string;
  "--page-text-strong-color"?: string;
  "--page-text-underline-background"?: string;
  "--page-text-underline-stroke"?: string;
};

type RgbColor = {
  blue: number;
  green: number;
  red: number;
};

type HslColor = {
  hue: number;
  lightness: number;
  saturation: number;
};

const defaultExpressionColor = "#35281d";
const expressionColorAnchor: RgbColor = { blue: 18, green: 23, red: 31 };
const neutralAnnotationPalette = {
  labelBackground: { blue: 201, green: 228, red: 241 },
  labelBorder: { blue: 103, green: 162, red: 194 },
  markerBackground: { blue: 135, green: 205, red: 230 },
  markerBorder: { blue: 65, green: 154, red: 196 },
  roughCircle: { blue: 84, green: 97, red: 181 },
  underline: { blue: 121, green: 146, red: 90 },
};

function textExpressionColorStyle(color?: string): ExpressionColorStyle {
  const baseColor =
    parseHexColor(color) ?? parseHexColor(defaultExpressionColor) ?? expressionColorAnchor;
  const annotationColors = annotationPaletteForTextColor(baseColor);
  const strongColor = mixRgbColor(baseColor, expressionColorAnchor, 0.18);

  return {
    "--page-text-label-background": rgbaColor(annotationColors.labelBackground, 0.22),
    "--page-text-label-border": rgbaColor(annotationColors.labelBorder, 0.38),
    "--page-text-mark-stroke": rgbaColor(annotationColors.roughCircle, 0.82),
    "--page-text-marker-background": rgbaColor(
      annotationColors.markerBackground,
      0.28
    ),
    "--page-text-marker-border": rgbaColor(annotationColors.markerBorder, 0.32),
    "--page-text-muted-color": rgbaColor(baseColor, 0.72),
    "--page-text-strong-color": hexColor(strongColor),
    "--page-text-underline-background": rgbaColor(annotationColors.underline, 0.2),
    "--page-text-underline-stroke": rgbaColor(annotationColors.underline, 0.78),
  };
}

function annotationPaletteForTextColor(baseColor: RgbColor) {
  const hslColor = rgbToHslColor(baseColor);

  if (hslColor.saturation < 0.18 || hslColor.lightness < 0.22) {
    return neutralAnnotationPalette;
  }

  const complementStroke = hslToRgbColor({
    hue: (hslColor.hue + 180) % 360,
    lightness: clampNumber(hslColor.lightness + 0.16, 0.4, 0.58),
    saturation: clampNumber(hslColor.saturation * 0.56, 0.32, 0.58),
  });
  const splitWarm = hslToRgbColor({
    hue: (hslColor.hue + 156) % 360,
    lightness: clampNumber(hslColor.lightness + 0.32, 0.62, 0.76),
    saturation: clampNumber(hslColor.saturation * 0.42, 0.24, 0.42),
  });
  const splitQuiet = hslToRgbColor({
    hue: (hslColor.hue + 204) % 360,
    lightness: clampNumber(hslColor.lightness + 0.2, 0.48, 0.64),
    saturation: clampNumber(hslColor.saturation * 0.38, 0.22, 0.4),
  });

  return {
    labelBackground: splitWarm,
    labelBorder: splitQuiet,
    markerBackground: splitWarm,
    markerBorder: complementStroke,
    roughCircle: complementStroke,
    underline: splitQuiet,
  };
}

function parseHexColor(color?: string): RgbColor | null {
  const trimmedColor = color?.trim();

  if (!trimmedColor) {
    return null;
  }

  const shorthandMatch = /^#([0-9a-fA-F])([0-9a-fA-F])([0-9a-fA-F])$/.exec(
    trimmedColor
  );

  if (shorthandMatch) {
    const [, red, green, blue] = shorthandMatch;

    return {
      blue: Number.parseInt(`${blue}${blue}`, 16),
      green: Number.parseInt(`${green}${green}`, 16),
      red: Number.parseInt(`${red}${red}`, 16),
    };
  }

  const hexMatch = /^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(
    trimmedColor
  );

  if (!hexMatch) {
    return null;
  }

  const [, red, green, blue] = hexMatch;

  return {
    blue: Number.parseInt(blue, 16),
    green: Number.parseInt(green, 16),
    red: Number.parseInt(red, 16),
  };
}

function mixRgbColor(first: RgbColor, second: RgbColor, secondWeight: number): RgbColor {
  const firstWeight = 1 - secondWeight;

  return {
    blue: Math.round(first.blue * firstWeight + second.blue * secondWeight),
    green: Math.round(first.green * firstWeight + second.green * secondWeight),
    red: Math.round(first.red * firstWeight + second.red * secondWeight),
  };
}

function rgbToHslColor(color: RgbColor): HslColor {
  const red = color.red / 255;
  const green = color.green / 255;
  const blue = color.blue / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const lightness = (max + min) / 2;

  if (delta === 0) {
    return { hue: 0, lightness, saturation: 0 };
  }

  const saturation =
    lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let hue = 0;

  if (max === red) {
    hue = (green - blue) / delta + (green < blue ? 6 : 0);
  } else if (max === green) {
    hue = (blue - red) / delta + 2;
  } else {
    hue = (red - green) / delta + 4;
  }

  return {
    hue: hue * 60,
    lightness,
    saturation,
  };
}

function hslToRgbColor(color: HslColor): RgbColor {
  const hue = ((color.hue % 360) + 360) % 360;
  const saturation = clampNumber(color.saturation, 0, 1);
  const lightness = clampNumber(color.lightness, 0, 1);
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const huePrime = hue / 60;
  const secondComponent = chroma * (1 - Math.abs((huePrime % 2) - 1));
  const match = lightness - chroma / 2;
  let red = 0;
  let green = 0;
  let blue = 0;

  if (huePrime >= 0 && huePrime < 1) {
    red = chroma;
    green = secondComponent;
  } else if (huePrime < 2) {
    red = secondComponent;
    green = chroma;
  } else if (huePrime < 3) {
    green = chroma;
    blue = secondComponent;
  } else if (huePrime < 4) {
    green = secondComponent;
    blue = chroma;
  } else if (huePrime < 5) {
    red = secondComponent;
    blue = chroma;
  } else {
    red = chroma;
    blue = secondComponent;
  }

  return {
    blue: Math.round((blue + match) * 255),
    green: Math.round((green + match) * 255),
    red: Math.round((red + match) * 255),
  };
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function rgbaColor(color: RgbColor, alpha: number) {
  return `rgba(${color.red}, ${color.green}, ${color.blue}, ${alpha})`;
}

function hexColor(color: RgbColor) {
  return `#${hexChannel(color.red)}${hexChannel(color.green)}${hexChannel(color.blue)}`;
}

function hexChannel(value: number) {
  return Math.min(Math.max(value, 0), 255).toString(16).padStart(2, "0");
}
