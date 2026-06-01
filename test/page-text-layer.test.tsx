import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageTextLayer } from "../src/renderer/components/mechanisms/canvas/PageTextLayer";
import type { PageTextLayerNode } from "../src/renderer/components/mechanisms/canvas/PageTextLayer";

const placement = {
  height: 120,
  rotation: 0,
  width: 420,
  x: 120,
  y: 300,
  zIndex: 40,
};

describe("PageTextLayer expression rendering", () => {
  it("wraps matching emphasis phrases and applies occurrence", () => {
    const html = renderToString(
      <PageTextLayer
        nodes={[
          textNode(
            "我很庆幸，这个世界有你。\n我很庆幸。",
            {
              emphasis: [
                {
                  occurrence: 2,
                  text: "我很庆幸",
                  treatment: "warm-marker",
                },
                {
                  text: "这个世界有你",
                  treatment: "hero-underline",
                },
                {
                  text: "不存在",
                  treatment: "coral-strong",
                },
              ],
              preset: "birthday-bright",
            }
          ),
        ]}
      />
    );

    expect(html).toContain('data-text-expression-preset="birthday-bright"');
    expect(html.match(/data-text-emphasis-treatment="warm-marker"/g)).toHaveLength(
      1
    );
    expect(html.match(/data-text-emphasis-treatment="hero-underline"/g)).toHaveLength(
      1
    );
    expect(html).not.toContain('data-text-emphasis-treatment="coral-strong"');
  });

  it("skips overlapping emphasis ranges without breaking text rendering", () => {
    const html = renderToString(
      <PageTextLayer
        nodes={[
          textNode("这个世界有你", {
            emphasis: [
              { text: "这个世界有你", treatment: "hero-underline" },
              { text: "世界", treatment: "coral-strong" },
            ],
          }),
        ]}
      />
    );

    expect(html.match(/data-text-emphasis-treatment="hero-underline"/g)).toHaveLength(
      1
    );
    expect(html).not.toContain('data-text-emphasis-treatment="coral-strong"');
    expect(html).toContain("这个世界有你");
  });

  it("derives emphasis colors from the base text complement", () => {
    const html = renderToString(
      <PageTextLayer
        nodes={[
          textNode(
            "宝子，生日快乐。",
            {
              emphasis: [
                { text: "生日", treatment: "warm-marker" },
                { text: "快乐", treatment: "rough-circle" },
              ],
            },
            { color: "#14724f" }
          ),
        ]}
      />
    );

    expect(html).toContain(
      "--page-text-marker-background:rgba(187, 130, 174, 0.28)"
    );
    expect(html).toContain(
      "--page-text-mark-stroke:rgba(150, 65, 97, 0.82)"
    );
    expect(html).not.toContain("--page-text-mark-stroke:rgba(20, 114, 79");
  });

  it("keeps dark neutral text from producing black annotation marks", () => {
    const html = renderToString(
      <PageTextLayer
        nodes={[
          textNode(
            "宝子，生日快乐。",
            {
              emphasis: [{ text: "生日快乐", treatment: "rough-circle" }],
            },
            { color: "#2f261f" }
          ),
        ]}
      />
    );

    expect(html).toContain(
      "--page-text-mark-stroke:rgba(181, 97, 84, 0.82)"
    );
    expect(html).not.toContain("--page-text-mark-stroke:rgba(47, 38, 31");
    expect(html).toContain('stroke="var(--page-text-mark-stroke)"');
  });

  it("renders rough hand-drawn emphasis marks", () => {
    const html = renderToString(
      <PageTextLayer
        nodes={[
          textNode("宝子，生日快乐。", {
            emphasis: [
              { text: "宝子", treatment: "rough-circle" },
              { text: "生日快乐", treatment: "rough-underline" },
            ],
          }),
        ]}
      />
    );

    expect(html.match(/<svg/g)).toHaveLength(2);
    expect(html).toContain('data-text-emphasis-treatment="rough-circle"');
    expect(html).toContain('data-text-emphasis-treatment="rough-underline"');
    expect(html).toContain("var(--page-text-mark-stroke)");
    expect(html).toContain("var(--page-text-underline-stroke)");
    expect(
      html.match(/stroke="var\(--page-text-underline-stroke\)"/g)
    ).toHaveLength(3);
  });
});

function textNode(
  text: string,
  expression: PageTextLayerNode["expression"],
  style?: PageTextLayerNode["style"]
): PageTextLayerNode {
  return {
    binding: { type: "mechanismSlot", slotId: "body" },
    expression,
    label: "情绪正文",
    placement,
    style,
    text,
    variant: "emotion-static-body",
  };
}
