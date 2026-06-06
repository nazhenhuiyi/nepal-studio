import { useMemo, type ReactNode } from "react";
import { DecorationAnchorHighlightContext } from "@/components/decorations/decoration-anchor-highlight";
import { DecorationAssetContext } from "@/components/decorations/decoration-asset-context";
import {
  DecorationEditContext,
  type DecorationEditContextValue,
} from "@/components/decorations/decoration-edit";
import type { PageDecorationAnchor } from "@shared/types";
import type { MechanismEditController } from "../registry/mechanism-renderer-types";
import type { MechanismCanvasContextValue } from "./mechanism-canvas-context";
import { MechanismCanvasContext } from "./mechanism-canvas-context";
import { CanvasEditContext } from "./canvas-edit-context";

type MechanismCanvasScopeProps = MechanismCanvasContextValue & {
  canvasEditController: MechanismEditController;
  children: ReactNode;
  highlightDecorationAnchor?: PageDecorationAnchor | null;
};

export function MechanismCanvasScope({
  assets,
  canvasEditController,
  canvasOuterClassName,
  children,
  highlightDecorationAnchor = null,
  page,
  paperPreset,
}: MechanismCanvasScopeProps) {
  const canvasContextValue = useMemo(
    () => ({
      assets,
      canvasOuterClassName,
      page,
      paperPreset,
    }),
    [assets, canvasOuterClassName, page, paperPreset]
  );
  const decorationEditContextValue = useMemo(
    () => decorationEditValueFromCanvasEdit(canvasEditController, page),
    [canvasEditController, page]
  );

  return (
    <MechanismCanvasContext.Provider value={canvasContextValue}>
      <DecorationAssetContext.Provider value={assets}>
        <DecorationAnchorHighlightContext.Provider
          value={highlightDecorationAnchor}
        >
          <CanvasEditContext.Provider value={canvasEditController}>
            <DecorationEditContext.Provider value={decorationEditContextValue}>
              {children}
            </DecorationEditContext.Provider>
          </CanvasEditContext.Provider>
        </DecorationAnchorHighlightContext.Provider>
      </DecorationAssetContext.Provider>
    </MechanismCanvasContext.Provider>
  );
}

function decorationEditValueFromCanvasEdit(
  editController: MechanismEditController,
  page: MechanismCanvasContextValue["page"]
): DecorationEditContextValue {
  return {
    activeTapeTool: editController.activeTapeTool,
    enabled: editController.canEditCanvas,
    onCommitPageChange: editController.onCommitPageChange,
    onDeleteDecoration: editController.onDeleteDecoration,
    onDraftPageChange: editController.onDraftPageChange,
    onEditDecoration: editController.onEditDecoration,
    onSelectNode: editController.onSelectCanvasNode,
    onTapeToolCommit: editController.onTapeToolCommit,
    page,
  };
}
