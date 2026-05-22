import {
  useEffect,
  useState,
} from "react";
import {
  Layers3,
  Plus,
  Stamp,
  Sticker,
  Ticket,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActiveTapeTool } from "@/components/decorations/decoration-edit";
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
  deletePageDecoration,
  normalizePlacementRotation,
  upsertPageDecoration,
} from "@/components/mechanisms/page-layout";
import type {
  NepalProjectDocument,
  Page,
  PageDecoration,
  PageDecorationAnchor,
  PageDecorationKind,
  PageLayoutPlacement,
} from "@shared/types";

type PageDecorationEditorProps = {
  activeTapeTool?: ActiveTapeTool | null;
  onHighlightAnchor?: (anchor: PageDecorationAnchor | null) => void;
  onProjectDocumentChange?: (document: NepalProjectDocument) => void;
  onStartTapeTool?: (tool: ActiveTapeTool) => void;
  onStopTapeTool?: () => void;
  page: Page;
  preferredDecorationId?: string;
  projectDocument: NepalProjectDocument;
};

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

export function PageDecorationEditor({
  activeTapeTool = null,
  onHighlightAnchor,
  onProjectDocumentChange,
  onStartTapeTool,
  onStopTapeTool,
  page,
  preferredDecorationId,
  projectDocument,
}: PageDecorationEditorProps) {
  const decorations = page.layout?.decorations ?? emptyDecorations;
  const [selectedDecorationId, setSelectedDecorationId] = useState(
    preferredDecorationId ?? ""
  );
  const activeDecoration =
    decorations.find((decoration) => decoration.id === selectedDecorationId) ??
    decorations[0] ??
    null;
  const activeKind = activeTapeTool ? "tape" : activeDecoration?.kind ?? "sticker";
  const anchors = decorationAnchorsForPage(page);

  useEffect(() => {
    setSelectedDecorationId(preferredDecorationId ?? "");
  }, [page.id, preferredDecorationId]);

  useEffect(() => {
    if (decorations.length === 0) {
      setSelectedDecorationId("");
      return;
    }

    if (!decorations.some((decoration) => decoration.id === selectedDecorationId)) {
      setSelectedDecorationId(decorations[0].id);
    }
  }, [decorations, selectedDecorationId]);

  function writePage(nextPage: Page) {
    onProjectDocumentChange?.({
      ...projectDocument,
      pages: projectDocument.pages.map((candidate) =>
        candidate.id === page.id ? nextPage : candidate
      ),
      updatedAt: new Date().toISOString(),
    });
  }

  function addDecoration(asset: DecorationAsset | TapePatternAsset) {
    const now = new Date().toISOString();
    const anchor = pageDecorationAnchor;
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
      variantId: asset.id,
    };

    writePage(upsertPageDecoration(page, decoration, now));
    setSelectedDecorationId(decoration.id);
  }

  function startTapeTool(asset: TapePatternAsset) {
    const anchor = tapeToolAnchor;
    const maskId =
      activeDecoration?.kind === "tape"
        ? getTapeMaskAsset(activeDecoration.maskId).id
        : getTapeMaskAsset(undefined).id;

    onStartTapeTool?.({
      anchor,
      height: asset.defaultHeight,
      maskId,
      title: asset.title,
      variantId: asset.id,
    });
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
      setSelectedDecorationId(
        decorations.find((decoration) => decoration.id !== decorationId)?.id ?? ""
      );
    }

    writePage(deletePageDecoration(page, decorationId, new Date().toISOString()));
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
      ? getDecorationAsset("tape", activeDecoration.variantId)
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
      <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
        <p className="m-0 text-xs font-medium text-muted-foreground">
          页面装饰
        </p>
        <h4 className="m-0 text-base font-semibold tracking-normal">
          邮戳、邮票、贴纸和胶带
        </h4>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1.1fr)_minmax(220px,0.9fr)] overflow-hidden">
        <div className="min-h-0 overflow-y-auto border-r border-border p-5">
          <DecorationAssetBrowser
            activeKind={activeKind}
            activeTapeTool={activeTapeTool}
            rollAnchor={tapeToolAnchor}
            onAdd={addDecoration}
            onRollTape={startTapeTool}
            onStopTapeRoll={onStopTapeTool}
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
                      decoration={decoration}
                      isActive={decoration.id === activeDecoration?.id}
                      key={decoration.id}
                      page={page}
                      onDelete={() => removeDecoration(decoration.id)}
                      onSelect={() => setSelectedDecorationId(decoration.id)}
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
		                            onStartTapeTool?.({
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

function DecorationAssetBrowser({
  activeKind,
  activeTapeTool,
  onAdd,
  onRollTape,
  onStopTapeRoll,
  rollAnchor,
}: {
  activeKind: PageDecorationKind;
  activeTapeTool?: ActiveTapeTool | null;
  onAdd: (asset: DecorationAsset | TapePatternAsset) => void;
  onRollTape: (asset: TapePatternAsset) => void;
  onStopTapeRoll?: () => void;
  rollAnchor: PageDecorationAnchor;
}) {
  const [selectedKind, setSelectedKind] = useState(activeKind);
  const assets = decorationAssetsByKind[selectedKind];

  useEffect(() => {
    setSelectedKind(activeKind);
  }, [activeKind]);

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
              onClick={() => setSelectedKind(tab.id)}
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
              activeTapeTool?.variantId === asset.id &&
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
  asset: DecorationAsset | TapePatternAsset;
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

function DecorationListItem({
  decoration,
  isActive,
  page,
  onDelete,
  onSelect,
}: {
  decoration: PageDecoration;
  isActive: boolean;
  page: Page;
  onDelete: () => void;
  onSelect: () => void;
}) {
  const asset = getDecorationAsset(decoration.kind, decoration.variantId);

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
        <DecorationAssetPreview
          compact
          asset={asset ?? decorationAssetsByKind.sticker[0]}
        />
        <div className="grid min-w-0 gap-0.5">
          <span className="truncate text-xs font-medium text-foreground">
            {decoration.title || asset?.title || decoration.kind}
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

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
