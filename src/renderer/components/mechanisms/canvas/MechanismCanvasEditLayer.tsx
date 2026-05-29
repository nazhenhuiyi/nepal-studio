import type { Page } from "@shared/types";
import type { MechanismEditController } from "../registry/mechanism-renderer-types";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import type { PageTextLayerNode } from "./PageTextLayer";

type MechanismCanvasEditLayerProps = {
  editController?: MechanismEditController;
  page: Page;
  showEmptyTextHandles?: boolean;
  textNodes: PageTextLayerNode[];
};

export function MechanismCanvasEditLayer({
  editController,
  page,
  showEmptyTextHandles,
  textNodes,
}: MechanismCanvasEditLayerProps) {
  if (
    !editController?.canEditCanvas ||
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
      onDeleteDoodle={editController.onDeleteDoodle}
      onDraftPageChange={editController.onDraftPageChange}
      onEditDecoration={editController.onEditDecoration}
      onEditDoodle={editController.onEditDoodle}
      onEditText={editController.onEditText}
      onSelectNode={editController.onSelectCanvasNode}
    />
  );
}
