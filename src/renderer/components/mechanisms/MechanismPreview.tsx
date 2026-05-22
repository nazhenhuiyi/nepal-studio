import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { DecorationAnchorHighlightProvider } from "@/components/decorations/DecorationAnchorHighlightProvider";
import { DecorationEditProvider } from "@/components/decorations/DecorationEditProvider";
import type { ActiveTapeTool } from "@/components/decorations/decoration-edit";
import { collectPageAssetRefs } from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Asset,
  Page,
  PageDecorationAnchor,
  PageTextBinding,
} from "@shared/types";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import {
  PageTextLayer,
  type PageTextLayerNode,
} from "./PageTextLayer";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import {
  hasMechanismSlotDoodle,
  hasPageFieldDoodle,
} from "@/components/doodles/doodle-utils";
import type { CanvasPaperPreset } from "./canvas-paper";
import { fieldText, findAsset } from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
  type CanvasNodeRef,
} from "./page-layout";
import {
  getMechanismPreviewCapability,
  getMechanismRenderer,
} from "./mechanism-renderer-registry";

export type PageCanvasMode = "preview" | "edit";

export type MechanismRendererProps = {
  activeTapeTool?: ActiveTapeTool | null;
  assets: Asset[];
  canvasMode?: PageCanvasMode;
  canvasOuterClassName?: string;
  onCommitPageChange?: (page: Page) => void;
  onDeleteDecoration?: (decorationId: string) => void;
  onDeleteDoodle?: (doodleId: string) => void;
  onDraftPageChange?: (page: Page) => void;
  onEditDecoration?: (decorationId: string) => void;
  onEditDoodle?: (doodleId: string) => void;
  onEditText?: (binding: PageTextBinding) => void;
  onSelectCanvasNode?: (node: CanvasNodeRef | null) => void;
  onTapeToolCommit?: (decorationId: string) => void;
  page: Page;
  paperPreset?: CanvasPaperPreset;
};

type MechanismPreviewProps = {
  activeTapeTool?: ActiveTapeTool | null;
  assets: Asset[];
  canvasMode?: PageCanvasMode;
  canvasOuterClassName?: string;
  highlightDecorationAnchor?: PageDecorationAnchor | null;
  onEditDoodle?: (doodleId: string) => void;
  onEditDecoration?: (decorationId: string) => void;
  onEditText?: (binding: PageTextBinding) => void;
  onPageChange?: (page: Page) => void;
  onDeleteDecoration?: (decorationId: string) => void;
  onDeleteDoodle?: (doodleId: string) => void;
  onSelectCanvasNode?: (node: CanvasNodeRef | null) => void;
  onTapeToolCommit?: (decorationId: string) => void;
  page: Page;
  paperPreset?: CanvasPaperPreset;
};

export function MechanismPreview({
  activeTapeTool = null,
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  highlightDecorationAnchor = null,
  onEditDoodle,
  onEditDecoration,
  onEditText,
  onPageChange,
  onDeleteDecoration,
  onDeleteDoodle,
  onSelectCanvasNode,
  onTapeToolCommit,
  page,
  paperPreset,
}: MechanismPreviewProps) {
  const [draftPage, setDraftPage] = useState<Page | null>(null);
  const effectivePage = draftPage ?? page;
  const Renderer = getMechanismRenderer(page.mechanism.templateId);

  useEffect(() => {
    setDraftPage(null);
  }, [page.doodles, page.id, page.layout, page.updatedAt]);

  return (
    <DecorationAnchorHighlightProvider anchor={highlightDecorationAnchor}>
      <DecorationEditProvider
        value={{
          enabled: canvasMode === "edit" && Boolean(onPageChange),
          activeTapeTool,
          onCommitPageChange: onPageChange,
          onDeleteDecoration,
          onDraftPageChange: setDraftPage,
          onEditDecoration,
          onSelectNode: onSelectCanvasNode,
          onTapeToolCommit,
          page: effectivePage,
        }}
      >
        {Renderer ? (
          <Renderer
            assets={assets}
            activeTapeTool={activeTapeTool}
            canvasMode={canvasMode}
            canvasOuterClassName={canvasOuterClassName}
            onCommitPageChange={onPageChange}
            onDeleteDecoration={onDeleteDecoration}
            onDeleteDoodle={onDeleteDoodle}
            onDraftPageChange={setDraftPage}
            onEditDecoration={onEditDecoration}
            onEditDoodle={onEditDoodle}
            onEditText={onEditText}
            onSelectCanvasNode={onSelectCanvasNode}
            onTapeToolCommit={onTapeToolCommit}
            page={effectivePage}
            paperPreset={paperPreset}
          />
        ) : (
          <GenericMechanismPreview
            assets={assets}
            activeTapeTool={activeTapeTool}
            canvasMode={canvasMode}
            canvasOuterClassName={canvasOuterClassName}
            onCommitPageChange={onPageChange}
            onDeleteDecoration={onDeleteDecoration}
            onDeleteDoodle={onDeleteDoodle}
            onDraftPageChange={setDraftPage}
            onEditDecoration={onEditDecoration}
            onEditDoodle={onEditDoodle}
            onEditText={onEditText}
            onSelectCanvasNode={onSelectCanvasNode}
            onTapeToolCommit={onTapeToolCommit}
            page={effectivePage}
            paperPreset={paperPreset}
          />
        )}
      </DecorationEditProvider>
    </DecorationAnchorHighlightProvider>
  );
}

function GenericMechanismPreview({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDeleteDecoration,
  onDeleteDoodle,
  onDraftPageChange,
  onEditDecoration,
  onEditDoodle,
  onEditText,
  onSelectCanvasNode,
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

  const hasTitleDoodle = hasPageFieldDoodle(page, "title");
  const bodyText = bodySlot?.text || fieldText(page.story);
  const hasBodyDoodle = bodySlot
    ? hasMechanismSlotDoodle(page, bodySlot.slotId)
    : false;
  const textNodes = createGenericTextNodes(page, {
    bodySlotId: bodySlot?.slotId,
    bodyHidden: hasBodyDoodle,
    bodyText,
    title,
    titleHidden: hasTitleDoodle,
  });
  const canEditCanvas =
    canvasMode === "edit" && onCommitPageChange && onDraftPageChange;

  return (
    <MechanismCanvasFrame
      page={page}
      doodles={page.doodles}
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
      <PageTextLayer nodes={textNodes} />
      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={textNodes}
          onCommitPageChange={onCommitPageChange}
          onDeleteDecoration={onDeleteDecoration}
          onDeleteDoodle={onDeleteDoodle}
          onDraftPageChange={onDraftPageChange}
          onEditDecoration={onEditDecoration}
          onEditDoodle={onEditDoodle}
          onEditText={onEditText}
          onSelectNode={onSelectCanvasNode}
        />
      ) : null}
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
