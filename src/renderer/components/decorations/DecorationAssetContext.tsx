import type { ReactNode } from "react";
import type { Asset } from "@shared/types";
import { DecorationAssetContext } from "./decoration-asset-context";

export function DecorationAssetProvider({
  assets,
  children,
}: {
  assets: Asset[];
  children: ReactNode;
}) {
  return (
    <DecorationAssetContext.Provider value={assets}>
      {children}
    </DecorationAssetContext.Provider>
  );
}
