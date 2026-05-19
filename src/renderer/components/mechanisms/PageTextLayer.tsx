import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type {
  PageLayoutPlacement,
  PageTextBinding,
  PageTextStyle,
} from "@shared/types";
import { textBindingKey } from "./page-layout";
import { styleForPageText } from "./page-text-style";

export type PageTextLayerVariant =
  | "accordion-closing-note"
  | "accordion-hint"
  | "accordion-title"
  | "title"
  | "body"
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
  | "gift-hint"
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
  style?: PageTextStyle;
  text: string;
  variant: PageTextLayerVariant;
};

type PageTextLayerProps = {
  className?: string;
  layerName?: string;
  nodes: PageTextLayerNode[];
};

const handwrittenStyle: CSSProperties = {
  fontFamily: '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif',
};

const variantClassNames: Record<PageTextLayerVariant, string> = {
  "accordion-closing-note":
    "rounded-[5px] border border-[#d8c49f]/55 bg-[#fffdf4]/82 px-2 py-2 text-center text-[0.78rem] font-semibold leading-[1.42] text-[#30271d] shadow-sm",
  "accordion-hint":
    "rounded-full border border-[#b54b46]/25 bg-[#fff8df]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#9c3935] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "accordion-title":
    "text-center text-[1.55rem] font-bold leading-tight text-[#2f281f] drop-shadow-[0_1px_0_rgba(255,255,255,0.72)]",
  body: "text-center text-sm leading-6 text-muted-foreground",
  "emotion-static-body":
    "px-3 py-2 text-left text-[1.18rem] font-semibold leading-[1.52] text-[#35281d] drop-shadow-[0_1px_0_rgba(255,252,230,0.72)]",
  "emotion-static-headline":
    "text-center text-[1.68rem] font-bold leading-tight text-[#2f251b] drop-shadow-[0_1px_0_rgba(255,252,230,0.82)]",
  "emotion-static-note":
    "text-center text-[0.98rem] font-semibold leading-[1.36] text-[#5d4632] drop-shadow-[0_1px_0_rgba(255,252,230,0.74)]",
  "fortune-caption":
    "text-center text-[2rem] font-bold leading-tight text-[#114f9d] drop-shadow-[0_1px_0_rgba(255,255,255,0.7)]",
  "fortune-hint":
    "text-center text-sm font-semibold leading-5 text-[#2a5e9f]",
  "fortune-stick-vertical":
    "text-[1.22rem] font-bold leading-none text-[#2c2116] drop-shadow-[0_1px_0_rgba(255,244,205,0.62)]",
  "fireworks-hint":
    "rounded-full border border-[#f7d365]/35 bg-[#101723]/78 px-3 py-1 text-center text-[0.78rem] font-bold leading-5 text-[#ffe9a8] shadow-[0_6px_14px_rgba(0,0,0,0.28)]",
  "fireworks-intro":
    "text-center text-[1.45rem] font-bold leading-[1.22] text-[#fff4ca] drop-shadow-[0_2px_5px_rgba(0,0,0,0.38)]",
  "fireworks-note":
    "rounded-[6px] border border-[#fff3c9]/24 bg-[#101723]/62 px-3 py-2 text-center text-[0.9rem] font-semibold leading-[1.46] text-[#e9ddbf] shadow-[0_8px_16px_rgba(0,0,0,0.24)]",
  "fireworks-seal":
    "grid place-items-center text-center text-[1.2rem] font-bold leading-tight text-[#4f261e] drop-shadow-[0_1px_0_rgba(255,249,221,0.78)]",
  "gift-hint":
    "text-center text-[2.25rem] font-bold leading-tight text-[#0b4e9f] drop-shadow-[0_1px_0_rgba(255,255,255,0.72)]",
  hint: "rounded-[5px] bg-[#17120d]/80 px-3 py-2 text-xs leading-5 text-white/[0.84] shadow-sm",
  "light-reveal":
    "text-left text-[1.32rem] font-bold leading-[1.24] text-[#15120d] drop-shadow-[0_1px_0_rgba(255,249,183,0.65)]",
  "light-surface":
    "grid gap-1 text-[1.24rem] font-semibold leading-[1.28] text-[#2a231b]",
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
  "pocket-card-note":
    "px-2 py-1 text-left text-[0.9rem] font-semibold leading-[1.36] text-[#2f251c] drop-shadow-[0_1px_0_rgba(255,255,255,0.5)]",
  "pocket-hint":
    "rounded-full border border-[#6c9dbf]/35 bg-[#fff7d9]/58 px-3 py-1 text-center text-[0.78rem] font-bold leading-5 text-[#2d73a8] shadow-[0_4px_8px_rgba(87,60,24,0.08)]",
  "pocket-label":
    "text-center text-[1.1rem] font-bold leading-tight tracking-[0.12em] text-[#593b2a] drop-shadow-[0_1px_0_rgba(255,255,255,0.62)]",
  "polaroid-back-note":
    "rounded-[5px] bg-[#fffdf4]/82 px-3 py-2 text-left text-[1.22rem] font-semibold leading-[1.64] text-[#2d281f] shadow-sm",
  "polaroid-caption":
    "rounded-[4px] bg-[#fffdf4]/82 px-2 py-1 text-left text-[1.08rem] font-semibold leading-[1.35] text-[#2c241a] shadow-sm",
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
  const useDefaultHandwrittenStyle =
    !node.style?.fontFamily &&
    (node.variant === "accordion-closing-note" ||
      node.variant === "accordion-hint" ||
      node.variant === "accordion-title" ||
      node.variant === "emotion-static-body" ||
      node.variant === "emotion-static-headline" ||
      node.variant === "emotion-static-note" ||
      node.variant === "hint" ||
      node.variant === "fortune-caption" ||
      node.variant === "fortune-hint" ||
      node.variant === "fortune-stick-vertical" ||
      node.variant === "fireworks-hint" ||
      node.variant === "fireworks-intro" ||
      node.variant === "fireworks-note" ||
      node.variant === "fireworks-seal" ||
      node.variant === "gift-hint" ||
      node.variant === "light-reveal" ||
      node.variant === "light-surface" ||
      node.variant === "open-window-door" ||
      node.variant === "open-window-hint" ||
      node.variant === "open-window-inside-note" ||
      node.variant === "open-window-title" ||
      node.variant === "piano-caption" ||
      node.variant === "piano-hint" ||
      node.variant === "piano-song-title" ||
      node.variant === "piano-title" ||
      node.variant === "pocket-card-note" ||
      node.variant === "pocket-hint" ||
      node.variant === "pocket-label" ||
      node.variant === "polaroid-back-note" ||
      node.variant === "polaroid-caption" ||
      node.variant === "polaroid-date" ||
      node.variant === "polaroid-hint" ||
      node.variant === "pull-card-vertical");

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
        className="block w-full"
        style={{
          ...(useDefaultHandwrittenStyle ? handwrittenStyle : undefined),
          ...nodeTextStyle,
        }}
      >
        {node.text}
      </span>
    </div>
  );
}
