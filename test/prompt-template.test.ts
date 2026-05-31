import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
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
    expect(prompt).toContain("nepal-memory-production-tools");
    expect(prompt).toContain("nepal_app_tools");
    expect(prompt).toContain("私人礼物导演");
    expect(prompt).toContain("Gift Soul");
    expect(prompt).toContain("要敢煽情");
    expect(prompt).toContain("skill 之间只按 skill 名称路由");
    expect(prompt).not.toContain("getMechanismCatalog()");
    expect(prompt).not.toContain(".codex/skills/nepal-memory-book/SKILL.md");
    expect(prompt).not.toContain("真实、有情绪、可检查的记忆书");
    expect(prompt).not.toContain("当前支持的记忆书机关 templateId");
    expect(prompt).not.toContain("机关使用规则");
  });

  it("routes structured work through app tools and skill recipes", () => {
    const prompt = renderCodexChatTurnPrompt({
      context: "project_path: /tmp/nepal",
      user_request: "帮我录入素材",
    });

    expect(prompt).toContain("nepal-memory-production-tools");
    expect(prompt).toContain("notes、素材 metadata、页面草稿、layout 修复和生成素材登记都按");
    expect(prompt).toContain("不要在入口 prompt 里临时维护具体工具清单");
    expect(prompt).toContain("工具是护栏，不是方向盘");
    expect(prompt).toContain("validation 通过不等于礼物有灵魂");
    expect(prompt).toContain("fallback 文本不能当真实预览");
    expect(prompt).not.toContain("applyProjectNotes");
    expect(prompt).not.toContain("applyAssetMetadata");
    expect(prompt).not.toContain("registerGeneratedProjectAsset");
    expect(prompt).not.toContain("registerGeneratedProjectAssets");
    expect(prompt).not.toContain("prepareProjectAssetGeneration");
    expect(prompt).not.toContain("getPageLayoutSnapshot -> renderPagesForReview");
    expect(prompt).not.toContain("直接读取最匹配的 skill");
    expect(prompt).not.toContain("选择起点");
    expect(prompt).not.toContain("互相读取同级 skill");
    expect(prompt).not.toContain("只读取一个垂直 skill");
    expect(prompt).toContain("nepal-memory-page-editor");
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

  it("keeps static tool catalogs out of product skills", async () => {
    const referencesDirectory = path.join(
      process.cwd(),
      "skills",
      "nepal-memory-book",
      "references"
    );
    const referenceNames = await readdir(referencesDirectory);

    expect(referenceNames).not.toContain("mechanism-catalog.md");
    expect(referenceNames).not.toContain("tool-contracts.md");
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
    const productionToolsDirectory = path.join(
      skillsRoot,
      "nepal-memory-production-tools"
    );
    const shareDirectory = path.join(skillsRoot, "nepal-memory-share");
    const skillDirectories = [
      ["nepal-memory-book", mainDirectory],
      ["nepal-memory-materials", materialsDirectory],
      ["nepal-memory-arrangement", arrangementDirectory],
      ["nepal-memory-page-editor", pageEditorDirectory],
      ["nepal-memory-production-tools", productionToolsDirectory],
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
    const productionToolsSkill = await readFile(
      path.join(productionToolsDirectory, "SKILL.md"),
      "utf8"
    );
    const productionToolGuide = await readFile(
      path.join(productionToolsDirectory, "references", "production-tool-guide.md"),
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
    const editorialGuide = await readFile(
      path.join(mainDirectory, "references", "gift-book-editorial.md"),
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
    expect(skill).toContain("nepal-memory-production-tools");
    expect(skill).toContain("Nepal memory skills 都可以独立触发");
    expect(skill).toContain("任务越界时，先总结 handoff");
    expect(skill).not.toContain("recipes/asset-intake.md");
    expect(skill).not.toContain("recipes/page-arrangement.md");
    expect(skill).not.toContain("recipes/page-review-repair.md");
    expect(skill).not.toContain("tool-contracts.md");
    expect(skill).not.toContain("mechanism-catalog.md");
    expect(materialsSkill).toContain("recipes/asset-intake.md");
    expect(materialsSkill).toContain("recipes/first-upload-reading.md");
    expect(materialsSkill).toContain("nepal-memory-production-tools");
    expect(materialsSkill).toContain("不默认生成 `Page[]`");
    expect(materialsSkill).toContain("## 互调 handoff");
    expect(materialsSkill).toContain("nepal-memory-page-editor");
    expect(assetRecipe).toContain("读取项目状态、notes 和素材 metadata");
    expect(assetRecipe).toContain("nepal-memory-production-tools");
    expect(firstUploadRecipe).toContain(
      "不要在纯素材开箱阶段读取机制目录"
    );
    expect(arrangementSkill).toContain("你默认负责整本方向和完整页面草稿");
    expect(arrangementSkill).toContain("nepal-memory-production-tools");
    expect(arrangementSkill).toContain("## 互调 handoff");
    expect(arrangementSkill).toContain("nepal-memory-share");
    expect(arrangementRecipe).toContain("Gift Soul");
    expect(arrangementRecipe).toContain("asset.suggestedUses");
    expect(arrangementRecipe).toContain("最终机制必须按当前机制目录确认");
    expect(arrangementRecipe).toContain("getMechanismCatalog({})");
    expect(arrangementRecipe).toContain("不要把素材 `suggestedUses` 聚合成 `templateIds`");
    expect(arrangementRecipe).toContain("关系素材先合并");
    expect(arrangementRecipe).toContain("第二页给读者的新体验");
    expect(arrangementRecipe).toContain("最小合法 Page 草稿模板");
    expect(arrangementRecipe).toContain("\"createdAt\"");
    expect(arrangementRecipe).toContain("\"updatedAt\"");
    expect(arrangementRecipe).toContain("nepal-memory-production-tools");
    expect(pageEditorSkill).toContain("layout fast path");
    expect(pageEditorSkill).toContain("合并后的完整 `Page[]`");
    expect(pageEditorSkill).toContain("不要只写页面子集");
    expect(pageEditorSkill).toContain("装饰替换窄修复 lane");
    expect(pageEditorSkill).toContain("## 互调 handoff");
    expect(pageEditorSkill).toContain("nepal-memory-materials");
    expect(pageReviewRecipe).toContain("Visual-only layout repair fast path");
    expect(pageReviewRecipe).toContain("合并回当前完整 `Page[]`");
    expect(pageReviewRecipe).toContain("禁止生成整本 `Page[]`");
    expect(shareSkill).toContain("recipes/gift-readiness-check.md");
    expect(shareSkill).toContain("nepal-memory-page-editor");
    expect(shareSkill).toContain("## 互调 handoff");
    expect(shareSkill).toContain("nepal-memory-arrangement");
    expect(sharePrepRecipe).toContain("gift-readiness-check.md");
    expect(productionToolsSkill).toContain("只管生产，不管灵魂");
    expect(productionToolsSkill).toContain("唯一维护 app tool 具体名称");
    expect(productionToolGuide).toContain("## Tool Lanes");
    expect(productionToolGuide).toContain("生成素材登记 lane");
    expect(productionToolGuide).toContain("getProjectSnapshot");
    expect(productionToolGuide).toContain("applyPageDraft");
    expect(productionToolGuide).toContain("renderPagesForReview");
    expect(projectJsonContract).toContain("不等同于 `mechanism.templateId`");
    expect(projectJsonContract).toContain("页面机关必须来自当前机制目录");
    expect(projectJsonContract).toContain("生产、校验和写入流程交给 `nepal-memory-production-tools`");
    expect(projectJsonContract).not.toContain("支持的机关用途");
    expect(projectJsonContract).not.toContain("\"京都\"");
    expect(qualityBar).toContain("情绪弧线");
    expect(qualityBar).toContain("机关必须服务心理动作");
    expect(editorialGuide).toContain("不要把素材 `suggestedUses` 聚合成 `getMechanismCatalog.templateIds`");
    expect(editorialGuide).toContain("呼应素材被拆成多页");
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
