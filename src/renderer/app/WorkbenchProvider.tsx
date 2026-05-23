import type { ReactNode } from "react";
import {
  WorkbenchContext,
  type WorkbenchContextValue,
} from "./WorkbenchContext";

export function WorkbenchProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: WorkbenchContextValue;
}) {
  return (
    <WorkbenchContext.Provider value={value}>
      {children}
    </WorkbenchContext.Provider>
  );
}
