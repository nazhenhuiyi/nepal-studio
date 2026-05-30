import { createContext, useContext, type ReactNode } from "react";
import type { Asset } from "@shared/types";

const DecorationAssetContext = createContext<Asset[]>([]);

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

export function useDecorationAssets() {
  return useContext(DecorationAssetContext);
}
