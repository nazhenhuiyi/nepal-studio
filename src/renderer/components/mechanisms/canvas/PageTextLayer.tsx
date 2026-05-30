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
  | "calendar-date"
  | "calendar-hint"
  | "calendar-reveal"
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
  | "mailbox-hint"
  | "mailbox-label"
  | "mailbox-letter-body"
  | "mailbox-letter-signature"
  | "mailbox-letter-title"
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
    "px-1 pt-3 text-center text-[1.14rem] font-bold leading-none text-[#642d24] drop-shadow-[0_1px_0_rgba(255,244,205,0.72)]",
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
  "calendar-date":
    "grid place-items-center text-center text-[4.5rem] font-bold leading-none text-[#b8463e] drop-shadow-[0_2px_0_rgba(255,247,222,0.78)]",
  "calendar-hint":
    "rounded-full border border-[#b84a42]/22 bg-[#fff7dc]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#9d3b32] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "calendar-reveal":
    "px-5 py-3 text-center text-[1.32rem] font-bold leading-[1.42] text-[#4b3024] drop-shadow-[0_1px_0_rgba(255,250,224,0.78)]",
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
  "mailbox-hint":
    "rounded-full border border-[#b74b40]/25 bg-[#fff7dc]/72 px-3 py-1 text-center text-[0.82rem] font-bold leading-5 text-[#9d3b32] shadow-[0_5px_10px_rgba(87,60,24,0.08)]",
  "mailbox-label":
    "grid place-items-center rounded-[5px] border border-[#8f5e2c]/20 bg-[#f8dfaa]/70 px-2 py-1 text-center text-[0.86rem] font-bold leading-tight text-[#5a3426] shadow-sm",
  "mailbox-letter-body":
    "px-5 py-2 text-left text-[1.1rem] font-semibold leading-[1.45] text-[#3d2a1f] drop-shadow-[0_1px_0_rgba(255,250,224,0.72)]",
  "mailbox-letter-signature":
    "px-3 py-1 text-right text-[1.02rem] font-bold leading-tight text-[#875142] drop-shadow-[0_1px_0_rgba(255,250,224,0.72)]",
  "mailbox-letter-title":
    "grid place-items-center text-center text-[1.5rem] font-bold leading-tight text-[#5c2f28] drop-shadow-[0_1px_0_rgba(255,250,224,0.74)]",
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
      <span className="block w-full" style={nodeTextStyle}>
        {node.text}
      </span>
    </div>
  );
}
