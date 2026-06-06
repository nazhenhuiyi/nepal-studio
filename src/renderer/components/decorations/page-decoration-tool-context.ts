import {
  createContext,
  useContext,
} from "react";
import type { ActiveTapeTool } from "./decoration-edit";

export type PageDecorationToolContextValue = {
  activeTapeTool: ActiveTapeTool | null;
  startTapeTool: (tool: ActiveTapeTool) => void;
  stopTapeTool: () => void;
};

const emptyDecorationToolContext: PageDecorationToolContextValue = {
  activeTapeTool: null,
  startTapeTool: () => {},
  stopTapeTool: () => {},
};

export const PageDecorationToolContext =
  createContext<PageDecorationToolContextValue>(emptyDecorationToolContext);

export function usePageDecorationTool() {
  return useContext(PageDecorationToolContext);
}
