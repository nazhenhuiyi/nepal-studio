import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { interpolate } from "@/lib/math";
import type { MechanismMaterialPresetId } from "@shared/types";
import styles from "./MechanismMaterial.module.css";

type MaskStyle = CSSProperties & {
  WebkitMaskImage?: string;
  WebkitMaskRepeat?: string;
  WebkitMaskSize?: string;
  maskImage?: string;
  maskRepeat?: string;
  maskSize?: string;
};

type ShadowState = {
  blur: number;
  opacity: number;
  scaleX?: number;
  y: number;
};

export type MechanismPaperEdge = "deckled" | "soft" | "ticket";

export type MechanismMaterialPreset = {
  edge: MechanismPaperEdge;
  id: MechanismMaterialPresetId;
  label: string;
  swatch: string;
};

export const mechanismMaterialPresets: MechanismMaterialPreset[] = [
  { edge: "soft", id: "warm-paper", label: "暖纸", swatch: "#f0dfbf" },
  { edge: "deckled", id: "soft-fiber", label: "柔纤纸", swatch: "#f3ebd9" },
  { edge: "ticket", id: "printed-ticket", label: "票根纸", swatch: "#e7d1a3" },
];

const materialClassByPresetId: Record<MechanismMaterialPresetId, string> = {
  "printed-ticket": styles.printedTicket,
  "soft-fiber": styles.softFiber,
  "warm-paper": styles.warmPaper,
};

export function resolveMechanismMaterialPresetId(
  variantId?: string
): MechanismMaterialPresetId {
  if (variantId === "soft-fiber" || variantId === "printed-ticket") {
    return variantId;
  }

  return "warm-paper";
}

export function getMechanismMaterialPreset(presetId: MechanismMaterialPresetId) {
  return (
    mechanismMaterialPresets.find((preset) => preset.id === presetId) ??
    mechanismMaterialPresets[0]
  );
}

export function mechanismMaterialClassName(presetId: MechanismMaterialPresetId) {
  return cn(styles.materialScope, materialClassByPresetId[presetId]);
}

export function MechanismStageMaterial({
  className,
  presetId,
}: {
  className?: string;
  presetId: MechanismMaterialPresetId;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0",
        mechanismMaterialClassName(presetId),
        styles.stageLayer,
        className
      )}
      data-mechanism-material-layer="stage"
    />
  );
}

export function MechanismPaperPart({
  children,
  className,
  edge = "soft",
  presetId,
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  edge?: MechanismPaperEdge;
  presetId: MechanismMaterialPresetId;
}) {
  return (
    <div
      {...props}
      className={cn(
        mechanismMaterialClassName(presetId),
        styles.paperPart,
        edge === "deckled" ? styles.edgeDeckled : null,
        edge === "ticket" ? styles.edgeTicket : null,
        className
      )}
      data-mechanism-material-edge={edge}
    >
      <div className={styles.paperPartContent}>{children}</div>
    </div>
  );
}

export function MechanismImageMaterialOverlay({
  className,
  presetId,
  source,
  style,
}: {
  className?: string;
  presetId: MechanismMaterialPresetId;
  source: string;
  style?: CSSProperties;
}) {
  const escapedSource = source.replaceAll("\\", "\\\\").replaceAll('"', '\\"');
  const maskUrl = `url("${escapedSource}")`;
  const maskStyle: MaskStyle = {
    ...style,
    WebkitMaskImage: maskUrl,
    WebkitMaskRepeat: "no-repeat",
    WebkitMaskSize: "100% 100%",
    maskImage: maskUrl,
    maskRepeat: "no-repeat",
    maskSize: "100% 100%",
  };

  return (
    <div
      aria-hidden="true"
      className={cn(
        mechanismMaterialClassName(presetId),
        styles.imageMaterialOverlay,
        className
      )}
      data-mechanism-material-layer="image-overlay"
      style={maskStyle}
    />
  );
}

export function mechanismContactShadowVars(
  progress: number,
  closed: ShadowState,
  open: ShadowState
): CSSProperties {
  const boundedProgress = Math.max(0, Math.min(1, progress));

  return {
    "--mechanism-contact-blur": `${interpolate(
      closed.blur,
      open.blur,
      boundedProgress
    )}px`,
    "--mechanism-contact-opacity": String(
      interpolate(closed.opacity, open.opacity, boundedProgress)
    ),
    "--mechanism-contact-scale-x": String(
      interpolate(closed.scaleX ?? 1, open.scaleX ?? 1, boundedProgress)
    ),
    "--mechanism-contact-y": `${interpolate(
      closed.y,
      open.y,
      boundedProgress
    )}px`,
  } as CSSProperties;
}

export function MechanismCreaseLine({
  className,
  orientation = "horizontal",
  style,
}: {
  className?: string;
  orientation?: "horizontal" | "vertical";
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        styles.creaseLine,
        orientation === "vertical" ? styles.creaseVertical : null,
        className
      )}
      data-mechanism-material-layer="crease"
      style={style}
    />
  );
}

export function MechanismPrintGrain({
  className,
}: {
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(styles.printGrain, className)}
      data-mechanism-material-layer="print-grain"
    />
  );
}

export function MechanismTicketPerforation({
  className,
  edge,
}: {
  className?: string;
  edge: "bottom" | "left" | "right" | "top";
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        styles.ticketPerforation,
        edge === "bottom" ? styles.ticketPerforationBottom : null,
        edge === "left" ? styles.ticketPerforationLeft : null,
        edge === "right" ? styles.ticketPerforationRight : null,
        edge === "top" ? styles.ticketPerforationTop : null,
        className
      )}
      data-mechanism-material-layer="ticket-perforation"
      data-mechanism-material-perforation-edge={edge}
    />
  );
}

export const mechanismContactShadowClassName = styles.contactShadow;
