import type { Page } from "@shared/types";

export function compactPageLayout(layout: Page["layout"]): Page["layout"] {
  if (
    !layout?.paperPresetId &&
    !layout?.textNodes?.length &&
    !layout?.decorations?.length
  ) {
    return undefined;
  }

  return {
    ...layout,
    decorations: layout.decorations?.length ? layout.decorations : undefined,
    textNodes: layout.textNodes?.length ? layout.textNodes : undefined,
  };
}

export function withOptionalUpdatedAt(page: Page, updatedAt?: string) {
  return updatedAt ? { ...page, updatedAt } : page;
}
