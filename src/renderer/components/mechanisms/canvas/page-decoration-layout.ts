import {
  compactPageLayout,
  withOptionalUpdatedAt,
} from "@/components/mechanisms/canvas/page-layout-state";
import type { Page, PageDecoration, PageLayoutPlacement } from "@shared/types";

export function updatePageDecorationPlacement(
  page: Page,
  decorationId: string,
  placement: PageLayoutPlacement,
  updatedAt?: string
): Page {
  const decorations = page.layout?.decorations ?? [];
  const nextDecorations = decorations.map((decoration) =>
    decoration.id === decorationId
      ? {
          ...decoration,
          placement,
          updatedAt: updatedAt ?? decoration.updatedAt,
        }
      : decoration
  );

  return withOptionalUpdatedAt(
    {
      ...page,
      layout: {
        ...page.layout,
        decorations: nextDecorations,
      },
    },
    updatedAt
  );
}

export function upsertPageDecoration(
  page: Page,
  decoration: PageDecoration,
  updatedAt?: string
): Page {
  const decorations = page.layout?.decorations ?? [];
  const didReplace = decorations.some(
    (candidate) => candidate.id === decoration.id
  );
  const nextDecorations = didReplace
    ? decorations.map((candidate) =>
        candidate.id === decoration.id ? decoration : candidate
      )
    : [...decorations, decoration];

  return withOptionalUpdatedAt(
    {
      ...page,
      layout: {
        ...page.layout,
        decorations: nextDecorations,
      },
    },
    updatedAt
  );
}

export function deletePageDecoration(
  page: Page,
  decorationId: string,
  updatedAt?: string
): Page {
  const nextDecorations = (page.layout?.decorations ?? []).filter(
    (decoration) => decoration.id !== decorationId
  );
  const nextLayout = {
    ...page.layout,
    decorations: nextDecorations,
  };

  return withOptionalUpdatedAt(
    {
      ...page,
      layout: compactPageLayout(nextLayout),
    },
    updatedAt
  );
}
