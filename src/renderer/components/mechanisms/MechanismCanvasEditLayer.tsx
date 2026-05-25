import type { Page, PageDoodle } from "@shared/types";
import type { MechanismEditController } from "./mechanism-renderer-types";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import type { PageTextLayerNode } from "./PageTextLayer";

type MechanismCanvasEditLayerProps = {
  doodles?: PageDoodle[];
  editController?: MechanismEditController;
  page: Page;
  showEmptyTextHandles?: boolean;
  textNodes: PageTextLayerNode[];
};

export function MechanismCanvasEditLayer({
  doodles,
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

  const effectiveDoodles = doodles ?? page.doodles;

  return (
    <PageCanvasEditLayer
      doodles={effectiveDoodles}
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
