import {
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Loader2,
  Layers3,
  Plus,
  Stamp,
  Sparkles,
  Sticker,
  Ticket,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { projectAssetImageSource } from "@/lib/project-asset-source";
import { clamp } from "@/lib/math";
import { cn } from "@/lib/utils";
import { PostmarkComposite } from "@/components/decorations/PostmarkComposite";
import {
  defaultPostmarkDateText,
  limitPostmarkText,
} from "@/components/decorations/postmark-text";
import { PostageStampComposite } from "@/components/decorations/PostageStampComposite";
import type { ActiveTapeTool } from "@/components/decorations/decoration-edit";
import { usePageDecorationTool } from "@/components/decorations/page-decoration-tool-context";
import {
  decorationAnchorKey,
  decorationAnchorLabel,
  decorationAnchorsForPage,
  decorationAnchorSize,
  isSameDecorationAnchor,
  pageDecorationAnchor,
  resolveDecorationAnchor,
} from "@/components/decorations/decoration-anchors";
import {
  decorationAssetsByKind,
  getDecorationAsset,
  getTapeMaskAsset,
  tapeMaskAssets,
  type DecorationAsset,
  type TapePatternAsset,
} from "@/components/decorations/decoration-assets";
import {
  projectDecorationAssetsByKind,
  type ProjectDecorationAsset,
} from "@/components/decorations/project-decoration-assets";
import {
  STAMP_TEMPLATE_IDS,
  createDefaultStampComposition,
  defaultStampSizeForTemplate,
  getStampTemplate,
  isStampTemplateId,
} from "@shared/postage-stamp-composition";
import {
  deletePageDecoration,
  upsertPageDecoration,
} from "@/components/mechanisms/canvas/page-decoration-layout";
import { normalizePlacementRotation } from "@/components/mechanisms/canvas/canvas-placement";
import type {
  Asset,
  AssetCapability,
  NepalProjectDocument,
  Page,
  PageDecoration,
  PageDecorationAnchor,
  PageDecorationKind,
  PageLayoutPlacement,
  StampImageFit,
  StampTemplateId,
} from "@shared/types";

type PageDecorationEditorProps = {
  activeTapeTool?: ActiveTapeTool | null;
  anchorFilter?: PageDecorationAnchor[];
  headingLabel?: string;
  headingTitle?: string;
  hideHeader?: boolean;
  onHighlightAnchor?: (anchor: PageDecorationAnchor | null) => void;
  onPageChange?: (page: Page) => void;
  onGenerateVariant?: (input: {
    decorationTarget: {
      anchor?: PageDecorationAnchor;
      kind: Exclude<PageDecorationKind, "tape">;
      pageId: string;
      placement: PageLayoutPlacement;
    };
    outputCapability: AssetCapability;
    sourceAssetId: string;
    title: string;
    userRequest: string;
  }) => Promise<unknown>;
  onStartTapeTool?: (tool: ActiveTapeTool) => void;
  onStopTapeTool?: () => void;
  page: Page;
  preferredDecorationId?: string;
  projectDocument?: NepalProjectDocument | null;
  projectRootPath?: string;
};

type SelectableDecorationAsset =
  | DecorationAsset
  | ProjectDecorationAsset
  | TapePatternAsset;

const decorationKindTabs = [
  { icon: Stamp, id: "postmark", label: "邮戳" },
  { icon: Ticket, id: "postage-stamp", label: "邮票" },
  { icon: Sticker, id: "sticker", label: "贴纸" },
  { icon: Layers3, id: "tape", label: "胶带" },
] satisfies Array<{
  icon: typeof Stamp;
  id: PageDecorationKind;
  label: string;
}>;

const emptyDecorations: PageDecoration[] = [];
const birthdayDecorationOptions = [
  {
    kind: "sticker",
    label: "贴纸",
    outputCapability: "transparent-cutout",
    size: { height: 132, width: 132 },
    userRequest: "把项目源图生成手作生日头像贴纸。",
  },
  {
    kind: "postage-stamp",
    label: "邮票",
    outputCapability: "stamp",
    size: defaultStampSizeForTemplate("square-commemorative"),
    userRequest: "把项目源图生成虚构生日纪念邮票内容图，用于套入页面邮票模板。",
  },
  {
    kind: "postmark",
    label: "邮戳",
    outputCapability: "stamp",
    size: { height: 128, width: 128 },
    userRequest: "把项目源图生成虚构生日纪念邮戳，不写真实地点、日期或官方标识。",
  },
  {
    kind: "sticker",
    label: "冰箱贴",
    outputCapability: "magnet-card",
    size: { height: 174, width: 142 },
    userRequest: "把项目源图生成手绘生日头像冰箱贴或小相框。",
  },
] satisfies Array<{
  kind: Exclude<PageDecorationKind, "tape">;
  label: string;
  outputCapability: AssetCapability;
  size: { height: number; width: number };
  userRequest: string;
}>;

export function PageDecorationEditor({
  activeTapeTool: activeTapeToolProp = null,
  anchorFilter,
  headingLabel = "页面装饰",
  headingTitle = "邮戳、邮票、贴纸和胶带",
  hideHeader = false,
  onHighlightAnchor,
  onGenerateVariant,
  onPageChange,
  onStartTapeTool,
  onStopTapeTool,
  page,
  preferredDecorationId,
  projectDocument = null,
  projectRootPath,
}: PageDecorationEditorProps) {
  const decorationTool = usePageDecorationTool();
  const activeTapeTool = activeTapeToolProp ?? decorationTool.activeTapeTool;
  const requestStartTapeTool =
    onStartTapeTool ?? decorationTool.startTapeTool;
  const requestStopTapeTool = onStopTapeTool ?? decorationTool.stopTapeTool;
  const anchorFilterValues = anchorFilter?.length ? anchorFilter : null;
  const allDecorations = page.layout?.decorations ?? emptyDecorations;
  const decorations = anchorFilterValues
    ? allDecorations.filter((decoration) =>
        anchorFilterValues.some((anchor) =>
          isSameDecorationAnchor(anchor, resolveDecorationAnchor(page, decoration))
        )
      )
    : allDecorations;
  const [selectedDecorationId, setSelectedDecorationId] = useState(
    preferredDecorationId ?? ""
  );
  const [selectedAssetKind, setSelectedAssetKind] = useState<PageDecorationKind>(
    () =>
      activeTapeTool
        ? "tape"
        : decorations.find((decoration) => decoration.id === preferredDecorationId)
            ?.kind ??
          decorations[0]?.kind ??
          "sticker"
  );
  const selectedDecoration =
    decorations.find((decoration) => decoration.id === selectedDecorationId) ??
    null;
  const fallbackDecoration = decorations[0] ?? null;
  const activeDecoration =
    selectedDecoration ??
    (!activeTapeTool && fallbackDecoration?.kind === selectedAssetKind
      ? fallbackDecoration
      : null) ??
    null;
  const anchors = anchorFilterValues
    ? decorationAnchorsForPage(page).filter((option) =>
        anchorFilterValues.some((anchor) =>
          isSameDecorationAnchor(anchor, option.anchor)
        )
      )
    : decorationAnchorsForPage(page);
  const projectDecorationAssets = useMemo(
    () =>
      projectDecorationAssetsByKind(
        projectDocument?.assets ?? [],
        projectRootPath
      ),
    [projectDocument?.assets, projectRootPath]
  );

  useEffect(() => {
    const preferredDecoration = decorations.find(
      (decoration) => decoration.id === preferredDecorationId
    );

    setSelectedDecorationId(preferredDecorationId ?? "");
    if (preferredDecoration) {
      setSelectedAssetKind(preferredDecoration.kind);
    }
  }, [page.id, preferredDecorationId]);

  useEffect(() => {
    if (activeTapeTool) {
      setSelectedAssetKind("tape");
    }
  }, [activeTapeTool]);

  useEffect(() => {
    if (decorations.length === 0) {
      setSelectedDecorationId("");
      return;
    }

    if (
      selectedDecorationId &&
      !decorations.some((decoration) => decoration.id === selectedDecorationId)
    ) {
      const [firstDecoration] = decorations;

      if (firstDecoration) {
        setSelectedDecorationId(firstDecoration.id);
        setSelectedAssetKind(firstDecoration.kind);
      }
    }
  }, [decorations, selectedDecorationId]);

  function writePage(nextPage: Page) {
    onPageChange?.(nextPage);
  }

  function addDecoration(asset: SelectableDecorationAsset) {
    const now = new Date().toISOString();
    const anchor = anchors[0]?.anchor ?? pageDecorationAnchor;
    const projectAssetRef = isProjectDecorationAsset(asset)
      ? asset.assetRef
      : undefined;
    const stampComposition =
      asset.kind === "postage-stamp" && isProjectDecorationAsset(asset)
        ? asset.stampComposition ?? createDefaultStampComposition()
        : undefined;
    const postmarkText =
      asset.kind === "postmark" ? defaultPostmarkDateText(new Date()) : undefined;

    if (asset.kind === "postage-stamp" && !projectAssetRef) {
      return;
    }

    const placement = centeredPlacement(page, anchor, {
      height: asset.defaultHeight,
      width: asset.defaultWidth,
      zIndex: nextDecorationZIndex(decorations),
    });
    const decoration: PageDecoration = {
      anchor,
      createdAt: now,
      id: `decoration-${now.replace(/\D/g, "").slice(0, 14)}-${Math.random()
        .toString(36)
        .slice(2, 8)}`,
      kind: asset.kind,
      maskId: asset.kind === "tape" ? getTapeMaskAsset(undefined).id : undefined,
      placement,
      title: asset.title,
      updatedAt: now,
      decorationAssetId:
        stampComposition?.templateId ??
        (isProjectDecorationAsset(asset) ? asset.projectAssetId : asset.id),
      ...(projectAssetRef ? { assetRef: projectAssetRef } : {}),
      ...(postmarkText ? { text: postmarkText } : {}),
      ...(stampComposition ? { stampComposition } : {}),
    };

    writePage(upsertPageDecoration(page, decoration, now));
    setSelectedDecorationId(decoration.id);
    setSelectedAssetKind(decoration.kind);
  }

  function startTapeTool(asset: TapePatternAsset) {
    const anchor = tapeToolAnchor;
    const maskId =
      selectedDecoration?.kind === "tape"
        ? getTapeMaskAsset(selectedDecoration.maskId).id
        : getTapeMaskAsset(undefined).id;

    requestStartTapeTool({
      anchor,
      height: asset.defaultHeight,
      maskId,
      title: asset.title,
      decorationAssetId: asset.id,
    });
    setSelectedAssetKind("tape");
    onHighlightAnchor?.(anchor);
  }

  function updateDecoration(decoration: PageDecoration) {
    const now = new Date().toISOString();

    writePage(
      upsertPageDecoration(
        page,
        {
          ...decoration,
          updatedAt: now,
        },
        now
      )
    );
  }

  function removeDecoration(decorationId: string) {
    if (selectedDecorationId === decorationId) {
      const nextDecoration = decorations.find(
        (decoration) => decoration.id !== decorationId
      );

      setSelectedDecorationId(nextDecoration?.id ?? "");
      if (nextDecoration) {
        setSelectedAssetKind(nextDecoration.kind);
      }
    }

    writePage(deletePageDecoration(page, decorationId, new Date().toISOString()));
  }

  function selectDecoration(decoration: PageDecoration) {
    setSelectedDecorationId(decoration.id);
    setSelectedAssetKind(decoration.kind);
  }

  function selectAssetKind(kind: PageDecorationKind) {
    setSelectedAssetKind(kind);

    if (kind !== "tape" && activeTapeTool) {
      requestStopTapeTool();
    }

    const matchingDecoration = decorations.find(
      (decoration) => decoration.kind === kind
    );

    if (matchingDecoration) {
      setSelectedDecorationId(matchingDecoration.id);
    } else if (selectedDecoration?.kind !== kind) {
      setSelectedDecorationId("");
    }
  }

  function changeAnchor(decoration: PageDecoration, anchor: PageDecorationAnchor) {
    const size = decorationAnchorSize(page, anchor);
    const width = Math.min(decoration.placement.width, size.width);
    const height = Math.min(decoration.placement.height, size.height);

    updateDecoration({
      ...decoration,
      anchor,
      placement: {
        ...decoration.placement,
        height,
        width,
        x: Math.max(0, Math.round((size.width - width) / 2)),
        y: Math.max(0, Math.round((size.height - height) / 2)),
      },
    });
  }

  function updatePlacement(
    decoration: PageDecoration,
    updates: Partial<PageLayoutPlacement>
  ) {
    const anchorSize = decorationAnchorSize(
      page,
      resolveDecorationAnchor(page, decoration)
    );

    updateDecoration({
      ...decoration,
      placement: clampDecorationPlacement(
        {
          ...decoration.placement,
          ...updates,
        },
        anchorSize
      ),
    });
  }

  function updateStampTemplate(
    decoration: PageDecoration,
    templateId: StampTemplateId
  ) {
    const projectAsset = projectAssetForDecoration(decoration, projectDocument);
    const template = getStampTemplate(templateId);
    const composition = {
      ...(decoration.stampComposition ??
        createDefaultStampComposition(projectAsset)),
      backgroundColor: template.paperColor,
      templateId,
    };
    const nextSize = defaultStampSizeForTemplate(templateId);
    const anchorSize = decorationAnchorSize(
      page,
      resolveDecorationAnchor(page, decoration)
    );
    const center = {
      x: decoration.placement.x + decoration.placement.width / 2,
      y: decoration.placement.y + decoration.placement.height / 2,
    };
    const placement = clampDecorationPlacement(
      {
        ...decoration.placement,
        height: nextSize.height,
        width: nextSize.width,
        x: Math.round(center.x - nextSize.width / 2),
        y: Math.round(center.y - nextSize.height / 2),
      },
      anchorSize
    );

    updateDecoration({
      ...decoration,
      decorationAssetId: templateId,
      placement,
      stampComposition: composition,
    });
  }

  function updateStampImageFit(
    decoration: PageDecoration,
    imageFit: StampImageFit
  ) {
    const projectAsset = projectAssetForDecoration(decoration, projectDocument);

    updateDecoration({
      ...decoration,
      decorationAssetId:
        decoration.stampComposition?.templateId ??
        createDefaultStampComposition(projectAsset).templateId,
      stampComposition: {
        ...(decoration.stampComposition ??
          createDefaultStampComposition(projectAsset)),
        imageFit,
      },
    });
  }

  function updatePostmarkText(decoration: PageDecoration, text: string) {
    const nextText = limitPostmarkText(text);
    const nextDecoration = {
      ...decoration,
      text: nextText || undefined,
    };

    if (!nextText) {
      delete nextDecoration.text;
    }

    updateDecoration(nextDecoration);
  }

  const resolvedActiveAnchor = activeDecoration
    ? resolveDecorationAnchor(page, activeDecoration)
    : pageDecorationAnchor;
  const resolvedActiveAnchorKey = decorationAnchorKey(resolvedActiveAnchor);
  const activeAnchorFallback =
    activeDecoration &&
    !isSameDecorationAnchor(activeDecoration.anchor, resolvedActiveAnchor);
  const anchorControlAnchor =
    activeTapeTool?.anchor ?? activeDecoration?.anchor ?? pageDecorationAnchor;
  const anchorControlResolvedAnchor =
    activeTapeTool?.anchor ?? resolvedActiveAnchor;
  const highlightedAnchor =
    activeTapeTool?.anchor ?? (activeDecoration ? resolvedActiveAnchor : null);
  const highlightedAnchorKey = highlightedAnchor
    ? decorationAnchorKey(highlightedAnchor)
    : "";
  const activeTapeAsset =
    activeDecoration?.kind === "tape"
      ? getDecorationAsset("tape", activeDecoration.decorationAssetId)
      : null;
  const tapeToolAnchor =
    activeTapeTool?.anchor ??
    (activeDecoration ? resolvedActiveAnchor : pageDecorationAnchor);

  useEffect(() => {
    onHighlightAnchor?.(highlightedAnchor);

    return () => onHighlightAnchor?.(null);
  }, [
    activeDecoration,
    activeTapeTool,
    highlightedAnchor,
    highlightedAnchorKey,
    onHighlightAnchor,
    resolvedActiveAnchor,
    resolvedActiveAnchorKey,
  ]);

  return (
    <section className="flex h-full min-h-0 flex-col bg-card">
      {hideHeader ? null : (
        <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
          <p className="m-0 text-xs font-medium text-muted-foreground">
            {headingLabel}
          </p>
          <h4 className="m-0 text-base font-semibold tracking-normal">
            {headingTitle}
          </h4>
        </header>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.1fr)_minmax(220px,0.9fr)] overflow-hidden">
        <div className="min-h-0 overflow-y-auto border-r border-border p-5">
          <BirthdayAssetGenerator
            targetAnchor={anchorControlResolvedAnchor}
            onGenerateVariant={onGenerateVariant}
            page={page}
            projectDocument={projectDocument}
            projectRootPath={projectRootPath}
          />
          <DecorationAssetBrowser
            activeTapeTool={activeTapeTool}
            rollAnchor={tapeToolAnchor}
            projectAssetsByKind={projectDecorationAssets}
            selectedKind={selectedAssetKind}
            onAdd={addDecoration}
            onKindSelect={selectAssetKind}
            onRollTape={startTapeTool}
            onStopTapeRoll={requestStopTapeTool}
          />
        </div>

        <aside className="min-h-0 overflow-y-auto p-5">
          <div className="grid gap-4">
            <section className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <h5 className="m-0 text-sm font-semibold tracking-normal">
                  已贴装饰
                </h5>
                <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                  {decorations.length} 个
                </span>
              </div>
              {decorations.length > 0 ? (
                <div className="grid gap-2">
                  {decorations.map((decoration) => (
                    <DecorationListItem
                      assets={projectDocument?.assets ?? []}
                      decoration={decoration}
                      isActive={decoration.id === activeDecoration?.id}
                      key={decoration.id}
                      page={page}
                      projectRootPath={projectRootPath}
                      onDelete={() => removeDecoration(decoration.id)}
                      onSelect={() => selectDecoration(decoration)}
                    />
                  ))}
                </div>
              ) : (
                <p className="m-0 rounded-md border border-dashed border-border px-3 py-3 text-xs leading-5 text-muted-foreground">
                  从左侧点一个素材，它会先贴到整页中央。
                </p>
              )}
            </section>

            {activeDecoration || activeTapeTool ? (
              <section className="grid gap-4 border-t border-border pt-4">
                <div className="grid gap-2">
                  <h5 className="m-0 text-sm font-semibold tracking-normal">
                    {activeTapeTool ? "铺贴到哪里" : "贴到哪里"}
                  </h5>
                  {activeDecoration && activeAnchorFallback ? (
                    <p className="m-0 rounded-md border border-amber-300/60 bg-amber-100/40 px-3 py-2 text-xs leading-5 text-amber-900">
                      原绑定区域已不可用，当前按整页渲染。
                    </p>
                  ) : null}
                  <div className="grid gap-2">
                    {anchors.map((option) => (
                      <button
                        key={decorationAnchorKey(option.anchor)}
                        aria-pressed={isSameDecorationAnchor(
                          anchorControlAnchor,
                          option.anchor
                        )}
                        className={cn(
                          "rounded-md border px-3 py-2 text-left text-xs transition-colors",
                          isSameDecorationAnchor(anchorControlAnchor, option.anchor)
                            ? "border-primary/40 bg-primary/10 text-foreground"
                            : "border-border bg-background/75 text-muted-foreground hover:bg-muted/45"
                        )}
                        type="button"
                        onBlur={() => onHighlightAnchor?.(anchorControlResolvedAnchor)}
                        onClick={() => {
                          if (activeTapeTool) {
                            requestStartTapeTool({
                              ...activeTapeTool,
                              anchor: option.anchor,
                            });
                            return;
                          }

                          if (activeDecoration) {
                            changeAnchor(activeDecoration, option.anchor);
                          }
                        }}
                        onFocus={() => onHighlightAnchor?.(option.anchor)}
                        onMouseEnter={() => onHighlightAnchor?.(option.anchor)}
                        onMouseLeave={() =>
                          onHighlightAnchor?.(anchorControlResolvedAnchor)
                        }
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                {activeDecoration?.kind === "tape" ? (
                  <div className="grid gap-2">
                    <h5 className="m-0 text-sm font-semibold tracking-normal">
                      胶带撕边
                    </h5>
                    <div className="grid grid-cols-3 gap-2">
                      {tapeMaskAssets.map((mask) => (
                        <button
                          key={mask.id}
                          aria-pressed={activeDecoration.maskId === mask.id}
                          aria-label={`使用${mask.title}`}
                          className={cn(
                            "h-9 overflow-hidden rounded border bg-muted/40 p-1",
                            activeDecoration.maskId === mask.id
                              ? "border-primary"
                              : "border-border"
                          )}
                          title={mask.title}
                          type="button"
                          onClick={() =>
                            updateDecoration({
                              ...activeDecoration,
                              maskId: mask.id,
                            })
                          }
                        >
                          <TapeMaskPreview
                            mask={mask}
                            patternSource={activeTapeAsset?.source}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {activeDecoration?.kind === "postmark" ? (
                  <div className="grid gap-2">
                    <h5 className="m-0 text-sm font-semibold tracking-normal">
                      邮戳日期
                    </h5>
                    <input
                      aria-label="邮戳日期"
                      className="h-9 rounded-md border border-border bg-background/75 px-3 text-sm text-foreground outline-none transition-colors focus:border-primary/40"
                      maxLength={16}
                      type="text"
                      value={activeDecoration.text ?? ""}
                      onChange={(event) =>
                        updatePostmarkText(activeDecoration, event.target.value)
                      }
                    />
                  </div>
                ) : null}

                {activeDecoration?.kind === "postage-stamp" ? (
                  <div className="grid gap-3">
                    <div className="grid gap-2">
                      <h5 className="m-0 text-sm font-semibold tracking-normal">
                        邮票模板
                      </h5>
                      <div className="grid grid-cols-2 gap-2">
                        {STAMP_TEMPLATE_IDS.map((templateId) => {
                          const template = getStampTemplate(templateId);
                          const activeTemplateId =
                            activeDecoration.stampComposition?.templateId;

                          return (
                            <button
                              key={templateId}
                              aria-pressed={activeTemplateId === templateId}
                              className={cn(
                                "rounded-md border px-3 py-2 text-left text-xs transition-colors",
                                activeTemplateId === templateId
                                  ? "border-primary/40 bg-primary/10 text-foreground"
                                  : "border-border bg-background/75 text-muted-foreground hover:bg-muted/45"
                              )}
                              type="button"
                              onClick={() =>
                                updateStampTemplate(activeDecoration, templateId)
                              }
                            >
                              {template.title}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <h5 className="m-0 text-sm font-semibold tracking-normal">
                        图片显示
                      </h5>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { id: "contain" as const, label: "完整" },
                          { id: "cover" as const, label: "铺满" },
                        ].map((option) => {
                          const activeFit =
                            activeDecoration.stampComposition?.imageFit ??
                            "contain";

                          return (
                            <button
                              key={option.id}
                              aria-pressed={activeFit === option.id}
                              className={cn(
                                "rounded-md border px-3 py-2 text-left text-xs transition-colors",
                                activeFit === option.id
                                  ? "border-primary/40 bg-primary/10 text-foreground"
                                  : "border-border bg-background/75 text-muted-foreground hover:bg-muted/45"
                              )}
                              type="button"
                              onClick={() =>
                                updateStampImageFit(activeDecoration, option.id)
                              }
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeDecoration ? (
                  <>
                    <div className="grid gap-2">
                      <h5 className="m-0 text-sm font-semibold tracking-normal">
                        位置微调
                      </h5>
                      <div className="grid grid-cols-2 gap-2">
                        <NumberField
                          label="X"
                          value={activeDecoration.placement.x}
                          onChange={(x) =>
                            updatePlacement(activeDecoration, { x })
                          }
                        />
                        <NumberField
                          label="Y"
                          value={activeDecoration.placement.y}
                          onChange={(y) =>
                            updatePlacement(activeDecoration, { y })
                          }
                        />
                        <NumberField
                          label="宽"
                          value={activeDecoration.placement.width}
                          onChange={(width) =>
                            updatePlacement(activeDecoration, { width })
                          }
                        />
                        <NumberField
                          label="高"
                          value={activeDecoration.placement.height}
                          onChange={(height) =>
                            updatePlacement(activeDecoration, { height })
                          }
                        />
                        <NumberField
                          label="角度"
                          value={activeDecoration.placement.rotation}
                          onChange={(rotation) =>
                            updatePlacement(activeDecoration, {
                              rotation: normalizePlacementRotation(rotation),
                            })
                          }
                        />
                        <NumberField
                          integer
                          label="层级"
                          value={activeDecoration.placement.zIndex}
                          onChange={(zIndex) =>
                            updatePlacement(activeDecoration, { zIndex })
                          }
                        />
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => removeDecoration(activeDecoration.id)}
                    >
                      <Trash2 className="size-3" aria-hidden="true" />
                      删除这个装饰
                    </Button>
                  </>
                ) : null}
              </section>
            ) : null}
          </div>
        </aside>
      </div>
    </section>
  );
}

function BirthdayAssetGenerator({
  onGenerateVariant,
  page,
  projectDocument,
  projectRootPath,
  targetAnchor,
}: {
  onGenerateVariant?: PageDecorationEditorProps["onGenerateVariant"];
  page: Page;
  projectDocument?: NepalProjectDocument | null;
  projectRootPath?: string;
  targetAnchor: PageDecorationAnchor;
}) {
  const sourceAssets = (projectDocument?.assets ?? []).filter((asset) =>
    canUseAsBirthdayDecorationSource(asset, projectRootPath)
  );
  const [selectedSourceAssetId, setSelectedSourceAssetId] = useState(
    () => sourceAssets[0]?.id ?? ""
  );
  const [generatingOptionLabel, setGeneratingOptionLabel] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setSelectedSourceAssetId((currentId) =>
      sourceAssets.some((asset) => asset.id === currentId)
        ? currentId
        : sourceAssets[0]?.id ?? ""
    );
  }, [sourceAssets]);

  if (!onGenerateVariant) {
    return null;
  }

  async function generateBirthdayDecoration(
    option: (typeof birthdayDecorationOptions)[number]
  ) {
    if (!selectedSourceAssetId) {
      return;
    }

    setGeneratingOptionLabel(option.label);
    setErrorMessage("");

    try {
      await onGenerateVariant?.({
        decorationTarget: {
          anchor: targetAnchor,
          kind: option.kind,
          pageId: page.id,
          placement: centeredPlacement(page, targetAnchor, {
            ...option.size,
            zIndex: nextDecorationZIndex(page.layout?.decorations ?? []),
          }),
        },
        outputCapability: option.outputCapability,
        sourceAssetId: selectedSourceAssetId,
        title: `生日${option.label}`,
        userRequest: option.userRequest,
      });
    } catch (error) {
      setErrorMessage(formatErrorMessage(error));
    } finally {
      setGeneratingOptionLabel("");
    }
  }

  return (
    <section className="mb-5 grid gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
      <div className="grid gap-1">
        <h5 className="m-0 flex items-center gap-1.5 text-sm font-semibold tracking-normal">
          <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
          生日手作小物
        </h5>
        <p className="m-0 text-xs leading-5 text-muted-foreground">
          用头像生成生日贴纸、邮票、邮戳或冰箱贴，并贴到当前页面。
        </p>
      </div>

      <label className="grid gap-1 text-xs text-muted-foreground">
        原始头像/照片
        <select
          className="h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
          disabled={sourceAssets.length === 0 || Boolean(generatingOptionLabel)}
          value={selectedSourceAssetId}
          onChange={(event) => setSelectedSourceAssetId(event.target.value)}
        >
          {sourceAssets.length > 0 ? (
            sourceAssets.map((asset) => (
              <option key={asset.id} value={asset.id}>
                {assetLabel(asset)}
              </option>
            ))
          ) : (
            <option value="">没有可生成的图片素材</option>
          )}
        </select>
      </label>

      <div className="grid grid-cols-2 gap-2">
        {birthdayDecorationOptions.map((option) => (
          <Button
            key={option.label}
            disabled={!selectedSourceAssetId || Boolean(generatingOptionLabel)}
            size="sm"
            type="button"
            variant="secondary"
            onClick={() => void generateBirthdayDecoration(option)}
          >
            {generatingOptionLabel === option.label ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles aria-hidden="true" />
            )}
            {option.label}
          </Button>
        ))}
      </div>

      {errorMessage ? (
        <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
          {errorMessage}
        </p>
      ) : null}
    </section>
  );
}

function DecorationAssetBrowser({
  activeTapeTool,
  onAdd,
  onKindSelect,
  onRollTape,
  onStopTapeRoll,
  projectAssetsByKind,
  rollAnchor,
  selectedKind,
}: {
  activeTapeTool?: ActiveTapeTool | null;
  onAdd: (asset: SelectableDecorationAsset) => void;
  onKindSelect: (kind: PageDecorationKind) => void;
  onRollTape: (asset: TapePatternAsset) => void;
  onStopTapeRoll?: () => void;
  projectAssetsByKind: Record<PageDecorationKind, ProjectDecorationAsset[]>;
  rollAnchor: PageDecorationAnchor;
  selectedKind: PageDecorationKind;
}) {
  const assets: SelectableDecorationAsset[] =
    selectedKind === "tape"
      ? decorationAssetsByKind[selectedKind]
      : [
          ...projectAssetsByKind[selectedKind],
          ...decorationAssetsByKind[selectedKind],
        ];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
        {decorationKindTabs.map((tab) => {
          const Icon = tab.icon;

          return (
            <button
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground",
                selectedKind === tab.id ? "bg-card text-foreground shadow-sm" : ""
              )}
              key={tab.id}
              type="button"
              onClick={() => onKindSelect(tab.id)}
            >
              <Icon className="size-3.5" aria-hidden="true" />
              {tab.label}
            </button>
          );
        })}
      </div>

      <section className="grid gap-3">
        <div className="grid gap-1">
          <h5 className="m-0 text-sm font-semibold tracking-normal">
            {decorationKindTabs.find((tab) => tab.id === selectedKind)?.label}
          </h5>
          {activeTapeTool ? (
            <p className="m-0 rounded-md border border-primary/25 bg-primary/10 px-3 py-2 text-xs leading-5 text-foreground">
              胶带铺贴中：在画布高亮区域按住拖动，松手贴上。
            </p>
          ) : null}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {assets.map((asset) => {
            const isTapeAsset = asset.kind === "tape";
            const isRolling =
              isTapeAsset &&
              activeTapeTool?.decorationAssetId === asset.id &&
              isSameDecorationAnchor(activeTapeTool.anchor, rollAnchor);

            return (
              <div
                key={asset.id}
                className={cn(
                  "group grid min-h-28 gap-2 rounded-md border border-border bg-background/75 p-2 text-left transition-colors hover:border-primary/35 hover:bg-primary/5",
                  isRolling ? "border-primary/45 bg-primary/10" : ""
                )}
              >
	                <button
	                  className="grid min-w-0 gap-2 text-left"
	                  aria-label={
	                    isTapeAsset
	                      ? isRolling
	                        ? `当前铺贴图案：${asset.title}`
	                        : `选择胶带图案：${asset.title}`
	                      : `添加装饰：${asset.title}`
	                  }
	                  type="button"
	                  onClick={() => {
	                    if (isTapeAsset) {
	                      if (!isRolling) {
	                        onRollTape(asset);
	                      }
	                      return;
	                    }

	                    onAdd(asset);
	                  }}
	                >
	                  <DecorationAssetPreview asset={asset} />
	                  <span className="line-clamp-2 text-xs font-medium text-foreground">
	                    {asset.title}
	                  </span>
	                  <span className="inline-flex items-center gap-1 text-[0.6875rem] text-muted-foreground">
	                    {isTapeAsset ? (
	                      <Layers3 className="size-3" aria-hidden="true" />
	                    ) : (
	                      <Plus className="size-3" aria-hidden="true" />
	                    )}
	                    {isTapeAsset ? (isRolling ? "正在铺贴" : "选择图案") : "添加"}
	                  </span>
	                </button>
	                {isTapeAsset ? (
	                  <button
	                    className={cn(
	                      "inline-flex h-7 w-full items-center justify-center gap-1 rounded-[5px] border px-2 text-[0.6875rem] font-medium whitespace-nowrap transition-colors",
	                      isRolling
	                        ? "border-primary bg-primary text-primary-foreground"
	                        : "border-primary/25 text-primary hover:bg-primary/10"
	                    )}
	                    aria-label={
	                      isRolling
	                        ? `结束铺贴：${asset.title}`
	                        : `拖拽铺贴：${asset.title}`
	                    }
	                    title={isRolling ? "结束铺贴" : "拖拽铺贴"}
	                    type="button"
	                    onClick={() =>
	                      isRolling ? onStopTapeRoll?.() : onRollTape(asset)
	                    }
	                  >
	                    <Layers3 className="size-3" aria-hidden="true" />
	                    {isRolling ? "结束" : "铺贴"}
	                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function TapeMaskPreview({
  mask,
  patternSource,
}: {
  mask: (typeof tapeMaskAssets)[number];
  patternSource?: string;
}) {
  const tapeBackground = patternSource
    ? `url(${patternSource})`
    : "linear-gradient(90deg, rgba(20,121,111,0.36), rgba(20,121,111,0.24))";

  return (
    <span
      className="block size-full rounded-[3px] p-0.5"
      style={{
        backgroundColor: "rgba(15, 23, 42, 0.04)",
        backgroundImage:
          "linear-gradient(45deg, rgba(15, 23, 42, 0.06) 25%, transparent 25%, transparent 75%, rgba(15, 23, 42, 0.06) 75%), linear-gradient(45deg, rgba(15, 23, 42, 0.06) 25%, transparent 25%, transparent 75%, rgba(15, 23, 42, 0.06) 75%)",
        backgroundPosition: "0 0, 4px 4px",
        backgroundSize: "8px 8px",
      }}
    >
      <span
        className="block size-full rounded-[2px] shadow-[0_1px_2px_rgba(15,23,42,0.14)]"
        style={{
          WebkitMaskImage: `url(${mask.source})`,
          WebkitMaskRepeat: "no-repeat",
          WebkitMaskSize: "100% 100%",
          backgroundImage: tapeBackground,
          backgroundRepeat: "repeat-x",
          backgroundSize: patternSource ? "auto 100%" : "100% 100%",
          maskImage: `url(${mask.source})`,
          maskRepeat: "no-repeat",
          maskSize: "100% 100%",
        }}
      />
    </span>
  );
}

function DecorationAssetPreview({
  asset,
  compact = false,
}: {
  asset: SelectableDecorationAsset;
  compact?: boolean;
}) {
  if (asset.kind === "tape") {
    const mask = getTapeMaskAsset(undefined);

    return (
      <span
        className={cn(
          "block w-full rounded-[3px] shadow-sm",
          compact ? "h-8" : "h-10"
        )}
        style={{
          WebkitMaskImage: `url(${mask.source})`,
          WebkitMaskRepeat: "no-repeat",
          WebkitMaskSize: "100% 100%",
          backgroundImage: `url(${asset.source})`,
          backgroundRepeat: "repeat-x",
          backgroundSize: "auto 100%",
          maskImage: `url(${mask.source})`,
          maskRepeat: "no-repeat",
          maskSize: "100% 100%",
        }}
      />
    );
  }

  if (asset.kind === "postmark") {
    return (
      <span
        className={cn(
          "grid place-items-center rounded bg-muted/35",
          compact ? "h-10" : "h-20"
        )}
      >
        <span className={cn("block", compact ? "size-9" : "size-[4.5rem]")}>
          <PostmarkComposite
            decorationId={asset.id}
            height={asset.defaultHeight}
            source={asset.source}
            textBox={
              "postmarkTextBox" in asset ? asset.postmarkTextBox : undefined
            }
            tint={"tint" in asset ? asset.tint : undefined}
            width={asset.defaultWidth}
          />
        </span>
      </span>
    );
  }

  if (asset.kind === "postage-stamp") {
    const composition =
      isProjectDecorationAsset(asset) && asset.stampComposition
        ? asset.stampComposition
        : createDefaultStampComposition();

    return (
      <span
        className={cn(
          "grid place-items-center rounded bg-muted/35",
          compact ? "h-10" : "h-20"
        )}
      >
        <span
          className={cn("block", compact ? "h-9 w-9" : "h-[4.5rem] max-w-full")}
          style={{
            aspectRatio: `${asset.defaultWidth} / ${asset.defaultHeight}`,
          }}
        >
          <PostageStampComposite
            composition={composition}
            contentSource={asset.source}
            decorationId={asset.id}
            height={asset.defaultHeight}
            width={asset.defaultWidth}
          />
        </span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        "grid place-items-center rounded bg-muted/35",
        compact ? "h-10" : "h-20"
      )}
    >
      <img
        alt=""
        className={cn(
          "max-w-full object-contain",
          compact ? "max-h-9" : "max-h-18"
        )}
        draggable={false}
        src={asset.source}
      />
    </span>
  );
}

function isProjectDecorationAsset(
  asset: SelectableDecorationAsset
): asset is ProjectDecorationAsset {
  return "projectAssetId" in asset;
}

function DecorationListItem({
  assets,
  decoration,
  isActive,
  page,
  projectRootPath,
  onDelete,
  onSelect,
}: {
  assets: Asset[];
  decoration: PageDecoration;
  isActive: boolean;
  page: Page;
  projectRootPath?: string;
  onDelete: () => void;
  onSelect: () => void;
}) {
  const asset = getDecorationAsset(decoration.kind, decoration.decorationAssetId);
  const assetRef = decoration.assetRef;
  const projectAsset =
    assetRef?.source === "project"
      ? assets.find((candidate) => candidate.id === assetRef.assetId)
      : undefined;
  const projectAssetSource = projectAssetImageSource(projectAsset, projectRootPath);
  const shouldRenderCompositeStamp =
    decoration.kind === "postage-stamp" &&
    isStampTemplateId(decoration.stampComposition?.templateId);
  const shouldRenderCompositePostmark =
    decoration.kind === "postmark" && Boolean(projectAssetSource || asset?.source);
  const postmarkAsset = asset?.kind === "postmark" ? asset : undefined;

  return (
    <div
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-2 py-2",
        isActive ? "border-primary/35 bg-primary/5" : "border-border bg-background/70"
      )}
    >
      <button
        className="grid min-w-0 grid-cols-[40px_minmax(0,1fr)] items-center gap-2 rounded text-left"
        type="button"
        onClick={onSelect}
      >
        {shouldRenderCompositePostmark ? (
          <span className="grid h-10 place-items-center rounded bg-muted/35">
            <span className="block size-9">
              <PostmarkComposite
                decorationId={decoration.id}
                height={decoration.placement.height}
                source={projectAssetSource ?? asset?.source ?? ""}
                text={decoration.text}
                textBox={postmarkAsset?.postmarkTextBox}
                tint={decoration.tint ?? postmarkAsset?.tint}
                width={decoration.placement.width}
              />
            </span>
          </span>
        ) : shouldRenderCompositeStamp ? (
          <span className="grid h-10 place-items-center rounded bg-muted/35">
            <span
              className="block max-h-9 max-w-full"
              style={{
                aspectRatio: `${decoration.placement.width} / ${decoration.placement.height}`,
                height: 36,
              }}
            >
              <PostageStampComposite
                composition={decoration.stampComposition}
                contentSource={projectAssetSource}
                decorationId={decoration.id}
                height={decoration.placement.height}
                width={decoration.placement.width}
              />
            </span>
          </span>
        ) : projectAssetSource ? (
          <span className="grid h-10 place-items-center rounded bg-muted/35">
            <img
              alt=""
              className="max-h-9 max-w-full object-contain"
              draggable={false}
              src={projectAssetSource}
            />
          </span>
        ) : (
          <DecorationAssetPreview
            compact
            asset={asset ?? decorationAssetsByKind.sticker[0]}
          />
        )}
        <div className="grid min-w-0 gap-0.5">
          <span className="truncate text-xs font-medium text-foreground">
            {decoration.title || fieldText(projectAsset?.title) || asset?.title || decoration.kind}
          </span>
          <span className="truncate text-[0.6875rem] text-muted-foreground">
            {decorationAnchorLabel(page, decoration.anchor)}
          </span>
        </div>
      </button>
      <button
        aria-label="删除装饰"
        className="grid size-7 place-items-center rounded text-destructive hover:bg-destructive/10"
        type="button"
        onClick={onDelete}
      >
        <Trash2 className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function NumberField({
  integer,
  label,
  value,
  onChange,
}: {
  integer?: boolean;
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground">
      {label}
      <input
        className="h-8 rounded-md border border-input bg-background px-2 text-sm text-foreground"
        type="number"
        value={Number(value.toFixed(integer ? 0 : 1))}
        onChange={(event) => {
          const nextValue = Number(event.currentTarget.value);

          if (Number.isFinite(nextValue)) {
            onChange(integer ? Math.round(nextValue) : nextValue);
          }
        }}
      />
    </label>
  );
}

function canUseAsBirthdayDecorationSource(
  asset: Asset,
  projectRootPath?: string
) {
  const mimeType = asset.file?.mimeType ?? "";

  return (
    asset.origin !== "ai" &&
    Boolean(projectAssetImageSource(asset, projectRootPath)) &&
    (mimeType === "image/jpeg" ||
      mimeType === "image/png" ||
      mimeType === "image/webp")
  );
}

function assetLabel(asset: Asset) {
  return fieldText(asset.title) || fieldText(asset.description) || asset.id;
}

function fieldText(field?: { value: string }) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function projectAssetForDecoration(
  decoration: PageDecoration,
  projectDocument: NepalProjectDocument | null
) {
  const assetRef = decoration.assetRef;

  if (assetRef?.source !== "project") {
    return undefined;
  }

  return projectDocument?.assets.find((asset) => asset.id === assetRef.assetId);
}

function formatErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return "生成生日小物失败。";
}

function centeredPlacement(
  page: Page,
  anchor: PageDecorationAnchor,
  {
    height,
    width,
    zIndex,
  }: {
    height: number;
    width: number;
    zIndex: number;
  }
): PageLayoutPlacement {
  const size = decorationAnchorSize(page, anchor);

  return {
    height,
    rotation: 0,
    width,
    x: Math.round((size.width - width) / 2),
    y: Math.round((size.height - height) / 2),
    zIndex,
  };
}

function clampDecorationPlacement(
  placement: PageLayoutPlacement,
  size: { height: number; width: number }
): PageLayoutPlacement {
  const width = Math.max(1, Math.min(placement.width, size.width));
  const height = Math.max(1, Math.min(placement.height, size.height));

  return {
    ...placement,
    height,
    width,
    x: clamp(placement.x, 0, Math.max(0, size.width - width)),
    y: clamp(placement.y, 0, Math.max(0, size.height - height)),
  };
}

function nextDecorationZIndex(decorations: PageDecoration[]) {
  return (
    decorations.reduce(
      (highest, decoration) => Math.max(highest, decoration.placement.zIndex),
      70
    ) + 1
  );
}
