import {
  createContext,
  useContext,
} from "react";
import type { Page, PageDecorationAnchor } from "@shared/types";
import type { CanvasNodeRef } from "@/components/mechanisms/canvas/canvas-node-placement";

export type ActiveTapeTool = {
  anchor: PageDecorationAnchor;
  height: number;
  maskId: string;
  title: string;
  decorationAssetId: string;
};

export type DecorationEditContextValue = {
  activeTapeTool?: ActiveTapeTool | null;
  enabled: boolean;
  onCommitPageChange?: (page: Page) => void;
  onDeleteDecoration?: (decorationId: string) => void;
  onDraftPageChange?: (page: Page) => void;
  onEditDecoration?: (decorationId: string) => void;
  onSelectNode?: (node: CanvasNodeRef | null) => void;
  onTapeToolCommit?: (decorationId: string) => void;
  page: Page | null;
};

export const DecorationEditContext = createContext<DecorationEditContextValue>({
  enabled: false,
  page: null,
});

export function useDecorationEditContext() {
  return useContext(DecorationEditContext);
}
