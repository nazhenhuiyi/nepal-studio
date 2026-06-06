import { describe, expect, it } from "vitest";
import {
  clampBookReaderOpenPageIndex,
  createBookReaderModel,
  getBookReaderLastOpenPageIndex,
  getBookReaderOpenSlots,
  getBookReaderSpread,
  getNextBookReaderPosition,
  getPreviousBookReaderPosition,
  openPageIndexForCatalogItem,
  positionForCatalogItem,
  progressLabelForOpenPageIndex,
  progressLabelForPosition,
  type BookReaderCatalogItem,
} from "../src/renderer/components/book-reader/book-reader-model";
import type {
  Field,
  MechanismTemplateId,
  NepalProjectDocument,
  Page,
} from "../src/shared/types";

describe("book reader model", () => {
  it("uses the first cover as the closed book and excludes it from body pages", () => {
    const document = createDocument([
      createPage("p2", 2, "emotion-static-letter", "正文 A"),
      createPage("cover", 1, "cover", "封面页", "真正的书名"),
      createPage("p3", 3, "cover", "章节封面"),
    ]);
    const model = createBookReaderModel({
      document,
      projectTitle: "项目名",
    });

    expect(model.cover).toMatchObject({
      kind: "project",
      title: "真正的书名",
    });
    expect(model.bodyPages.map((page) => page.page.id)).toEqual(["p2", "p3"]);
    expect(model.bodyPages.map((page) => page.pageNumber)).toEqual([1, 2]);
    expect(model.catalogItems.map((item) => item.id)).toEqual([
      "cover",
      "p2",
      "p3",
    ]);
  });

  it("generates a temporary cover when the project has no cover page", () => {
    const model = createBookReaderModel({
      document: createDocument([createPage("p1", 1, "emotion-static-letter", "正文")]),
      projectTitle: "   ",
    });

    expect(model.cover).toEqual({
      kind: "generated",
      title: "未命名记忆书",
    });
    expect(model.bodyPages).toHaveLength(1);
  });

  it("builds spreads with the first body page on the left", () => {
    const model = createBookReaderModel({
      document: createDocument([
        createPage("cover", 1, "cover"),
        createPage("p1", 2, "emotion-static-letter"),
        createPage("p2", 3, "pocket"),
        createPage("p3", 4, "accordion"),
      ]),
      projectTitle: "书",
    });

    expect(model.totalSpreads).toBe(2);
    expect(getBookReaderSpread(model, 0)).toMatchObject({
      left: { kind: "body", bodyPage: { pageNumber: 1 } },
      right: { kind: "body", bodyPage: { pageNumber: 2 } },
    });
    expect(getBookReaderSpread(model, 1)).toMatchObject({
      left: { kind: "body", bodyPage: { pageNumber: 3 } },
      right: { kind: "blank", reason: "trailing" },
    });
    expect(getBookReaderOpenSlots(model)).toMatchObject([
      { kind: "body", bodyPage: { pageNumber: 1 } },
      { kind: "body", bodyPage: { pageNumber: 2 } },
      { kind: "body", bodyPage: { pageNumber: 3 } },
      { kind: "blank", reason: "trailing" },
    ]);
  });

  it("keeps empty books openable with a quiet empty-body spread", () => {
    const model = createBookReaderModel({
      document: createDocument([createPage("cover", 1, "cover")]),
      projectTitle: "空书",
    });

    expect(model.bodyPageCount).toBe(0);
    expect(model.totalSpreads).toBe(1);
    expect(getBookReaderSpread(model, 0)).toMatchObject({
      left: { kind: "blank", reason: "empty-body" },
      right: { kind: "blank", reason: "trailing" },
    });
    expect(
      progressLabelForPosition(model, { kind: "open", spreadIndex: 0 })
    ).toBe("还没有正文页");
  });

  it("navigates between closed cover and spreads", () => {
    const model = createBookReaderModel({
      document: createDocument([
        createPage("p1", 1, "emotion-static-letter"),
        createPage("p2", 2, "pocket"),
        createPage("p3", 3, "accordion"),
      ]),
      projectTitle: "书",
    });

    const opened = getNextBookReaderPosition(model, { kind: "closed" });
    const secondSpread = getNextBookReaderPosition(model, opened);
    const stayed = getNextBookReaderPosition(model, secondSpread);

    expect(opened).toEqual({ kind: "open", spreadIndex: 0 });
    expect(secondSpread).toEqual({ kind: "open", spreadIndex: 1 });
    expect(stayed).toBe(secondSpread);
    expect(getPreviousBookReaderPosition(opened)).toEqual({ kind: "closed" });
    expect(getPreviousBookReaderPosition(secondSpread)).toEqual({
      kind: "open",
      spreadIndex: 0,
    });
  });

  it("maps catalog items and page-flip indices to their two-page spread", () => {
    const model = createBookReaderModel({
      document: createDocument([
        createPage("p1", 1, "emotion-static-letter"),
        createPage("p2", 2, "pocket"),
        createPage("p3", 3, "accordion"),
        createPage("p4", 4, "open-window"),
        createPage("p5", 5, "pull-tab"),
      ]),
      projectTitle: "书",
    });
    const itemFive = model.catalogItems.find(
      (item): item is Extract<BookReaderCatalogItem, { kind: "body" }> =>
        item.kind === "body" && item.pageNumber === 5
    );
    const itemTwo = model.catalogItems.find(
      (item): item is Extract<BookReaderCatalogItem, { kind: "body" }> =>
        item.kind === "body" && item.pageNumber === 2
    );

    expect(itemFive && positionForCatalogItem(itemFive)).toEqual({
      kind: "open",
      spreadIndex: 2,
    });
    expect(itemFive && openPageIndexForCatalogItem(itemFive)).toBe(4);
    expect(itemTwo && positionForCatalogItem(itemTwo)).toEqual({
      kind: "open",
      spreadIndex: 0,
    });
    expect(itemTwo && openPageIndexForCatalogItem(itemTwo)).toBe(0);
    expect(getBookReaderLastOpenPageIndex(model)).toBe(4);
    expect(clampBookReaderOpenPageIndex(model, 5)).toBe(4);
    expect(progressLabelForPosition(model, { kind: "open", spreadIndex: 2 })).toBe(
      "5 / 5"
    );
    expect(progressLabelForOpenPageIndex(model, 4)).toBe("5 / 5");
  });
});

function createDocument(pages: Page[]): NepalProjectDocument {
  return {
    schemaVersion: 2,
    assets: [],
    createdAt: "2026-05-17T00:00:00.000Z",
    pages,
    theme: { paperPresetId: "warm" },
    updatedAt: "2026-05-17T00:00:00.000Z",
  };
}

function createPage(
  id: string,
  order: number,
  templateId: MechanismTemplateId,
  title = "",
  bookTitle = ""
): Page {
  return {
    id,
    order,
    title: field(title),
    chapter: field(""),
    story: field(""),
    createdAt: "2026-05-17T00:00:00.000Z",
    mechanism: {
      id: `${id}-mechanism`,
      templateId,
      content:
        templateId === "cover" && bookTitle
          ? {
              bookTitle: {
                type: "text",
                field: field(bookTitle),
              },
            }
          : {},
      variantId: "default",
    },
    updatedAt: "2026-05-17T00:00:00.000Z",
  };
}

function field(value: string): Field<string> {
  return {
    confirmedByUser: true,
    origin: "user",
    value,
  };
}
