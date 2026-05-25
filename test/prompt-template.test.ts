import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pianoSongs } from "../src/renderer/components/mechanisms/piano-songs";
import { emotionStaticVariants } from "../src/shared/mechanisms/emotion-static";
import {
  getMechanismTemplateSlots,
  mechanismTemplates,
} from "../src/shared/mechanisms/templates";
import {
  formatMechanismIdListForPrompt,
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

    expect(prompt).toContain("nepal-memory-book");
    expect(prompt).toContain(".codex/skills/nepal-memory-book/SKILL.md");
    expect(prompt).toContain("references/mechanism-catalog.md");
    expect(prompt).toContain("当前支持的记忆书机关 templateId");
    for (const template of mechanismTemplates) {
      expect(prompt).toContain(`- ${template.id}：${template.name}`);
    }
  });

  it("routes asset intake through app tools and treats GPS as metadata fact", () => {
    const prompt = renderCodexChatTurnPrompt({
      context: "project_path: /tmp/nepal",
      user_request: "帮我录入素材",
    });

    expect(prompt).toContain("getProjectSnapshot({ includeAssetMetadata: true })");
    expect(prompt).toContain("applyAssetMetadata");
    expect(prompt).toContain("GPS 坐标和相机信息是文件元数据事实");
    expect(prompt).not.toContain("capturedAt/gps 或相机信息，把它们当作从文件抽取的未确认技术线索");
  });

  it("keeps follow-up prompts compact without repeating skill guidance", () => {
    const prompt = renderCodexChatTurnPrompt(
      {
        context: "project_path: /tmp/nepal",
        user_request: "继续",
      },
      { includeCommonPrompt: false }
    );

    expect(prompt).not.toContain("nepal-memory-book");
    expect(prompt).not.toContain("当前支持的记忆书机关 templateId");
  });

  it("formats a compact supported mechanism id list", () => {
    const promptSection = formatMechanismIdListForPrompt(mechanismTemplates);

    expect(promptSection).toContain("light-reveal：光照揭示页");
    expect(promptSection).toContain("stop-motion-fireworks：定格烟花总结页");
    expect(promptSection).not.toContain("页面角色");
  });

  it("formats supported mechanisms with slots and usage hints", () => {
    const promptSection = formatSupportedMechanismsForPrompt(mechanismTemplates);

    expect(promptSection).toContain("light-reveal：光照揭示页");
    expect(promptSection).toContain("页面角色：让一句隐秘的话通过光慢慢显现");
    expect(promptSection).toContain("避免场景：不要用于长文或多段信息");
    expect(promptSection).toContain("页面角色：把一组零散证据收纳成一个可抽取的小口袋");
    expect(promptSection).toContain(
      "revealText(光照显露文字, text, required=true, provenance=any"
    );
    expect(promptSection).toContain(
      "letterBody(信件正文, text, required=true, provenance=user"
    );
    expect(promptSection).toContain("内容槽位 mechanism.content");
    expect(promptSection).toContain("皮肤槽位 mechanism.skin.overrides");
    expect(promptSection).toContain("mechanism.settings.emotionStaticVariant");
    for (const variant of emotionStaticVariants) {
      expect(promptSection).toContain(`${variant.id}：${variant.label}`);
    }
  });

  it("keeps the Nepal memory book skill catalog aligned with supported mechanisms", async () => {
    const catalog = await readFile(
      path.join(
        process.cwd(),
        "skills",
        "nepal-memory-book",
        "references",
        "mechanism-catalog.md"
      ),
      "utf8"
    );

    for (const template of mechanismTemplates) {
      expect(catalog).toContain(`## ${template.id} - ${template.name}`);

      for (const slot of getMechanismTemplateSlots(template)) {
        expect(catalog).toContain(`\`${slot.id}(`);
      }
    }

    for (const variant of emotionStaticVariants) {
      expect(catalog).toContain(`\`${variant.id}\``);
    }

    for (const song of pianoSongs) {
      expect(catalog).toContain(`\`${song.id}\``);
    }
  });
});
