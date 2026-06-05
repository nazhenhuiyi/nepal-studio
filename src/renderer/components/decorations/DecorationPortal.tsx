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
import { decorationAnchorKey } from "./decoration-anchors";

type DecorationPortalSurface = Extract<
  PageSurfacePass,
  "decorations" | "editOverlays"
>;
type DecorationAnchorSlotSurface = DecorationPortalSurface | "all";
type SurfaceAnchorSlotSurface = PageSurfacePass | "all";

type RegisteredDecorationSlot = {
  anchor: PageDecorationAnchor;
  element: HTMLElement;
  ownerId: string;
  surface: PageSurfacePass;
};

type DecorationPortalContextValue = {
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
  slots: RegisteredDecorationSlot[];
  surfaceItems: PageSurfaceItem[];
};

const DecorationPortalContext =
  createContext<DecorationPortalContextValue | null>(null);

export function DecorationPortalProvider({
  children,
  page,
  surfaceItems = [],
}: {
  children: ReactNode;
  page: Page;
  surfaceItems?: PageSurfaceItem[];
}) {
  const [slotMap, setSlotMap] = useState<Map<string, RegisteredDecorationSlot>>(
    () => new Map()
  );

  const registerSlot = useCallback(
    (
      anchor: PageDecorationAnchor,
      surface: PageSurfacePass,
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
    (anchor: PageDecorationAnchor, surface: PageSurfacePass) =>
      slotMap.has(decorationSlotKey(anchor, surface)),
    [slotMap]
  );
  const value = useMemo<DecorationPortalContextValue>(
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
  const context = useContext(DecorationPortalContext);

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
          decorationSlotKey(slot.anchor, slot.surface)
        )
      )}
    </>
  );
}

export function PageDecorationPortalRenderer() {
  return <PageSurfacePortalRenderer />;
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

function decorationSlotKey(
  anchor: PageDecorationAnchor,
  surface: PageSurfacePass
) {
  return `${decorationAnchorKey(anchor)}:${surface}`;
}
