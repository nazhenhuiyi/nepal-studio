import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, List, RotateCcw, X } from "lucide-react";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { NepalProjectDocument } from "@shared/types";
import {
  BlankReaderPage,
  BookReaderClosedCover,
  BookReaderPage,
  InsideCoverPage,
} from "./BookReaderPage";
import {
  createBookReaderModel,
  positionForCatalogItem,
  type BookReaderCatalogItem,
} from "./book-reader-model";
import {
  BookFlipPage,
  BookPageFlip,
  type BookPageFlipHandle,
  type PageFlipEvent,
  type PageFlipState,
} from "./BookPageFlip";
import { BookCatalogPanel, ReaderIconButton } from "./BookReaderChrome";
import "./BookReaderOverlay.css";

type BookReaderOverlayProps = {
  document: NepalProjectDocument;
  onClose?: () => void;
  projectRootPath?: string;
  projectTitle?: string | null;
  surface?: "preview" | "published";
};

type PageFlipBookState = {
  page?: unknown;
};

export function BookReaderOverlay({
  document,
  onClose,
  projectRootPath,
  projectTitle,
  surface = "preview",
}: BookReaderOverlayProps) {
  const model = useMemo(
    () => createBookReaderModel({ document, projectTitle }),
    [document, projectTitle]
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const flipBookRef = useRef<BookPageFlipHandle | null>(null);
  const scale = useBookReaderScale(viewportRef);
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [isClosed, setIsClosed] = useState(true);
  const [hasOpenedBook, setHasOpenedBook] = useState(false);
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [pageFlipState, setPageFlipState] = useState<PageFlipState>("read");
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [sessionKey, setSessionKey] = useState(0);
  const [resetFeedback, setResetFeedback] = useState(false);
  const lastOpenPageIndex = getLastOpenPageIndex(model.bodyPageCount);
  const progressLabel = isClosed
    ? "封面"
    : progressLabelForPageIndex(model.bodyPageCount, currentPageIndex);
  const isTurning = pageFlipState !== "read";
  const nextEnabled =
    isClosed || (!isTurning && currentPageIndex < lastOpenPageIndex);
  const previousEnabled = !isClosed && !isTurning;
  const flipPages = useMemo(() => {
    const pages = [
      <BookFlipPage key={`inside-cover-${sessionKey}`}>
        <InsideCoverPage document={document} />
      </BookFlipPage>,
      ...model.bodyPages.map((bodyPage) => (
        <BookFlipPage key={`body-${sessionKey}-${bodyPage.page.id}`}>
          <BookReaderPage
            bodyPage={bodyPage}
            document={document}
            projectRootPath={projectRootPath}
          />
        </BookFlipPage>
      )),
    ];

    if (shouldAddTrailingBlank(model.bodyPageCount)) {
      pages.push(
        <BookFlipPage key={`blank-${sessionKey}`}>
          <BlankReaderPage
            document={document}
            empty={model.bodyPageCount === 0}
          />
        </BookFlipPage>
      );
    }

    return pages;
  }, [document, model.bodyPageCount, model.bodyPages, projectRootPath, sessionKey]);

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!resetFeedback) {
      return;
    }

    const timeout = window.setTimeout(() => setResetFeedback(false), 1200);

    return () => window.clearTimeout(timeout);
  }, [resetFeedback]);

  useEffect(() => {
    setCurrentPageIndex((pageIndex) =>
      clampOpenPageIndex(model.bodyPageCount, pageIndex)
    );
  }, [model.bodyPageCount]);

  const getPageFlip = useCallback(() => flipBookRef.current, []);

  const syncPageIndex = useCallback(
    (pageIndex: number) => {
      setCurrentPageIndex(clampOpenPageIndex(model.bodyPageCount, pageIndex));
    },
    [model.bodyPageCount]
  );

  const handlePageFlipPage = useCallback(
    (event: PageFlipEvent) => {
      if (typeof event.data === "number") {
        syncPageIndex(event.data);
      }
    },
    [syncPageIndex]
  );

  const handlePageFlipBookState = useCallback(
    (event: PageFlipEvent) => {
      if (isPageFlipBookState(event.data) && typeof event.data.page === "number") {
        syncPageIndex(event.data.page);
      }
    },
    [syncPageIndex]
  );

  const handlePageFlipState = useCallback((event: PageFlipEvent) => {
    if (isPageFlipState(event.data)) {
      setPageFlipState(event.data);
    }
  }, []);

  const turnToOpenPage = useCallback(
    (pageIndex: number) => {
      const nextPageIndex = clampOpenPageIndex(model.bodyPageCount, pageIndex);

      setHasOpenedBook(true);
      setIsClosed(false);
      setPageFlipState("read");
      setCurrentPageIndex(nextPageIndex);

      window.setTimeout(() => {
        getPageFlip()?.turnToPage(nextPageIndex);
      }, 0);
    },
    [getPageFlip, model.bodyPageCount]
  );

  const goNext = useCallback(() => {
    if (isClosed) {
      turnToOpenPage(0);
      return;
    }

    if (isTurning || currentPageIndex >= lastOpenPageIndex) {
      return;
    }

    getPageFlip()?.flipNext("top");
  }, [
    currentPageIndex,
    getPageFlip,
    isClosed,
    isTurning,
    lastOpenPageIndex,
    turnToOpenPage,
  ]);

  const goPrevious = useCallback(() => {
    if (isClosed || isTurning) {
      return;
    }

    if (currentPageIndex <= 0) {
      setIsClosed(true);
      setPageFlipState("read");
      return;
    }

    getPageFlip()?.flipPrev("top");
  }, [currentPageIndex, getPageFlip, isClosed, isTurning]);

  const jumpToCatalogItem = useCallback(
    (item: BookReaderCatalogItem) => {
      setIsCatalogOpen(false);

      if (item.kind === "cover") {
        setIsClosed(true);
        setPageFlipState("read");
        return;
      }

      turnToOpenPage(pageIndexForCatalogItem(item));
    },
    [turnToOpenPage]
  );

  const resetReaderSession = useCallback(() => {
    setIsCatalogOpen(false);
    setPageFlipState("read");
    setSessionKey((currentSessionKey) => currentSessionKey + 1);
    setResetFeedback(true);
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented || isTextInputEventTarget(event.target)) {
        return;
      }

      if (event.key === "Escape") {
        if (!onClose) {
          return;
        }

        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);

    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [onClose]);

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
        aria-label={surface === "published" ? "记忆书" : "成品记忆书预览"}
        aria-modal={surface === "preview" ? true : undefined}
        className="book-reader-overlay"
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onKeyDown={handleRootKeyDown}
        role={surface === "published" ? "main" : "dialog"}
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
          {onClose ? (
            <ReaderIconButton label="关闭成品预览" onClick={onClose}>
              <X aria-hidden="true" />
            </ReaderIconButton>
          ) : null}
        </div>

        <div className="book-reader-progress" aria-live="polite">
          {progressLabel}
        </div>

        <div ref={viewportRef} className="book-reader-viewport">
          <div
            aria-hidden={!isClosed ? true : undefined}
            className={bookStageMotionClassName(!isClosed, shouldReduceMotion)}
          >
            <div
              className="book-reader-stage book-reader-stage--closed"
              style={bookStageStyle(scale)}
            >
              <BookReaderClosedCover
                cover={model.cover}
                document={document}
                interactive={false}
                onOpen={goNext}
                projectRootPath={projectRootPath}
              />
            </div>
          </div>

          {hasOpenedBook ? (
            <div
              aria-hidden={isClosed ? true : undefined}
              className={bookStageMotionClassName(isClosed, shouldReduceMotion)}
            >
              <div
                className="book-reader-stage book-reader-stage--pageflip"
                style={bookStageStyle(scale)}
              >
                <BookPageFlip
                  key={`reader-session-${sessionKey}`}
                  ref={flipBookRef}
                  className="book-reader-pageflip"
                  drawShadow={!shouldReduceMotion}
                  flippingTime={shouldReduceMotion ? 1 : 920}
                  maxShadowOpacity={0.48}
                  onChangeState={handlePageFlipState}
                  onFlip={handlePageFlipPage}
                  onInit={handlePageFlipBookState}
                  startPage={currentPageIndex}
                  startZIndex={20}
                  style={{}}
                >
                  {flipPages}
                </BookPageFlip>
              </div>
            </div>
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
          <ReaderIconButton
            disabled={!nextEnabled}
            label="下一页"
            onClick={goNext}
          >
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

function bookStageMotionClassName(hidden: boolean, reducedMotion: boolean) {
  return [
    "book-reader-stage-motion",
    hidden ? "book-reader-stage-motion--hidden" : "",
    reducedMotion ? "book-reader-stage-motion--reduced" : "",
  ].join(" ");
}

function shouldAddTrailingBlank(bodyPageCount: number) {
  return bodyPageCount % 2 === 0;
}

function getOpenPageCount(bodyPageCount: number) {
  return 1 + bodyPageCount + (shouldAddTrailingBlank(bodyPageCount) ? 1 : 0);
}

function getLastOpenPageIndex(bodyPageCount: number) {
  return Math.max(0, getOpenPageCount(bodyPageCount) - 2);
}

function clampOpenPageIndex(bodyPageCount: number, pageIndex: number) {
  if (!Number.isFinite(pageIndex)) {
    return 0;
  }

  return Math.max(
    0,
    Math.min(getLastOpenPageIndex(bodyPageCount), Math.floor(pageIndex))
  );
}

function visibleBodyPageNumbersForPageIndex(
  bodyPageCount: number,
  pageIndex: number
) {
  const leftPageIndex = clampOpenPageIndex(bodyPageCount, pageIndex);
  const rightPageIndex = leftPageIndex + 1;

  return [leftPageIndex, rightPageIndex].filter(
    (visiblePageIndex) =>
      visiblePageIndex >= 1 && visiblePageIndex <= bodyPageCount
  );
}

function progressLabelForPageIndex(bodyPageCount: number, pageIndex: number) {
  if (bodyPageCount === 0) {
    return "还没有正文页";
  }

  const visiblePageNumbers = visibleBodyPageNumbersForPageIndex(
    bodyPageCount,
    pageIndex
  );

  if (visiblePageNumbers.length === 0) {
    return "还没有正文页";
  }

  const firstPageNumber = visiblePageNumbers[0];
  const lastPageNumber = visiblePageNumbers[visiblePageNumbers.length - 1];
  const pageRange =
    firstPageNumber === lastPageNumber
      ? `${firstPageNumber}`
      : `${firstPageNumber}-${lastPageNumber}`;

  return `${pageRange} / ${bodyPageCount}`;
}

function pageIndexForCatalogItem(
  item: Extract<BookReaderCatalogItem, { kind: "body" }>
) {
  const position = positionForCatalogItem(item);

  return position.kind === "open" ? position.spreadIndex * 2 : 0;
}

function isPageFlipBookState(value: unknown): value is PageFlipBookState {
  return typeof value === "object" && value !== null;
}

function isPageFlipState(value: unknown): value is PageFlipState {
  return (
    value === "fold_corner" ||
    value === "flipping" ||
    value === "read" ||
    value === "user_fold"
  );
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
