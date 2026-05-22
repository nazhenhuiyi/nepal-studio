import type { ReactNode } from "react";
import { DecorationEditContext, type DecorationEditContextValue } from "./decoration-edit";

export function DecorationEditProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: DecorationEditContextValue;
}) {
  return (
    <DecorationEditContext.Provider value={value}>
      {children}
    </DecorationEditContext.Provider>
  );
}
