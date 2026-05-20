import { useEffect, useState, type ComponentType } from "react";
import { Badge } from "@/components/ui/badge";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Asset,
  MechanismTemplateId,
  Page,
  PageTextBinding,
} from "@shared/types";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import {
  PageTextLayer,
  type PageTextLayerNode,
} from "./PageTextLayer";
import { AccordionMechanism } from "./AccordionMechanism";
import { EmotionStaticMechanism } from "./EmotionStaticMechanism";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import { FortuneDrawMechanism } from "./FortuneDrawMechanism";
import { LightRevealMechanism } from "./LightRevealMechanism";
import { OpenWindowMechanism } from "./OpenWindowMechanism";
import { PianoMechanism } from "./PianoMechanism";
import { PocketMechanism } from "./PocketMechanism";
import { PolaroidMechanism } from "./PolaroidMechanism";
import { PullTabMechanism } from "./PullTabMechanism";
import { StopMotionFireworksMechanism } from "./StopMotionFireworksMechanism";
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

export type PageCanvasMode = "preview" | "edit";

export type MechanismRendererProps = {
  assets: Asset[];
  canvasMode?: PageCanvasMode;
  canvasOuterClassName?: string;
  onCommitPageChange?: (page: Page) => void;
  onDeleteDoodle?: (doodleId: string) => void;
  onDraftPageChange?: (page: Page) => void;
  onEditDoodle?: (doodleId: string) => void;
  onEditText?: (binding: PageTextBinding) => void;
  onSelectCanvasNode?: (node: CanvasNodeRef | null) => void;
  page: Page;
  paperPreset?: CanvasPaperPreset;
};

type MechanismPreviewProps = {
  assets: Asset[];
  canvasMode?: PageCanvasMode;
  canvasOuterClassName?: string;
  onEditDoodle?: (doodleId: string) => void;
  onEditText?: (binding: PageTextBinding) => void;
  onPageChange?: (page: Page) => void;
  onDeleteDoodle?: (doodleId: string) => void;
  onSelectCanvasNode?: (node: CanvasNodeRef | null) => void;
  page: Page;
  paperPreset?: CanvasPaperPreset;
};

const mechanismRenderers: Partial<
  Record<MechanismTemplateId, ComponentType<MechanismRendererProps>>
> = {
  accordion: AccordionMechanism,
  "emotion-static": EmotionStaticMechanism,
  "fortune-draw": FortuneDrawMechanism,
  "light-reveal": LightRevealMechanism,
  "open-window": OpenWindowMechanism,
  piano: PianoMechanism,
  pocket: PocketMechanism,
  polaroid: PolaroidMechanism,
  "pull-tab": PullTabMechanism,
  "stop-motion-fireworks": StopMotionFireworksMechanism,
};

export function MechanismPreview({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onEditDoodle,
  onEditText,
  onPageChange,
  onDeleteDoodle,
  onSelectCanvasNode,
  page,
  paperPreset,
}: MechanismPreviewProps) {
  const [draftPage, setDraftPage] = useState<Page | null>(null);
  const effectivePage = draftPage ?? page;
  const Renderer = mechanismRenderers[page.mechanism.templateId];

  useEffect(() => {
    setDraftPage(null);
  }, [page.doodles, page.id, page.layout, page.updatedAt]);

  if (Renderer) {
    return (
      <Renderer
        assets={assets}
        canvasMode={canvasMode}
        canvasOuterClassName={canvasOuterClassName}
        onCommitPageChange={onPageChange}
        onDeleteDoodle={onDeleteDoodle}
        onDraftPageChange={setDraftPage}
        onEditDoodle={onEditDoodle}
        onEditText={onEditText}
        onSelectCanvasNode={onSelectCanvasNode}
        page={effectivePage}
        paperPreset={paperPreset}
      />
    );
  }

  return (
    <GenericMechanismPreview
      assets={assets}
      canvasMode={canvasMode}
      canvasOuterClassName={canvasOuterClassName}
    onCommitPageChange={onPageChange}
    onDeleteDoodle={onDeleteDoodle}
    onDraftPageChange={setDraftPage}
    onEditDoodle={onEditDoodle}
    onEditText={onEditText}
    onSelectCanvasNode={onSelectCanvasNode}
    page={effectivePage}
    paperPreset={paperPreset}
  />
  );
}

function GenericMechanismPreview({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDeleteDoodle,
  onDraftPageChange,
  onEditDoodle,
  onEditText,
  onSelectCanvasNode,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const title = fieldText(page.title) || "未命名页面";
  const bodySlot = firstTextSlot(page);
  const boundAssets = page.assetIds
    .map((assetId) => findAsset(assets, assetId))
    .filter((asset): asset is Asset => Boolean(asset));

  const hasTitleDoodle = hasPageFieldDoodle(page, "title");
  const bodyText = bodySlot?.text || "这个机关还没有专属画布渲染器。";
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
              画布预览占位
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 text-left">
            {(boundAssets.length > 0 ? boundAssets.slice(0, 3) : [null, null, null]).map(
              (asset, index) => (
                <div
                  key={asset?.id ?? `empty-${index}`}
                  className="min-h-24 rounded-md border border-border/80 bg-card/[0.78] p-3 shadow-sm"
                >
                  <p className="m-0 truncate text-xs font-medium text-foreground">
                    {asset ? fieldText(asset.title) || asset.id : "待绑定素材"}
                  </p>
                  <p className="m-0 mt-1 line-clamp-3 text-[0.6875rem] leading-4 text-muted-foreground">
                    {asset
                      ? fieldText(asset.description) || fieldText(asset.text) || asset.type
                      : "后续接入专属机关后，会用同一份页面数据驱动画布。"}
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      </div>
      <PageTextLayer nodes={textNodes} />
      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={textNodes}
          onCommitPageChange={onCommitPageChange}
          onDeleteDoodle={onDeleteDoodle}
          onDraftPageChange={onDraftPageChange}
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
  const entry = Object.entries(page.mechanism.slots).find(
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
