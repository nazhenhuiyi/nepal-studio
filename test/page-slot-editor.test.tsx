import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageSlotEditor } from "../src/renderer/components/workbench/PageSlotEditor";
import type { Asset, NepalProjectDocument, Page } from "../src/shared/types";

const now = "2026-06-05T00:00:00.000Z";

describe("page slot editor", () => {
  it("shows ordinary content asset slots that do not declare generation capabilities", () => {
    const html = renderToString(
      <PageSlotEditor
        onGenerateVariant={async () => undefined}
        page={coverPage()}
        projectDocument={projectDocument([
          asset("asset-cover-photo", "封面照片", "photo", ["original-photo"]),
        ])}
      />
    );

    expect(html).toContain("封面图");
    expect(html).toContain("这个位置没有指定生成变体类型");
    expect(html).toContain("封面照片");
    expect(html).not.toContain("这一页还没有素材插槽");
  });

  it("filters direct placement by slot capabilities when they are declared", () => {
    const html = renderToString(
      <PageSlotEditor
        onGenerateVariant={async () => undefined}
        page={pullTabPage()}
        projectDocument={projectDocument([
          asset("asset-original-photo", "原始照片", "photo", ["original-photo"]),
          asset("asset-photo-card", "照片卡", "photo", ["photo-card"]),
        ])}
      />
    );

    expect(html).toContain("抽出的票根内容");
    expect(html).toContain("照片卡");
    expect(html).toContain('aria-label="放入：照片卡"');
    expect(html).not.toContain('aria-label="放入：原始照片"');
  });

  it("uses the preferred slot as the initial selection", () => {
    const html = renderToString(
      <PageSlotEditor
        onGenerateVariant={async () => undefined}
        page={starryTunnelPage()}
        preferredSlotId="rightCharacter"
        projectDocument={projectDocument([])}
      />
    );
    const selectedButton =
      html.match(/<button[^>]*aria-pressed="true"[^>]*>([\s\S]*?)<\/button>/)?.[1] ??
      "";

    expect(selectedButton).toContain("右侧剪纸人物");
    expect(selectedButton).not.toContain("星空背景");
  });
});

function projectDocument(assets: Asset[]): NepalProjectDocument {
  return {
    assets,
    createdAt: now,
    pages: [],
    schemaVersion: 1,
    updatedAt: now,
  };
}

function coverPage(): Page {
  return page("cover", {
    coverImage: assetSlot("asset-cover-photo"),
  });
}

function pullTabPage(): Page {
  return page("pull-tab", {});
}

function starryTunnelPage(): Page {
  return page("starry-tunnel", {});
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
      skin: { id: "default" },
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

function assetSlot(assetId: string): Page["mechanism"]["content"][string] {
  return {
    asset: {
      ref: {
        assetId,
        source: "project",
      },
    },
    type: "asset",
  };
}

function field<T>(value: T) {
  return {
    confirmedByUser: true,
    origin: "user" as const,
    value,
  };
}
