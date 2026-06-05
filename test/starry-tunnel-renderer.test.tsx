import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { collectReviewWarnings } from "../src/main/app-tools/review-warnings";
import { MechanismPreview } from "../src/renderer/components/mechanisms/preview/MechanismPreview";
import type { Field, Page, SlotValue } from "../src/shared/types";

const now = "2026-05-29T00:00:00.000Z";

describe("starry tunnel mechanism renderer", () => {
  it("renders the quiet tunnel book state with fallback character layers", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createStarryTunnelPage()} />
    );

    expect(html).toContain('data-starry-tunnel-layer="sky"');
    expect(html).toContain('data-starry-tunnel-layer="sky-default-image"');
    expect(html).toContain('data-starry-tunnel-layer="stars"');
    expect(html).toContain('data-starry-tunnel-layer="middle-mask"');
    expect(html).toContain('data-starry-tunnel-layer="middle-mask-default-image"');
    expect(html).toContain('data-starry-tunnel-layer="left-character-default"');
    expect(html).toContain('data-starry-tunnel-layer="right-character-default"');
    expect(html).toContain('data-starry-tunnel-state="quiet"');
    expect(html).not.toContain('data-starry-tunnel-layer="meteor-shower"');
    expect(html).toContain("夜里坐一会儿");
    expect(html).toContain("我们先不说话，只坐在星光前面。");
  });

  it("renders a stable meteor shower for activated review state", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        interactionState="activated"
        page={createStarryTunnelPage()}
      />
    );

    expect(html).toContain('data-starry-tunnel-state="meteor-shower"');
    expect(html).toContain('data-starry-tunnel-layer="meteor-shower"');
    expect(html).toContain('data-starry-tunnel-review="activated"');
  });

  it("renders surface edit targets for its content asset slots", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        canvasMode="edit"
        page={createStarryTunnelPage()}
        onPageChange={() => undefined}
      />
    );

    expect(html).toContain(
      'data-surface-edit-item="surface-item-starry-sky-image"'
    );
    expect(html).toContain(
      'data-surface-edit-item="surface-item-starry-left-character"'
    );
    expect(html).toContain(
      'data-surface-edit-item="surface-item-starry-right-character"'
    );
    expect(html.match(/data-surface-edit-render="edit-target"/g) ?? [])
      .toHaveLength(3);
    expect(html).toContain('aria-label="编辑插槽：星空背景"');
    expect(html).toContain('aria-label="编辑插槽：左侧剪纸人物"');
    expect(html).toContain('aria-label="编辑插槽：右侧剪纸人物"');
  });

  it("does not warn that activated review is unsupported", () => {
    const warnings = collectReviewWarnings(createStarryTunnelPage(), {
      interactionState: "activated",
    });

    expect(warnings).not.toContain(
      "review.interactionState.unsupported:starry-tunnel"
    );
    expect(warnings).not.toContain(
      "review.interaction.requiresManualElectronCheck:starry-tunnel"
    );
  });
});

function createStarryTunnelPage(): Page {
  return {
    id: "page-starry-tunnel",
    order: 0,
    title: field("夜里坐一会儿"),
    chapter: field("星空"),
    story: field("两个人坐在夜色前，把热闹慢慢放低。"),
    mechanism: {
      id: "mechanism-starry-tunnel",
      templateId: "starry-tunnel",
      skin: { id: "default" },
      content: {
        sceneTitle: textSlot("夜里坐一会儿"),
        captionText: textSlot("我们先不说话，只坐在星光前面。"),
        meteorHint: textSlot("点亮这一小片夜空"),
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function textSlot(value: string): SlotValue {
  return {
    field: field(value),
    type: "text",
  };
}

function field<T>(value: T): Field<T> {
  return {
    confirmedByUser: true,
    origin: "ai",
    value,
  };
}
