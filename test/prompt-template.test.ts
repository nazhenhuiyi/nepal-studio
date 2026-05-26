import { readFile, readdir } from "node:fs/promises";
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
    expect(prompt).toContain("nepal-memory-materials");
    expect(prompt).toContain("nepal-memory-arrangement");
    expect(prompt).toContain("nepal-memory-page-editor");
    expect(prompt).toContain("nepal-memory-share");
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
    expect(prompt).toContain("直接读取最匹配的 skill");
    expect(prompt).toContain("选择起点");
    expect(prompt).toContain("互相读取同级 skill");
    expect(prompt).not.toContain("只读取一个垂直 skill");
    expect(prompt).toContain("nepal-memory-page-editor");
    expect(prompt).toContain(
      "getPageLayoutSnapshot -> renderPagesForReview({ includeThumbnail: true }) -> applyPageLayoutPatch -> render touched pages"
    );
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

  it("routes Nepal memory book tasks through vertical product skills", async () => {
    const skillsRoot = path.join(process.cwd(), "skills");
    const mainDirectory = path.join(skillsRoot, "nepal-memory-book");
    const materialsDirectory = path.join(skillsRoot, "nepal-memory-materials");
    const arrangementDirectory = path.join(
      skillsRoot,
      "nepal-memory-arrangement"
    );
    const pageEditorDirectory = path.join(
      skillsRoot,
      "nepal-memory-page-editor"
    );
    const shareDirectory = path.join(skillsRoot, "nepal-memory-share");
    const skillDirectories = [
      ["nepal-memory-book", mainDirectory],
      ["nepal-memory-materials", materialsDirectory],
      ["nepal-memory-arrangement", arrangementDirectory],
      ["nepal-memory-page-editor", pageEditorDirectory],
      ["nepal-memory-share", shareDirectory],
    ] as const;
    const skill = await readFile(path.join(mainDirectory, "SKILL.md"), "utf8");
    const materialsSkill = await readFile(
      path.join(materialsDirectory, "SKILL.md"),
      "utf8"
    );
    const arrangementSkill = await readFile(
      path.join(arrangementDirectory, "SKILL.md"),
      "utf8"
    );
    const pageEditorSkill = await readFile(
      path.join(pageEditorDirectory, "SKILL.md"),
      "utf8"
    );
    const shareSkill = await readFile(
      path.join(shareDirectory, "SKILL.md"),
      "utf8"
    );
    const assetRecipe = await readFile(
      path.join(materialsDirectory, "recipes", "asset-intake.md"),
      "utf8"
    );
    const firstUploadRecipe = await readFile(
      path.join(materialsDirectory, "recipes", "first-upload-reading.md"),
      "utf8"
    );
    const arrangementRecipe = await readFile(
      path.join(arrangementDirectory, "recipes", "page-arrangement.md"),
      "utf8"
    );
    const pageReviewRecipe = await readFile(
      path.join(pageEditorDirectory, "recipes", "page-review-repair.md"),
      "utf8"
    );
    const sharePrepRecipe = await readFile(
      path.join(shareDirectory, "recipes", "share-prep.md"),
      "utf8"
    );
    const projectJsonContract = await readFile(
      path.join(mainDirectory, "references", "project-json-contract.md"),
      "utf8"
    );
    const qualityBar = await readFile(
      path.join(mainDirectory, "references", "emotional-quality-bar.md"),
      "utf8"
    );

    for (const [skillName, skillDirectory] of skillDirectories) {
      const skillBody = await readFile(
        path.join(skillDirectory, "SKILL.md"),
        "utf8"
      );

      expect(skillBody).toContain(`name: ${skillName}`);
      expect(skillBody).toMatch(/description: .+/);
    }

    expect(skill).toContain("recipes/memory-collection.md");
    expect(skill).toContain("nepal-memory-materials");
    expect(skill).toContain("nepal-memory-arrangement");
    expect(skill).toContain("nepal-memory-page-editor");
    expect(skill).toContain("nepal-memory-share");
    expect(skill).toContain("五个 Nepal memory skills 都可以独立触发");
    expect(skill).toContain("任务越界时，先总结 handoff");
    expect(skill).not.toContain("recipes/asset-intake.md");
    expect(skill).not.toContain("recipes/page-arrangement.md");
    expect(skill).not.toContain("recipes/page-review-repair.md");
    expect(skill).toContain("applyProjectNotes()");
    expect(materialsSkill).toContain("recipes/asset-intake.md");
    expect(materialsSkill).toContain("recipes/first-upload-reading.md");
    expect(materialsSkill).toContain(
      "../nepal-memory-book/references/truth-boundaries.md"
    );
    expect(materialsSkill).toContain("不默认生成 `Page[]`");
    expect(materialsSkill).toContain("## 互调 handoff");
    expect(materialsSkill).toContain("../nepal-memory-page-editor/SKILL.md");
    expect(assetRecipe).toContain(
      "getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })"
    );
    expect(assetRecipe).toContain("applyAssetMetadata");
    expect(firstUploadRecipe).toContain(
      "不要在纯素材开箱阶段调用 `getMechanismCatalog()`"
    );
    expect(arrangementSkill).toContain("唯一默认生成完整 `Page[]`");
    expect(arrangementSkill).toContain(
      "../nepal-memory-book/references/project-json-contract.md"
    );
    expect(arrangementSkill).toContain("## 互调 handoff");
    expect(arrangementSkill).toContain("../nepal-memory-share/SKILL.md");
    expect(arrangementRecipe).toContain("getMechanismCatalog()");
    expect(arrangementRecipe).toContain("asset.suggestedUses");
    expect(arrangementRecipe).toContain("不是机关 templateId");
    expect(arrangementRecipe).toContain("最小合法 Page 草稿模板");
    expect(arrangementRecipe).toContain("\"createdAt\"");
    expect(arrangementRecipe).toContain("\"updatedAt\"");
    expect(arrangementRecipe).toContain("renderPagesForReview");
    expect(pageEditorSkill).toContain("getPageLayoutSnapshot()");
    expect(pageEditorSkill).toContain("applyPageLayoutPatch()");
    expect(pageEditorSkill).toContain("合并后的完整 `Page[]`");
    expect(pageEditorSkill).toContain("不要把只包含受影响页的数组");
    expect(pageEditorSkill).toContain("## 互调 handoff");
    expect(pageEditorSkill).toContain("../nepal-memory-materials/SKILL.md");
    expect(pageReviewRecipe).toContain("Visual-only layout repair fast path");
    expect(pageReviewRecipe).toContain("合并回当前完整 `Page[]`");
    expect(pageReviewRecipe).toContain("禁止生成整本 `Page[]`");
    expect(shareSkill).toContain("recipes/gift-readiness-check.md");
    expect(shareSkill).toContain("nepal-memory-page-editor");
    expect(shareSkill).toContain("## 互调 handoff");
    expect(shareSkill).toContain("../nepal-memory-arrangement/SKILL.md");
    expect(sharePrepRecipe).toContain("gift-readiness-check.md");
    expect(projectJsonContract).toContain("不等同于 `mechanism.templateId`");
    expect(projectJsonContract).toContain("页面机关必须来自 `getMechanismCatalog()`");
    expect(projectJsonContract).toContain(
      "../../nepal-memory-arrangement/recipes/page-arrangement.md"
    );
    expect(projectJsonContract).not.toContain("支持的机关用途");
    expect(projectJsonContract).not.toContain("\"京都\"");
    expect(qualityBar).toContain("情绪弧线");
    expect(qualityBar).toContain("机关必须服务心理动作");
  });

  it("keeps skill markdown relative references resolvable", async () => {
    const skillsRoot = path.join(process.cwd(), "skills");
    const markdownFiles = await listMarkdownFiles(skillsRoot);
    const missingReferences: string[] = [];

    for (const markdownFile of markdownFiles) {
      const markdown = await readFile(markdownFile, "utf8");

      for (const reference of extractSkillMarkdownReferences(markdown)) {
        const absoluteReference = path.resolve(
          path.dirname(markdownFile),
          reference
        );

        try {
          await readFile(absoluteReference, "utf8");
        } catch {
          missingReferences.push(
            `${path.relative(process.cwd(), markdownFile)} -> ${reference}`
          );
        }
      }
    }

    expect(missingReferences).toEqual([]);
  });
});

async function listMarkdownFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);

      if (entry.isDirectory()) {
        return listMarkdownFiles(entryPath);
      }

      return entry.isFile() && entry.name.endsWith(".md") ? [entryPath] : [];
    })
  );

  return files.flat().sort();
}

function extractSkillMarkdownReferences(markdown: string) {
  const references = new Set<string>();
  const referencePattern =
    /(?:\.\.?\/|recipes\/|references\/)[A-Za-z0-9_./-]+(?:SKILL\.md|\.md)/g;

  for (const match of markdown.matchAll(referencePattern)) {
    references.add(match[0]);
  }

  return Array.from(references);
}
