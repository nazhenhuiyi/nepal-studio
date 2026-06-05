import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { deriveSketchState } from "@shared/sketch/reducer";
import type { PageDoodle } from "@shared/types/doodle";
import { cn } from "@/lib/utils";
import { renderSketch, setupCanvasDpi } from "@/lib/sketch/drawing";

type PageDoodleLayerProps = {
  className?: string;
  doodles: PageDoodle[] | undefined;
  filterDoodle?: (doodle: PageDoodle) => boolean;
  layerName?: string;
};

export function PageDoodleLayer({
  className,
  doodles = [],
  filterDoodle,
  layerName = "page",
}: PageDoodleLayerProps) {
  const orderedDoodles = useMemo(
    () =>
      [...doodles]
        .filter((doodle) => (filterDoodle ? filterDoodle(doodle) : true))
        .sort((left, right) => left.placement.zIndex - right.placement.zIndex),
    [doodles, filterDoodle]
  );

  if (orderedDoodles.length === 0) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0", className)}
      data-doodle-layer={layerName}
    >
      {orderedDoodles.map((doodle) => (
        <RenderedPageDoodle doodle={doodle} key={doodle.id} />
      ))}
    </div>
  );
}

function RenderedPageDoodle({ doodle }: { doodle: PageDoodle }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sketchState = useMemo(
    () => deriveSketchState(doodle.events),
    [doodle.events]
  );
  const { canvas, placement } = doodle;

  useEffect(() => {
    const element = canvasRef.current;

    if (!element) {
      return;
    }

    const context = setupCanvasDpi(
      element,
      canvas.width,
      canvas.height,
      placement.width,
      placement.height
    );

    if (!context) {
      return;
    }

    renderSketch(context, sketchState, canvas.width, canvas.height);
  }, [canvas.height, canvas.width, placement.height, placement.width, sketchState]);

  const style: CSSProperties = {
    height: placement.height,
    left: placement.x,
    top: placement.y,
    transform: `rotate(${placement.rotation}deg)`,
    transformOrigin: "center",
    width: placement.width,
    zIndex: 100 + placement.zIndex,
  };

  return (
    <canvas
      ref={canvasRef}
      className="absolute block"
      height={canvas.height}
      style={style}
      width={canvas.width}
    />
  );
}
