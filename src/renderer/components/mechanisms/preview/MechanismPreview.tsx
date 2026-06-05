import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DecorationAnchorHighlightProvider } from "@/components/decorations/DecorationAnchorHighlightProvider";
import { DecorationAssetProvider } from "@/components/decorations/DecorationAssetContext";
import { DecorationEditProvider } from "@/components/decorations/DecorationEditProvider";
import type {
  ActiveTapeTool,
  DecorationEditContextValue,
} from "@/components/decorations/decoration-edit";
import { collectPageAssetRefs } from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Asset,
  Page,
  PageDecorationAnchor,
  PageTextBinding,
  PageTextAnchor,
} from "@shared/types";
import { PageSurfaceTextLayer } from "../canvas/PageSurfaceTextLayer";
import type { PageTextLayerNode } from "../canvas/PageTextLayer";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import type { CanvasPaperPreset } from "../canvas/canvas-paper";
import { fieldText, findAsset } from "../data/mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
  type CanvasNodeRef,
} from "../canvas/page-layout";
import { CanvasEditProvider } from "../canvas/CanvasEditProvider";
import {
  getMechanismPreviewCapability,
  getMechanismRenderer,
} from "../registry/mechanism-renderer-registry";
import { resolveProjectAssetSources } from "@/lib/project-asset-source";
import type {
  MechanismInteractionState,
  MechanismEditController,
  MechanismRendererProps,
  PageCanvasMode,
} from "../registry/mechanism-renderer-types";

export type {
  MechanismInteractionState,
  MechanismRendererProps,
  PageCanvasMode,
} from "../registry/mechanism-renderer-types";

type MechanismPreviewProps = {
  activeTapeTool?: ActiveTapeTool | null;
  assets: Asset[];
  canvasMode?: PageCanvasMode;
  canvasOuterClassName?: string;
  highlightDecorationAnchor?: PageDecorationAnchor | null;
  interactionState?: MechanismInteractionState;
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
  const resolvedAssets = useMemo(
    () => resolveProjectAssetSources(assets, projectRootPath),
    [assets, projectRootPath]
  );
  const Renderer = getMechanismRenderer(page.mechanism.templateId);
  const editController = useMemo<MechanismEditController>(
    () => ({
      activeTapeTool,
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
      activeTapeTool,
      canvasMode,
      onDeleteDecoration,
      onEditDecoration,
      onEditSlot,
      onEditText,
      onPageChange,
      onSelectCanvasNode,
      onTapeToolCommit,
      selectedCanvasNode,
    ]
  );

  useEffect(() => {
    setDraftPage(null);
  }, [page.id, page.layout, page.updatedAt]);

  return (
    <DecorationAssetProvider assets={resolvedAssets}>
      <DecorationAnchorHighlightProvider anchor={highlightDecorationAnchor}>
        <CanvasEditProvider value={editController}>
          <DecorationEditProvider
            value={decorationEditValueFromController(editController, effectivePage)}
          >
            {Renderer ? (
              <Renderer
                assets={resolvedAssets}
                canvasMode={canvasMode}
                canvasOuterClassName={canvasOuterClassName}
                interactionState={interactionState}
                page={effectivePage}
                paperPreset={paperPreset}
              />
            ) : (
              <GenericMechanismPreview
                assets={resolvedAssets}
                canvasMode={canvasMode}
                canvasOuterClassName={canvasOuterClassName}
                interactionState={interactionState}
                page={effectivePage}
                paperPreset={paperPreset}
              />
            )}
          </DecorationEditProvider>
        </CanvasEditProvider>
      </DecorationAnchorHighlightProvider>
    </DecorationAssetProvider>
  );
}

function decorationEditValueFromController(
  editController: MechanismEditController,
  page: Page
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

function GenericMechanismPreview({
  assets,
  canvasOuterClassName,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const previewCapability = getMechanismPreviewCapability(
    page.mechanism.templateId
  );
  const title = fieldText(page.title);
  const bodySlot = firstTextSlot(page);
  const boundAssets = collectPageAssetRefs(page)
    .filter((ref) => ref.source === "project")
    .map((ref) => findAsset(assets, ref.assetId))
    .filter((asset): asset is Asset => Boolean(asset));

  const bodyText = bodySlot?.text || fieldText(page.story);
  const textNodes = createGenericTextNodes(page, {
    bodySlotId: bodySlot?.slotId,
    bodyHidden: false,
    bodyText,
    title,
    titleHidden: false,
  });
  return (
    <MechanismCanvasFrame
      assets={assets}
      page={page}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
    >
      <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.72),rgba(245,238,221,0.86)),repeating-linear-gradient(0deg,rgba(23,23,23,0.035)_0_1px,transparent_1px_18px)]" />
      <div className="relative z-10 grid size-full place-items-center p-8">
        <div className="grid w-full max-w-[560px] gap-5 text-center">
          <div className="flex justify-center">
            <Badge variant="secondary">
              {template?.name ?? page.mechanism.templateId}
            </Badge>
          </div>
          <div className="grid gap-2">
            <p className="m-0 text-xs font-medium text-muted-foreground">
              {previewCapability.label}
            </p>
          </div>
          {boundAssets.length > 0 ? (
            <div className="grid grid-cols-3 gap-2 text-left">
              {boundAssets.slice(0, 3).map((asset) => (
                <div
                  key={asset.id}
                  className="min-h-24 rounded-md border border-border/80 bg-card/[0.78] p-3 shadow-sm"
                >
                  <p className="m-0 truncate text-xs font-medium text-foreground">
                    {fieldText(asset.title) || asset.id}
                  </p>
                  <p className="m-0 mt-1 line-clamp-3 text-[0.6875rem] leading-4 text-muted-foreground">
                    {fieldText(asset.description) || fieldText(asset.text) || asset.type}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
      <PageSurfaceTextLayer page={page} nodes={textNodes} />
    </MechanismCanvasFrame>
  );
}

function createGenericTextNodes(
  page: Page,
  {
    bodySlotId,
    bodyHidden,
    bodyText,
    title,
    titleHidden,
  }: {
    bodySlotId?: string;
    bodyHidden: boolean;
    bodyText: string;
    title: string;
    titleHidden: boolean;
  }
): PageTextLayerNode[] {
  const titleBinding: PageTextBinding = { type: "pageField", field: "title" };
  const bodyBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: bodySlotId ?? "body",
  };

  return [
    {
      binding: titleBinding,
      hidden: titleHidden,
      label: "标题",
      placement: resolvePageTextPlacement(
        page,
        titleBinding,
        defaultPageTextPlacement(page, titleBinding)
      ),
      style: resolvePageTextStyle(page, titleBinding),
      text: title,
      variant: "title",
    },
    {
      binding: bodyBinding,
      hidden: bodyHidden,
      label: "机关文字",
      placement: resolvePageTextPlacement(
        page,
        bodyBinding,
        defaultPageTextPlacement(page, bodyBinding)
      ),
      style: resolvePageTextStyle(page, bodyBinding),
      text: bodyText,
      variant: "body",
    },
  ];
}

function firstTextSlot(page: Page) {
  const entry = Object.entries(page.mechanism.content).find(
    ([, slot]) => slot.type === "text" && slot.field.value.trim().length > 0
  );

  if (!entry) {
    return undefined;
  }

  const [slotId, slot] = entry;

  if (slot.type !== "text") {
    return undefined;
  }

  return {
    slotId,
    text: slot.field.value.trim(),
  };
}
