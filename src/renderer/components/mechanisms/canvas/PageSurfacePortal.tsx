import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  PageSurfaceLayer,
  type PageSurfaceItem,
  type PageSurfacePass,
} from "@/components/mechanisms/canvas/PageSurfaceLayer";
import { cn } from "@/lib/utils";
import type { Page, PageDecorationAnchor } from "@shared/types";
import { pageDecorationAnchorKey as decorationAnchorKey } from "@shared/page-decoration-anchor";

type SurfaceAnchorSlotSurface = PageSurfacePass | "all";

type RegisteredSurfaceSlot = {
  anchor: PageDecorationAnchor;
  element: HTMLElement;
  ownerId: string;
  surface: PageSurfacePass;
};

type PageSurfacePortalContextValue = {
  hasSlot: (
    anchor: PageDecorationAnchor,
    surface: PageSurfacePass
  ) => boolean;
  page: Page;
  registerSlot: (
    anchor: PageDecorationAnchor,
    surface: PageSurfacePass,
    element: HTMLElement,
    ownerId: string
  ) => () => void;
  slots: RegisteredSurfaceSlot[];
  surfaceItems: PageSurfaceItem[];
};

const PageSurfacePortalContext =
  createContext<PageSurfacePortalContextValue | null>(null);

export function PageSurfacePortalProvider({
  children,
  page,
  surfaceItems = [],
}: {
  children: ReactNode;
  page: Page;
  surfaceItems?: PageSurfaceItem[];
}) {
  const [slotMap, setSlotMap] = useState<Map<string, RegisteredSurfaceSlot>>(
    () => new Map()
  );

  const registerSlot = useCallback(
    (
      anchor: PageDecorationAnchor,
      surface: PageSurfacePass,
      element: HTMLElement,
      ownerId: string
    ) => {
      const key = surfaceSlotKey(anchor, surface);

      setSlotMap((current) => {
        const next = new Map(current);
        next.set(key, { anchor, element, ownerId, surface });
        return next;
      });

      return () => {
        setSlotMap((current) => {
          const registeredSlot = current.get(key);

          if (registeredSlot?.ownerId !== ownerId) {
            return current;
          }

          const next = new Map(current);
          next.delete(key);
          return next;
        });
      };
    },
    []
  );

  const hasSlot = useCallback(
    (anchor: PageDecorationAnchor, surface: PageSurfacePass) =>
      slotMap.has(surfaceSlotKey(anchor, surface)),
    [slotMap]
  );
  const value = useMemo<PageSurfacePortalContextValue>(
    () => ({
      hasSlot,
      page,
      registerSlot,
      slots: [...slotMap.values()],
      surfaceItems,
    }),
    [hasSlot, page, registerSlot, slotMap, surfaceItems]
  );

  return (
    <PageSurfacePortalContext.Provider value={value}>
      {children}
    </PageSurfacePortalContext.Provider>
  );
}

export function SurfaceAnchorSlot({
  anchor,
  className,
  surface = "all",
}: {
  anchor?: PageDecorationAnchor;
  className?: string;
  surface?: SurfaceAnchorSlotSurface;
}) {
  const resolvedAnchor = anchor ?? { type: "page" as const };
  const surfaces =
    surface === "all"
      ? (["content", "decorations", "editOverlays"] satisfies PageSurfacePass[])
      : [surface];

  return (
    <>
      {surfaces.map((slotSurface) => (
        <SurfaceSlot
          anchor={resolvedAnchor}
          className={className}
          key={slotSurface}
          surface={slotSurface}
        />
      ))}
    </>
  );
}

export function PageSurfacePortalRenderer() {
  const context = useContext(PageSurfacePortalContext);

  if (!context) {
    return null;
  }

  return (
    <>
      {context.slots.map((slot) =>
        createPortal(
          <PageSurfaceLayer
            anchor={slot.anchor}
            items={context.surfaceItems}
            page={context.page}
            pass={slot.surface}
          />,
          slot.element,
          surfaceSlotKey(slot.anchor, slot.surface)
        )
      )}
    </>
  );
}

function SurfaceSlot({
  anchor,
  className,
  surface,
}: {
  anchor: PageDecorationAnchor;
  className?: string;
  surface: PageSurfacePass;
}) {
  const context = useContext(PageSurfacePortalContext);
  const anchorRef = useRef(anchor);
  const anchorKey = decorationAnchorKey(anchor);
  const ownerId = useId();
  const [element, setElement] = useState<HTMLDivElement | null>(null);
  const registerSlot = context?.registerSlot;
  const hasPortalSlot = context?.hasSlot(anchor, surface) ?? false;

  anchorRef.current = anchor;

  useEffect(() => {
    if (!registerSlot || !element) {
      return undefined;
    }

    return registerSlot(anchorRef.current, surface, element, ownerId);
  }, [anchorKey, element, ownerId, registerSlot, surface]);

  return (
    <div
      ref={setElement}
      className={cn("pointer-events-none absolute inset-0", className)}
      data-decoration-anchor-slot={anchorKey}
      data-decoration-anchor-slot-surface={surface}
      data-surface-anchor-slot={anchorKey}
      data-surface-anchor-slot-pass={surface}
    >
      {context && !hasPortalSlot ? (
        <PageSurfaceLayer
          anchor={anchor}
          items={context.surfaceItems}
          page={context.page}
          pass={surface}
        />
      ) : null}
    </div>
  );
}

function surfaceSlotKey(
  anchor: PageDecorationAnchor,
  surface: PageSurfacePass
) {
  return `${decorationAnchorKey(anchor)}:${surface}`;
}
