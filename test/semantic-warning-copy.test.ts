import { describe, expect, it } from "vitest";
import {
  countSemanticQualityWarnings,
  describeSemanticWarning,
} from "../src/renderer/components/workbench/semantic-warning-copy";
import type {
  Asset,
  Field,
  NepalProjectDocument,
  ProjectValidation,
} from "../src/shared/types";

const now = "2026-05-24T00:00:00.000Z";

describe("semantic warning copy", () => {
  it("describes every known page semantic warning", () => {
    const cases = [
      {
        code: "page.title.generic",
        title: "页面标题像占位词",
        detail: "把页面标题改成能表达这一页记忆角色的短句。",
      },
      {
        code: "slot.accordionItems.emptyFolds",
        title: "风琴页可能出现空折页",
        detail: "补足 5 张素材或 5 段折页文案，避免展开后留白。",
      },
      {
        code: "slot.cardNote.repeatedAcrossPocketItems",
        title: "口袋卡片会重复同一句",
        detail: "如果每张照片需要不同文字，改用风琴页或换成只适合共享文案的口袋页。",
      },
      {
        code: "text.duplicate:page.title,slot.cardNote",
        title: "页面里有重复可见文字",
        detail: "重复位置：页面标题 / cardNote 文案。改成各自有信息量的句子。",
      },
    ];

    cases.forEach(({ code, detail, title }) => {
      expect(describeSemanticWarning(code, null)).toEqual({
        code,
        detail,
        title,
      });
    });
  });

  it("uses the project asset title for generic asset title warnings", () => {
    expect(
      describeSemanticWarning("asset.asset-generic.title.generic", {
        ...document(),
        assets: [asset("asset-generic", "女性")],
      })
    ).toEqual({
      code: "asset.asset-generic.title.generic",
      title: "素材标题像占位词：女性",
      detail: "把素材标题改成可直接展示的具体画面或记忆短句。",
    });
  });

  it("falls back safely for unknown warnings", () => {
    expect(describeSemanticWarning("slot.unknown.warning", null)).toEqual({
      code: "slot.unknown.warning",
      title: "未识别的质检提示",
      detail: "质检代码：slot.unknown.warning",
    });
  });

  it("counts page and global semantic quality warnings", () => {
    const validation: ProjectValidation = {
      canPreview: true,
      globalWarnings: ["asset.asset-generic.title.generic"],
      pageResults: [
        pageValidation(["slot.accordionItems.emptyFolds"]),
        pageValidation([
          "slot.cardNote.repeatedAcrossPocketItems",
          "text.duplicate:page.title,slot.cardNote",
        ]),
      ],
      projectId: "project-1",
    };

    expect(countSemanticQualityWarnings(validation)).toBe(4);
    expect(countSemanticQualityWarnings(null)).toBe(0);
  });
});

function document(): NepalProjectDocument {
  return {
    assets: [],
    createdAt: now,
    pages: [],
    schemaVersion: 1,
    updatedAt: now,
  };
}

function asset(id: string, title: string): Asset {
  return {
    createdAt: now,
    file: {
      mimeType: "image/jpeg",
      path: `assets/original/${id}.jpg`,
    },
    id,
    origin: "user",
    people: field([]),
    suggestedUses: field([]),
    tags: field([]),
    title: field(title),
    type: "photo",
    updatedAt: now,
  };
}

function field<T>(value: T): Field<T> {
  return {
    confirmedByUser: true,
    origin: "user",
    value,
  };
}

function pageValidation(semanticWarnings: string[]) {
  return {
    canPreview: true,
    computedStatus: "preview-ready" as const,
    missingAssets: [],
    missingSlots: [],
    pageId: `page-${semanticWarnings.length}`,
    semanticWarnings,
    truthWarnings: [],
    unconfirmedFields: [],
  };
}
