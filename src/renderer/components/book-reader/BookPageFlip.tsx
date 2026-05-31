import {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  type CSSProperties,
  type MutableRefObject,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";
import { PageFlip } from "page-flip";

export type PageFlipCorner = "top" | "bottom";
export type PageFlipState = "fold_corner" | "flipping" | "read" | "user_fold";

export type PageFlipEvent = {
  data?: unknown;
};

export type BookPageFlipHandle = {
  flipNext: (corner?: PageFlipCorner) => void;
  flipPrev: (corner?: PageFlipCorner) => void;
  getCurrentPageIndex: () => number;
  getPageCount: () => number;
  turnToPage: (pageIndex: number) => void;
  update: () => void;
};

type BookPageFlipProps = {
  children: ReactNode;
  className?: string;
  drawShadow: boolean;
  flippingTime: number;
  maxShadowOpacity: number;
  onChangeState?: (event: PageFlipEvent) => void;
  onFlip?: (event: PageFlipEvent) => void;
  onInit?: (event: PageFlipEvent) => void;
  onUpdate?: (event: PageFlipEvent) => void;
  startZIndex?: number;
  startPage?: number;
  style?: CSSProperties;
};

type BookFlipPageElementProps = {
  children?: ReactNode;
  className?: string;
  density?: "hard" | "soft";
  ref?: Ref<HTMLElement>;
};

type PageFlipEventName =
  | "changeOrientation"
  | "changeState"
  | "flip"
  | "init"
  | "update";

export const BookPageFlip = forwardRef<BookPageFlipHandle, BookPageFlipProps>(
  function BookPageFlip(
    {
      children,
      className,
      drawShadow,
      flippingTime,
      maxShadowOpacity,
      onChangeState,
      onFlip,
      onInit,
      onUpdate,
      startPage = 0,
      startZIndex = 20,
      style,
    },
    ref
  ) {
    const rootRef = useRef<HTMLDivElement>(null);
    const pageFlipRef = useRef<PageFlip | null>(null);
    const settingsKeyRef = useRef<string | null>(null);
    const initialStartPageRef = useRef(startPage);
    const pageElementsRef = useRef<HTMLElement[]>([]);
    const eventHandlersRef = useRef({
      onChangeState,
      onFlip,
      onInit,
      onUpdate,
    });

    eventHandlersRef.current = {
      onChangeState,
      onFlip,
      onInit,
      onUpdate,
    };

    const flipSettings = useMemo(
      () => ({
        autoSize: false,
        clickEventForward: true,
        disableFlipByClick: true,
        drawShadow,
        flippingTime,
        height: 960,
        maxHeight: 960,
        maxShadowOpacity,
        maxWidth: 720,
        minHeight: 960,
        minWidth: 720,
        mobileScrollSupport: true,
        showCover: false,
        showPageCorners: false,
        size: "fixed" as const,
        startPage: initialStartPageRef.current,
        startZIndex,
        swipeDistance: 0,
        useMouseEvents: false,
        usePortrait: false,
        width: 720,
      }),
      [drawShadow, flippingTime, maxShadowOpacity, startZIndex]
    );

    const settingsKey = useMemo(
      () => JSON.stringify(flipSettings),
      [flipSettings]
    );
    const pageChildren = useMemo<ReactElement<BookFlipPageElementProps>[]>(
      () =>
        Children.toArray(children).filter(
          isValidElement
        ) as ReactElement<BookFlipPageElementProps>[],
      [children]
    );
    const pageIdentity = useMemo(
      () =>
        pageChildren
          .map((child, index) => String(child.key ?? `page-${index}`))
          .join("\u0001"),
      [pageChildren]
    );

    pageElementsRef.current.length = pageChildren.length;

    const renderedPages = pageChildren.map((child, index) =>
      cloneElement(child, {
        ref: (element: HTMLElement | null) => {
          if (element) {
            pageElementsRef.current[index] = element;
          } else {
            delete pageElementsRef.current[index];
          }
        },
      })
    );

    useImperativeHandle(
      ref,
      () => ({
        flipNext: (corner = "top") => pageFlipRef.current?.flipNext(corner),
        flipPrev: (corner = "top") => pageFlipRef.current?.flipPrev(corner),
        getCurrentPageIndex: () =>
          pageFlipRef.current?.getCurrentPageIndex() ?? 0,
        getPageCount: () => pageFlipRef.current?.getPageCount() ?? 0,
        turnToPage: (pageIndex) => pageFlipRef.current?.turnToPage(pageIndex),
        update: () => pageFlipRef.current?.update(),
      }),
      []
    );

    useLayoutEffect(() => {
      const rootElement = rootRef.current;
      const pageElements = pageElementsRef.current.filter(isHTMLElement);

      if (!rootElement || pageElements.length === 0) {
        return;
      }

      if (settingsKeyRef.current !== settingsKey) {
        disposePageFlip(pageFlipRef.current);
        pageFlipRef.current = null;
        settingsKeyRef.current = settingsKey;
      }

      if (!pageFlipRef.current) {
        const pageFlip = new PageFlip(rootElement, flipSettings);

        pageFlipRef.current = pageFlip;
        bindPageFlipEvents(pageFlip, eventHandlersRef);
        pageFlip.loadFromHTML(pageElements);
        return;
      }

      if (!pageFlipRef.current.getFlipController()) {
        pageFlipRef.current.loadFromHTML(pageElements);
        return;
      }

      pageFlipRef.current.updateFromHtml(pageElements);
    }, [flipSettings, pageIdentity, settingsKey]);

    useLayoutEffect(
      () => () => {
        disposePageFlip(pageFlipRef.current);
        pageFlipRef.current = null;
      },
      []
    );

    return (
      <div ref={rootRef} className={className} style={style}>
        {renderedPages}
      </div>
    );
  }
);

export const BookFlipPage = forwardRef<
  HTMLDivElement,
  {
    children: ReactNode;
    className?: string;
    density?: "hard" | "soft";
  }
>(function BookFlipPage({ children, className, density = "soft" }, ref) {
  return (
    <div
      ref={ref}
      className={["book-reader-flip-page", className].filter(Boolean).join(" ")}
      data-density={density}
    >
      {children}
    </div>
  );
});

function bindPageFlipEvents(
  pageFlip: PageFlip,
  eventHandlersRef: MutableRefObject<
    Pick<
      BookPageFlipProps,
      "onChangeState" | "onFlip" | "onInit" | "onUpdate"
    >
  >
) {
  pageFlip.on("changeState", (event) => {
    eventHandlersRef.current.onChangeState?.(event);
  });
  pageFlip.on("flip", (event) => {
    eventHandlersRef.current.onFlip?.(event);
  });
  pageFlip.on("init", (event) => {
    eventHandlersRef.current.onInit?.(event);
  });
  pageFlip.on("update", (event) => {
    eventHandlersRef.current.onUpdate?.(event);
  });
}

function disposePageFlip(pageFlip: PageFlip | null) {
  if (!pageFlip) {
    return;
  }

  removePageFlipEvents(pageFlip);

  try {
    const ui = pageFlip.getUI() as
      | {
          removeHandlers?: () => void;
        }
      | null
      | undefined;

    ui?.removeHandlers?.();
    pageFlip.clear();
  } catch {
    // The instance can be half-initialized during React strict-mode remounts.
  }
}

function removePageFlipEvents(pageFlip: PageFlip) {
  const eventNames: PageFlipEventName[] = [
    "changeOrientation",
    "changeState",
    "flip",
    "init",
    "update",
  ];

  eventNames.forEach((eventName) => pageFlip.off(eventName));
}

function isHTMLElement(element: HTMLElement | undefined): element is HTMLElement {
  return element instanceof HTMLElement;
}
