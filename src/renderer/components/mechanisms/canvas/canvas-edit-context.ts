import { createContext, useContext } from "react";
import type { MechanismEditController } from "../registry/mechanism-renderer-types";

const disabledCanvasEditController: MechanismEditController = {
  canEditCanvas: false,
};

export const CanvasEditContext = createContext<MechanismEditController>(
  disabledCanvasEditController
);

export function useCanvasEditController() {
  return useContext(CanvasEditContext);
}
