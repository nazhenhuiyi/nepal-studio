import {
  forwardRef,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

type MechanismCanvasFrameProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  outerClassName?: string;
};

const CANVAS_WIDTH = 720;
const CANVAS_HEIGHT = 960;

export const MechanismCanvasFrame = forwardRef<
  HTMLDivElement,
  MechanismCanvasFrameProps
>(function MechanismCanvasFrame(
  { children, className, outerClassName, style, ...frameProps },
  ref
) {
  const viewportRef = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const viewportElement = viewportRef.current;

    if (!viewportElement) {
      return;
    }

    const updateScale = () => {
      const availableWidth = viewportElement.getBoundingClientRect().width;
      const nextScale = Math.min(1, availableWidth / CANVAS_WIDTH);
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
    height: CANVAS_HEIGHT * scale,
    width: CANVAS_WIDTH * scale,
  };
  const stageStyle: CSSProperties = {
    ...style,
    height: CANVAS_HEIGHT,
    transform: `scale(${scale})`,
    transformOrigin: "top left",
    width: CANVAS_WIDTH,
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
            "paper-surface absolute left-0 top-0 min-h-0 overflow-hidden rounded-lg border border-border bg-[var(--paper)] shadow-sm",
            className
          )}
          style={stageStyle}
        >
          {children}
        </div>
      </div>
    </section>
  );
});
