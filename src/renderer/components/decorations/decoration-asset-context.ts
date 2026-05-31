import { createContext, useContext } from "react";
import type { Asset } from "@shared/types";

export const DecorationAssetContext = createContext<Asset[]>([]);

export function useDecorationAssets() {
  return useContext(DecorationAssetContext);
}
