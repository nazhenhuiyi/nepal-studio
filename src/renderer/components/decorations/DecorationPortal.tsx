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
import { cn } from "@/lib/utils";
import type { Page, PageDecorationAnchor } from "@shared/types";
import { PageDecorationLayer } from "./PageDecorationLayer";
import { decorationAnchorKey } from "./decoration-anchors";

type DecorationPortalSurface = "decorations" | "editOverlays";
type DecorationAnchorSlotSurface = DecorationPortalSurface | "all";

type RegisteredDecorationSlot = {
  anchor: PageDecorationAnchor;
  element: HTMLElement;
  ownerId: string;
  surface: DecorationPortalSurface;
};

type DecorationPortalContextValue = {
  hasSlot: (
    anchor: PageDecorationAnchor,
    surface: DecorationPortalSurface
  ) => boolean;
  page: Page;
  registerSlot: (
    anchor: PageDecorationAnchor,
    surface: DecorationPortalSurface,
    element: HTMLElement,
    ownerId: string
  ) => () => void;
  slots: RegisteredDecorationSlot[];
};

const DecorationPortalContext =
  createContext<DecorationPortalContextValue | null>(null);

export function DecorationPortalProvider({
  children,
  page,
}: {
  children: ReactNode;
  page: Page;
}) {
  const [slotMap, setSlotMap] = useState<Map<string, RegisteredDecorationSlot>>(
    () => new Map()
  );

  const registerSlot = useCallback(
    (
      anchor: PageDecorationAnchor,
      surface: DecorationPortalSurface,
      element: HTMLElement,
      ownerId: string
    ) => {
      const key = decorationSlotKey(anchor, surface);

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
    (anchor: PageDecorationAnchor, surface: DecorationPortalSurface) =>
      slotMap.has(decorationSlotKey(anchor, surface)),
    [slotMap]
  );
  const value = useMemo<DecorationPortalContextValue>(
    () => ({
      hasSlot,
      page,
      registerSlot,
      slots: [...slotMap.values()],
    }),
    [hasSlot, page, registerSlot, slotMap]
  );

  return (
    <DecorationPortalContext.Provider value={value}>
      {children}
    </DecorationPortalContext.Provider>
  );
}

export function DecorationAnchorSlot({
  anchor,
  className,
  surface = "all",
}: {
  anchor?: PageDecorationAnchor;
  className?: string;
  surface?: DecorationAnchorSlotSurface;
}) {
  const resolvedAnchor = anchor ?? { type: "page" as const };
  const surfaces =
    surface === "all"
      ? (["decorations", "editOverlays"] satisfies DecorationPortalSurface[])
      : [surface];

  return (
    <>
      {surfaces.map((slotSurface) => (
        <DecorationSurfaceSlot
          anchor={resolvedAnchor}
          className={className}
          key={slotSurface}
          surface={slotSurface}
        />
      ))}
    </>
  );
}

export function PageDecorationPortalRenderer() {
  const context = useContext(DecorationPortalContext);

  if (!context) {
    return null;
  }

  return (
    <>
      {context.slots.map((slot) =>
        createPortal(
          <PageDecorationLayer
            anchor={slot.anchor}
            page={context.page}
            renderMode={slot.surface}
          />,
          slot.element,
          decorationSlotKey(slot.anchor, slot.surface)
        )
      )}
    </>
  );
}

function DecorationSurfaceSlot({
  anchor,
  className,
  surface,
}: {
  anchor: PageDecorationAnchor;
  className?: string;
  surface: DecorationPortalSurface;
}) {
  const context = useContext(DecorationPortalContext);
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
    >
      {context && !hasPortalSlot ? (
        <PageDecorationLayer
          anchor={anchor}
          page={context.page}
          renderMode={surface}
        />
      ) : null}
    </div>
  );
}

function decorationSlotKey(
  anchor: PageDecorationAnchor,
  surface: DecorationPortalSurface
) {
  return `${decorationAnchorKey(anchor)}:${surface}`;
}
