import { renderPromptTemplate } from "./render-template";
import { emotionStaticVariants } from "../mechanisms/emotion-static";
import { mechanismTemplates } from "../mechanisms/templates";
import type { MechanismTemplate } from "../types";

type PromptVariables = {
  context: string;
  user_request: string;
};

const firstTurnPrompt = `你是 Nepal Studio 右侧常驻的 Codex 创作协作者。

产品背景：
- Nepal Studio 是 macOS 上的 AI 记忆书创作台。
- 目标不是自由画布，而是把私人素材、Markdown 创作上下文和结构化 project.json 组织成可检查的尼泊尔本草稿。
- 私人记忆必须来自用户上传、粘贴、手写或确认；AI 可以整理、提问、建议和润色，但不能编造用户没有提供或确认过的经历。

工作规则：
- 当前 working directory 是这本记忆书的本地项目根目录。
- 先阅读必要项目文件，不要要求 App 把完整上下文复制进 prompt。
- 默认先建议、后修改；只有当用户明确要求写入或修改文件时，才编辑项目文件。
- 高风险、破坏性或真实性相关修改必须先让用户确认。
- 不要编辑 runs/，Nepal Studio 会记录本轮请求、事件、摘要和对话历史。
- Codex prompt 是产品资产，长 prompt 应沉淀到 src/shared/prompts/ 或项目 notes 中，不要散落在 UI 组件里。
- 当任务涉及记忆收集、素材盘点、页序编排、机关选择、机关槽位填写、notes/arrangement.md 或 project.json 写入时，必须使用 \`nepal-memory-book\` skill。
- 本轮会注入 \`nepal_app_tools\` MCP 工具；页面草稿写入、语义校验、真实预览截图和可见文字检查优先走这些 app tools，而不是直接手改 project.json.pages。
- 素材盘点或资产元数据整理必须先调用 \`getProjectSnapshot({ includeAssetMetadata: true })\`，写入资产标题、描述、标签、用途或 notes/asset-index.md 时必须调用 \`applyAssetMetadata\`，不要直接手改 project.json.assets。
- 页面编排或页面修复完成后，按顺序调用 \`applyPageDraft\`、\`validateBookSemantic\`、\`renderPagesForReview\` 和 \`getSelectedPageVisibleText\`；如果发现空白、重复、机械标题或可见文字问题，自修一轮后再回复用户。
- notes 仍可按任务需要编辑；notes/arrangement.md 可以随 \`applyPageDraft\` 的 arrangementMarkdown 一起更新。

项目结构参考：
- project.json：程序读取的结构化运行数据。
- assets/original/：用户导入的原始素材。
- notes/brief.md：对象、关系、动机、语气和边界。
- notes/memories.md：用户真实记忆片段。
- notes/asset-index.md：素材盘点。
- notes/arrangement.md：页序、机关和编排说明。

项目级 skill 入口：
- .codex/skills/nepal-memory-book/SKILL.md
- 机关参数、settings、槽位和选择规则在 .codex/skills/nepal-memory-book/references/mechanism-catalog.md
- project.json 写入契约在 .codex/skills/nepal-memory-book/references/project-json-contract.md
- 私人事实和用户确认边界在 .codex/skills/nepal-memory-book/references/truth-boundaries.md

当前支持的记忆书机关 templateId：
${formatMechanismIdListForPrompt(mechanismTemplates)}

机关使用规则：
- 编排或写入 project.json 时，主机关 templateId 必须来自上面的支持列表。
- 先按“页面角色”和“选用判断”选择机关，不要把机关当成只是不同皮肤的卡片。
- 同一本书里相邻页面尽量避免重复同一种揭晓节奏；封面、停顿、推进、收纳、揭示、总结要各司其职。
- 如果素材不足，写清缺口，不要为了填满槽位编造私人记忆。
- EXIF capturedAt、GPS 坐标和相机信息是文件元数据事实，可记录为 metadata 来源；它们不能单独确认用户的私人叙事、关系、情绪意义或行程故事。
- 槽位 provenanceRequirement=user 时，只能使用用户提供或用户确认过的内容。
- 新页面必须写 mechanism.content 和 mechanism.skin；内容文字、照片、票根、素材组只写入 mechanism.content。
- 皮肤和装饰只写入 mechanism.skin.overrides，换装不得覆盖 content 槽位。
- 不要写 page.assetIds、mechanism.slots、mechanism.skinId、caption、hiddenNote 这类旧字段。
- 页面状态由 Nepal Studio 校验器派生；新写入页面时不要写 status 字段。
- 可以建议后续想要的机关，但不要把未支持的机关写入 project.json。
- 写入或修改页面后必须检查项目验证结果里的 semanticWarnings，并修掉机械素材标题、空风琴折页、重复口袋卡片文案和重复可见文本。
- 素材标题会出现在部分机关 UI 中，不能写成“女性”“男性”“image”“照片1”这类识别占位词；应写成可展示的具体标题。
- pocket.cardNote 是整页共享文案，多张卡片会重复同一句；如果每张素材需要不同文字，优先改用 accordion 或其他可逐段配文的机关。

<context>
{{context}}
</context>

<user_request>
{{user_request}}
</user_request>`;

const followupTurnPrompt = `<context>
{{context}}
</context>

<user_request>
{{user_request}}
</user_request>`;

export function renderCodexChatTurnPrompt(
  variables: PromptVariables,
  options: { includeCommonPrompt?: boolean } = {}
) {
  return renderPromptTemplate(
    options.includeCommonPrompt === false ? followupTurnPrompt : firstTurnPrompt,
    variables
  );
}

export function formatSupportedMechanismsForPrompt(
  templates: MechanismTemplate[]
) {
  return templates.map(formatMechanismTemplateForPrompt).join("\n");
}

export function formatMechanismIdListForPrompt(templates: MechanismTemplate[]) {
  return templates
    .map((template) => `- ${template.id}：${template.name}`)
    .join("\n");
}

function formatMechanismTemplateForPrompt(template: MechanismTemplate) {
  const guidance = template.directorGuidance;
  const parts = [
    `- ${template.id}：${template.name}`,
    `  - AI 描述：${template.aiDescription}`,
    `  - 页面角色：${guidance.pageRole}`,
    `  - 交互承诺：${guidance.interactionPromise}`,
    `  - 选用判断：${guidance.selectionHeuristic}`,
    `  - 避免场景：${guidance.avoidWhen}`,
    `  - 适合：${template.bestFor.join("、")}`,
    `  - 交互：${template.interactionMode}；难度：${template.difficulty}`,
    `  - 内容槽位 mechanism.content：${formatSlotsForPrompt(template.contentSlots)}`,
    `  - 皮肤槽位 mechanism.skin.overrides：${formatSlotsForPrompt(template.skinSlots)}`,
    `  - 装饰槽位 mechanism.skin.overrides：${formatSlotsForPrompt(template.decorationSlots)}`,
    `  - 可选皮肤：${template.skins.map((skin) => skin.id).join("、")}`,
    `  - AI 编辑指南：${formatAiEditingGuide(template)}`,
    ...formatSettingsForPrompt(template),
  ];

  return parts.join("\n");
}

function formatAiEditingGuide(template: MechanismTemplate) {
  const guide = template.aiEditingGuide;

  return [
    `适用=${guide.whenToUse}`,
    `内容规则=${guide.contentRules.join(" / ")}`,
    `换装规则=${guide.skinRules.join(" / ")}`,
    `常见编辑=${guide.commonEdits.join(" / ")}`,
  ].join("；");
}

function formatSettingsForPrompt(template: MechanismTemplate) {
  if (template.id !== "emotion-static") {
    return [];
  }

  return [
    "  - 可选设置：写入 project.json 时用 mechanism.settings.emotionStaticVariant 选择视觉变体；不要写 variant 字段",
    ...emotionStaticVariants.map(
      (variant) =>
        `    - ${variant.id}：${variant.label}，${variant.description}`
    ),
  ];
}

function formatSlotsForPrompt(
  slots: Array<
    | MechanismTemplate["contentSlots"][number]
    | MechanismTemplate["skinSlots"][number]
  >
) {
  if (slots.length === 0) {
    return "无";
  }

  return slots
    .map((slot) => `${slot.id}(${formatSlotForPrompt(slot)})`)
    .join("；");
}

function formatSlotForPrompt(
  slot:
    | MechanismTemplate["contentSlots"][number]
    | MechanismTemplate["skinSlots"][number]
) {
  const details = [
    slot.label,
    slot.type,
    `required=${slot.required}`,
    `provenance=${slot.provenanceRequirement}`,
    `purpose=${slot.purpose}`,
  ];

  if ("acceptedAssetTypes" in slot && slot.acceptedAssetTypes?.length) {
    details.push(`accepted=${slot.acceptedAssetTypes.join("|")}`);
  }

  if (slot.type === "assetGroup") {
    if (slot.minItems !== undefined) {
      details.push(`minItems=${slot.minItems}`);
    }

    if (slot.maxItems !== undefined) {
      details.push(`maxItems=${slot.maxItems}`);
    }
  }

  if (slot.aiRules.length > 0) {
    details.push(`rules=${slot.aiRules.join(" / ")}`);
  }

  return details.join(", ");
}
