import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import {
  Eraser,
  Maximize2,
  PenLine,
  Plus,
  Redo2,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { renderSketch, setupCanvasDpi } from "@/lib/sketch/drawing";
import {
  MECHANISM_CANVAS_HEIGHT,
  MECHANISM_CANVAS_WIDTH,
} from "@/components/mechanisms/MechanismCanvasFrame";
import { normalizePlacementRotation } from "@/components/mechanisms/page-layout";
import { pageDoodleLabel } from "./doodle-utils";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import { deriveSketchState, sketchReducer } from "@shared/sketch/reducer";
import type {
  NepalProjectDocument,
  Page,
  PageDoodle,
  PageDoodleBinding,
  SketchEvent,
  SketchPoint,
  SketchTool,
} from "@shared/types";

type PageDoodleEditorProps = {
  onProjectDocumentChange?: (document: NepalProjectDocument) => void;
  page: Page;
  preferredDoodleId?: string;
  projectDocument: NepalProjectDocument;
};

const pencilColors = ["#2f261f", "#2459bc", "#14724f", "#df6246", "#e96b98", "#7a4f32"];
const largeCanvasZoomOptions = [1, 1.5, 2, 2.5];
const pointStep = 2.2;

export function PageDoodleEditor({
  onProjectDocumentChange,
  page,
  preferredDoodleId,
  projectDocument,
}: PageDoodleEditorProps) {
  const [activeDoodleId, setActiveDoodleId] = useState(
    () => page.doodles?.[0]?.id ?? ""
  );
  const [activeTool, setActiveTool] = useState<SketchTool>("pencil");
  const [pencilSize, setPencilSize] = useState(4);
  const [eraserSize, setEraserSize] = useState(24);
  const [color, setColor] = useState(pencilColors[0]);
  const [isLargeCanvasOpen, setIsLargeCanvasOpen] = useState(false);
  const [largeCanvasZoom, setLargeCanvasZoom] = useState(1.5);
  const [localDoodles, setLocalDoodlesState] = useState<PageDoodle[]>(
    () => page.doodles ?? []
  );
  const localDoodlesRef = useRef<PageDoodle[]>(localDoodles);
  const doodles = localDoodles;
  const activeDoodle =
    doodles.find((doodle) => doodle.id === activeDoodleId) ?? doodles[0] ?? null;
  const activeState = useMemo(
    () => deriveSketchState(activeDoodle?.events ?? []),
    [activeDoodle?.events]
  );
  const activeScalePercent = activeDoodle
    ? Math.round(
        (activeDoodle.placement.width / Math.max(1, activeDoodle.canvas.width)) *
          100
      )
    : 100;
  const mechanismTextSlots = useMemo(() => getMechanismTextSlots(page), [page]);

  useEffect(() => {
    const nextDoodles = page.doodles ?? [];

    setLocalDoodlesSnapshot(nextDoodles);
  }, [page.id, page.doodles]);

  useEffect(() => {
    if (!doodles.some((doodle) => doodle.id === activeDoodleId)) {
      setActiveDoodleId(doodles[0]?.id ?? "");
    }
  }, [activeDoodleId, doodles]);

  useEffect(() => {
    if (preferredDoodleId && doodles.some((doodle) => doodle.id === preferredDoodleId)) {
      setActiveDoodleId(preferredDoodleId);
    }
  }, [doodles, preferredDoodleId]);

  useEffect(() => {
    if (!activeDoodle) {
      setIsLargeCanvasOpen(false);
    }
  }, [activeDoodle]);

  function writePage(nextPage: Page) {
    onProjectDocumentChange?.({
      ...projectDocument,
      pages: projectDocument.pages.map((candidate) =>
        candidate.id === page.id ? nextPage : candidate
      ),
      updatedAt: new Date().toISOString(),
    });
  }

  function setLocalDoodlesSnapshot(nextDoodles: PageDoodle[]) {
    localDoodlesRef.current = nextDoodles;
    setLocalDoodlesState(nextDoodles);
  }

  function commitDoodles(nextDoodles: PageDoodle[]) {
    writePage({
      ...page,
      doodles: nextDoodles,
      updatedAt: new Date().toISOString(),
    });
  }

  function createOrSelectDoodle(binding: PageDoodleBinding) {
    const currentDoodles = localDoodlesRef.current;
    const existing = currentDoodles.find((doodle) =>
      isSameBinding(doodle.binding, binding)
    );

    if (existing && binding.type !== "freeform") {
      setActiveDoodleId(existing.id);
      return;
    }

    const now = new Date().toISOString();
    const nextDoodle = createPageDoodle(binding, currentDoodles, now);
    const nextDoodles = [...currentDoodles, nextDoodle];

    setLocalDoodlesSnapshot(nextDoodles);
    commitDoodles(nextDoodles);
    setActiveDoodleId(nextDoodle.id);
  }

  function updateActiveDoodle(updates: Partial<PageDoodle>) {
    const currentDoodles = localDoodlesRef.current;
    const currentActiveDoodle =
      currentDoodles.find((doodle) => doodle.id === activeDoodleId) ??
      activeDoodle;

    if (!currentActiveDoodle) {
      return;
    }

    const nextDoodle: PageDoodle = {
      ...currentActiveDoodle,
      ...updates,
      canvas: updates.canvas ?? currentActiveDoodle.canvas,
      placement: updates.placement ?? currentActiveDoodle.placement,
      updatedAt: new Date().toISOString(),
    };
    const nextDoodles = currentDoodles.map((doodle) =>
      doodle.id === currentActiveDoodle.id ? nextDoodle : doodle
    );

    setLocalDoodlesSnapshot(nextDoodles);
    commitDoodles(nextDoodles);
  }

  function updateActiveDoodlePlacement(
    placementUpdates: Partial<PageDoodle["placement"]>
  ) {
    if (!activeDoodle) {
      return;
    }

    updateActiveDoodle({
      placement: { ...activeDoodle.placement, ...placementUpdates },
    });
  }

  function updateActiveDoodleScale(scalePercent: number) {
    if (!activeDoodle) {
      return;
    }

    const scale = clamp(scalePercent, 10, 300) / 100;

    updateActiveDoodlePlacement({
      height: Math.max(40, activeDoodle.canvas.height * scale),
      width: Math.max(40, activeDoodle.canvas.width * scale),
    });
  }

  function emitSketchEvent(event: SketchEvent) {
    const currentDoodles = localDoodlesRef.current;
    const currentActiveDoodle =
      currentDoodles.find((doodle) => doodle.id === activeDoodleId) ??
      activeDoodle;

    if (!currentActiveDoodle) {
      return;
    }

    const nextState = sketchReducer(
      deriveSketchState(currentActiveDoodle.events),
      event
    );
    const nextDoodles = currentDoodles.map((doodle) =>
      doodle.id === currentActiveDoodle.id
        ? {
            ...currentActiveDoodle,
            events: nextState.events,
            updatedAt: new Date().toISOString(),
          }
        : doodle
    );

    setLocalDoodlesSnapshot(nextDoodles);

    if (shouldCommitSketchEvent(event)) {
      commitDoodles(nextDoodles);
    }
  }

  function emitHistoryEvent(type: "undo" | "redo" | "clear") {
    emitSketchEvent({
      type,
      id: createId("event"),
      at: eventTime(),
    });
  }

  function deleteActiveDoodle() {
    const currentDoodles = localDoodlesRef.current;
    const currentActiveDoodle =
      currentDoodles.find((doodle) => doodle.id === activeDoodleId) ??
      activeDoodle;

    if (!currentActiveDoodle) {
      return;
    }

    const nextDoodles = currentDoodles.filter(
      (doodle) => doodle.id !== currentActiveDoodle.id
    );

    setLocalDoodlesSnapshot(nextDoodles);
    commitDoodles(nextDoodles);
    setActiveDoodleId(nextDoodles[0]?.id ?? "");
  }

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-card">
      <header className="shrink-0 border-b border-border bg-card px-5 pb-3 pt-4">
        <div className="flex items-start justify-between gap-4 pr-8">
          <div className="grid min-w-0 gap-1">
            <p className="m-0 text-xs font-medium text-muted-foreground">
              页面手写涂鸦
            </p>
            <h4 className="m-0 truncate text-base font-semibold tracking-normal">
              {activeDoodle ? pageDoodleLabel(activeDoodle) : "贴片和文字节点手写"}
            </h4>
          </div>
          <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
            {doodles.length} 个涂鸦
          </span>
        </div>

        <div className="mt-3 grid gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-12 text-xs text-muted-foreground">新建</span>
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => createOrSelectDoodle({ type: "freeform" })}
            >
              <Plus className="size-3" aria-hidden="true" />
              自由贴片
            </Button>
            <BindingButton
              label="标题"
              onClick={() =>
                createOrSelectDoodle({ type: "pageField", field: "title" })
              }
            />
            <BindingButton
              label="短句"
              onClick={() =>
                createOrSelectDoodle({ type: "pageField", field: "caption" })
              }
            />
            <BindingButton
              label="隐藏字"
              onClick={() =>
                createOrSelectDoodle({ type: "pageField", field: "hiddenNote" })
              }
            />
            <BindingButton
              label="故事"
              onClick={() =>
                createOrSelectDoodle({ type: "pageField", field: "story" })
              }
            />
          </div>

          {mechanismTextSlots.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-12 text-xs text-muted-foreground">机关</span>
              {mechanismTextSlots.map((slot) => (
                <BindingButton
                  key={slot.id}
                  label={slot.label}
                  onClick={() =>
                    createOrSelectDoodle({
                      type: "mechanismSlot",
                      slotId: slot.id,
                    })
                  }
                />
              ))}
            </div>
          ) : null}
        </div>
      </header>

      <div className="shrink-0 border-b border-border bg-muted/30 px-5 py-3">
        {doodles.length > 0 ? (
          <div className="flex max-w-full gap-2 overflow-x-auto pb-0.5">
            {doodles.map((doodle) => (
              <button
                key={doodle.id}
                aria-pressed={doodle.id === activeDoodle?.id}
                className={cn(
                  "max-w-[11rem] shrink-0 truncate rounded-md border px-2.5 py-1.5 text-xs transition-colors",
                  doodle.id === activeDoodle?.id
                    ? "border-primary/40 bg-primary/10 text-foreground shadow-sm"
                    : "border-border bg-card/80 text-muted-foreground hover:bg-card"
                )}
                type="button"
                onClick={() => setActiveDoodleId(doodle.id)}
              >
                {pageDoodleLabel(doodle)}
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
            先新建自由贴片，或选择标题、短句、隐藏字等文字节点来手写。
          </div>
        )}
      </div>

      {activeDoodle ? (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 border-b border-border bg-card/95 px-5 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-0.5 rounded-md bg-muted p-0.5">
                <Button
                  aria-pressed={activeTool === "pencil"}
                  size="sm"
                  type="button"
                  variant={activeTool === "pencil" ? "secondary" : "ghost"}
                  onClick={() => setActiveTool("pencil")}
                >
                  <PenLine className="size-3" aria-hidden="true" />
                  铅笔
                </Button>
                <Button
                  aria-pressed={activeTool === "eraser"}
                  size="sm"
                  type="button"
                  variant={activeTool === "eraser" ? "secondary" : "ghost"}
                  onClick={() => setActiveTool("eraser")}
                >
                  <Eraser className="size-3" aria-hidden="true" />
                  橡皮
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2">
                <div className="flex items-center gap-1">
                  {pencilColors.map((pencilColor) => (
                    <button
                      key={pencilColor}
                      aria-label={`选择颜色 ${pencilColor}`}
                      aria-pressed={color === pencilColor}
                      className={cn(
                        "size-6 rounded-full border-2 border-background shadow-sm ring-1 ring-border transition-transform",
                        color === pencilColor ? "scale-110 ring-primary" : ""
                      )}
                      style={{ backgroundColor: pencilColor }}
                      type="button"
                      onClick={() => {
                        setColor(pencilColor);
                        setActiveTool("pencil");
                      }}
                    />
                  ))}
                </div>
                <Button
                  disabled={activeState.strokes.length === 0}
                  size="icon-sm"
                  type="button"
                  variant="outline"
                  onClick={() => emitHistoryEvent("undo")}
                >
                  <Undo2 className="size-3" aria-hidden="true" />
                  <span className="sr-only">撤销</span>
                </Button>
                <Button
                  disabled={activeState.undoneStrokes.length === 0}
                  size="icon-sm"
                  type="button"
                  variant="outline"
                  onClick={() => emitHistoryEvent("redo")}
                >
                  <Redo2 className="size-3" aria-hidden="true" />
                  <span className="sr-only">重做</span>
                </Button>
                <Button
                  disabled={activeDoodle.events.length === 0}
                  size="icon-sm"
                  type="button"
                  variant="outline"
                  onClick={() => emitHistoryEvent("clear")}
                >
                  <Trash2 className="size-3" aria-hidden="true" />
                  <span className="sr-only">清空笔迹</span>
                </Button>
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => setIsLargeCanvasOpen(true)}
                >
                  <Maximize2 className="size-3" aria-hidden="true" />
                  大画布
                </Button>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <RangeControl
                label={`笔粗 ${pencilSize}px`}
                max={18}
                min={2}
                value={pencilSize}
                onChange={setPencilSize}
              />
              <RangeControl
                label={`橡皮 ${eraserSize}px`}
                max={72}
                min={8}
                value={eraserSize}
                onChange={setEraserSize}
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto bg-muted/20 px-5 py-4">
            <DoodleDrawingSurface
              activeTool={activeTool}
              color={color}
              doodle={activeDoodle}
              maxHeight={330}
              maxWidth={560}
              size={activeTool === "pencil" ? pencilSize : eraserSize}
              state={activeState}
              onSketchEvent={emitSketchEvent}
            />
          </div>

          <div className="shrink-0 border-t border-border bg-card px-5 py-4">
            <div className="grid gap-3 lg:grid-cols-3">
              <ControlSection title="画纸">
                <NumberControl
                  integer
                  label="宽"
                  min={80}
                  value={activeDoodle.canvas.width}
                  onChange={(width) =>
                    updateActiveDoodle({
                      canvas: { ...activeDoodle.canvas, width },
                    })
                  }
                />
                <NumberControl
                  integer
                  label="高"
                  min={80}
                  value={activeDoodle.canvas.height}
                  onChange={(height) =>
                    updateActiveDoodle({
                      canvas: { ...activeDoodle.canvas, height },
                    })
                  }
                />
              </ControlSection>

              <ControlSection title="页面位置">
                <NumberControl
                  label="X"
                  value={activeDoodle.placement.x}
                  onChange={(x) => updateActiveDoodlePlacement({ x })}
                />
                <NumberControl
                  label="Y"
                  value={activeDoodle.placement.y}
                  onChange={(y) => updateActiveDoodlePlacement({ y })}
                />
                <NumberControl
                  label="宽"
                  min={40}
                  value={activeDoodle.placement.width}
                  onChange={(width) => updateActiveDoodlePlacement({ width })}
                />
                <NumberControl
                  label="高"
                  min={40}
                  value={activeDoodle.placement.height}
                  onChange={(height) => updateActiveDoodlePlacement({ height })}
                />
              </ControlSection>

              <ControlSection title="变换">
                <NumberControl
                  integer
                  label="缩放%"
                  min={10}
                  value={activeScalePercent}
                  onChange={updateActiveDoodleScale}
                />
                <NumberControl
                  label="角度"
                  value={activeDoodle.placement.rotation}
                  onChange={(rotation) =>
                    updateActiveDoodlePlacement({
                      rotation: normalizePlacementRotation(rotation),
                    })
                  }
                />
                <NumberControl
                  integer
                  label="层级"
                  value={activeDoodle.placement.zIndex}
                  onChange={(zIndex) => updateActiveDoodlePlacement({ zIndex })}
                />
                <Button
                  className="h-8 self-end"
                  disabled={activeDoodle.placement.rotation === 0}
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => updateActiveDoodlePlacement({ rotation: 0 })}
                >
                  <RotateCcw className="size-3" aria-hidden="true" />
                  角度归零
                </Button>
              </ControlSection>
            </div>

            <Button
              className="mt-3 w-full"
              type="button"
              variant="destructive"
              onClick={deleteActiveDoodle}
            >
              <Trash2 className="size-3" aria-hidden="true" />
              删除这个涂鸦
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid flex-1 place-items-center p-8 text-center text-xs text-muted-foreground">
          <div className="max-w-72">
            从上方选择自由贴片或文字节点后，这里会出现手写画布和位置控制。
          </div>
        </div>
      )}

      {activeDoodle ? (
        <Dialog open={isLargeCanvasOpen} onOpenChange={setIsLargeCanvasOpen}>
          <DialogContent className="h-[calc(100vh-40px)] max-h-[940px] w-[calc(100vw-40px)] max-w-none grid-rows-[auto_auto_minmax(0,1fr)] gap-3 overflow-hidden p-4 sm:max-w-none xl:max-w-[1440px]">
            <DialogHeader className="pr-8">
              <DialogTitle>{pageDoodleLabel(activeDoodle)} · 大画布</DialogTitle>
              <DialogDescription>
                放大绘制区域不会改变涂鸦在书页里的实际尺寸，只是让电脑上手写更从容。
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-muted/35 p-2">
              <div className="flex items-center gap-0.5 rounded-md bg-background p-0.5">
                <Button
                  aria-pressed={activeTool === "pencil"}
                  size="sm"
                  type="button"
                  variant={activeTool === "pencil" ? "secondary" : "ghost"}
                  onClick={() => setActiveTool("pencil")}
                >
                  <PenLine className="size-3" aria-hidden="true" />
                  铅笔
                </Button>
                <Button
                  aria-pressed={activeTool === "eraser"}
                  size="sm"
                  type="button"
                  variant={activeTool === "eraser" ? "secondary" : "ghost"}
                  onClick={() => setActiveTool("eraser")}
                >
                  <Eraser className="size-3" aria-hidden="true" />
                  橡皮
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted-foreground">缩放</span>
                <div className="flex items-center gap-0.5 rounded-md bg-background p-0.5">
                  {largeCanvasZoomOptions.map((zoom) => (
                    <Button
                      key={zoom}
                      aria-pressed={largeCanvasZoom === zoom}
                      size="sm"
                      type="button"
                      variant={largeCanvasZoom === zoom ? "secondary" : "ghost"}
                      onClick={() => setLargeCanvasZoom(zoom)}
                    >
                      {zoom}x
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1">
                {pencilColors.map((pencilColor) => (
                  <button
                    key={pencilColor}
                    aria-label={`选择颜色 ${pencilColor}`}
                    aria-pressed={color === pencilColor}
                    className={cn(
                      "size-6 rounded-full border-2 border-background shadow-sm ring-1 ring-border transition-transform",
                      color === pencilColor ? "scale-110 ring-primary" : ""
                    )}
                    style={{ backgroundColor: pencilColor }}
                    type="button"
                    onClick={() => {
                      setColor(pencilColor);
                      setActiveTool("pencil");
                    }}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1">
                <Button
                  disabled={activeState.strokes.length === 0}
                  size="icon-sm"
                  type="button"
                  variant="outline"
                  onClick={() => emitHistoryEvent("undo")}
                >
                  <Undo2 className="size-3" aria-hidden="true" />
                  <span className="sr-only">撤销</span>
                </Button>
                <Button
                  disabled={activeState.undoneStrokes.length === 0}
                  size="icon-sm"
                  type="button"
                  variant="outline"
                  onClick={() => emitHistoryEvent("redo")}
                >
                  <Redo2 className="size-3" aria-hidden="true" />
                  <span className="sr-only">重做</span>
                </Button>
                <Button
                  disabled={activeDoodle.events.length === 0}
                  size="icon-sm"
                  type="button"
                  variant="outline"
                  onClick={() => emitHistoryEvent("clear")}
                >
                  <Trash2 className="size-3" aria-hidden="true" />
                  <span className="sr-only">清空笔迹</span>
                </Button>
              </div>
            </div>

            <div className="min-h-0 overflow-hidden rounded-md bg-muted/25">
              <DoodleDrawingSurface
                activeTool={activeTool}
                className="h-full min-h-[420px]"
                color={color}
                displayScale={largeCanvasZoom}
                doodle={activeDoodle}
                size={activeTool === "pencil" ? pencilSize : eraserSize}
                state={activeState}
                onSketchEvent={emitSketchEvent}
              />
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  );
}

function BindingButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <Button size="sm" type="button" variant="outline" onClick={onClick}>
      <PenLine className="size-3" aria-hidden="true" />
      {label}
    </Button>
  );
}

function DoodleDrawingSurface({
  activeTool,
  className,
  color,
  displayScale,
  doodle,
  maxHeight = 360,
  maxWidth = 720,
  size,
  state,
  onSketchEvent,
}: {
  activeTool: SketchTool;
  className?: string;
  color: string;
  displayScale?: number;
  doodle: PageDoodle;
  maxHeight?: number;
  maxWidth?: number;
  size: number;
  state: ReturnType<typeof deriveSketchState>;
  onSketchEvent: (event: SketchEvent) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingStrokeIdRef = useRef<string | null>(null);
  const lastPointRef = useRef<SketchPoint | null>(null);
  const displaySize = useMemo(
    () =>
      displayScale
        ? {
            height: Math.round(doodle.canvas.height * displayScale),
            width: Math.round(doodle.canvas.width * displayScale),
          }
        : fitCanvasDisplay(
            doodle.canvas.width,
            doodle.canvas.height,
            maxWidth,
            maxHeight
          ),
    [
      displayScale,
      doodle.canvas.height,
      doodle.canvas.width,
      maxHeight,
      maxWidth,
    ]
  );

  useEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const context = setupCanvasDpi(
      canvas,
      doodle.canvas.width,
      doodle.canvas.height,
      displaySize.width,
      displaySize.height
    );

    if (!context) {
      return;
    }

    renderSketch(context, state, doodle.canvas.width, doodle.canvas.height);
  }, [displaySize, doodle.canvas.height, doodle.canvas.width, state]);

  function pointFromEvent(event: PointerEvent<HTMLCanvasElement>): SketchPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * doodle.canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * doodle.canvas.height;

    return {
      x: clamp(x, 0, doodle.canvas.width),
      y: clamp(y, 0, doodle.canvas.height),
      t: eventTime(),
      pressure: event.pressure > 0 ? event.pressure : 0.5,
    };
  }

  function beginStroke(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0) {
      return;
    }

    const point = pointFromEvent(event);
    const strokeId = createId("stroke");
    drawingStrokeIdRef.current = strokeId;
    lastPointRef.current = point;
    event.currentTarget.setPointerCapture(event.pointerId);
    onSketchEvent({
      type: "stroke:start",
      id: createId("event"),
      at: point.t,
      strokeId,
      tool: activeTool,
      color,
      size,
      point,
    });
  }

  function continueStroke(event: PointerEvent<HTMLCanvasElement>) {
    const strokeId = drawingStrokeIdRef.current;

    if (!strokeId) {
      return;
    }

    const point = pointFromEvent(event);
    const lastPoint = lastPointRef.current;

    if (
      lastPoint &&
      Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) < pointStep
    ) {
      return;
    }

    lastPointRef.current = point;
    onSketchEvent({
      type: "stroke:point",
      id: createId("event"),
      at: point.t,
      strokeId,
      point,
    });
  }

  function endStroke(event: PointerEvent<HTMLCanvasElement>) {
    const strokeId = drawingStrokeIdRef.current;

    if (!strokeId) {
      return;
    }

    drawingStrokeIdRef.current = null;
    lastPointRef.current = null;
    onSketchEvent({
      type: "stroke:end",
      id: createId("event"),
      at: eventTime(),
      strokeId,
    });

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <div
      className={cn(
        "min-h-[260px] overflow-auto rounded-md border border-border bg-[#fffdf8] shadow-sm",
        className
      )}
      style={
        {
          "--doodle-display-width": `${displaySize.width}px`,
          "--doodle-display-height": `${displaySize.height}px`,
        } as CSSProperties
      }
    >
      <div
        className="flex w-max min-w-full items-center justify-center p-4"
        style={{ minHeight: Math.max(260, displaySize.height + 32) }}
      >
        <canvas
          ref={canvasRef}
          aria-label="涂鸦画布"
          className="block cursor-crosshair rounded-[6px] border border-border bg-[linear-gradient(90deg,rgba(47,38,31,0.025)_1px,transparent_1px),linear-gradient(0deg,rgba(47,38,31,0.025)_1px,transparent_1px),#fffdf8] bg-[length:28px_28px]"
          height={doodle.canvas.height}
          style={{
            height: displaySize.height,
            touchAction: "none",
            width: displaySize.width,
          }}
          width={doodle.canvas.width}
          onPointerCancel={endStroke}
          onPointerDown={beginStroke}
          onPointerLeave={endStroke}
          onPointerMove={continueStroke}
          onPointerUp={endStroke}
        />
      </div>
    </div>
  );
}

function ControlSection({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <div className="grid content-start gap-2 rounded-md border border-border bg-background/75 p-3">
      <p className="m-0 text-xs font-medium text-muted-foreground">{title}</p>
      <div className="grid grid-cols-2 gap-2">{children}</div>
    </div>
  );
}

function RangeControl({
  label,
  max,
  min,
  value,
  onChange,
}: {
  label: string;
  max: number;
  min: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground">
      <span>{label}</span>
      <input
        className="w-full accent-primary"
        max={max}
        min={min}
        type="range"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}

function NumberControl({
  integer = false,
  label,
  min,
  step,
  value,
  onChange,
}: {
  integer?: boolean;
  label: string;
  min?: number;
  step?: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground">
      <span>{label}</span>
      <input
        className="h-8 min-w-0 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        min={min}
        step={integer ? 1 : step}
        type="number"
        value={
          integer
            ? Math.round(value)
            : Number.isInteger(value)
              ? value
              : Number(value.toFixed(1))
        }
        onChange={(event) => {
          const nextValue = Number(event.target.value);

          if (!Number.isFinite(nextValue)) {
            return;
          }

          const normalizedValue = integer ? Math.round(nextValue) : nextValue;

          onChange(
            typeof min === "number"
              ? Math.max(min, normalizedValue)
              : normalizedValue
          );
        }}
      />
    </label>
  );
}

function getMechanismTextSlots(page: Page) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const templateTextSlots =
    template?.requiredSlots
      .filter((slot) => slot.type === "text" || slot.type === "caption")
      .map((slot) => ({ id: slot.id, label: slot.label })) ?? [];
  const slotTextIds = Object.entries(page.mechanism.slots)
    .filter(([, value]) => value.type === "text")
    .map(([id]) => ({
      id,
      label: templateTextSlots.find((slot) => slot.id === id)?.label ?? id,
    }));

  return [...templateTextSlots, ...slotTextIds].filter(
    (slot, index, slots) => slots.findIndex((candidate) => candidate.id === slot.id) === index
  );
}

function createPageDoodle(
  binding: PageDoodleBinding,
  existingDoodles: PageDoodle[],
  now: string
): PageDoodle {
  return {
    id: createId("doodle"),
    title: titleForBinding(binding),
    canvas: canvasForBinding(binding),
    placement: placementForBinding(binding, existingDoodles),
    binding,
    events: [],
    createdAt: now,
    updatedAt: now,
  };
}

function canvasForBinding(binding: PageDoodleBinding) {
  if (binding.type === "pageField" && binding.field === "hiddenNote") {
    return { width: 560, height: 180, preset: "wide" as const };
  }

  if (binding.type === "pageField" && binding.field === "title") {
    return { width: 640, height: 150, preset: "wide" as const };
  }

  return { width: 560, height: 220, preset: "landscape" as const };
}

function placementForBinding(
  binding: PageDoodleBinding,
  existingDoodles: PageDoodle[]
) {
  const zIndex =
    Math.max(0, ...existingDoodles.map((doodle) => doodle.placement.zIndex)) + 1;

  if (binding.type === "pageField") {
    const placements = {
      title: { x: 84, y: 86, width: 552, height: 128, rotation: 0 },
      story: { x: 86, y: 244, width: 548, height: 176, rotation: 0 },
      caption: { x: 96, y: 716, width: 528, height: 132, rotation: 0 },
      hiddenNote: { x: 120, y: 470, width: 480, height: 150, rotation: 0 },
    };

    return { ...placements[binding.field], zIndex };
  }

  if (binding.type === "mechanismSlot") {
    return {
      x: 118,
      y: 360,
      width: 484,
      height: 150,
      rotation: 0,
      zIndex,
    };
  }

  const offset = existingDoodles.filter(
    (doodle) => doodle.binding.type === "freeform"
  ).length;

  return {
    x: clamp(116 + offset * 24, 0, MECHANISM_CANVAS_WIDTH - 240),
    y: clamp(160 + offset * 22, 0, MECHANISM_CANVAS_HEIGHT - 120),
    width: 320,
    height: 150,
    rotation: 0,
    zIndex,
  };
}

function titleForBinding(binding: PageDoodleBinding) {
  if (binding.type === "freeform") {
    return "自由涂鸦";
  }

  if (binding.type === "pageField") {
    const labels = {
      title: "标题手写",
      caption: "页面短句手写",
      hiddenNote: "隐藏文字手写",
      story: "故事线索手写",
    };

    return labels[binding.field];
  }

  return `机关槽位 ${binding.slotId}`;
}

function isSameBinding(
  firstBinding: PageDoodleBinding,
  secondBinding: PageDoodleBinding
) {
  if (firstBinding.type !== secondBinding.type) {
    return false;
  }

  if (firstBinding.type === "freeform" && secondBinding.type === "freeform") {
    return true;
  }

  if (firstBinding.type === "pageField" && secondBinding.type === "pageField") {
    return firstBinding.field === secondBinding.field;
  }

  if (
    firstBinding.type === "mechanismSlot" &&
    secondBinding.type === "mechanismSlot"
  ) {
    return firstBinding.slotId === secondBinding.slotId;
  }

  return false;
}

function shouldCommitSketchEvent(event: SketchEvent) {
  return (
    event.type === "stroke:end" ||
    event.type === "undo" ||
    event.type === "redo" ||
    event.type === "clear"
  );
}

function fitCanvasDisplay(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight: number
) {
  const ratio = Math.min(maxWidth / width, maxHeight / height, 1);

  return {
    width: Math.round(width * ratio),
    height: Math.round(height * ratio),
  };
}

function createId(prefix: string) {
  const randomId =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);

  return `${prefix}_${Date.now().toString(36)}_${randomId}`;
}

function eventTime() {
  return Math.round(performance.now());
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
