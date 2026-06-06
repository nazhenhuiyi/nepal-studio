import { useEffect, useMemo, useState, type ComponentType } from "react";
import type { ActiveTapeTool } from "@/components/decorations/decoration-edit";
import { usePageDecorationTool } from "@/components/decorations/page-decoration-tool-context";
import type {
  Asset,
  MechanismTemplateId,
  Page,
  PageDecorationAnchor,
  PageTextBinding,
  PageTextAnchor,
} from "@shared/types";
import { resolveProjectAssetSources } from "@/lib/project-asset-source";
import type { CanvasPaperPreset } from "@/components/mechanisms/canvas/canvas-paper";
import type { CanvasNodeRef } from "@/components/mechanisms/canvas/canvas-node-placement";
import { MechanismCanvasScope } from "@/components/mechanisms/canvas/MechanismCanvasScope";
import { AccordionMechanism } from "@/components/mechanisms/renderers/accordion";
import { CoverMechanism } from "@/components/mechanisms/renderers/cover";
import { EmotionStaticMechanism } from "@/components/mechanisms/renderers/emotion-static";
import { OpenWindowMechanism } from "@/components/mechanisms/renderers/open-window";
import { PocketMechanism } from "@/components/mechanisms/renderers/pocket";
import { PolaroidMechanism } from "@/components/mechanisms/renderers/polaroid";
import { PullTabMechanism } from "@/components/mechanisms/renderers/pull-tab";
import { emotionStaticTemplateIds } from "@shared/mechanisms/emotion-static/template";
import type {
  MechanismInteractionState,
  MechanismEditController,
  MechanismRendererProps,
  PageCanvasMode,
} from "@/components/mechanisms/registry/mechanism-renderer-types";

export type {
  MechanismInteractionState,
  MechanismRendererProps,
  PageCanvasMode,
} from "@/components/mechanisms/registry/mechanism-renderer-types";

const mechanismRenderers = {
  accordion: AccordionMechanism,
  cover: CoverMechanism,
  [emotionStaticTemplateIds.letter]: EmotionStaticMechanism,
  [emotionStaticTemplateIds.materialNote]: EmotionStaticMechanism,
  [emotionStaticTemplateIds.quote]: EmotionStaticMechanism,
  "open-window": OpenWindowMechanism,
  pocket: PocketMechanism,
  polaroid: PolaroidMechanism,
  "pull-tab": PullTabMechanism,
} satisfies Record<MechanismTemplateId, ComponentType<MechanismRendererProps>>;

type MechanismPreviewProps = {
  activeTapeTool?: ActiveTapeTool | null;
  assets: Asset[];
  canvasMode?: PageCanvasMode;
  canvasOuterClassName?: string;
  highlightDecorationAnchor?: PageDecorationAnchor | null;
  interactionState?: MechanismInteractionState;
  onCoverOpen?: () => void;
  onEditDecoration?: (decorationId: string) => void;
  onEditSlot?: (slotId: string) => void;
  onEditText?: (binding: PageTextBinding, anchor?: PageTextAnchor) => void;
  onPageChange?: (page: Page) => void;
  onDeleteDecoration?: (decorationId: string) => void;
  onSelectCanvasNode?: (node: CanvasNodeRef | null) => void;
  onTapeToolCommit?: (decorationId: string) => void;
  page: Page;
  paperPreset?: CanvasPaperPreset;
  projectRootPath?: string;
  selectedCanvasNode?: CanvasNodeRef | null;
};

export function MechanismPreview({
  activeTapeTool = null,
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  highlightDecorationAnchor = null,
  interactionState = "default",
  onCoverOpen,
  onEditDecoration,
  onEditSlot,
  onEditText,
  onPageChange,
  onDeleteDecoration,
  onSelectCanvasNode,
  onTapeToolCommit,
  page,
  paperPreset,
  projectRootPath,
  selectedCanvasNode = null,
}: MechanismPreviewProps) {
  const [draftPage, setDraftPage] = useState<Page | null>(null);
  const effectivePage = draftPage ?? page;
  const decorationTool = usePageDecorationTool();
  const resolvedActiveTapeTool =
    activeTapeTool ?? decorationTool.activeTapeTool;
  const resolvedAssets = useMemo(
    () => resolveProjectAssetSources(assets, projectRootPath),
    [assets, projectRootPath]
  );
  const Renderer = mechanismRenderers[effectivePage.mechanism.templateId];
  const editController = useMemo<MechanismEditController>(
    () => ({
      activeTapeTool: resolvedActiveTapeTool,
      canEditCanvas: canvasMode === "edit" && Boolean(onPageChange),
      onCommitPageChange: onPageChange,
      onDeleteDecoration,
      onDraftPageChange: setDraftPage,
      onEditDecoration,
      onEditSlot,
      onEditText,
      onSelectCanvasNode,
      onTapeToolCommit,
      selectedCanvasNode,
    }),
    [
      canvasMode,
      onDeleteDecoration,
      onEditDecoration,
      onEditSlot,
      onEditText,
      onPageChange,
      onSelectCanvasNode,
      onTapeToolCommit,
      resolvedActiveTapeTool,
      selectedCanvasNode,
    ]
  );

  useEffect(() => {
    setDraftPage(null);
  }, [page.id, page.layout, page.updatedAt]);

  return (
    <MechanismCanvasScope
      assets={resolvedAssets}
      canvasEditController={editController}
      canvasOuterClassName={canvasOuterClassName}
      highlightDecorationAnchor={highlightDecorationAnchor}
      page={effectivePage}
      paperPreset={paperPreset}
    >
      <Renderer
        assets={resolvedAssets}
        canvasMode={canvasMode}
        interactionState={interactionState}
        onCoverOpen={onCoverOpen}
        page={effectivePage}
      />
    </MechanismCanvasScope>
  );
}
