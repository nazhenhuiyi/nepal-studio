import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  MechanismCreaseLine,
  MechanismImageMaterialOverlay,
  MechanismPaperPart,
  MechanismPrintGrain,
} from "@/components/mechanisms/materials/mechanism-materials";
import { pocketCardPosition } from "./pocket-layout";
import {
  PocketTicketPerforations,
  pocketCardPaperStyle,
  type PocketMaterialProps,
} from "./PocketPaperParts";

export type PocketCard = {
  accent: string;
  detail: string;
  id: string;
  imageSource: string;
  title: string;
  typeLabel: string;
};

export function PocketMemoryCard({
  card,
  children,
  compact = false,
  hasTicketDetails,
  index,
  paperEdge,
  presetId,
  showDetails = false,
  style,
}: PocketMaterialProps & {
  card: PocketCard;
  children?: ReactNode;
  compact?: boolean;
  index: number;
  showDetails?: boolean;
  style?: CSSProperties;
}) {
  const tabLeft = compact ? 86 + (index % 3) * 42 : 38;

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
        className="absolute top-[4px] h-[38px] w-[78px] rounded-t-[12px] border border-white/35 shadow-[0_4px_8px_rgba(72,47,23,0.14)]"
        style={{
          backgroundColor: card.accent,
          left: tabLeft,
          opacity: compact ? 0.76 : 0.86,
        }}
      />
      <MechanismPaperPart
        className="absolute left-[10px] top-[25px] h-[404px] w-[332px] rounded-[14px] shadow-[0_18px_22px_rgba(70,47,25,0.2)]"
        data-pocket-layer="card-surface"
        edge={paperEdge}
        presetId={presetId}
        style={pocketCardPaperStyle(hasTicketDetails)}
      >
        <PocketTicketPerforations
          enabled={hasTicketDetails}
          edges={["bottom", "left", "right", "top"]}
        />
        <div
          aria-hidden="true"
          className="absolute inset-[6px] rounded-[11px] border border-white/50 bg-[radial-gradient(circle_at_22%_18%,rgba(255,255,255,0.34),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.18),rgba(92,58,25,0.035))]"
          data-pocket-layer="card-paper-plane"
        />
        <div
          aria-hidden="true"
          className="absolute left-[122px] top-[-11px] h-[20px] w-[88px] rotate-[-2deg] rounded-[2px] bg-[#dcc48c]/58 shadow-[0_2px_4px_rgba(100,73,34,0.12)]"
          data-pocket-layer="card-top-tape"
        />
        <div
          className="absolute left-[52px] top-[41px] h-[266px] w-[228px] overflow-hidden rounded-[10px] border border-[rgba(116,83,42,0.18)] bg-[var(--mechanism-paper-base)] shadow-[inset_0_2px_9px_rgba(80,55,28,0.14),0_1px_0_rgba(255,255,255,0.74)]"
          data-pocket-layer="card-image-frame"
        >
          <div
            aria-hidden="true"
            className="absolute inset-0 z-[1] bg-[radial-gradient(circle_at_18%_12%,rgba(255,255,255,0.44),transparent_34%),linear-gradient(180deg,rgba(255,255,255,0.18),rgba(82,52,24,0.035))]"
            data-pocket-layer="card-image-paper"
          />
          {card.imageSource ? (
            <>
              <img
                alt=""
                aria-hidden="true"
                className="absolute inset-0 z-[2] size-full bg-[#fbf5e7] object-contain p-2 opacity-95"
                draggable={false}
                src={card.imageSource}
              />
              <MechanismImageMaterialOverlay
                className="z-[3] opacity-[0.09]"
                presetId={presetId}
                source={card.imageSource}
              />
            </>
          ) : (
            <FallbackCardVisual card={card} compact={compact} />
          )}
          <div className="absolute inset-x-0 bottom-0 z-[4] h-[34px] bg-[linear-gradient(180deg,rgba(246,239,218,0),rgba(246,239,218,0.88))]" />
          {card.typeLabel ? (
            <span
              className="absolute left-[16px] top-[14px] z-[5] rounded-[4px] bg-[#fff7e4]/72 px-1.5 py-0.5 text-[0.62rem] font-bold tracking-[0.18em] drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]"
              style={{ color: card.accent }}
            >
              {card.typeLabel}
            </span>
          ) : null}
          {!compact && card.title ? (
            <span className="absolute bottom-[12px] left-[16px] z-[5] max-w-[176px] truncate text-[0.68rem] font-semibold tracking-[0.08em] text-[#6a573b]/78">
              {card.title}
            </span>
          ) : null}
        </div>
        <div
          aria-hidden="true"
          className="absolute left-[24px] top-[321px] h-[58px] w-[284px] rounded-[7px] border border-[rgba(132,99,56,0.14)] bg-[rgba(255,247,228,0.42)] shadow-[inset_0_1px_0_rgba(255,255,255,0.56),0_5px_10px_rgba(85,59,31,0.06)]"
          data-pocket-layer="card-note-panel"
        />
        <span
          aria-hidden="true"
          className="absolute left-[34px] top-[313px] h-[3px] w-[264px] rounded-full opacity-50"
          data-pocket-layer="card-accent-rule"
          style={{ backgroundColor: card.accent }}
        />
        {showDetails && !compact ? (
          <span
            className="absolute right-[15px] top-[304px] rounded-[6px] border border-white/30 px-2 py-1 text-[0.58rem] font-bold tracking-[0.12em] text-white shadow-[0_4px_8px_rgba(68,45,22,0.16)]"
            data-pocket-layer="card-index-label"
            style={{ backgroundColor: card.accent }}
          >
            {String(index + 1).padStart(2, "0")}
          </span>
        ) : null}
        <MechanismCreaseLine className="left-[24px] right-[24px] top-[318px] opacity-65" />
        {hasTicketDetails ? <MechanismPrintGrain className="opacity-60" /> : null}
      </MechanismPaperPart>
      {!compact ? (
        <span
          aria-hidden="true"
          className="absolute bottom-[31px] right-[45px] h-[10px] w-[54px] rotate-[-2deg] rounded-full opacity-[0.18]"
          style={{ backgroundColor: card.accent }}
        />
      ) : null}
      {children}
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
      className="relative z-[2] size-full bg-[linear-gradient(135deg,rgba(255,253,243,0.74),rgba(226,211,178,0.22))]"
    >
      {card.title || card.typeLabel ? (
        <div
          className={cn(
            "absolute left-[52px] top-[86px] grid h-[62px] w-[124px] rotate-[-5deg] place-items-center rounded-[6px] border border-white/70 bg-[#fffdf4]/78 px-2 text-center text-[0.62rem] font-bold tracking-[0.16em] shadow-[0_6px_10px_rgba(79,53,24,0.11)]",
            compact ? "opacity-75" : ""
          )}
          style={{ color: card.accent }}
        >
          <span className="max-w-[88px] truncate">
            {compact ? card.typeLabel : card.title}
          </span>
        </div>
      ) : null}
      <span
        className="absolute left-[34px] top-[172px] h-[3px] w-[98px] rounded-full opacity-28"
        style={{ backgroundColor: card.accent }}
      />
      <span
        className="absolute right-[32px] top-[44px] h-[24px] w-[24px] rounded-full border opacity-30"
        style={{ borderColor: card.accent }}
      />
    </div>
  );
}
