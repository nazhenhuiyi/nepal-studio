import type { Page } from "@shared/types";
import { useCanvasEditController } from "./canvas-edit-context";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import type { PageTextLayerNode } from "./PageTextLayer";

type MechanismCanvasEditLayerProps = {
  page: Page;
  showEmptyTextHandles?: boolean;
  textNodes: PageTextLayerNode[];
};

export function MechanismCanvasEditLayer({
  page,
  showEmptyTextHandles,
  textNodes,
}: MechanismCanvasEditLayerProps) {
  const editController = useCanvasEditController();

  if (
    !editController.canEditCanvas ||
    !editController.onCommitPageChange ||
    !editController.onDraftPageChange
  ) {
    return null;
  }

  return (
    <PageCanvasEditLayer
      page={page}
      showEmptyTextHandles={showEmptyTextHandles}
      textNodes={textNodes}
      onCommitPageChange={editController.onCommitPageChange}
      onDeleteDecoration={editController.onDeleteDecoration}
      onDraftPageChange={editController.onDraftPageChange}
      onEditDecoration={editController.onEditDecoration}
      onEditText={editController.onEditText}
      onSelectNode={editController.onSelectCanvasNode}
    />
  );
}
