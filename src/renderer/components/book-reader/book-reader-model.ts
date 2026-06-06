import { coverSlots } from "@shared/mechanisms/cover/content";
import { coverTemplateId } from "@shared/mechanisms/cover/template";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Field,
  NepalProjectDocument,
  Page,
} from "@shared/types";

export type BookCoverModel =
  | {
      kind: "project";
      page: Page;
      title: string;
    }
  | {
      kind: "generated";
      title: string;
    };

export type BookBodyPage = {
  page: Page;
  pageNumber: number;
  templateLabel: string;
  title: string;
};

export type BookReaderModel = {
  bodyPageCount: number;
  bodyPages: BookBodyPage[];
  catalogItems: BookReaderCatalogItem[];
  cover: BookCoverModel;
  document: NepalProjectDocument;
  projectTitle: string;
  totalSpreads: number;
};

export type BookReaderCatalogItem =
  | {
      kind: "cover";
      id: "cover";
      title: string;
    }
  | {
      kind: "body";
      id: string;
      pageNumber: number;
      templateLabel: string;
      title: string;
    };

export type BookReaderPosition =
  | {
      kind: "closed";
    }
  | {
      kind: "open";
      spreadIndex: number;
    };

export type BookReaderSlot =
  | {
      kind: "body";
      bodyPage: BookBodyPage;
    }
  | {
      kind: "blank";
      reason: "empty-body" | "trailing";
    };

export type BookReaderSpread = {
  index: number;
  left: BookReaderSlot;
  right: BookReaderSlot;
};

export function createBookReaderModel({
  document,
  projectTitle,
}: {
  document: NepalProjectDocument;
  projectTitle?: string | null;
}): BookReaderModel {
  const sortedPages = [...document.pages].sort(comparePageOrder);
  const normalizedProjectTitle =
    normalizeText(projectTitle) || "未命名记忆书";
  const firstCoverIndex = sortedPages.findIndex(isCoverPage);
  const coverPage = firstCoverIndex >= 0 ? sortedPages[firstCoverIndex] : null;
  const bodySourcePages =
    firstCoverIndex >= 0
      ? sortedPages.slice(firstCoverIndex + 1)
      : sortedPages;
  const cover: BookCoverModel = coverPage
    ? {
        kind: "project",
        page: coverPage,
        title: coverTitleForPage(coverPage) || normalizedProjectTitle,
      }
    : {
        kind: "generated",
        title: normalizedProjectTitle,
      };
  const bodyPages = bodySourcePages.map((page, index) => {
    const pageNumber = index + 1;
    const templateLabel = templateLabelForPage(page);
    const title =
      fieldText(page.title) || templateLabel || `第 ${pageNumber} 页`;

    return {
      page,
      pageNumber,
      templateLabel,
      title,
    };
  });
  const catalogItems: BookReaderCatalogItem[] = [
    {
      kind: "cover",
      id: "cover",
      title: cover.title,
    },
    ...bodyPages.map((bodyPage) => ({
      kind: "body" as const,
      id: bodyPage.page.id,
      pageNumber: bodyPage.pageNumber,
      templateLabel: bodyPage.templateLabel,
      title: bodyPage.title,
    })),
  ];

  return {
    bodyPageCount: bodyPages.length,
    bodyPages,
    catalogItems,
    cover,
    document,
    projectTitle: normalizedProjectTitle,
    totalSpreads: totalSpreadCount(bodyPages.length),
  };
}

export function getBookReaderSpread(
  model: BookReaderModel,
  spreadIndex: number
): BookReaderSpread {
  const boundedSpreadIndex = clampSpreadIndex(model, spreadIndex);

  if (model.bodyPageCount === 0) {
    return {
      index: 0,
      left: { kind: "blank", reason: "empty-body" },
      right: { kind: "blank", reason: "trailing" },
    };
  }

  const leftPageNumber = boundedSpreadIndex * 2 + 1;
  const rightPageNumber = leftPageNumber + 1;

  return {
    index: boundedSpreadIndex,
    left: bodySlotForPageNumber(model, leftPageNumber),
    right: bodySlotForPageNumber(model, rightPageNumber),
  };
}

export function getBookReaderOpenSlots(model: BookReaderModel) {
  return Array.from({ length: model.totalSpreads }, (_, index) =>
    getBookReaderSpread(model, index)
  ).flatMap((spread) => [spread.left, spread.right]);
}

export function getVisibleBodyPageNumbers(
  model: BookReaderModel,
  position: BookReaderPosition
): number[] {
  if (position.kind !== "open") {
    return [];
  }

  const spread = getBookReaderSpread(model, position.spreadIndex);

  return [spread.left, spread.right]
    .filter((slot): slot is Extract<BookReaderSlot, { kind: "body" }> =>
      slot.kind === "body"
    )
    .map((slot) => slot.bodyPage.pageNumber);
}

export function getBodyPageSide(
  spread: BookReaderSpread,
  pageNumber: number
): "left" | "right" | null {
  if (
    spread.left.kind === "body" &&
    spread.left.bodyPage.pageNumber === pageNumber
  ) {
    return "left";
  }

  if (
    spread.right.kind === "body" &&
    spread.right.bodyPage.pageNumber === pageNumber
  ) {
    return "right";
  }

  return null;
}

export function getNextBookReaderPosition(
  model: BookReaderModel,
  position: BookReaderPosition
): BookReaderPosition {
  if (position.kind === "closed") {
    return {
      kind: "open",
      spreadIndex: 0,
    };
  }

  if (position.spreadIndex >= model.totalSpreads - 1) {
    return position;
  }

  return {
    kind: "open",
    spreadIndex: position.spreadIndex + 1,
  };
}

export function getPreviousBookReaderPosition(
  position: BookReaderPosition
): BookReaderPosition {
  if (position.kind === "closed") {
    return position;
  }

  if (position.spreadIndex <= 0) {
    return {
      kind: "closed",
    };
  }

  return {
    kind: "open",
    spreadIndex: position.spreadIndex - 1,
  };
}

export function canGoNext(
  model: BookReaderModel,
  position: BookReaderPosition
): boolean {
  return (
    position.kind === "closed" ||
    position.spreadIndex < model.totalSpreads - 1
  );
}

export function canGoPrevious(position: BookReaderPosition): boolean {
  return position.kind === "open";
}

export function positionForCatalogItem(
  item: BookReaderCatalogItem
): BookReaderPosition {
  if (item.kind === "cover") {
    return {
      kind: "closed",
    };
  }

  return {
    kind: "open",
    spreadIndex: Math.floor((item.pageNumber - 1) / 2),
  };
}

export function openPageIndexForCatalogItem(
  item: Extract<BookReaderCatalogItem, { kind: "body" }>
) {
  return Math.floor((item.pageNumber - 1) / 2) * 2;
}

export function getBookReaderOpenPageCount(model: BookReaderModel) {
  return model.totalSpreads * 2;
}

export function getBookReaderLastOpenPageIndex(model: BookReaderModel) {
  return Math.max(0, getBookReaderOpenPageCount(model) - 2);
}

export function clampBookReaderOpenPageIndex(
  model: BookReaderModel,
  pageIndex: number
) {
  if (!Number.isFinite(pageIndex)) {
    return 0;
  }

  return clampSpreadIndex(model, Math.floor(pageIndex / 2)) * 2;
}

export function progressLabelForPosition(
  model: BookReaderModel,
  position: BookReaderPosition
): string {
  if (position.kind === "closed") {
    return "封面";
  }

  if (model.bodyPageCount === 0) {
    return "还没有正文页";
  }

  const visiblePageNumbers = getVisibleBodyPageNumbers(model, position);

  if (visiblePageNumbers.length === 0) {
    return "还没有正文页";
  }

  const firstPageNumber = visiblePageNumbers[0];
  const lastPageNumber = visiblePageNumbers[visiblePageNumbers.length - 1];
  const pageRange =
    firstPageNumber === lastPageNumber
      ? `${firstPageNumber}`
      : `${firstPageNumber}-${lastPageNumber}`;

  return `${pageRange} / ${model.bodyPageCount}`;
}

export function progressLabelForOpenPageIndex(
  model: BookReaderModel,
  pageIndex: number
) {
  return progressLabelForPosition(model, {
    kind: "open",
    spreadIndex: clampBookReaderOpenPageIndex(model, pageIndex) / 2,
  });
}

function bodySlotForPageNumber(
  model: BookReaderModel,
  pageNumber: number
): BookReaderSlot {
  const bodyPage = model.bodyPages[pageNumber - 1];

  return bodyPage === undefined
    ? { kind: "blank", reason: "trailing" }
    : { kind: "body", bodyPage };
}

function clampSpreadIndex(model: BookReaderModel, spreadIndex: number) {
  if (!Number.isFinite(spreadIndex)) {
    return 0;
  }

  return Math.max(0, Math.min(model.totalSpreads - 1, Math.floor(spreadIndex)));
}

function totalSpreadCount(bodyPageCount: number) {
  return Math.max(1, Math.ceil(bodyPageCount / 2));
}

function comparePageOrder(left: Page, right: Page) {
  if (left.order !== right.order) {
    return left.order - right.order;
  }

  return left.id.localeCompare(right.id);
}

function isCoverPage(page: Page) {
  return page.mechanism.templateId === coverTemplateId;
}

function coverTitleForPage(page: Page) {
  const bookTitleSlot = page.mechanism.content[coverSlots.bookTitle.id];

  if (bookTitleSlot?.type === "text") {
    return fieldText(bookTitleSlot.field);
  }

  return fieldText(page.title);
}

function templateLabelForPage(page: Page) {
  return (
    getMechanismTemplate(page.mechanism.templateId)?.name ??
    page.mechanism.templateId
  );
}

function fieldText(field?: Field<string>) {
  return normalizeText(field?.value);
}

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
