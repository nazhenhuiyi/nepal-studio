import type { Page, PageDecorationAnchor } from "@shared/types";
import { PageSurfaceLayer } from "./PageSurfaceLayer";
import type { PageTextLayerNode } from "./PageTextLayer";
import { buildPageTextSurfaceItems } from "./page-surface-items";

type PageSurfaceTextLayerProps = {
  anchor?: PageDecorationAnchor;
  className?: string;
  editClassName?: string;
  layerName?: string;
  nodes: PageTextLayerNode[];
  page: Page;
  renderContent?: boolean;
  renderEditOverlays?: boolean;
  showEmptyTextHandles?: boolean;
};

export function PageSurfaceTextLayer({
  anchor,
  className,
  editClassName,
  layerName = "text",
  nodes,
  page,
  renderContent = true,
  renderEditOverlays = true,
  showEmptyTextHandles = false,
}: PageSurfaceTextLayerProps) {
  const resolvedAnchor = anchor ?? ({ type: "page" } satisfies PageDecorationAnchor);
  const items = buildPageTextSurfaceItems({
    anchor: resolvedAnchor,
    editWhenEmpty: showEmptyTextHandles,
    idPrefix: `surface-text-${layerName}`,
    nodes,
    page,
  });

  return (
    <>
      {renderContent ? (
        <PageSurfaceLayer
          anchor={resolvedAnchor}
          className={className}
          includeDecorationLayer={false}
          items={items}
          layerName={layerName}
          page={page}
          pass="content"
        />
      ) : null}
      {renderEditOverlays ? (
        <PageSurfaceLayer
          anchor={resolvedAnchor}
          className={editClassName}
          includeDecorationLayer={false}
          items={items}
          layerName={layerName}
          page={page}
          pass="editOverlays"
        />
      ) : null}
    </>
  );
}
