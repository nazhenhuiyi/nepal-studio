import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { PenLine, RotateCw, Trash2 } from "lucide-react";
import {
  decorationAnchorLabel,
  isSameDecorationAnchor,
  pageDecorationAnchor,
  resolveDecorationAnchor,
} from "@/components/decorations/decoration-anchors";
import { getDecorationAsset } from "@/components/decorations/decoration-assets";
import { pageDoodleLabel } from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import type {
  Page,
  PageDecoration,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";
import type { PageTextLayerNode } from "./PageTextLayer";
import {
  applyCanvasNodePlacement,
  clampPlacementToCanvas,
  normalizePlacementRotation,
  scalePlacementFromCorner,
  textBindingKey,
  type CanvasNodeRef,
} from "./page-layout";
import {
  MECHANISM_CANVAS_HEIGHT,
  MECHANISM_CANVAS_WIDTH,
} from "./MechanismCanvasFrame";

type PageCanvasEditLayerProps = {
  onDeleteDecoration?: (decorationId: string) => void;
  onCommitPageChange: (page: Page) => void;
  onDeleteDoodle?: (doodleId: string) => void;
  onDraftPageChange: (page: Page) => void;
  onEditDoodle?: (doodleId: string) => void;
  onEditDecoration?: (decorationId: string) => void;
  onEditText?: (binding: PageTextBinding) => void;
  onSelectNode?: (node: CanvasNodeRef | null) => void;
  page: Page;
  showEmptyTextHandles?: boolean;
  textNodes: PageTextLayerNode[];
};

type CanvasPoint = {
  x: number;
  y: number;
};

type TransformKind = "move" | "rotate" | "scale";

type TransformState = {
  centerPoint: CanvasPoint;
  hasMoved: boolean;
  kind: TransformKind;
  latestPage: Page;
  node: CanvasNodeRef;
  pointerId: number;
  sourcePage: Page;
  startAngle: number;
  startDistance: number;
  startPlacement: PageLayoutPlacement;
  startPoint: CanvasPoint;
};

export function PageCanvasEditLayer({
  onCommitPageChange,
  onDeleteDecoration,
  onDeleteDoodle,
  onDraftPageChange,
  onEditDecoration,
  onEditDoodle,
  onEditText,
  onSelectNode,
  page,
  showEmptyTextHandles = false,
  textNodes,
}: PageCanvasEditLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<TransformState | null>(null);
  const [selectedKey, setSelectedKey] = useState("");
  const doodles = useMemo(() => page.doodles ?? [], [page.doodles]);
  const editableTextNodes = useMemo(
    () =>
      textNodes.filter(
        (node) =>
          node.binding.type === "mechanismSlot" &&
          !node.hidden &&
          (showEmptyTextHandles || node.text.trim())
      ),
    [showEmptyTextHandles, textNodes]
  );
  const pageDecorations = useMemo(
    () =>
      (page.layout?.decorations ?? []).filter((decoration) =>
        isSameDecorationAnchor(
          resolveDecorationAnchor(page, decoration),
          pageDecorationAnchor
        )
      ),
    [page]
  );

  useEffect(() => {
    setSelectedKey("");
    transformRef.current = null;
    onSelectNode?.(null);
  }, [onSelectNode, page.id]);

  function selectNode(node: CanvasNodeRef | null) {
    setSelectedKey(node ? canvasNodeKey(node) : "");
    onSelectNode?.(node);
  }

  useEffect(() => {
    if (!selectedKey) {
      return;
    }

    const hasSelectedTextNode = editableTextNodes.some(
      (node) => canvasNodeKey({ type: "text", binding: node.binding }) === selectedKey
    );
    const hasSelectedDoodle = doodles.some(
      (doodle) => canvasNodeKey({ type: "doodle", doodleId: doodle.id }) === selectedKey
    );
    const hasSelectedDecoration = pageDecorations.some(
      (decoration) =>
        canvasNodeKey({ type: "decoration", decorationId: decoration.id }) ===
        selectedKey
    );

    if (!hasSelectedTextNode && !hasSelectedDoodle && !hasSelectedDecoration) {
      setSelectedKey("");
      onSelectNode?.(null);
    }
  }, [doodles, editableTextNodes, onSelectNode, pageDecorations, selectedKey]);

  function beginTransform(
    event: PointerEvent<HTMLElement>,
    node: CanvasNodeRef,
    placement: PageLayoutPlacement,
    kind: TransformKind
  ) {
    const startPoint = pointFromEvent(event);
    const layer = layerRef.current;

    if (!startPoint || !layer) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    layer.setPointerCapture(event.pointerId);

    const centerPoint = centerOfPlacement(placement);
    selectNode(node);
    transformRef.current = {
      centerPoint,
      hasMoved: false,
      kind,
      latestPage: page,
      node,
      pointerId: event.pointerId,
      sourcePage: page,
      startAngle: angleBetween(centerPoint, startPoint),
      startDistance: Math.max(
        1,
        distanceBetween({ x: placement.x, y: placement.y }, startPoint)
      ),
      startPlacement: placement,
      startPoint,
    };
  }

  function continueTransform(event: PointerEvent<HTMLDivElement>) {
    const transform = transformRef.current;

    if (!transform || transform.pointerId !== event.pointerId) {
      return;
    }

    const nextPoint = pointFromEvent(event);

    if (!nextPoint) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const nextPlacement = placementForTransform(transform, nextPoint);
    const hasMoved = hasPlacementChanged(transform.startPlacement, nextPlacement);

    if (!hasMoved) {
      return;
    }

    const nextPage = applyCanvasNodePlacement(
      transform.sourcePage,
      transform.node,
      nextPlacement
    );

    transform.hasMoved = true;
    transform.latestPage = nextPage;
    onDraftPageChange(nextPage);
  }

  function endTransform(event: PointerEvent<HTMLDivElement>) {
    const transform = transformRef.current;

    if (!transform || transform.pointerId !== event.pointerId) {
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

    onCommitPageChange(
      applyCanvasNodePlacement(
        transform.latestPage,
        transform.node,
        placementForNode(transform.latestPage, transform.node, transform.startPlacement),
        new Date().toISOString()
      )
    );
  }

  function placementForTransform(
    transform: TransformState,
    nextPoint: CanvasPoint
  ) {
    if (transform.kind === "scale") {
      const scale =
        distanceBetween({ x: transform.startPlacement.x, y: transform.startPlacement.y }, nextPoint) /
        transform.startDistance;

      return scalePlacementFromCorner(transform.startPlacement, scale);
    }

    if (transform.kind === "rotate") {
      const nextAngle = angleBetween(transform.centerPoint, nextPoint);
      const delta = radiansToDegrees(nextAngle - transform.startAngle);

      return {
        ...transform.startPlacement,
        rotation: normalizePlacementRotation(transform.startPlacement.rotation + delta),
      };
    }

    return clampPlacementToCanvas({
      ...transform.startPlacement,
      x: transform.startPlacement.x + nextPoint.x - transform.startPoint.x,
      y: transform.startPlacement.y + nextPoint.y - transform.startPoint.y,
    });
  }

  function pointFromEvent(event: PointerEvent<HTMLElement>) {
    const rect = layerRef.current?.getBoundingClientRect();

    if (!rect || rect.width === 0 || rect.height === 0) {
      return null;
    }

    return {
      x: ((event.clientX - rect.left) / rect.width) * MECHANISM_CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * MECHANISM_CANVAS_HEIGHT,
    };
  }

  return (
    <div
      ref={layerRef}
      className="pointer-events-none absolute inset-0 z-[500] cursor-default"
      data-canvas-mode="edit"
      onPointerCancel={endTransform}
      onPointerMove={continueTransform}
      onPointerUp={endTransform}
    >
      {editableTextNodes.map((textNode) => {
        const node: CanvasNodeRef = {
          type: "text",
          binding: textNode.binding,
        };
        const isSelected = selectedKey === canvasNodeKey(node);

        return (
          <EditHandle
            key={textBindingKey(textNode.binding)}
            isSelected={isSelected}
            label={textNode.label}
            placement={textNode.placement}
            typeLabel="文字"
            onDoubleClick={() => onEditText?.(textNode.binding)}
            onMovePointerDown={(event) =>
              beginTransform(event, node, textNode.placement, "move")
            }
            onRotatePointerDown={(event) =>
              beginTransform(event, node, textNode.placement, "rotate")
            }
            onScalePointerDown={(event) =>
              beginTransform(event, node, textNode.placement, "scale")
            }
          >
            {isSelected && onEditText ? (
              <EditNodeToolbar
                label={textNode.label}
                typeLabel="文字"
                onEdit={() => onEditText(textNode.binding)}
              />
            ) : null}
          </EditHandle>
        );
      })}

      {doodles.map((doodle) => {
        const node: CanvasNodeRef = { type: "doodle", doodleId: doodle.id };
        const isSelected = selectedKey === canvasNodeKey(node);

        return (
          <EditHandle
            key={doodle.id}
            isSelected={isSelected}
            label={pageDoodleLabel(doodle)}
            placement={doodle.placement}
            typeLabel="涂鸦"
            onDoubleClick={() => onEditDoodle?.(doodle.id)}
            onMovePointerDown={(event) =>
              beginTransform(event, node, doodle.placement, "move")
            }
            onRotatePointerDown={(event) =>
              beginTransform(event, node, doodle.placement, "rotate")
            }
            onScalePointerDown={(event) =>
              beginTransform(event, node, doodle.placement, "scale")
            }
          >
            {isSelected && onEditDoodle ? (
              <EditNodeToolbar
                label={pageDoodleLabel(doodle)}
                typeLabel="涂鸦"
                onDelete={
                  onDeleteDoodle
                    ? () => {
                        selectNode(null);
                        onDeleteDoodle(doodle.id);
                      }
                    : undefined
                }
                onEdit={() => onEditDoodle(doodle.id)}
              />
            ) : null}
          </EditHandle>
        );
      })}

      {pageDecorations.map((decoration) => {
        const node: CanvasNodeRef = {
          type: "decoration",
          decorationId: decoration.id,
        };
        const isSelected = selectedKey === canvasNodeKey(node);
        const label = pageDecorationLabel(page, decoration);

        return (
          <EditHandle
            key={decoration.id}
            isSelected={isSelected}
            label={label}
            placement={decoration.placement}
            typeLabel="装饰"
            onDoubleClick={() => onEditDecoration?.(decoration.id)}
            onMovePointerDown={(event) =>
              beginTransform(event, node, decoration.placement, "move")
            }
            onRotatePointerDown={(event) =>
              beginTransform(event, node, decoration.placement, "rotate")
            }
            onScalePointerDown={(event) =>
              beginTransform(event, node, decoration.placement, "scale")
            }
          >
            {isSelected && onEditDecoration ? (
              <EditNodeToolbar
                label={label}
                typeLabel="装饰"
                onDelete={
                  onDeleteDecoration
                    ? () => {
                        selectNode(null);
                        onDeleteDecoration(decoration.id);
                      }
                    : undefined
                }
                onEdit={() => onEditDecoration(decoration.id)}
              />
            ) : null}
          </EditHandle>
        );
      })}
    </div>
  );
}

function pageDecorationLabel(page: Page, decoration: PageDecoration) {
  const asset = getDecorationAsset(decoration.kind, decoration.variantId);
  const anchorLabel = decorationAnchorLabel(page, decoration.anchor);

  return `${decoration.title || asset?.title || decoration.kind} · ${anchorLabel}`;
}

function EditNodeToolbar({
  label,
  onDelete,
  onEdit,
  typeLabel,
}: {
  label: string;
  onDelete?: () => void;
  onEdit: () => void;
  typeLabel: string;
}) {
  return (
    <div
      className="absolute right-1 top-1 inline-flex items-center gap-0.5 rounded-[5px] border border-primary/30 bg-card/95 p-0.5 shadow-sm"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <button
        aria-label={`编辑${typeLabel}：${label}`}
        className="grid size-6 place-items-center rounded-[4px] text-foreground hover:bg-muted"
        title="编辑"
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onEdit();
        }}
      >
        <PenLine className="size-3.5" aria-hidden="true" />
      </button>
      {onDelete ? (
        <button
          aria-label={`删除${typeLabel}：${label}`}
          className="grid size-6 place-items-center rounded-[4px] text-destructive hover:bg-destructive/10"
          title="删除"
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

type EditHandleProps = {
  children?: ReactNode;
  isSelected: boolean;
  label: string;
  onDoubleClick?: () => void;
  onMovePointerDown: (event: PointerEvent<HTMLDivElement>) => void;
  onRotatePointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onScalePointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  placement: PageLayoutPlacement;
  typeLabel: string;
};

function EditHandle({
  children,
  isSelected,
  label,
  onDoubleClick,
  onMovePointerDown,
  onRotatePointerDown,
  onScalePointerDown,
  placement,
  typeLabel,
}: EditHandleProps) {
  const style: CSSProperties = {
    height: placement.height,
    left: placement.x,
    top: placement.y,
    transform: `rotate(${placement.rotation}deg)`,
    transformOrigin: "center",
    width: placement.width,
    zIndex: isSelected ? 400 : 100 + placement.zIndex,
  };
  const readableStyle: CSSProperties = {
    transform: `rotate(${-placement.rotation}deg)`,
    transformOrigin: "left center",
  };

  return (
    <div
      className={cn(
        "pointer-events-auto absolute touch-none rounded-[5px] border border-dashed border-primary/45 bg-primary/[0.03] outline-none transition-colors",
        "hover:border-primary hover:bg-primary/[0.07]",
        isSelected ? "border-solid border-primary bg-primary/[0.1] shadow-[0_0_0_2px_rgba(20,121,111,0.18)]" : ""
      )}
      data-edit-node={typeLabel}
      role="button"
      style={style}
      tabIndex={0}
      title={`${typeLabel}：${label}`}
      onDoubleClick={(event) => {
        event.stopPropagation();
        onDoubleClick?.();
      }}
      onPointerDown={onMovePointerDown}
    >
      <span
        className="absolute -left-px -top-6 max-w-full truncate rounded-[5px] bg-primary px-1.5 py-0.5 text-[0.625rem] font-medium text-primary-foreground shadow-sm"
        style={readableStyle}
      >
        {typeLabel} · {label}
      </span>
      {isSelected ? (
        <>
          <button
            aria-label={`旋转${typeLabel}：${label}`}
            className="absolute left-1/2 top-[-3.15rem] grid size-6 -translate-x-1/2 place-items-center rounded-full border border-primary/40 bg-card text-primary shadow-sm"
            type="button"
            onPointerDown={onRotatePointerDown}
          >
            <RotateCw className="size-3" aria-hidden="true" />
          </button>
          <button
            aria-label={`缩放${typeLabel}：${label}`}
            className="absolute -bottom-2 -right-2 size-4 rounded-[4px] border border-primary bg-card shadow-sm"
            type="button"
            onPointerDown={onScalePointerDown}
          />
        </>
      ) : null}
      {children}
    </div>
  );
}

function canvasNodeKey(node: CanvasNodeRef) {
  if (node.type === "text") {
    return `text:${textBindingKey(node.binding)}`;
  }

  if (node.type === "decoration") {
    return `decoration:${node.decorationId}`;
  }

  return `doodle:${node.doodleId}`;
}

function placementForNode(
  page: Page,
  node: CanvasNodeRef,
  fallback: PageLayoutPlacement
) {
  if (node.type === "text") {
    return (
      page.layout?.textNodes?.find(
        (candidate) =>
          textBindingKey(candidate.binding) === textBindingKey(node.binding)
      )?.placement ?? fallback
    );
  }

  if (node.type === "decoration") {
    return (
      page.layout?.decorations?.find(
        (decoration) => decoration.id === node.decorationId
      )?.placement ?? fallback
    );
  }

  return page.doodles?.find((doodle) => doodle.id === node.doodleId)?.placement ?? fallback;
}

function centerOfPlacement(placement: PageLayoutPlacement): CanvasPoint {
  return {
    x: placement.x + placement.width / 2,
    y: placement.y + placement.height / 2,
  };
}

function angleBetween(center: CanvasPoint, point: CanvasPoint) {
  return Math.atan2(point.y - center.y, point.x - center.x);
}

function distanceBetween(first: CanvasPoint, second: CanvasPoint) {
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
    Math.abs(next.x - previous.x) > 0.5 ||
    Math.abs(next.y - previous.y) > 0.5 ||
    Math.abs(next.width - previous.width) > 0.5 ||
    Math.abs(next.height - previous.height) > 0.5 ||
    Math.abs(next.rotation - previous.rotation) > 0.2
  );
}
