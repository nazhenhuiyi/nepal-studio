import type { ActiveTapeTool } from "@/components/decorations/decoration-edit";
import type {
  Asset,
  Page,
  PageTextBinding,
  PageTextAnchor,
} from "@shared/types";
import type { CanvasNodeRef } from "@/components/mechanisms/canvas/canvas-node-placement";

export type PageCanvasMode = "preview" | "edit";
export type MechanismInteractionState = "activated" | "default";

export type MechanismRenderProps = {
  assets: Asset[];
  canvasMode: PageCanvasMode;
  interactionState?: MechanismInteractionState;
  onCoverOpen?: () => void;
  page: Page;
};

export type MechanismEditController = {
  activeTapeTool?: ActiveTapeTool | null;
  canEditCanvas: boolean;
  onCommitPageChange?: (page: Page) => void;
  onDeleteDecoration?: (decorationId: string) => void;
  onDraftPageChange?: (page: Page) => void;
  onEditDecoration?: (decorationId: string) => void;
  onEditSlot?: (slotId: string) => void;
  onEditText?: (binding: PageTextBinding, anchor?: PageTextAnchor) => void;
  onSelectCanvasNode?: (node: CanvasNodeRef | null) => void;
  onTapeToolCommit?: (decorationId: string) => void;
  selectedCanvasNode?: CanvasNodeRef | null;
};

export type MechanismRendererProps = MechanismRenderProps;
