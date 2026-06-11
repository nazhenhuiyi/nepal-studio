import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageSlotEditor } from "@/components/workbench/PageSlotEditor";
import type { Asset, NepalProjectDocument, Page } from "@shared/types";
import { field, projectAssetSlot } from "../../helpers/project-data";

const now = "2026-06-05T00:00:00.000Z";

describe("page slot editor", () => {
  it("shows ordinary content asset slots that do not declare generation capabilities", () => {
    const html = renderToString(
      <PageSlotEditor
        onGenerateAsset={async () => undefined}
        page={coverPage()}
        projectDocument={projectDocument([
          asset("asset-cover-photo", "封面照片", "photo", ["original-photo"]),
        ])}
      />
    );

    expect(html).toContain("封面照片");
  });

  it("filters direct placement by slot capabilities when they are declared", () => {
    const html = renderToString(
      <PageSlotEditor
        onGenerateAsset={async () => undefined}
        page={pullTabPage()}
        projectDocument={projectDocument([
          asset("asset-original-photo", "原始照片", "photo", ["original-photo"]),
          asset("asset-photo-card", "照片卡", "photo", ["photo-card"]),
        ])}
      />
    );

    expect(html).toContain("照片卡");
    expect(html).not.toContain("原始照片");
  });
});

function projectDocument(assets: Asset[]): NepalProjectDocument {
  return {
    assets,
    createdAt: now,
    pages: [],
    schemaVersion: 2,
    updatedAt: now,
  };
}

function coverPage(): Page {
  return page("cover", {
    coverImage: projectAssetSlot("asset-cover-photo"),
  });
}

function pullTabPage(): Page {
  return page("pull-tab", {});
}

function page(
  templateId: Page["mechanism"]["templateId"],
  content: Page["mechanism"]["content"]
): Page {
  return {
    chapter: field("测试章节"),
    createdAt: now,
    id: `page-${templateId}`,
    mechanism: {
      content,
      id: `mechanism-${templateId}`,
      variantId: "default",
      templateId,
    },
    order: 0,
    story: field("测试正文"),
    title: field("测试页面"),
    updatedAt: now,
  };
}

function asset(
  id: string,
  title: string,
  type: Asset["type"],
  capabilities: Asset["capabilities"] = []
): Asset {
  return {
    capabilities,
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
    type,
    updatedAt: now,
  };
}
