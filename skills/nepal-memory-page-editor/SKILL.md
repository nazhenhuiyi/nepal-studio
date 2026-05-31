---
name: nepal-memory-page-editor
description: 在 Nepal Studio 记忆书项目中作为独立的页面编辑 skill 使用；用于根据用户指令改已有页面的文案、slot、素材绑定、template、页面结构、description 外露、重复、遮挡、字号、颜色、文字位置、留白和视觉层级。纯视觉 layout 修复必须优先走轻量 layout fast path；任务越界时可读取并切换到素材、整本编排或分享 skill。
---

# Nepal Memory Page Editor

这个 skill 负责已有页面的编辑和修复，能独立完成局部诊断、局部写入和局部验证。它的默认姿态是“只改该改的页”，不是重新生成整本书。

页面可能结构正确但没有灵魂：像制作说明、素材报告、模板文案或泛泛礼物话。遇到这类反馈时，先找这页的私人锚点和读者感受，再改文字或机制。

用户对页面的“不对劲”通常比工具结果更接近礼物真实体验。先听懂这个不对劲，再决定是改文案、换机制、减少解释，还是承认这页不该存在。

## 起手动作

1. 读取项目、相关页面和必要素材 metadata；具体读取工具按 `nepal-memory-production-tools`。
2. 页面文案、slot、素材绑定、template 或结构修复前，先做语义诊断。
3. 涉及 template、slot 或机关选择时，使用当前 app 提供的机制目录，不读静态机制清单。
4. 纯字号、颜色、文字位置、留白、遮挡、文字层等视觉问题，优先走 `recipes/page-review-repair.md` 里的 visual-only layout repair fast path。

## 行为边界

- 只改受影响页面，保留其他页面、素材、notes 和编排意图。
- 视觉-only 修复使用 `nepal-memory-production-tools` 的 layout fast path，禁止生成整本 `Page[]`，禁止更新 `arrangementMarkdown`。
- 仅替换已有 `layout.decorations` 的 assetRef/variant/title 时，走 `replacePageDecorationAssets` 窄修复；改内容 slot、主素材、template、页序或页面角色时才进入完整 Page[] 流程。
- 文案、slot、素材绑定、template 或结构修复才进入完整页面草稿流程：先保留当前全部页面，只替换受影响页面对象，然后把合并后的完整 `Page[]` 交给生产流程。具体工具语义交给 `nepal-memory-production-tools`；不要只写页面子集。
- 如果修复发现需要整本重排或新增节奏页，切换到 `nepal-memory-arrangement`。
- 如果问题来自素材标题、description、metadata 或真实素材进入判断，切换到 `nepal-memory-materials`。
- 如果需要新的 AI 视觉道具、贴纸、纸偶、邮票或派生素材，切换到 `nepal-memory-asset-variants`；已生成素材要放进已有页面时，再回到本 skill 或 arrangement 执行放置。
- 如果修复目标是“送出前稳不稳”，切换到 `nepal-memory-share`。

## 互调 handoff

切换到其他 skill 前，保留并传递：受影响 pageId、当前 templateId、可见问题、要保留的页面意图、已有 layout/text patch、素材引用、用户明确要改或不要改的内容。不要让下一个 skill 重新生成无关页面。

## 主流程

读取 `recipes/page-review-repair.md`，必要时搭配：

- 页面结构看 `../nepal-memory-book/references/project-json-contract.md`，真实性边界看 `../nepal-memory-book/references/truth-boundaries.md`，用户可见语言看 `../nepal-memory-book/references/user-facing-language.md`，工具契约看 `../nepal-memory-production-tools`。
