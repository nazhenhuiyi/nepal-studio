import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { PenLine, RotateCw, Trash2 } from "lucide-react";
import {
  canvasEditFrameClassName,
  CanvasEditLabel,
  CanvasEditIconButton,
  CanvasEditScaleHandle,
  CanvasEditToolbar,
  CanvasEditToolbarButton,
  CanvasEditToolbarLabel,
} from "@/components/canvas-edit/CanvasEditOverlay";
import { clamp } from "@/lib/math";
import { cn } from "@/lib/utils";
import { projectAssetImageSource } from "@/lib/project-asset-source";
import type { Asset, Page, PageDecoration, PageDecorationAnchor } from "@shared/types";
import { useDecorationAssets } from "./decoration-asset-context";
import {
  useDecorationEditContext,
  type ActiveTapeTool,
} from "./decoration-edit";
import { useDecorationAnchorHighlight } from "./decoration-anchor-highlight";
import {
  decorationAnchorKey,
  isSameDecorationAnchor,
  resolveDecorationAnchor,
} from "./decoration-anchors";
import {
  getDecorationAsset,
  getTapeMaskAsset,
  type PostmarkTextBox,
} from "./decoration-assets";
import { PostmarkComposite } from "./PostmarkComposite";
import { PostageStampComposite } from "./PostageStampComposite";

type PageDecorationLayerProps = {
  anchor?: PageDecorationAnchor;
  assets?: Asset[];
  className?: string;
  enablePageAnchorEditing?: boolean;
  page: Page;
  renderMode: "decorations" | "editOverlays";
};

type TapeStyle = CSSProperties & {
  WebkitMaskImage?: string;
  WebkitMaskRepeat?: string;
  WebkitMaskSize?: string;
  maskImage?: string;
  maskRepeat?: string;
  maskSize?: string;
};

type ResolvedDecorationAsset = {
  postmarkTextBox?: PostmarkTextBox;
  source: string;
  tint?: string;
  title?: string;
};

export function PageDecorationLayer({
  anchor,
  assets,
  className,
  enablePageAnchorEditing = false,
  page,
  renderMode,
}: PageDecorationLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const contextAssets = useDecorationAssets();
  const resolvedAssets = assets ?? contextAssets;
  const resolvedAnchor = anchor ?? { type: "page" as const };
  const editContext = useDecorationEditContext();
  const highlightedAnchor = useDecorationAnchorHighlight();
  const isHighlighted = highlightedAnchor
    ? isSameDecorationAnchor(highlightedAnchor, resolvedAnchor)
    : false;
  const decorations = (page.layout?.decorations ?? [])
    .filter((decoration) =>
      isSameDecorationAnchor(resolveDecorationAnchor(page, decoration), resolvedAnchor)
    )
    .sort(
      (left, right) => left.placement.zIndex - right.placement.zIndex
    );
  const canEditLocalDecorations =
    editContext.enabled &&
    (resolvedAnchor.type === "mechanismPart" || enablePageAnchorEditing) &&
    decorations.length > 0 &&
    Boolean(editContext.page && editContext.onCommitPageChange);
  const canRollTape =
    editContext.enabled &&
    editContext.activeTapeTool &&
    isSameDecorationAnchor(editContext.activeTapeTool.anchor, resolvedAnchor) &&
    Boolean(
      editContext.page &&
      editContext.onCommitPageChange &&
      editContext.onDraftPageChange
    );
  const renderDecorations = renderMode === "decorations";
  const renderEditOverlays = renderMode === "editOverlays";
  const showHighlight = renderEditOverlays && isHighlighted;
  const showLocalDecorationControls =
    renderEditOverlays && canEditLocalDecorations;
  const showTapeRollTool = renderEditOverlays && canRollTape;

  if (
    (!renderDecorations || decorations.length === 0) &&
    !showHighlight &&
    !showLocalDecorationControls &&
    !showTapeRollTool
  ) {
    return null;
  }

  return (
    <div
      aria-hidden={
        showLocalDecorationControls || showTapeRollTool ? undefined : true
      }
      ref={layerRef}
      className={cn("pointer-events-none absolute inset-0", className)}
      data-decoration-layer={decorationAnchorKey(resolvedAnchor)}
      data-decoration-layer-mode={renderMode}
    >
      {showHighlight ? <DecorationAnchorHighlight /> : null}
      {renderDecorations
        ? decorations.map((decoration) => (
            <RenderedDecoration
              assets={resolvedAssets}
              decoration={decoration}
              key={decoration.id}
            />
          ))
        : null}
      {showLocalDecorationControls ? (
        <LocalDecorationEditOverlay
          decorations={decorations}
          layerRef={layerRef}
        />
      ) : null}
      {showTapeRollTool ? (
        <TapeRollInteractionLayer layerRef={layerRef} />
      ) : null}
    </div>
  );
}

function DecorationAnchorHighlight() {
  return (
    <div
      className={cn(
        "absolute inset-0 z-[999]",
        canvasEditFrameClassName({ selected: true })
      )}
      data-decoration-anchor-highlight="true"
    />
  );
}

function RenderedDecoration({
  assets,
  decoration,
}: {
  assets: Asset[];
  decoration: PageDecoration;
}) {
  const { placement } = decoration;
  const style: CSSProperties = {
    height: placement.height,
    left: placement.x,
    top: placement.y,
    transform: `rotate(${placement.rotation}deg)`,
    transformOrigin: "center",
    width: placement.width,
    zIndex: 100 + placement.zIndex,
  };

  if (decoration.kind === "postage-stamp") {
    const asset = getResolvedProjectDecorationAsset(decoration, assets);

    return (
      <div
        className="absolute block select-none drop-shadow-[1px_2px_2px_rgba(70,48,27,0.055)]"
        data-page-decoration={decoration.id}
        data-page-decoration-kind={decoration.kind}
        style={style}
      >
        <PostageStampComposite
          composition={decoration.stampComposition}
          contentSource={asset?.source}
          decorationId={decoration.id}
          height={placement.height}
          width={placement.width}
        />
      </div>
    );
  }

  const asset = getResolvedDecorationAsset(decoration, assets);

  if (!asset) {
    return null;
  }

  if (decoration.kind === "postmark") {
    return (
      <div
        className="absolute block select-none mix-blend-multiply contrast-[1.18] saturate-[1.16]"
        data-page-decoration={decoration.id}
        data-page-decoration-kind={decoration.kind}
        style={style}
      >
        <PostmarkComposite
          decorationId={decoration.id}
          height={placement.height}
          source={asset.source}
          text={decoration.text}
          textBox={asset.postmarkTextBox}
          tint={decoration.tint ?? asset.tint}
          width={placement.width}
        />
      </div>
    );
  }

  if (decoration.kind === "tape") {
    const mask = getTapeMaskAsset(decoration.maskId);
    const tapeStyle: TapeStyle = {
      ...style,
      WebkitMaskImage: `url(${mask.source})`,
      WebkitMaskRepeat: "no-repeat",
      WebkitMaskSize: "100% 100%",
      backgroundImage: `url(${asset.source})`,
      backgroundRepeat: "repeat-x",
      backgroundSize: "auto 100%",
      maskImage: `url(${mask.source})`,
      maskRepeat: "no-repeat",
      maskSize: "100% 100%",
      opacity: 1,
    };

    return (
      <div
        className="absolute rounded-[2px] shadow-[0_1px_2px_rgba(75,52,26,0.08)] mix-blend-multiply"
        data-page-decoration={decoration.id}
        data-page-decoration-kind={decoration.kind}
        style={tapeStyle}
      />
    );
  }

  return (
    <img
      alt=""
      className="absolute block select-none object-contain drop-shadow-[0_1px_1px_rgba(70,48,27,0.06)]"
      data-page-decoration={decoration.id}
      data-page-decoration-kind={decoration.kind}
      draggable={false}
      src={asset.source}
      style={style}
    />
  );
}

function getResolvedProjectDecorationAsset(
  decoration: PageDecoration,
  assets: Asset[]
) {
  const assetRef = decoration.assetRef;

  if (assetRef?.source !== "project") {
    return null;
  }

  const projectAsset = assets.find(
    (asset) => asset.id === assetRef.assetId
  );
  const source = projectAssetImageSource(projectAsset);

  if (!source) {
    return null;
  }

  return {
    source,
    title: decoration.title || fieldText(projectAsset?.title),
  };
}

function getResolvedDecorationAsset(
  decoration: PageDecoration,
  assets: Asset[]
): ResolvedDecorationAsset | undefined {
  const assetRef = decoration.assetRef;

  if (assetRef?.source === "project") {
    const projectAsset = assets.find(
      (asset) => asset.id === assetRef.assetId
    );
    const source = projectAssetImageSource(projectAsset);

    if (source) {
      return {
        source,
        title: decoration.title || fieldText(projectAsset?.title),
      };
    }
  }

  return getDecorationAsset(decoration.kind, decoration.decorationAssetId);
}

function fieldText(field?: { value: string }) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

type LocalPoint = {
  x: number;
  y: number;
};

type LocalTransformKind = "move" | "rotate" | "scale";

type LocalTransformState = {
  captureElement: HTMLElement;
  centerPoint: LocalPoint;
  decorationId: string;
  hasMoved: boolean;
  kind: LocalTransformKind;
  latestPage: Page;
  latestPlacement: PageDecoration["placement"];
  pointerId: number;
  sourcePage: Page;
  startAngle: number;
  startDistance: number;
  startPlacement: PageDecoration["placement"];
  startPoint: LocalPoint;
};

type TapeRollState = {
  captureElement: HTMLElement;
  decorationId: string;
  hasMoved: boolean;
  latestDecoration: PageDecoration;
  latestPage: Page;
  pointerId: number;
  sourcePage: Page;
  startPoint: LocalPoint;
  tool: ActiveTapeTool;
};

function TapeRollInteractionLayer({
  layerRef,
}: {
  layerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const editContext = useDecorationEditContext();
  const rollRef = useRef<TapeRollState | null>(null);

  function beginRoll(event: PointerEvent<HTMLDivElement>) {
    const sourcePage = editContext.page;
    const tool = editContext.activeTapeTool;
    const startPoint = pointFromEvent(event, layerRef.current);

    if (!sourcePage || !tool || !startPoint) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    safeSetPointerCapture(event.currentTarget, event.pointerId);

    const now = new Date().toISOString();
    const decorationId = `decoration-${now.replace(/\D/g, "").slice(0, 14)}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    const decoration: PageDecoration = {
      anchor: tool.anchor,
      createdAt: now,
      id: decorationId,
      kind: "tape",
      maskId: tool.maskId,
      placement: placementForTapeRoll(
        startPoint,
        startPoint,
        tool,
        nextDecorationZIndex(sourcePage)
      ),
      title: tool.title,
      updatedAt: now,
      decorationAssetId: tool.decorationAssetId,
    };

    rollRef.current = {
      captureElement: event.currentTarget,
      decorationId,
      hasMoved: false,
      latestDecoration: decoration,
      latestPage: sourcePage,
      pointerId: event.pointerId,
      sourcePage,
      startPoint,
      tool,
    };
  }

  function continueRoll(event: PointerEvent<HTMLDivElement>) {
    const roll = rollRef.current;

    if (!roll || roll.pointerId !== event.pointerId) {
      return;
    }

    const nextPoint = pointFromEvent(event, layerRef.current);

    if (!nextPoint) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const distance = distanceBetween(roll.startPoint, nextPoint);

    if (distance < 8) {
      return;
    }

    const nextDecoration: PageDecoration = {
      ...roll.latestDecoration,
      placement: placementForTapeRoll(
        roll.startPoint,
        nextPoint,
        roll.tool,
        roll.latestDecoration.placement.zIndex
      ),
    };
    const nextPage = upsertDecoration(roll.sourcePage, nextDecoration);

    roll.hasMoved = true;
    roll.latestDecoration = nextDecoration;
    roll.latestPage = nextPage;
    editContext.onDraftPageChange?.(nextPage);
  }

  function endRoll(event: PointerEvent<HTMLDivElement>) {
    const roll = rollRef.current;

    if (!roll || roll.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (roll.captureElement.hasPointerCapture(event.pointerId)) {
      roll.captureElement.releasePointerCapture(event.pointerId);
    }

    rollRef.current = null;

    if (!roll.hasMoved) {
      editContext.onDraftPageChange?.(roll.sourcePage);
      return;
    }

    const now = new Date().toISOString();
    const committedDecoration: PageDecoration = {
      ...roll.latestDecoration,
      updatedAt: now,
    };
    const committedPage = upsertDecoration(
      roll.sourcePage,
      committedDecoration,
      now
    );

    editContext.onCommitPageChange?.(committedPage);
    editContext.onSelectNode?.({
      type: "decoration",
      decorationId: roll.decorationId,
    });
    editContext.onTapeToolCommit?.(roll.decorationId);
  }

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-[1200] touch-none cursor-crosshair"
      data-decoration-tape-roll-tool="true"
      role="presentation"
      onPointerCancel={endRoll}
      onPointerDown={beginRoll}
      onPointerMove={continueRoll}
      onPointerUp={endRoll}
    >
      <CanvasEditLabel
        className="pointer-events-none absolute left-2 top-2 max-w-[calc(100%-16px)]"
        meta="工具"
        text="拖拽铺胶带"
        tone="tool"
      />
    </div>
  );
}

function LocalDecorationEditOverlay({
  decorations,
  layerRef,
}: {
  decorations: PageDecoration[];
  layerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const editContext = useDecorationEditContext();
  const transformRef = useRef<LocalTransformState | null>(null);
  const [selectedDecorationId, setSelectedDecorationId] = useState("");

  useEffect(() => {
    if (
      selectedDecorationId &&
      !decorations.some((decoration) => decoration.id === selectedDecorationId)
    ) {
      setSelectedDecorationId("");
      editContext.onSelectNode?.(null);
    }
  }, [decorations, editContext, selectedDecorationId]);

  function selectDecoration(decorationId: string) {
    setSelectedDecorationId(decorationId);
    editContext.onSelectNode?.({ type: "decoration", decorationId });
  }

  function beginTransform(
    event: PointerEvent<HTMLElement>,
    decoration: PageDecoration,
    kind: LocalTransformKind
  ) {
    const sourcePage = editContext.page;
    const startPoint = pointFromEvent(event, layerRef.current);

    if (!sourcePage || !startPoint) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    selectDecoration(decoration.id);
    safeSetPointerCapture(event.currentTarget, event.pointerId);

    const centerPoint = centerOfPlacement(decoration.placement);
    transformRef.current = {
      captureElement: event.currentTarget,
      centerPoint,
      decorationId: decoration.id,
      hasMoved: false,
      kind,
      latestPage: sourcePage,
      latestPlacement: decoration.placement,
      pointerId: event.pointerId,
      sourcePage,
      startAngle: angleBetween(centerPoint, startPoint),
      startDistance: Math.max(
        1,
        distanceBetween(
          { x: decoration.placement.x, y: decoration.placement.y },
          startPoint
        )
      ),
      startPlacement: decoration.placement,
      startPoint,
    };
  }

  function continueTransform(event: PointerEvent<HTMLElement>) {
    const transform = transformRef.current;

    if (!transform || transform.pointerId !== event.pointerId) {
      return;
    }

    const nextPoint = pointFromEvent(event, layerRef.current);
    const localSize = sizeFromLayer(layerRef.current);

    if (!nextPoint || !localSize) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const nextPlacement = placementForLocalTransform(
      transform,
      nextPoint,
      localSize
    );

    if (!hasPlacementChanged(transform.startPlacement, nextPlacement)) {
      return;
    }

    const nextPage = updateDecorationPlacement(
      transform.sourcePage,
      transform.decorationId,
      nextPlacement
    );

    transform.hasMoved = true;
    transform.latestPage = nextPage;
    transform.latestPlacement = nextPlacement;
    editContext.onDraftPageChange?.(nextPage);
  }

  function endTransform(event: PointerEvent<HTMLElement>) {
    const transform = transformRef.current;

    if (!transform || transform.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (transform.captureElement.hasPointerCapture(event.pointerId)) {
      transform.captureElement.releasePointerCapture(event.pointerId);
    }

    transformRef.current = null;

    if (!transform.hasMoved) {
      return;
    }

    editContext.onCommitPageChange?.(
      updateDecorationPlacement(
        transform.latestPage,
        transform.decorationId,
        transform.latestPlacement,
        new Date().toISOString()
      )
    );
  }

  return (
    <div
      className="absolute inset-0 z-[1100]"
      data-decoration-local-edit-layer="true"
    >
      {decorations.map((decoration) => {
        const isSelected = selectedDecorationId === decoration.id;
        const label = decoration.title || decoration.kind;

        return (
          <LocalDecorationEditHandle
            isSelected={isSelected}
            key={decoration.id}
            label={label}
            placement={decoration.placement}
            onDelete={
              editContext.onDeleteDecoration
                ? () => {
                    setSelectedDecorationId("");
                    editContext.onSelectNode?.(null);
                    editContext.onDeleteDecoration?.(decoration.id);
                  }
                : undefined
            }
            onDoubleClick={() => editContext.onEditDecoration?.(decoration.id)}
            onEdit={() => editContext.onEditDecoration?.(decoration.id)}
            onMovePointerDown={(event) =>
              beginTransform(event, decoration, "move")
            }
            onPointerCancel={endTransform}
            onPointerMove={continueTransform}
            onPointerUp={endTransform}
            onRotatePointerDown={(event) =>
              beginTransform(event, decoration, "rotate")
            }
            onScalePointerDown={(event) =>
              beginTransform(event, decoration, "scale")
            }
            onSelect={() => selectDecoration(decoration.id)}
          />
        );
      })}
    </div>
  );
}

type LocalDecorationEditHandleProps = {
  isSelected: boolean;
  label: string;
  onDelete?: () => void;
  onDoubleClick: () => void;
  onEdit: () => void;
  onMovePointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLDivElement>) => void;
  onRotatePointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onScalePointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onSelect: () => void;
  placement: PageDecoration["placement"];
};

function LocalDecorationEditHandle({
  isSelected,
  label,
  onDelete,
  onDoubleClick,
  onEdit,
  onMovePointerDown,
  onPointerCancel,
  onPointerMove,
  onPointerUp,
  onRotatePointerDown,
  onScalePointerDown,
  onSelect,
  placement,
}: LocalDecorationEditHandleProps) {
  const style: CSSProperties = {
    height: placement.height,
    left: placement.x,
    top: placement.y,
    transform: `rotate(${placement.rotation}deg)`,
    transformOrigin: "center",
    width: placement.width,
    zIndex: isSelected ? 500 : 100 + placement.zIndex,
  };
  const readableStyle: CSSProperties = {
    transform: `rotate(${-placement.rotation}deg)`,
    transformOrigin: "left center",
  };

  return (
    <div
      className={cn(
        "pointer-events-auto absolute touch-none",
        canvasEditFrameClassName({ selected: isSelected })
      )}
      data-decoration-local-edit-handle="true"
      role="button"
      style={style}
      tabIndex={0}
      title={`装饰：${label}`}
      onDoubleClick={(event) => {
        event.stopPropagation();
        onDoubleClick();
      }}
      onPointerCancel={onPointerCancel}
      onPointerDown={(event) => {
        onSelect();
        onMovePointerDown(event);
      }}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
    >
      {!isSelected ? (
        <CanvasEditIconButton
          aria-label={`编辑装饰：${label}`}
          className="absolute -left-3 -top-3"
          style={readableStyle}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
        />
      ) : null}
      {isSelected ? (
        <>
          <CanvasEditScaleHandle
            title={`缩放装饰：${label}`}
            onPointerDown={onScalePointerDown}
          />
          <LocalDecorationToolbar
            label={label}
            onDelete={onDelete}
            onEdit={onEdit}
            onRotatePointerDown={onRotatePointerDown}
          />
        </>
      ) : null}
    </div>
  );
}

function LocalDecorationToolbar({
  label,
  onDelete,
  onEdit,
  onRotatePointerDown,
}: {
  label: string;
  onDelete?: () => void;
  onEdit: () => void;
  onRotatePointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
}) {
  return (
    <CanvasEditToolbar className="absolute left-2 top-2">
      <CanvasEditToolbarLabel icon={null} text="装饰" />
      <CanvasEditToolbarButton
        icon={PenLine}
        title={`编辑装饰：${label}`}
        onClick={(event) => {
          event.stopPropagation();
          onEdit();
        }}
      />
      <CanvasEditToolbarButton
        icon={RotateCw}
        title={`旋转装饰：${label}`}
        onPointerDown={onRotatePointerDown}
      />
      {onDelete ? (
        <CanvasEditToolbarButton
          destructive
          icon={Trash2}
          title={`删除装饰：${label}`}
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
        />
      ) : null}
    </CanvasEditToolbar>
  );
}

function placementForLocalTransform(
  transform: LocalTransformState,
  nextPoint: LocalPoint,
  localSize: { height: number; width: number }
) {
  if (transform.kind === "scale") {
    const scale =
      distanceBetween(
        { x: transform.startPlacement.x, y: transform.startPlacement.y },
        nextPoint
      ) / transform.startDistance;

    return scalePlacementFromCorner(transform.startPlacement, scale, localSize);
  }

  if (transform.kind === "rotate") {
    const nextAngle = angleBetween(transform.centerPoint, nextPoint);
    const delta = radiansToDegrees(nextAngle - transform.startAngle);

    return {
      ...transform.startPlacement,
      rotation: normalizeRotation(transform.startPlacement.rotation + delta),
    };
  }

  return clampPlacementToLocal(
    {
      ...transform.startPlacement,
      x: transform.startPlacement.x + nextPoint.x - transform.startPoint.x,
      y: transform.startPlacement.y + nextPoint.y - transform.startPoint.y,
    },
    localSize
  );
}

function pointFromEvent(
  event: PointerEvent<HTMLElement>,
  layer: HTMLDivElement | null
) {
  const rect = layer?.getBoundingClientRect();
  const localSize = sizeFromLayer(layer);

  if (!rect || !localSize || rect.width === 0 || rect.height === 0) {
    return null;
  }

  return {
    x: ((event.clientX - rect.left) / rect.width) * localSize.width,
    y: ((event.clientY - rect.top) / rect.height) * localSize.height,
  };
}

function sizeFromLayer(layer: HTMLDivElement | null) {
  if (!layer) {
    return null;
  }

  const rect = layer.getBoundingClientRect();
  const width = layer.offsetWidth || rect.width;
  const height = layer.offsetHeight || rect.height;

  if (width <= 0 || height <= 0) {
    return null;
  }

  return { height, width };
}

function placementForTapeRoll(
  startPoint: LocalPoint,
  endPoint: LocalPoint,
  tool: ActiveTapeTool,
  zIndex: number
): PageDecoration["placement"] {
  const width = Math.max(24, distanceBetween(startPoint, endPoint));
  const height = tool.height;
  const centerX = (startPoint.x + endPoint.x) / 2;
  const centerY = (startPoint.y + endPoint.y) / 2;
  const rotation = normalizeRotation(
    radiansToDegrees(Math.atan2(endPoint.y - startPoint.y, endPoint.x - startPoint.x))
  );

  return {
    height: Number(height.toFixed(1)),
    rotation,
    width: Number(width.toFixed(1)),
    x: Number((centerX - width / 2).toFixed(1)),
    y: Number((centerY - height / 2).toFixed(1)),
    zIndex,
  };
}

function nextDecorationZIndex(page: Page) {
  return (
    Math.max(
      0,
      ...(page.layout?.decorations ?? []).map(
        (decoration) => decoration.placement.zIndex
      )
    ) + 1
  );
}

function upsertDecoration(
  page: Page,
  decoration: PageDecoration,
  updatedAt?: string
): Page {
  const decorations = page.layout?.decorations ?? [];
  const didReplace = decorations.some(
    (candidate) => candidate.id === decoration.id
  );
  const nextDecorations = didReplace
    ? decorations.map((candidate) =>
        candidate.id === decoration.id ? decoration : candidate
      )
    : [...decorations, decoration];

  return {
    ...page,
    layout: {
      ...page.layout,
      decorations: nextDecorations,
    },
    updatedAt: updatedAt ?? page.updatedAt,
  };
}

function updateDecorationPlacement(
  page: Page,
  decorationId: string,
  placement: PageDecoration["placement"],
  updatedAt?: string
): Page {
  return {
    ...page,
    layout: {
      ...page.layout,
      decorations: (page.layout?.decorations ?? []).map((decoration) =>
        decoration.id === decorationId
          ? {
              ...decoration,
              placement,
              updatedAt: updatedAt ?? decoration.updatedAt,
            }
          : decoration
      ),
    },
    updatedAt: updatedAt ?? page.updatedAt,
  };
}

function scalePlacementFromCorner(
  placement: PageDecoration["placement"],
  scale: number,
  localSize: { height: number; width: number },
  minSize = 24
) {
  const nextScale = Number.isFinite(scale) ? Math.max(scale, 0.05) : 1;

  return clampPlacementToLocal(
    {
      ...placement,
      height: Math.max(minSize, placement.height * nextScale),
      width: Math.max(minSize, placement.width * nextScale),
    },
    localSize
  );
}

function clampPlacementToLocal(
  placement: PageDecoration["placement"],
  localSize: { height: number; width: number }
) {
  const width = Math.max(1, Math.min(placement.width, localSize.width));
  const height = Math.max(1, Math.min(placement.height, localSize.height));

  return {
    ...placement,
    height,
    width,
    x: clamp(placement.x, 0, localSize.width - width),
    y: clamp(placement.y, 0, localSize.height - height),
  };
}

function centerOfPlacement(placement: PageDecoration["placement"]): LocalPoint {
  return {
    x: placement.x + placement.width / 2,
    y: placement.y + placement.height / 2,
  };
}

function angleBetween(center: LocalPoint, point: LocalPoint) {
  return Math.atan2(point.y - center.y, point.x - center.x);
}

function distanceBetween(first: LocalPoint, second: LocalPoint) {
  return Math.hypot(second.x - first.x, second.y - first.y);
}

function safeSetPointerCapture(element: HTMLElement, pointerId: number) {
  try {
    element.setPointerCapture(pointerId);
  } catch {
    // Synthetic Electron/CDP pointer events may not be registered as active
    // pointers. Keep the interaction state alive when move/up reach the layer.
  }
}

function radiansToDegrees(value: number) {
  return (value * 180) / Math.PI;
}

function normalizeRotation(rotation: number) {
  if (!Number.isFinite(rotation)) {
    return 0;
  }

  const normalized = ((((rotation + 180) % 360) + 360) % 360) - 180;

  return Number(normalized.toFixed(1));
}

function hasPlacementChanged(
  previous: PageDecoration["placement"],
  next: PageDecoration["placement"]
) {
  return (
    previous.x !== next.x ||
    previous.y !== next.y ||
    previous.width !== next.width ||
    previous.height !== next.height ||
    previous.rotation !== next.rotation ||
    previous.zIndex !== next.zIndex
  );
}
