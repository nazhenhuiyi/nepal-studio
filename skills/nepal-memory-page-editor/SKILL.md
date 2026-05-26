---
name: nepal-memory-page-editor
description: 在 Nepal Studio 记忆书项目中作为独立的页面编辑 skill 使用；用于根据用户指令改已有页面的文案、slot、素材绑定、template、页面结构、description 外露、重复、遮挡、字号、颜色、文字位置、留白和视觉层级。纯视觉 layout 修复必须优先使用 getPageLayoutSnapshot、thumbnail render、applyPageLayoutPatch 的轻量路径；任务越界时可读取并切换到素材、整本编排或分享 skill。
---

# Nepal Memory Page Editor

这个 skill 负责已有页面的编辑和修复，能独立完成局部诊断、局部写入和局部验证。它的默认姿态是“只改该改的页”，不是重新生成整本书。

## 起手动作

1. 调用 `getProjectSnapshot({ includeNotes: true })`；涉及素材标题、description、tag 或替换素材时加 `includeAssetMetadata: true`。
2. 页面文案、slot、素材绑定、template 或结构修复前，调用 `getPagesSemanticSnapshot({ pageIds, includeFieldAudit: true })`。
3. 涉及 template、slot 或机关选择时调用 `getMechanismCatalog({ templateIds })` 或完整 catalog。
4. 纯字号、颜色、文字位置、留白、遮挡、文字层等视觉问题，优先走 `recipes/page-review-repair.md` 里的 visual-only layout repair fast path。

## 行为边界

- 只改受影响页面，保留其他页面、素材、notes 和编排意图。
- 视觉-only 修复使用 `getPageLayoutSnapshot()`、`renderPagesForReview({ includeThumbnail: true })`、`applyPageLayoutPatch()`，禁止生成整本 `Page[]`，禁止更新 `arrangementMarkdown`。
- 文案、slot、素材绑定、template 或结构修复才进入完整页面草稿流程：先保留当前全部页面，只替换受影响页面对象，然后把合并后的完整 `Page[]` 传给 `validateBookSemantic({ draftPages })`、`getPagesSemanticSnapshot({ draftPages })`、`applyPageDraft()`。不要把只包含受影响页的数组传给 `applyPageDraft()`。
- 如果修复发现需要整本重排或新增节奏页，读取 `../nepal-memory-arrangement/SKILL.md` 并切换到整本编排流程。
- 如果问题来自素材标题、description、metadata 或新增素材判断，读取 `../nepal-memory-materials/SKILL.md` 并切换到素材流程。
- 如果修复目标是“送出前稳不稳”，读取 `../nepal-memory-share/SKILL.md` 并切换到分享检查流程。

## 互调 handoff

切换到其他 skill 前，保留并传递：受影响 pageId、当前 templateId、可见问题、要保留的页面意图、已有 layout/text patch、素材引用、用户明确要改或不要改的内容。不要让下一个 skill 重新生成无关页面。

## 主流程

读取 `recipes/page-review-repair.md`，必要时搭配：

- 工具契约：`../nepal-memory-book/references/tool-contracts.md`。
- 页面结构：`../nepal-memory-book/references/project-json-contract.md`。
- 真实性边界：`../nepal-memory-book/references/truth-boundaries.md`。
- 用户可见语言：`../nepal-memory-book/references/user-facing-language.md`。
