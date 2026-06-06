import { motion } from "motion/react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  MechanismCreaseLine,
  MechanismPaperPart,
  MechanismPrintGrain,
  MechanismTicketPerforation,
  mechanismContactShadowClassName,
  mechanismContactShadowVars,
  type MechanismPaperEdge,
} from "@/components/mechanisms/materials/mechanism-materials";
import type { MechanismMaterialPresetId } from "@shared/types";
import { pocketFrontPlacement } from "./pocket-layout";

export type PocketMaterialProps = {
  hasTicketDetails: boolean;
  paperEdge: MechanismPaperEdge;
  presetId: MechanismMaterialPresetId;
};

export function PocketBackPanel({
  hasTicketDetails,
  paperEdge,
  presetId,
}: PocketMaterialProps) {
  return (
    <MechanismPaperPart
      aria-hidden="true"
      className="pointer-events-none absolute left-[76px] top-[452px] z-[28] h-[198px] w-[568px] rotate-[-0.6deg] rounded-t-[22px] rounded-b-[10px] opacity-[0.58] shadow-[0_7px_12px_rgba(77,47,22,0.07)]"
      data-pocket-layer="pocket-back-panel"
      edge={paperEdge}
      presetId={presetId}
      style={pocketBackPaperStyle(hasTicketDetails)}
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-[54px] top-[54px] h-[38px] rounded-[50%] bg-[radial-gradient(ellipse_at_center,rgba(91,60,30,0.06)_0%,rgba(91,60,30,0.024)_58%,rgba(91,60,30,0)_80%)]"
        data-pocket-layer="pocket-cavity-shadow"
      />
      <MechanismCreaseLine className="left-[82px] right-[82px] top-[88px] opacity-10" />
      {hasTicketDetails ? <MechanismPrintGrain className="opacity-40" /> : null}
    </MechanismPaperPart>
  );
}

export function PocketFront({
  children,
  hasTicketDetails,
  isActive,
  paperEdge,
  presetId,
}: PocketMaterialProps & {
  children: ReactNode;
  isActive: boolean;
}) {
  return (
    <motion.div
      animate={{
        scaleY: isActive ? 1.012 : 1,
        y: isActive ? 3 : 0,
      }}
      aria-hidden="true"
      className="pointer-events-none absolute z-50 origin-top select-none"
      data-pocket-layer="pocket-front"
      initial={false}
      style={pocketFrontPlacement}
      transition={{ type: "spring", stiffness: 360, damping: 30 }}
    >
      <div
        aria-hidden="true"
        className={cn(
          "left-[28px] top-[364px] h-[58px] w-[568px]",
          mechanismContactShadowClassName
        )}
        data-pocket-layer="pocket-front-shadow"
        style={mechanismContactShadowVars(
          isActive ? 1 : 0,
          { blur: 18, opacity: 0.16, scaleX: 1, y: 0 },
          { blur: 24, opacity: 0.22, scaleX: 1.04, y: 5 }
        )}
      />
      <MechanismPaperPart
        className="absolute left-0 top-[58px] h-[408px] w-full rounded-[28px] shadow-[0_18px_22px_rgba(77,47,22,0.14)]"
        data-pocket-layer="pocket-surface"
        edge={paperEdge}
        presetId={presetId}
        style={pocketFrontSurfaceStyle(hasTicketDetails)}
      >
        <PocketTicketPerforations
          enabled={hasTicketDetails}
          edges={["bottom", "left", "right"]}
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-[34px] top-[104px] bottom-[42px] rounded-b-[22px] rounded-t-[18px] bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(83,52,23,0.034))] shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]"
          data-pocket-layer="pocket-paper-wash"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-[74px] top-[150px] h-px bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.24),transparent)] opacity-28"
          data-pocket-layer="pocket-front-pressed-line"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-[52px] left-[28px] top-[94px] w-[2px] bg-[repeating-linear-gradient(180deg,rgba(78,52,25,0.18)_0_5px,transparent_5px_11px)] opacity-46"
          data-pocket-layer="pocket-stitched-seam"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-[52px] right-[28px] top-[94px] w-[2px] bg-[repeating-linear-gradient(180deg,rgba(78,52,25,0.16)_0_5px,transparent_5px_11px)] opacity-38"
          data-pocket-layer="pocket-stitched-seam"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-[68px] left-[50px] top-[112px] w-px bg-[linear-gradient(180deg,transparent,rgba(78,52,25,0.1),transparent)]"
          data-pocket-layer="pocket-side-press"
        />
        <span
          aria-hidden="true"
          className="absolute bottom-[68px] right-[50px] top-[112px] w-px bg-[linear-gradient(180deg,transparent,rgba(255,255,255,0.32),transparent)]"
          data-pocket-layer="pocket-side-press"
        />
        <svg
          aria-hidden="true"
          className="absolute inset-x-[42px] bottom-[58px] h-[34px] opacity-[0.28] mix-blend-multiply"
          data-pocket-layer="pocket-bottom-sag"
          focusable="false"
          viewBox="0 0 540 38"
        >
          <path
            d="M18 18 C154 32 386 32 522 18"
            fill="none"
            stroke="rgb(var(--mechanism-shadow-rgb, 58 39 18) / 0.15)"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </svg>
        <MechanismCreaseLine className="bottom-[90px] left-[60px] right-[60px] opacity-34" />
        {hasTicketDetails ? <MechanismPrintGrain className="opacity-60" /> : null}
      </MechanismPaperPart>
      <PocketMouthCutEdge />
      {children}
    </motion.div>
  );
}

function PocketMouthCutEdge() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-[58px] z-[8] h-[96px] w-full overflow-visible"
      data-pocket-layer="pocket-mouth-cut-edge"
      focusable="false"
      viewBox="0 0 624 96"
    >
      <path
        d="M0 40 C122 57 286 61 420 55 C512 51 580 43 624 40"
        fill="none"
        stroke="rgb(var(--mechanism-shadow-rgb, 58 39 18) / 0.12)"
        strokeLinecap="round"
        strokeWidth="1.4"
        data-pocket-layer="pocket-mouth-rim"
      />
      <path
        d="M22 46 C144 61 286 65 420 59 C508 56 570 49 602 46"
        fill="none"
        stroke="rgba(255,255,255,0.24)"
        strokeLinecap="round"
        strokeWidth="0.9"
        data-pocket-layer="pocket-mouth-highlight"
      />
    </svg>
  );
}

export function PocketDeskDecorations() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[5]"
      data-pocket-layer="desk-decorations"
    >
      <div className="absolute left-[82px] top-[86px] h-[58px] w-[180px] rotate-[-5deg] rounded-[5px] border border-[rgba(145,111,65,0.14)] bg-[rgba(255,249,232,0.22)] shadow-[0_5px_12px_rgba(96,66,33,0.05)]" />
      <div className="absolute right-[82px] top-[142px] h-[42px] w-[154px] rotate-[4deg] rounded-[5px] border border-[rgba(96,122,82,0.12)] bg-[rgba(238,244,221,0.18)] shadow-[0_5px_12px_rgba(73,88,43,0.05)]" />
      <div className="absolute left-[330px] top-[248px] h-[18px] w-[88px] rotate-[-3deg] rounded-[3px] bg-[rgba(227,201,149,0.34)] shadow-[0_4px_8px_rgba(100,74,37,0.08)]" />
      <div className="absolute left-[486px] top-[214px] h-[38px] w-[78px] rotate-[9deg] rounded-[5px] border border-[rgba(217,162,90,0.16)] bg-[rgba(255,242,194,0.18)] shadow-[0_5px_10px_rgba(102,73,31,0.05)]" />
      <div className="absolute left-[286px] top-[144px] h-[30px] w-[30px] rotate-[11deg] rounded-full border border-[rgba(98,123,130,0.14)] bg-[rgba(228,242,245,0.18)] shadow-[0_4px_8px_rgba(66,89,93,0.05)]" />
    </div>
  );
}

export function PocketTicketPerforations({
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

export function pocketCardPaperStyle(
  hasTicketDetails: boolean
): CSSProperties & Record<`--${string}`, string> {
  return {
    "--mechanism-fiber-opacity": hasTicketDetails ? "0.28" : "0.2",
    "--mechanism-grain-opacity": hasTicketDetails ? "0.14" : "0.09",
    "--mechanism-image-texture-opacity": hasTicketDetails ? "0.13" : "0.08",
  };
}

function pocketFrontSurfaceStyle(
  hasTicketDetails: boolean
): CSSProperties & Record<`--${string}`, string> {
  return {
    "--mechanism-fiber-opacity": hasTicketDetails ? "0.3" : "0.22",
    "--mechanism-grain-opacity": hasTicketDetails ? "0.15" : "0.1",
    "--mechanism-image-texture-opacity": "0.06",
    clipPath:
      "path('M 0 40 C 122 57 286 61 420 55 C 512 51 580 43 624 40 L 624 408 L 0 408 Z')",
  };
}

function pocketBackPaperStyle(
  hasTicketDetails: boolean
): CSSProperties & Record<`--${string}`, string> {
  return {
    "--mechanism-fiber-opacity": hasTicketDetails ? "0.2" : "0.15",
    "--mechanism-grain-opacity": hasTicketDetails ? "0.09" : "0.06",
    "--mechanism-image-texture-opacity": "0.04",
  };
}
