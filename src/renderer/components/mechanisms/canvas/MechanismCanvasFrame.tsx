import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import {
  PageSurfacePortalProvider,
  PageSurfacePortalRenderer,
  SurfaceAnchorSlot,
} from "@/components/mechanisms/canvas/PageSurfacePortal";
import {
  buildMechanismSlotSurfaceItems,
  buildPageSurfaceItems,
} from "./page-surface-items";
import type { Asset, Page } from "@shared/types";
import type { CanvasPaperPreset } from "./canvas-paper";
import paperSurfaceStyles from "@/components/paper/PaperSurface.module.css";

type MechanismCanvasFrameProps = HTMLAttributes<HTMLDivElement> & {
  assets: Asset[];
  children: ReactNode;
  outerClassName?: string;
  page: Page;
  paperPreset?: CanvasPaperPreset;
};

export const MECHANISM_CANVAS_WIDTH = 720;
export const MECHANISM_CANVAS_HEIGHT = 960;
const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

export const MechanismCanvasFrame = forwardRef<
  HTMLDivElement,
  MechanismCanvasFrameProps
>(function MechanismCanvasFrame(
  {
    assets,
    children,
    className,
    outerClassName,
    page,
    paperPreset,
    style,
    ...frameProps
  },
  ref
) {
  const viewportRef = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);

  useIsomorphicLayoutEffect(() => {
    const viewportElement = viewportRef.current;

    if (!viewportElement) {
      return;
    }

    const updateScale = () => {
      const availableWidth =
        viewportElement.clientWidth ||
        viewportElement.offsetWidth ||
        viewportElement.getBoundingClientRect().width;
      const nextScale = Math.min(1, availableWidth / MECHANISM_CANVAS_WIDTH);
      const boundedScale =
        Number.isFinite(nextScale) && nextScale > 0 ? nextScale : 1;

      setScale((currentScale) =>
        Math.abs(currentScale - boundedScale) < 0.001
          ? currentScale
          : boundedScale
      );
    };

    updateScale();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const resizeObserver = new ResizeObserver(updateScale);
    resizeObserver.observe(viewportElement);

    return () => resizeObserver.disconnect();
  }, []);

  const wrapperStyle: CSSProperties = {
    height: MECHANISM_CANVAS_HEIGHT * scale,
    width: MECHANISM_CANVAS_WIDTH * scale,
  };
  const stageStyle: CSSProperties = {
    ...paperPreset?.variables,
    ...style,
    height: MECHANISM_CANVAS_HEIGHT,
    transform: `scale(${scale})`,
    transformOrigin: "top left",
    width: MECHANISM_CANVAS_WIDTH,
  };
  const resolvedSurfaceItems = useMemo(() => {
    const templateSurfaceItems = buildPageSurfaceItems(page, assets);

    return [
      ...templateSurfaceItems,
      ...buildMechanismSlotSurfaceItems({
        page,
        surfaceItems: templateSurfaceItems,
      }),
    ];
  }, [assets, page]);

  return (
    <section
      ref={viewportRef}
      className={cn("grid w-full justify-center", outerClassName)}
    >
      <div className="relative min-h-0" style={wrapperStyle}>
        <div
          ref={ref}
          {...frameProps}
          className={cn(
            paperSurfaceStyles["paper-surface"],
            "absolute left-0 top-0 min-h-0 overflow-hidden rounded-lg border border-border bg-[var(--paper)] shadow-sm",
            className
          )}
          style={stageStyle}
        >
          <PageSurfacePortalProvider
            page={page}
            surfaceItems={resolvedSurfaceItems}
          >
            <SurfaceAnchorSlot className="z-0" surface="decorations" />
            <div
              className="absolute inset-0 z-10"
              data-mechanism-canvas-layer="mechanism-content"
            >
              {children}
            </div>
            <SurfaceAnchorSlot className="z-[480]" surface="content" />
            <SurfaceAnchorSlot
              className="z-[490]"
              surface="editOverlays"
            />
            <PageSurfacePortalRenderer />
          </PageSurfacePortalProvider>
        </div>
      </div>
    </section>
  );
});
