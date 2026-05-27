import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  List,
  RotateCcw,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { NepalProjectDocument } from "@shared/types";
import {
  BlankReaderPage,
  BookReaderClosedCover,
  BookReaderPage,
  InsideCoverPage,
} from "./BookReaderPage";
import {
  canGoNext,
  canGoPrevious,
  createBookReaderModel,
  getBodyPageSide,
  getBookReaderSpread,
  getNextBookReaderPosition,
  getPreviousBookReaderPosition,
  getVisibleBodyPageNumbers,
  positionForCatalogItem,
  progressLabelForPosition,
  type BookBodyPage,
  type BookReaderCatalogItem,
  type BookReaderPosition,
  type BookReaderSlot,
} from "./book-reader-model";

type BookReaderOverlayProps = {
  document: NepalProjectDocument;
  onClose: () => void;
  projectRootPath?: string;
  projectTitle?: string | null;
};

type BookTurnEffectKind =
  | "cover-close"
  | "cover-open"
  | "page-next"
  | "page-previous";

type BookTurnEffect = {
  fromPosition: BookReaderPosition;
  id: number;
  kind: BookTurnEffectKind;
  toPosition: BookReaderPosition;
};

const BOOK_TURN_DURATION_MS = 920;
const BOOK_TURN_COVER_CLOSE_COMMIT_MS = BOOK_TURN_DURATION_MS - 40;

export function BookReaderOverlay({
  document,
  onClose,
  projectRootPath,
  projectTitle,
}: BookReaderOverlayProps) {
  const model = useMemo(
    () => createBookReaderModel({ document, projectTitle }),
    [document, projectTitle]
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const positionCommitTimeoutRef = useRef<number | null>(null);
  const scale = useBookReaderScale(viewportRef);
  const shouldReduceMotion = useReducedMotion();
  const [position, setPosition] = useState<BookReaderPosition>({
    kind: "closed",
  });
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [hasOpenedBook, setHasOpenedBook] = useState(false);
  const [turnEffect, setTurnEffect] = useState<BookTurnEffect | null>(null);
  const [visitedPageNumbers, setVisitedPageNumbers] = useState<Set<number>>(
    () => new Set()
  );
  const [resetFeedback, setResetFeedback] = useState(false);
  const currentSpread =
    position.kind === "open"
      ? getBookReaderSpread(model, position.spreadIndex)
      : null;
  const renderedSpread = currentSpread ?? getBookReaderSpread(model, 0);
  const progressLabel = progressLabelForPosition(model, position);
  const isTurning = turnEffect !== null;
  const nextEnabled = canGoNext(model, position) && !isTurning;
  const previousEnabled = canGoPrevious(position) && !isTurning;
  const mountedPageNumbers = useMemo(() => {
    const pageNumbers = new Set(visitedPageNumbers);

    getVisibleBodyPageNumbers(model, position).forEach((pageNumber) => {
      pageNumbers.add(pageNumber);
    });

    return pageNumbers;
  }, [model, position, visitedPageNumbers]);

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  useEffect(() => {
    const visiblePageNumbers = getVisibleBodyPageNumbers(model, position);

    if (visiblePageNumbers.length === 0) {
      return;
    }

    setVisitedPageNumbers((currentPageNumbers) => {
      const nextPageNumbers = new Set(currentPageNumbers);
      let changed = false;

      visiblePageNumbers.forEach((pageNumber) => {
        if (!nextPageNumbers.has(pageNumber)) {
          nextPageNumbers.add(pageNumber);
          changed = true;
        }
      });

      return changed ? nextPageNumbers : currentPageNumbers;
    });
  }, [model, position]);

  useEffect(() => {
    if (!resetFeedback) {
      return;
    }

    const timeout = window.setTimeout(() => setResetFeedback(false), 1200);

    return () => window.clearTimeout(timeout);
  }, [resetFeedback]);

  useEffect(() => {
    if (!turnEffect) {
      return;
    }

    const timeout = window.setTimeout(
      () => setTurnEffect((currentEffect) =>
        currentEffect?.id === turnEffect.id ? null : currentEffect
      ),
      BOOK_TURN_DURATION_MS
    );

    return () => window.clearTimeout(timeout);
  }, [turnEffect]);

  useEffect(
    () => () => {
      if (positionCommitTimeoutRef.current !== null) {
        window.clearTimeout(positionCommitTimeoutRef.current);
      }
    },
    []
  );

  const clearScheduledPositionCommit = useCallback(() => {
    if (positionCommitTimeoutRef.current === null) {
      return;
    }

    window.clearTimeout(positionCommitTimeoutRef.current);
    positionCommitTimeoutRef.current = null;
  }, []);

  const schedulePositionCommit = useCallback(
    (nextPosition: BookReaderPosition, delayMs: number) => {
      clearScheduledPositionCommit();
      positionCommitTimeoutRef.current = window.setTimeout(() => {
        setPosition(nextPosition);
        positionCommitTimeoutRef.current = null;
      }, delayMs);
    },
    [clearScheduledPositionCommit]
  );

  const playTurnEffect = useCallback(
    (
      kind: BookTurnEffectKind,
      fromPosition: BookReaderPosition,
      toPosition: BookReaderPosition
    ) => {
      if (shouldReduceMotion) {
        return false;
      }

      setTurnEffect({
        fromPosition,
        id: Date.now(),
        kind,
        toPosition,
      });

      return true;
    },
    [shouldReduceMotion]
  );

  const goNext = useCallback(() => {
    if (turnEffect || !canGoNext(model, position)) {
      return;
    }

    const nextPosition = getNextBookReaderPosition(model, position);

    if (position.kind === "closed") {
      setHasOpenedBook(true);
      const didAnimate = playTurnEffect("cover-open", position, nextPosition);
      setPosition(nextPosition);

      if (didAnimate) {
        return;
      }

      return;
    }

    const didAnimate = playTurnEffect("page-next", position, nextPosition);

    if (didAnimate) {
      setPosition(nextPosition);
      return;
    }

    setPosition(nextPosition);
  }, [model, playTurnEffect, position, turnEffect]);

  const goPrevious = useCallback(() => {
    if (turnEffect || position.kind === "closed") {
      return;
    }

    if (position.spreadIndex === 0) {
      const previousPosition = getPreviousBookReaderPosition(position);
      const didAnimate = playTurnEffect(
        "cover-close",
        position,
        previousPosition
      );

      if (didAnimate) {
        schedulePositionCommit(
          previousPosition,
          BOOK_TURN_COVER_CLOSE_COMMIT_MS
        );
        return;
      }
    } else {
      const previousPosition = getPreviousBookReaderPosition(position);
      const didAnimate = playTurnEffect(
        "page-previous",
        position,
        previousPosition
      );

      if (didAnimate) {
        setPosition(previousPosition);
        return;
      }
    }

    setPosition(getPreviousBookReaderPosition(position));
  }, [playTurnEffect, position, schedulePositionCommit, turnEffect]);

  const jumpToCatalogItem = useCallback((item: BookReaderCatalogItem) => {
    setTurnEffect(null);
    clearScheduledPositionCommit();

    const nextPosition = positionForCatalogItem(item);

    if (nextPosition.kind === "open") {
      setHasOpenedBook(true);
    }

    setPosition(nextPosition);
    setIsCatalogOpen(false);
  }, [clearScheduledPositionCommit]);

  const resetReaderSession = useCallback(() => {
    setTurnEffect(null);
    clearScheduledPositionCommit();

    setSessionKey((currentSessionKey) => currentSessionKey + 1);
    setVisitedPageNumbers(
      new Set(getVisibleBodyPageNumbers(model, position))
    );
    setResetFeedback(true);
  }, [clearScheduledPositionCommit, model, position]);

  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || isTextInputEventTarget(event.target)) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        if (!turnEffect) {
          goNext();
        }
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        if (!turnEffect) {
          goPrevious();
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);

    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [goNext, goPrevious, onClose, turnEffect]);

  const handleRootKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.defaultPrevented) {
        return;
      }

      if (event.key === "Tab") {
        trapFocus(event, rootRef.current);
      }
    },
    []
  );

  const overlay = (
    <TooltipProvider>
      <motion.div
        ref={rootRef}
        aria-label="成品记忆书预览"
        aria-modal="true"
        className="book-reader-overlay"
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onKeyDown={handleRootKeyDown}
        role="dialog"
        tabIndex={-1}
      >
        <div className="book-reader-controls book-reader-controls--top">
          <ReaderIconButton
            label={isCatalogOpen ? "关闭目录" : "打开目录"}
            onClick={() => setIsCatalogOpen((currentOpen) => !currentOpen)}
          >
            <List aria-hidden="true" />
          </ReaderIconButton>
          <ReaderIconButton
            className={resetFeedback ? "book-reader-reset-pulse" : undefined}
            label="重置互动状态"
            onClick={resetReaderSession}
          >
            <RotateCcw aria-hidden="true" />
          </ReaderIconButton>
          <ReaderIconButton label="关闭成品预览" onClick={onClose}>
            <X aria-hidden="true" />
          </ReaderIconButton>
        </div>

        <div className="book-reader-progress" aria-live="polite">
          {progressLabel}
        </div>

        <div ref={viewportRef} className="book-reader-viewport">
          <div
            aria-hidden={position.kind !== "closed" ? true : undefined}
            className={cn(
              "book-reader-stage-motion",
              position.kind !== "closed" && "book-reader-stage-motion--hidden",
              shouldReduceMotion && "book-reader-stage-motion--reduced"
            )}
          >
            <div
              className="book-reader-stage book-reader-stage--closed"
              style={bookStageStyle(scale)}
            >
              <BookReaderClosedCover
                cover={model.cover}
                document={document}
                onOpen={goNext}
                projectRootPath={projectRootPath}
              />
              <BookHotzone
                ariaLabel="打开记忆书"
                className="book-reader-hotzone--right"
                disabled={!nextEnabled}
                onClick={goNext}
              />
            </div>
          </div>

          {hasOpenedBook ? (
            <div
              aria-hidden={position.kind === "closed" ? true : undefined}
              className={cn(
                "book-reader-stage-motion",
                position.kind === "closed" && "book-reader-stage-motion--hidden",
                shouldReduceMotion && "book-reader-stage-motion--reduced"
              )}
            >
              <div
                className="book-reader-stage book-reader-stage--spread"
                style={bookStageStyle(scale)}
              >
                <BookSpread
                  bodyPages={model.bodyPages}
                  document={document}
                  projectRootPath={projectRootPath}
                  sessionKey={sessionKey}
                  spread={renderedSpread}
                  visitedPageNumbers={mountedPageNumbers}
                />
                <BookHotzone
                  ariaLabel="上一页"
                  className="book-reader-hotzone--left"
                  disabled={!previousEnabled}
                  onClick={goPrevious}
                />
                <BookHotzone
                  ariaLabel="下一页"
                  className="book-reader-hotzone--right"
                  disabled={!nextEnabled}
                  onClick={goNext}
                />
              </div>
            </div>
          ) : null}

          {turnEffect ? (
            <BookTurnEffectLayer
              key={turnEffect.id}
              document={document}
              effect={turnEffect}
              model={model}
              projectRootPath={projectRootPath}
              scale={scale}
            />
          ) : null}
        </div>

        <div className="book-reader-controls book-reader-controls--bottom">
          <ReaderIconButton
            disabled={!previousEnabled}
            label="上一页"
            onClick={goPrevious}
          >
            <ChevronLeft aria-hidden="true" />
          </ReaderIconButton>
          <ReaderIconButton disabled={!nextEnabled} label="下一页" onClick={goNext}>
            <ChevronRight aria-hidden="true" />
          </ReaderIconButton>
        </div>

        <AnimatePresence>
          {isCatalogOpen ? (
            <BookCatalogPanel
              items={model.catalogItems}
              onJump={jumpToCatalogItem}
            />
          ) : null}
        </AnimatePresence>

        <AnimatePresence>
          {resetFeedback ? (
            <motion.div
              className="book-reader-toast"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
            >
              已重置本次预览
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.div>
    </TooltipProvider>
  );

  return createPortal(overlay, documentBody());
}

function BookSpread({
  bodyPages,
  document,
  projectRootPath,
  sessionKey,
  spread,
  visitedPageNumbers,
}: {
  bodyPages: BookBodyPage[];
  document: NepalProjectDocument;
  projectRootPath?: string;
  sessionKey: number;
  spread: ReturnType<typeof getBookReaderSpread>;
  visitedPageNumbers: Set<number>;
}) {
  const bodyPageByNumber = useMemo(
    () =>
      new Map(
        bodyPages.map((bodyPage) => [bodyPage.pageNumber, bodyPage] as const)
      ),
    [bodyPages]
  );

  return (
    <div className="book-reader-spread">
      <div className="book-reader-page-slot book-reader-page-slot--left">
        {spread.left.kind === "inside-cover" ? (
          <InsideCoverPage document={document} />
        ) : spread.left.kind === "blank" ? (
          <BlankReaderPage
            document={document}
            empty={spread.left.reason === "empty-body"}
          />
        ) : null}
      </div>
      <div className="book-reader-page-slot book-reader-page-slot--right">
        {spread.right.kind === "blank" ? (
          <BlankReaderPage
            document={document}
            empty={spread.right.reason === "empty-body"}
          />
        ) : null}
      </div>

      {[...visitedPageNumbers].map((pageNumber) => {
        const activeSide = getBodyPageSide(spread, pageNumber);
        const bodyPage = bodyPageByNumber.get(pageNumber);

        if (!bodyPage) {
          return null;
        }

        return (
          <div
            key={`${sessionKey}-${bodyPage.page.id}`}
            className={cn(
              "book-reader-mounted-page",
              activeSide === "left" && "book-reader-mounted-page--left",
              activeSide === "right" && "book-reader-mounted-page--right"
            )}
            aria-hidden={activeSide ? undefined : true}
          >
            <BookReaderPage
              bodyPage={bodyPage}
              document={document}
              projectRootPath={projectRootPath}
            />
          </div>
        );
      })}
      <div className="book-reader-gutter" aria-hidden="true" />
    </div>
  );
}

function BookTurnEffectLayer({
  document,
  effect,
  model,
  projectRootPath,
  scale,
}: {
  document: NepalProjectDocument;
  effect: BookTurnEffect;
  model: ReturnType<typeof createBookReaderModel>;
  projectRootPath?: string;
  scale: number;
}) {
  if (effect.kind === "cover-open" || effect.kind === "cover-close") {
    const isOpening = effect.kind === "cover-open";

    return (
      <motion.div
        aria-hidden="true"
        className="book-reader-turn-layer book-reader-turn-layer--spread"
        style={bookStageStyle(scale)}
        initial={{ opacity: 1 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.12 }}
      >
        <motion.div
          className="book-reader-turn-sheet book-reader-turn-sheet--cover"
          initial={{
            rotateY: isOpening ? 0 : -158,
            x: isOpening ? 0 : -720,
          }}
          animate={{
            rotateY: isOpening ? -158 : 0,
            x: isOpening ? -720 : 0,
          }}
          exit={{ opacity: 0 }}
          transition={{
            duration: BOOK_TURN_DURATION_MS / 1000,
            ease: [0.2, 0.72, 0.18, 1],
          }}
        >
          <BookReaderClosedCover
            cover={model.cover}
            document={document}
            onOpen={() => undefined}
            projectRootPath={projectRootPath}
          />
          <div className="book-reader-turn-cover-inside" />
          <div className="book-reader-turn-sheet__shadow" />
        </motion.div>
      </motion.div>
    );
  }

  const isNext = effect.kind === "page-next";
  const fromSpread =
    effect.fromPosition.kind === "open"
      ? getBookReaderSpread(model, effect.fromPosition.spreadIndex)
      : getBookReaderSpread(model, 0);
  const toSpread =
    effect.toPosition.kind === "open"
      ? getBookReaderSpread(model, effect.toPosition.spreadIndex)
      : getBookReaderSpread(model, 0);
  const frontSlot = isNext ? fromSpread.right : fromSpread.left;
  const backSlot = isNext ? toSpread.left : toSpread.right;
  const staticSlot = isNext ? fromSpread.left : fromSpread.right;

  return (
    <motion.div
      aria-hidden="true"
      className="book-reader-turn-layer book-reader-turn-layer--spread"
      style={bookStageStyle(scale)}
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.12 }}
    >
      <BookTurnStaticSide
        document={document}
        projectRootPath={projectRootPath}
        side={isNext ? "left" : "right"}
        slot={staticSlot}
      />
      <motion.div
        className={cn(
          "book-reader-turn-sheet",
          "book-reader-turn-sheet--paper",
          isNext
            ? "book-reader-turn-sheet--next"
            : "book-reader-turn-sheet--previous"
        )}
        initial={{ rotateY: 0 }}
        animate={{ rotateY: isNext ? -178 : 178 }}
        exit={{ opacity: 0 }}
        transition={{
          duration: BOOK_TURN_DURATION_MS / 1000,
          ease: [0.18, 0.72, 0.22, 1],
        }}
      >
        <BookTurnPageFace
          document={document}
          projectRootPath={projectRootPath}
          side={isNext ? "right" : "left"}
          slot={frontSlot}
          variant="front"
        />
        <BookTurnPageFace
          document={document}
          projectRootPath={projectRootPath}
          side={isNext ? "left" : "right"}
          slot={backSlot}
          variant="back"
        />
        <motion.div
          className="book-reader-turn-sheet__shadow"
          initial={{ opacity: isNext ? 0.28 : 0.5 }}
          animate={{ opacity: isNext ? [0.28, 0.62, 0.36] : [0.5, 0.66, 0.24] }}
          transition={{
            duration: BOOK_TURN_DURATION_MS / 1000,
            ease: "easeInOut",
            times: [0, 0.5, 1],
          }}
        />
      </motion.div>
    </motion.div>
  );
}

function BookTurnStaticSide({
  document,
  projectRootPath,
  side,
  slot,
}: {
  document: NepalProjectDocument;
  projectRootPath?: string;
  side: "left" | "right";
  slot: BookReaderSlot;
}) {
  return (
    <motion.div
      className={cn(
        "book-reader-turn-static-side",
        side === "left"
          ? "book-reader-turn-static-side--left"
          : "book-reader-turn-static-side--right"
      )}
      initial={{ opacity: 1 }}
      animate={{ opacity: [1, 1, 0] }}
      transition={{
        duration: BOOK_TURN_DURATION_MS / 1000,
        ease: "easeInOut",
        times: [0, 0.22, 0.44],
      }}
    >
      <BookTurnSlotPreview
        document={document}
        projectRootPath={projectRootPath}
        slot={slot}
      />
    </motion.div>
  );
}

function BookTurnPageFace({
  document,
  projectRootPath,
  side,
  slot,
  variant,
}: {
  document: NepalProjectDocument;
  projectRootPath?: string;
  side: "left" | "right";
  slot: BookReaderSlot;
  variant: "back" | "front";
}) {
  const opacityKeyframes =
    variant === "front" ? [1, 1, 0, 0] : [0, 0, 1, 1];

  return (
    <motion.div
      className={cn(
        "book-reader-turn-face",
        variant === "front"
          ? "book-reader-turn-face--front"
          : "book-reader-turn-face--back",
        side === "left"
          ? "book-reader-turn-face--left"
          : "book-reader-turn-face--right"
      )}
      initial={{ opacity: opacityKeyframes[0] }}
      animate={{ opacity: opacityKeyframes }}
      transition={{
        duration: BOOK_TURN_DURATION_MS / 1000,
        ease: "linear",
        times: [0, 0.48, 0.52, 1],
      }}
    >
      <BookTurnSlotPreview
        document={document}
        projectRootPath={projectRootPath}
        slot={slot}
      />
      <div className="book-reader-turn-paper-highlight" />
    </motion.div>
  );
}

function BookTurnSlotPreview({
  document,
  projectRootPath,
  slot,
}: {
  document: NepalProjectDocument;
  projectRootPath?: string;
  slot: BookReaderSlot;
}) {
  if (slot.kind === "inside-cover") {
    return <InsideCoverPage document={document} />;
  }

  if (slot.kind === "blank") {
    return (
      <BlankReaderPage
        document={document}
        empty={slot.reason === "empty-body"}
      />
    );
  }

  return (
    <BookReaderPage
      bodyPage={slot.bodyPage}
      document={document}
      projectRootPath={projectRootPath}
    />
  );
}

function BookCatalogPanel({
  items,
  onJump,
}: {
  items: BookReaderCatalogItem[];
  onJump: (item: BookReaderCatalogItem) => void;
}) {
  return (
    <motion.aside
      aria-label="目录"
      className="book-reader-catalog"
      initial={{ opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -24 }}
      transition={{ duration: 0.16, ease: "easeOut" }}
    >
      <div className="book-reader-catalog__header">
        <BookOpenText aria-hidden="true" />
        <span>目录</span>
      </div>
      <div className="book-reader-catalog__list">
        {items.map((item) => (
          <button
            key={item.id}
            className="book-reader-catalog__item"
            type="button"
            onClick={() => onJump(item)}
          >
            <span className="book-reader-catalog__page">
              {item.kind === "cover" ? "封面" : `第 ${item.pageNumber} 页`}
            </span>
            <span className="book-reader-catalog__title">{item.title}</span>
            {item.kind === "body" ? (
              <span className="book-reader-catalog__tag">
                {item.templateLabel}
              </span>
            ) : null}
          </button>
        ))}
      </div>
    </motion.aside>
  );
}

function ReaderIconButton({
  children,
  className,
  disabled,
  label,
  onClick,
}: {
  children: ReactNode;
  className?: string;
  disabled?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          aria-label={label}
          className={cn("book-reader-icon-button", className)}
          disabled={disabled}
          size="icon-lg"
          type="button"
          variant="ghost"
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

function BookHotzone({
  ariaLabel,
  className,
  disabled,
  onClick,
}: {
  ariaLabel: string;
  className: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={ariaLabel}
      className={cn("book-reader-hotzone", className)}
      disabled={disabled}
      type="button"
      onClick={onClick}
    />
  );
}

function useBookReaderScale(viewportRef: RefObject<HTMLDivElement>) {
  const [scale, setScale] = useState(0.72);

  useLayoutEffect(() => {
    const viewportElement = viewportRef.current;

    if (!viewportElement) {
      return;
    }

    const updateScale = () => {
      const rect = viewportElement.getBoundingClientRect();
      const availableWidth = Math.max(320, rect.width - 168);
      const availableHeight = Math.max(320, rect.height - 176);
      const nextScale = Math.min(
        1.1,
        availableWidth / 1440,
        availableHeight / 960
      );
      const boundedScale =
        Number.isFinite(nextScale) && nextScale > 0 ? nextScale : 0.72;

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
  }, [viewportRef]);

  return scale;
}

function bookStageStyle(scale: number): CSSProperties {
  return {
    "--book-reader-scale": String(scale),
  } as CSSProperties;
}

function trapFocus(
  event: KeyboardEvent<HTMLDivElement>,
  rootElement: HTMLDivElement | null
) {
  if (!rootElement) {
    return;
  }

  const focusableElements = Array.from(
    rootElement.querySelectorAll<HTMLElement>(
      [
        "button:not([disabled])",
        "[href]",
        "input:not([disabled])",
        "select:not([disabled])",
        "textarea:not([disabled])",
        "[tabindex]:not([tabindex='-1'])",
      ].join(",")
    )
  ).filter((element) => {
    const style = window.getComputedStyle(element);

    return (
      element.offsetParent !== null &&
      style.visibility !== "hidden" &&
      style.display !== "none" &&
      !element.closest("[aria-hidden='true']")
    );
  });

  if (focusableElements.length === 0) {
    event.preventDefault();
    rootElement.focus();
    return;
  }

  const firstElement = focusableElements[0];
  const lastElement = focusableElements[focusableElements.length - 1];
  const activeElement = document.activeElement;

  if (event.shiftKey && activeElement === firstElement) {
    event.preventDefault();
    lastElement.focus();
    return;
  }

  if (!event.shiftKey && activeElement === lastElement) {
    event.preventDefault();
    firstElement.focus();
  }
}

function isTextInputEventTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  );
}

function documentBody() {
  return document.body;
}
