import type { ReactNode } from "react";
import type { PageDecorationAnchor } from "@shared/types";
import { DecorationAnchorHighlightContext } from "./decoration-anchor-highlight";

export function DecorationAnchorHighlightProvider({
  anchor,
  children,
}: {
  anchor: PageDecorationAnchor | null;
  children: ReactNode;
}) {
  return (
    <DecorationAnchorHighlightContext.Provider value={anchor}>
      {children}
    </DecorationAnchorHighlightContext.Provider>
  );
}
