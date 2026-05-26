import { describe, expect, it } from "vitest";
import {
  deriveBriefSignals,
  getReadinessItems,
} from "../src/renderer/components/workbench/workbench-metrics";
import { createInitialProjectDocument } from "../src/shared/data/project-document";
import type { ProjectNotes } from "../src/shared/types";

describe("workbench metrics", () => {
  it("derives brief display and readiness from project notes", () => {
    const document = createInitialProjectDocument("2026-05-26T00:00:00.000Z");
    const notes: ProjectNotes = {
      "brief.md": `# 礼物书创作底稿

## 送给谁
送给 TNT，是朋友之间一起去大阪旅行的记忆书。

## 为什么想送
想把第一次一起到日本、进园区前那种兴奋留下来。

## 真实记忆
- 第一天从成都出发。
- 进大阪环球影城前，心里先亮了一下。
- 最后一页希望留在“这趟旅行真的开始了”的余味上。

## 用户原话
- “生活的本身就是生活呢。”

## 可用于页面
- “从成都出发”可以做开场。
- 结尾可以收在那句余味上。

## 怎么说
像朋友翻旧照片，可以轻松玩笑，也可以在结尾认真一点。

## 不能乱写
不替用户写成恋人告白。
`,
    };

    expect(deriveBriefSignals(notes)).toMatchObject({
      memorySummary:
        "第一天从成都出发。 进大阪环球影城前，心里先亮了一下。 最后一页希望留在“这趟旅行真的开始了”的余味上。",
      motivation: "想把第一次一起到日本、进园区前那种兴奋留下来。",
      pageIdeas: "“从成都出发”可以做开场。 结尾可以收在那句余味上。",
      recipientAndRelationship: "送给 TNT，是朋友之间一起去大阪旅行的记忆书。",
      userOriginalLines: "“生活的本身就是生活呢。”",
      voiceAndTone: "像朋友翻旧照片，可以轻松玩笑，也可以在结尾认真一点。",
    });

    const readyItems = getReadinessItems(document, null, notes);
    const readyById = new Map(readyItems.map((item) => [item.id, item.ready]));

    expect(readyById.get("recipient_relationship")).toBe(true);
    expect(readyById.get("creator_motivation")).toBe(true);
    expect(readyById.get("memory_evidence")).toBe(true);
    expect(readyById.get("page_clues")).toBe(true);
    expect(readyById.get("visual_tone")).toBe(true);
  });

  it("does not infer values from older freeform headings", () => {
    const notes: ProjectNotes = {
      "brief.md": `# Memory Context

## Confirmed Facts

- 梓淋和 TNT 是夫妻。
- 这本记忆书是梓淋做给 TNT 看的。

## Current Creative Direction

- 礼物视角：丈夫梓淋做给妻子 TNT 翻看的第一次日本旅行记忆书。
- 语气：既要搞笑可爱，也要安静温柔。
- 收尾策略：优先使用用户原话作为安静温柔的核心。

## Truth Boundary

- 已确认：夫妻关系、收礼对象、第一次去日本。
- 未确认：当天具体心情。
`,
    };

    expect(deriveBriefSignals(notes)).toMatchObject({
      boundaries: "",
      recipientAndRelationship: "",
      voiceAndTone: "",
    });
  });

  it("can return full brief text for the main brief panel", () => {
    const longMotivation =
      "这是梓淋和 TNT 第一次去日本玩。 ".repeat(8) +
      "我希望，我们能够好好陪伴对方度过余生，生活的本身就是生活呢。";
    const notes: ProjectNotes = {
      "brief.md": `# 礼物书创作底稿

## 为什么想送
${longMotivation}

## 真实记忆

- 第一次去日本。
- 从成都出发。
- 大阪环球影城可以直接写。
- 用户希望加入情绪静态页。
`,
    };

    expect(deriveBriefSignals(notes).motivation).toContain("…");
    expect(deriveBriefSignals(notes, { maxLength: null }).motivation).toBe(
      longMotivation.trim()
    );
    expect(deriveBriefSignals(notes, { maxLength: null }).memorySummary).toBe(
      [
        "第一次去日本。",
        "从成都出发。",
        "大阪环球影城可以直接写。",
        "用户希望加入情绪静态页。",
      ].join("\n")
    );
  });
});
