import {
  createContext,
  useContext,
} from "react";
import type { PageDecorationAnchor } from "@shared/types";

export const DecorationAnchorHighlightContext =
  createContext<PageDecorationAnchor | null>(null);

export function useDecorationAnchorHighlight() {
  return useContext(DecorationAnchorHighlightContext);
}
