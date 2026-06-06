import {
  useEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { PenLine, RotateCw, X } from "lucide-react";
import {
  CanvasEditBadge,
  canvasEditFrameClassName,
  CanvasEditIconButton,
  CanvasEditItemChip,
  CanvasEditScaleHandle,
  CanvasEditToolbar,
  CanvasEditToolbarButton,
  CanvasEditToolbarLabel,
} from "@/components/canvas-edit/CanvasEditOverlay";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
import {
  isSamePageDecorationAnchor as isSameDecorationAnchor,
  persistedPageDecorationAnchor,
  pageDecorationAnchorKey as decorationAnchorKey,
} from "@shared/page-decoration-anchor";
import { clamp } from "@/lib/math";
import { cn } from "@/lib/utils";
import type {
  Page,
  PageDecorationAnchor,
  PageLayoutPlacement,
  MechanismMaterialPresetId,
} from "@shared/types";
import { MechanismImageMaterialOverlay } from "../materials/mechanism-materials";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  applyCanvasNodePlacement,
  type CanvasNodeRef,
} from "@/components/mechanisms/canvas/canvas-node-placement";
import {
  normalizePlacementRotation,
  scalePlacementFromCorner,
} from "@/components/mechanisms/canvas/canvas-placement";
import { textTargetKey } from "@/components/mechanisms/canvas/page-text-layout";
import { useCanvasEditController } from "./canvas-edit-context";
import {
  isMechanismAssetSlot,
  updateMechanismAssetSlotIds,
} from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";

export type PageSurfacePass = "content" | "decorations" | "editOverlays";

export type PageSurfaceItemBinding =
  | { type: "mechanismSlot"; slotId: string }
  | { type: "mechanismCollectionField"; slotId: string; fieldId: string }
  | { type: "pageField"; field: "title" | "story" };

type PageSurfaceItemBase = {
  anchor: PageDecorationAnchor;
  id: string;
  label: string;
  placement: PageLayoutPlacement;
};

export type PageSurfaceAssetContentItem = PageSurfaceItemBase & {
  binding: Extract<PageSurfaceItemBinding, { type: "mechanismSlot" }>;
  renderAs: {
    assetIds?: string[];
    hasContent?: boolean;
    imageFit?: "contain" | "cover";
    kind: "asset-content";
    materialPresetId?: MechanismMaterialPresetId;
    placeholderLayerName?: string;
    slotType?: "asset" | "assetCollection";
    source: string;
  };
  role: "primary-content";
};

export type PageSurfaceEditTargetItem = PageSurfaceItemBase & {
  binding: Extract<PageSurfaceItemBinding, { type: "mechanismSlot" }>;
  renderAs: {
    assetIds?: string[];
    hasContent?: boolean;
    kind: "edit-target";
    slotType?: "asset" | "assetCollection";
  };
  role: "primary-content";
};

export type PageSurfaceTextContentItem = PageSurfaceItemBase & {
  binding: PageSurfaceItemBinding;
  renderAs: {
    editWhenEmpty?: boolean;
    kind: "text-content";
    node: PageTextLayerNode;
  };
  role: "text";
};

export type PageSurfaceItem =
  | PageSurfaceAssetContentItem
  | PageSurfaceEditTargetItem
  | PageSurfaceTextContentItem;

type PageSurfaceLayerProps = {
  anchor?: PageDecorationAnchor;
  className?: string;
  items: PageSurfaceItem[];
  layerName?: string;
  page: Page;
  pass: PageSurfacePass;
};

type PageSurfaceItemLayerProps = Omit<PageSurfaceLayerProps, "pass"> & {
  pass: Exclude<PageSurfacePass, "decorations">;
};

type SurfaceLayerFrameProps = PageSurfaceLayerProps & {
  decorationMode?: "decorations" | "editOverlays";
};

type LocalPoint = {
  x: number;
  y: number;
};

type SurfaceTransformKind = "move" | "rotate" | "scale";

type SurfaceTransformState = {
  centerPoint: LocalPoint;
  hasMoved: boolean;
  item: PageSurfaceTextContentItem;
  kind: SurfaceTransformKind;
  latestLocalPlacement: PageLayoutPlacement;
  latestPage: Page;
  pointerId: number;
  sourcePage: Page;
  startAngle: number;
  startDistance: number;
  startLocalPlacement: PageLayoutPlacement;
  startPoint: LocalPoint;
};

export function PageSurfaceLayer({
  anchor,
  className,
  items,
  layerName,
  page,
  pass,
}: PageSurfaceLayerProps) {
  return (
    <SurfaceLayerFrame
      anchor={anchor}
      className={className}
      decorationMode={
        pass === "decorations" || pass === "editOverlays" ? pass : undefined
      }
      items={items}
      layerName={layerName}
      page={page}
      pass={pass}
    />
  );
}

export function PageSurfaceItemLayer({
  anchor,
  className,
  items,
  layerName,
  page,
  pass,
}: PageSurfaceItemLayerProps) {
  return (
    <SurfaceLayerFrame
      anchor={anchor}
      className={className}
      items={items}
      layerName={layerName}
      page={page}
      pass={pass}
    />
  );
}

function SurfaceLayerFrame({
  anchor,
  className,
  decorationMode,
  items,
  layerName,
  page,
  pass,
}: SurfaceLayerFrameProps) {
  const resolvedAnchor = anchor ?? { type: "page" as const };
  const anchorKey = decorationAnchorKey(resolvedAnchor);
  const surfaceItems = itemsForAnchor(items, resolvedAnchor);
  const hasDecorationPass = Boolean(decorationMode);
  const hasContentItems = hasSurfaceContentItems(pass, surfaceItems);
  const hasEditItems = hasSurfaceEditItems(pass, surfaceItems);

  if (!hasContentItems && !hasEditItems && !hasDecorationPass) {
    return null;
  }

  return (
    <div
      className={cn("pointer-events-none absolute inset-0", className)}
      data-surface-layer={anchorKey}
      data-surface-layer-name={layerName}
      data-surface-layer-pass={pass}
    >
      {pass === "content" ? (
        <SurfaceContentLayer anchorKey={anchorKey} items={surfaceItems} />
      ) : null}
      {hasDecorationPass ? (
        <PageDecorationLayer
          anchor={resolvedAnchor}
          enablePageAnchorEditing
          page={page}
          renderMode={decorationMode ?? "decorations"}
        />
      ) : null}
      {hasEditItems ? (
        <SurfaceEditOverlay
          items={surfaceItems}
          page={page}
        />
      ) : null}
    </div>
  );
}

function itemsForAnchor(
  items: PageSurfaceItem[],
  anchor: PageDecorationAnchor
) {
  return items
    .filter((item) => isSameDecorationAnchor(item.anchor, anchor))
    .sort((left, right) => left.placement.zIndex - right.placement.zIndex);
}

function hasSurfaceContentItems(
  pass: PageSurfacePass,
  items: PageSurfaceItem[]
) {
  return (
    pass === "content" &&
    items.some(
      (item) =>
        item.role === "text" ||
        (item.role === "primary-content" &&
          item.renderAs.kind === "asset-content")
    )
  );
}

function hasSurfaceEditItems(pass: PageSurfacePass, items: PageSurfaceItem[]) {
  return (
    pass === "editOverlays" &&
    items.some((item) => item.role === "primary-content" || item.role === "text")
  );
}

function SurfaceContentLayer({
  anchorKey,
  items,
}: {
  anchorKey: string;
  items: PageSurfaceItem[];
}) {
  const assetItems = items.filter(
    (item): item is PageSurfaceAssetContentItem =>
      item.role === "primary-content" &&
      item.renderAs.kind === "asset-content"
  );
  const textItems = items.filter(
    (item): item is PageSurfaceTextContentItem => item.role === "text"
  );

  return (
    <>
      {assetItems.map((item) => (
        <SurfaceAssetContent item={item} key={item.id} />
      ))}
      {textItems.length > 0 ? (
        <PageTextLayer
          layerName={`surface:${anchorKey}`}
          nodes={textItems.map((item) => item.renderAs.node)}
        />
      ) : null}
    </>
  );
}

function SurfaceAssetContent({ item }: { item: PageSurfaceAssetContentItem }) {
  const { placement, renderAs } = item;
  const style = placementStyle(placement);

  return (
    <div
      className="absolute overflow-hidden rounded-[6px]"
      data-surface-item={item.id}
      data-surface-item-render={renderAs.kind}
      data-surface-item-role={item.role}
      style={style}
    >
      {renderAs.source ? (
        <>
          <img
            alt=""
            className={cn(
              "absolute inset-0 size-full",
              renderAs.imageFit === "cover" ? "object-cover" : "object-contain"
            )}
            draggable={false}
            src={renderAs.source}
          />
          {renderAs.materialPresetId ? (
            <MechanismImageMaterialOverlay
              className="opacity-[0.1]"
              presetId={renderAs.materialPresetId}
              source={renderAs.source}
            />
          ) : null}
        </>
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_26%,rgba(255,255,255,0.45),transparent_30%),linear-gradient(180deg,rgba(255,255,255,0.24),rgba(116,72,30,0.05))]"
          data-surface-item-placeholder={renderAs.placeholderLayerName ?? item.id}
        />
      )}
    </div>
  );
}

function SurfaceEditOverlay({
  items,
  page,
}: {
  items: PageSurfaceItem[];
  page: Page;
}) {
  const editController = useCanvasEditController();
  const layerRef = useRef<HTMLDivElement>(null);
  const selectCanvasNodeRef = useRef(editController.onSelectCanvasNode);
  const transformRef = useRef<SurfaceTransformState | null>(null);
  const canEdit = Boolean(
    editController.canEditCanvas &&
    editController.onCommitPageChange &&
    editController.onDraftPageChange
  );
  const selectedTextKey = selectedCanvasTextItemKey(
    editController.selectedCanvasNode
  );
  const assetItems = useMemo(
    () =>
      items.filter(
        (item): item is PageSurfaceAssetContentItem | PageSurfaceEditTargetItem =>
          item.role === "primary-content"
      ),
    [items]
  );
  const textItems = useMemo(
    () =>
      items.filter(
        (item): item is PageSurfaceTextContentItem =>
          item.role === "text" &&
          !item.renderAs.node.hidden &&
          (item.renderAs.editWhenEmpty || Boolean(item.renderAs.node.text.trim()))
      ),
    [items]
  );

  useEffect(() => {
    selectCanvasNodeRef.current = editController.onSelectCanvasNode;
  }, [editController.onSelectCanvasNode]);

  useEffect(() => {
    transformRef.current = null;
    selectCanvasNodeRef.current?.(null);
  }, [page.id]);

  if (!editController.canEditCanvas) {
    return null;
  }

  function selectTextItem(item: PageSurfaceTextContentItem) {
    const anchor = textTargetAnchor(item.anchor);
    const node: CanvasNodeRef = {
      ...(anchor ? { anchor } : {}),
      binding: item.renderAs.node.binding,
      type: "text",
    };

    editController.onSelectCanvasNode?.(node);
  }

  function beginTransform(
    event: PointerEvent<HTMLElement>,
    item: PageSurfaceTextContentItem,
    kind: SurfaceTransformKind
  ) {
    if (!canEdit) {
      return;
    }

    const startPoint = pointFromEvent(event, layerRef.current);
    const layer = layerRef.current;

    if (!startPoint || !layer) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    selectTextItem(item);

    try {
      layer.setPointerCapture(event.pointerId);
    } catch {
      // Synthetic Electron/CDP pointer events do not always register as active
      // pointers. The transform still works when move/up events reach this layer.
    }

    const centerPoint = centerOfPlacement(item.placement);
    transformRef.current = {
      centerPoint,
      hasMoved: false,
      item,
      kind,
      latestLocalPlacement: item.placement,
      latestPage: page,
      pointerId: event.pointerId,
      sourcePage: page,
      startAngle: angleBetween(centerPoint, startPoint),
      startDistance: Math.max(
        1,
        distanceBetween({ x: item.placement.x, y: item.placement.y }, startPoint)
      ),
      startLocalPlacement: item.placement,
      startPoint,
    };
  }

  function continueTransform(event: PointerEvent<HTMLDivElement>) {
    const transform = transformRef.current;

    if (!transform || transform.pointerId !== event.pointerId || !canEdit) {
      return;
    }

    const nextPoint = pointFromEvent(event, layerRef.current);
    const localSize = sizeFromLayer(layerRef.current);

    if (!nextPoint || !localSize) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const nextLocalPlacement = placementForTransform(
      transform,
      nextPoint,
      localSize
    );

    if (!hasPlacementChanged(transform.startLocalPlacement, nextLocalPlacement)) {
      return;
    }

    const nextPage = applySurfaceTextPlacement(
      transform.sourcePage,
      transform.item,
      nextLocalPlacement
    );

    transform.hasMoved = true;
    transform.latestLocalPlacement = nextLocalPlacement;
    transform.latestPage = nextPage;
    editController.onDraftPageChange?.(nextPage);
  }

  function endTransform(event: PointerEvent<HTMLDivElement>) {
    const transform = transformRef.current;

    if (!transform || transform.pointerId !== event.pointerId || !canEdit) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const layer = layerRef.current;

    if (layer?.hasPointerCapture(event.pointerId)) {
      layer.releasePointerCapture(event.pointerId);
    }

    transformRef.current = null;

    if (!transform.hasMoved) {
      return;
    }

    editController.onCommitPageChange?.(
      applySurfaceTextPlacement(
        transform.latestPage,
        transform.item,
        transform.latestLocalPlacement,
        new Date().toISOString()
      )
    );
  }

  return (
    <div
      ref={layerRef}
      className="absolute inset-0 z-[1100]"
      data-surface-edit-layer="true"
      onPointerCancel={endTransform}
      onPointerMove={continueTransform}
      onPointerUp={endTransform}
    >
      {assetItems.map((item) => (
        <SurfaceSlotHandle
          item={item}
          key={item.id}
          page={page}
          onCommitPageChange={editController.onCommitPageChange}
          onEditSlot={editController.onEditSlot}
        />
      ))}
      {textItems.map((item) => {
        const selected = selectedTextKey === surfaceTextItemKey(item);

        return (
          <SurfaceTextHandle
            item={item}
            key={item.id}
            selected={selected}
            onDoubleClick={() =>
              editController.onEditText?.(
                item.renderAs.node.binding,
                textTargetAnchor(item.anchor)
              )
            }
            onEdit={() =>
              editController.onEditText?.(
                item.renderAs.node.binding,
                textTargetAnchor(item.anchor)
              )
            }
            onMovePointerDown={(event) => beginTransform(event, item, "move")}
            onRotatePointerDown={(event) => beginTransform(event, item, "rotate")}
            onScalePointerDown={(event) => beginTransform(event, item, "scale")}
            onSelect={() => selectTextItem(item)}
          />
        );
      })}
    </div>
  );
}

function SurfaceSlotHandle({
  item,
  onCommitPageChange,
  onEditSlot,
  page,
}: {
  item: PageSurfaceAssetContentItem | PageSurfaceEditTargetItem;
  onCommitPageChange?: (page: Page) => void;
  onEditSlot?: (slotId: string) => void;
  page: Page;
}) {
  const hasAsset =
    item.renderAs.hasContent ??
    (item.renderAs.kind === "asset-content" ? Boolean(item.renderAs.source) : false);
  const assetIds = item.renderAs.assetIds ?? [];
  const isAssetCollection = item.renderAs.slotType === "assetCollection";

  function removeSlotAsset(assetId: string) {
    if (!onCommitPageChange) {
      return;
    }

    const template = getMechanismTemplate(page.mechanism.templateId);
    const slot = template?.contentSlots.find(
      (candidate) => candidate.id === item.binding.slotId
    );

    if (!slot || !isMechanismAssetSlot(slot)) {
      return;
    }

    onCommitPageChange(
      updateMechanismAssetSlotIds({
        assetIds: assetIds.filter((candidate) => candidate !== assetId),
        page,
        slot,
        updatedAt: new Date().toISOString(),
      })
    );
  }

  return (
    <div
      className={cn(
        "pointer-events-none absolute",
        canvasEditFrameClassName({
          tone: hasAsset ? "content" : "empty",
        })
      )}
      data-surface-edit-item={item.id}
      data-surface-edit-handle="true"
      data-surface-edit-render={item.renderAs.kind}
      data-surface-edit-role={item.role}
      style={placementStyle(item.placement)}
    >
      <CanvasEditIconButton
        aria-label={`编辑插槽：${item.label}`}
        className="absolute -left-3 -top-3"
        tone={hasAsset ? "content" : "empty"}
        onClick={(event) => {
          event.stopPropagation();
          onEditSlot?.(item.binding.slotId);
        }}
      />
      {isAssetCollection ? (
        <div className="pointer-events-auto absolute bottom-2 left-2 right-2 flex flex-wrap items-center gap-1">
          <CanvasEditBadge>
            {assetIds.length} 项
          </CanvasEditBadge>
          {assetIds.slice(0, 5).map((assetId, index) => (
            <CanvasEditItemChip key={`${assetId}-${index}`}>
              <span className="px-1.5 py-1">{index + 1}</span>
              <button
                aria-label={`从${item.label}移除第 ${index + 1} 项`}
                className="grid size-7 place-items-center text-muted-foreground hover:bg-muted hover:text-foreground"
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  removeSlotAsset(assetId);
                }}
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </CanvasEditItemChip>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function SurfaceTextHandle({
  item,
  onDoubleClick,
  onEdit,
  onMovePointerDown,
  onRotatePointerDown,
  onScalePointerDown,
  onSelect,
  selected,
}: {
  item: PageSurfaceTextContentItem;
  onDoubleClick: () => void;
  onEdit: () => void;
  onMovePointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onRotatePointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onScalePointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onSelect: () => void;
  selected: boolean;
}) {
  return (
    <div
      className={cn(
        "pointer-events-auto absolute",
        canvasEditFrameClassName({ selected })
      )}
      data-surface-edit-item={item.id}
      data-surface-edit-handle="true"
      data-surface-edit-role={item.role}
      role="button"
      style={placementStyle(item.placement)}
      tabIndex={0}
      onDoubleClick={onDoubleClick}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      onPointerDown={onMovePointerDown}
    >
      {!selected ? (
        <CanvasEditIconButton
          aria-label={`编辑文字：${item.label}`}
          className="absolute -left-3 -top-3"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
        />
      ) : null}
      {selected ? (
        <CanvasEditToolbar className="pointer-events-auto absolute left-2 top-2">
          <CanvasEditToolbarLabel icon={null} text="文字" />
          <CanvasEditToolbarButton
            icon={PenLine}
            title={`编辑文字：${item.label}`}
            onClick={(event) => {
              event.stopPropagation();
              onEdit();
            }}
          />
          <CanvasEditToolbarButton
            icon={RotateCw}
            title={`旋转文字：${item.label}`}
            onPointerDown={(event) => {
              event.stopPropagation();
              onRotatePointerDown(event);
            }}
          />
        </CanvasEditToolbar>
      ) : null}
      {selected ? (
        <CanvasEditScaleHandle
          title={`缩放文字：${item.label}`}
          onPointerDown={(event) => {
            event.stopPropagation();
            onScalePointerDown(event);
          }}
        />
      ) : null}
    </div>
  );
}

function applySurfaceTextPlacement(
  page: Page,
  item: PageSurfaceTextContentItem,
  localPlacement: PageLayoutPlacement,
  updatedAt?: string
) {
  const anchor = textTargetAnchor(item.anchor);

  return applyCanvasNodePlacement(
    page,
    {
      ...(anchor ? { anchor } : {}),
      binding: item.renderAs.node.binding,
      type: "text",
    },
    localPlacement,
    updatedAt
  );
}

function placementForTransform(
  transform: SurfaceTransformState,
  nextPoint: LocalPoint,
  localSize: { height: number; width: number }
) {
  if (transform.kind === "scale") {
    const scale =
      distanceBetween(
        {
          x: transform.startLocalPlacement.x,
          y: transform.startLocalPlacement.y,
        },
        nextPoint
      ) / transform.startDistance;

    return clampPlacementToSize(
      scalePlacementFromCorner(transform.startLocalPlacement, scale),
      localSize
    );
  }

  if (transform.kind === "rotate") {
    const nextAngle = angleBetween(transform.centerPoint, nextPoint);
    const delta = radiansToDegrees(nextAngle - transform.startAngle);

    return {
      ...transform.startLocalPlacement,
      rotation: normalizePlacementRotation(
        transform.startLocalPlacement.rotation + delta
      ),
    };
  }

  return clampPlacementToSize(
    {
      ...transform.startLocalPlacement,
      x: transform.startLocalPlacement.x + nextPoint.x - transform.startPoint.x,
      y: transform.startLocalPlacement.y + nextPoint.y - transform.startPoint.y,
    },
    localSize
  );
}

function placementStyle(placement: PageLayoutPlacement): CSSProperties {
  return {
    height: placement.height,
    left: placement.x,
    top: placement.y,
    transform: `rotate(${placement.rotation}deg)`,
    transformOrigin: "center",
    width: placement.width,
    zIndex: 100 + placement.zIndex,
  };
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

  return {
    height: layer.offsetHeight || rect.height,
    width: layer.offsetWidth || rect.width,
  };
}

function clampPlacementToSize(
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

function centerOfPlacement(placement: PageLayoutPlacement): LocalPoint {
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

function radiansToDegrees(value: number) {
  return (value * 180) / Math.PI;
}

function hasPlacementChanged(
  previous: PageLayoutPlacement,
  next: PageLayoutPlacement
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

function surfaceTextItemKey(item: PageSurfaceTextContentItem) {
  return `text:${textTargetKey({
    anchor: textTargetAnchor(item.anchor),
    binding: item.renderAs.node.binding,
  })}`;
}

function selectedCanvasTextItemKey(node: CanvasNodeRef | null | undefined) {
  return node?.type === "text" ? `text:${textTargetKey(node)}` : "";
}

function textTargetAnchor(anchor: PageDecorationAnchor) {
  return persistedPageDecorationAnchor(anchor);
}
