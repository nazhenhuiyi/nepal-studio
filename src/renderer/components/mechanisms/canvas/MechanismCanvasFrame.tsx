import {
  forwardRef,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
import { PageDoodleLayer } from "@/components/doodles/PageDoodleLayer";
import type { Page } from "@shared/types";
import type { CanvasPaperPreset } from "./canvas-paper";
import paperSurfaceStyles from "@/components/paper/PaperSurface.module.css";

type MechanismCanvasFrameProps = HTMLAttributes<HTMLDivElement> & {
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
          <PageDecorationLayer
            className="z-0"
            page={page}
            renderMode="decorations"
          />
          <div
            className="absolute inset-0 z-10"
            data-mechanism-canvas-layer="mechanism-content"
          >
            {children}
            <PageDoodleLayer
              doodles={page.doodles}
              filterDoodle={(doodle) => doodle.binding.type !== "mechanismSlot"}
            />
          </div>
          <PageDecorationLayer
            className="z-[490]"
            page={page}
            renderMode="editOverlays"
          />
        </div>
      </div>
    </section>
  );
});
