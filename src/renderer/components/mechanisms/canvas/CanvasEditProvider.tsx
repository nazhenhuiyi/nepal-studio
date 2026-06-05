import type { ReactNode } from "react";
import type { MechanismEditController } from "../registry/mechanism-renderer-types";
import { CanvasEditContext } from "./canvas-edit-context";

export function CanvasEditProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: MechanismEditController;
}) {
  return (
    <CanvasEditContext.Provider value={value}>
      {children}
    </CanvasEditContext.Provider>
  );
}
