import { describe, expect, it } from "vitest";
import { emotionStaticVariants } from "../src/shared/mechanisms/emotion-static";
import { mechanismTemplates } from "../src/shared/mechanisms/templates";
import {
  formatSupportedMechanismsForPrompt,
  renderCodexChatTurnPrompt,
} from "../src/shared/prompts/codex-chat-turn";
import { renderPromptTemplate } from "../src/shared/prompts/render-template";

describe("prompt template rendering", () => {
  it("replaces named variables", () => {
    expect(
      renderPromptTemplate("Hello {{ user_name }}, {{task}}.", {
        user_name: "Nepal",
        task: "collect memories",
      })
    ).toBe("Hello Nepal, collect memories.");
  });

  it("throws when a template variable is missing", () => {
    expect(() =>
      renderPromptTemplate("Hello {{missing}}.", {
        user_name: "Nepal",
      })
    ).toThrow("Missing prompt template variable: {{missing}}");
  });
});

describe("codex chat turn prompt", () => {
  it("lists every supported mechanism in the first-turn prompt", () => {
    const prompt = renderCodexChatTurnPrompt({
      context: "project_path: /tmp/nepal",
      user_request: "开始整理这本书",
    });

    expect(prompt).toContain("当前支持的记忆书机关页");
    for (const template of mechanismTemplates) {
      expect(prompt).toContain(`- ${template.id}：${template.name}`);
    }
  });

  it("omits the mechanism catalog from follow-up prompts", () => {
    const prompt = renderCodexChatTurnPrompt(
      {
        context: "project_path: /tmp/nepal",
        user_request: "继续",
      },
      { includeCommonPrompt: false }
    );

    expect(prompt).not.toContain("当前支持的记忆书机关页");
  });

  it("formats supported mechanisms with slots and usage hints", () => {
    const promptSection = formatSupportedMechanismsForPrompt(mechanismTemplates);

    expect(promptSection).toContain("light-reveal：光照揭示页");
    expect(promptSection).toContain("页面角色：让一句隐秘的话通过光慢慢显现");
    expect(promptSection).toContain("避免场景：不要用于长文或多段信息");
    expect(promptSection).toContain("页面角色：把一组零散证据收纳成一个可抽取的小口袋");
    expect(promptSection).toContain(
      "revealText(光照显露文字, text, origin=any)"
    );
    expect(promptSection).toContain("letterBody(信件正文, text, origin=user)");
    expect(promptSection).toContain("mechanism.settings.emotionStaticVariant");
    for (const variant of emotionStaticVariants) {
      expect(promptSection).toContain(`${variant.id}：${variant.label}`);
    }
  });
});
