import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { pianoSongs } from "../src/renderer/components/mechanisms/piano-songs";
import { emotionStaticVariants } from "../src/shared/mechanisms/emotion-static";
import {
  getMechanismTemplateSlots,
  mechanismTemplates,
} from "../src/shared/mechanisms/templates";
import { renderCodexChatTurnPrompt } from "../src/shared/prompts/codex-chat-turn";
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
  it("uses a thin first-turn router without embedding the mechanism catalog", () => {
    const prompt = renderCodexChatTurnPrompt({
      context: "project_path: /tmp/nepal",
      user_request: "开始整理这本书",
    });

    expect(prompt).toContain("nepal-memory-book");
    expect(prompt).toContain("nepal_app_tools");
    expect(prompt).toContain("getMechanismCatalog()");
    expect(prompt).toContain(".codex/skills/nepal-memory-book/SKILL.md");
    expect(prompt).toContain("真实、有情绪、可检查的记忆书");
    expect(prompt).not.toContain("当前支持的记忆书机关 templateId");
    expect(prompt).not.toContain("机关使用规则");

    for (const template of mechanismTemplates) {
      expect(prompt).not.toContain(`- ${template.id}：${template.name}`);
    }
  });

  it("routes structured work through app tools and skill recipes", () => {
    const prompt = renderCodexChatTurnPrompt({
      context: "project_path: /tmp/nepal",
      user_request: "帮我录入素材",
    });

    expect(prompt).toContain("applyProjectNotes");
    expect(prompt).toContain("applyAssetMetadata");
    expect(prompt).toContain("validateBookSemantic");
    expect(prompt).toContain("getPagesSemanticSnapshot");
    expect(prompt).toContain("getPageLayoutSnapshot");
    expect(prompt).toContain("applyPageDraft");
    expect(prompt).toContain("applyPageLayoutPatch");
    expect(prompt).toContain("轻量视觉修复");
    expect(prompt).toContain("按任务读取对应 recipe");
    expect(prompt).not.toContain("GPS 坐标和相机信息是文件元数据事实");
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

  it("routes Nepal memory book tasks through app-tool recipes", async () => {
    const skillDirectory = path.join(
      process.cwd(),
      "skills",
      "nepal-memory-book"
    );
    const skill = await readFile(path.join(skillDirectory, "SKILL.md"), "utf8");
    const assetRecipe = await readFile(
      path.join(skillDirectory, "recipes", "asset-intake.md"),
      "utf8"
    );
    const arrangementRecipe = await readFile(
      path.join(skillDirectory, "recipes", "page-arrangement.md"),
      "utf8"
    );
    const projectJsonContract = await readFile(
      path.join(skillDirectory, "references", "project-json-contract.md"),
      "utf8"
    );
    const qualityBar = await readFile(
      path.join(skillDirectory, "references", "emotional-quality-bar.md"),
      "utf8"
    );

    expect(skill).toContain("recipes/memory-collection.md");
    expect(skill).toContain("recipes/asset-intake.md");
    expect(skill).toContain("recipes/page-arrangement.md");
    expect(skill).toContain("recipes/page-review-repair.md");
    expect(
      await readFile(
        path.join(skillDirectory, "recipes", "page-review-repair.md"),
        "utf8"
      )
    ).toContain("Visual-only layout repair fast path");
    expect(skill).toContain("applyProjectNotes()");
    expect(assetRecipe).toContain(
      "getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })"
    );
    expect(assetRecipe).toContain("applyAssetMetadata");
    expect(arrangementRecipe).toContain("getMechanismCatalog()");
    expect(arrangementRecipe).toContain("asset.suggestedUses");
    expect(arrangementRecipe).toContain("不是机关 templateId");
    expect(arrangementRecipe).toContain("最小合法 Page 草稿模板");
    expect(arrangementRecipe).toContain("\"createdAt\"");
    expect(arrangementRecipe).toContain("\"updatedAt\"");
    expect(arrangementRecipe).toContain("renderPagesForReview");
    expect(projectJsonContract).toContain("不等同于 `mechanism.templateId`");
    expect(projectJsonContract).toContain("页面机关必须来自 `getMechanismCatalog()`");
    expect(projectJsonContract).not.toContain("支持的机关用途");
    expect(projectJsonContract).not.toContain("\"京都\"");
    expect(qualityBar).toContain("情绪弧线");
    expect(qualityBar).toContain("机关服务情绪节奏");
  });
});
