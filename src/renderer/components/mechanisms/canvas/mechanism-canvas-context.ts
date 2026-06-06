import { createContext, useContext } from "react";
import type { Asset, Page } from "@shared/types";
import type { CanvasPaperPreset } from "./canvas-paper";

export type MechanismCanvasContextValue = {
  assets: Asset[];
  canvasOuterClassName?: string;
  page: Page;
  paperPreset?: CanvasPaperPreset;
};

export const MechanismCanvasContext =
  createContext<MechanismCanvasContextValue | null>(null);

export function useMechanismCanvasContext() {
  const context = useContext(MechanismCanvasContext);

  if (!context) {
    throw new Error(
      "Mechanism canvas context is required for mechanism canvas rendering."
    );
  }

  return context;
}
