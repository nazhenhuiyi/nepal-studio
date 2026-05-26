---
name: nepal-memory-arrangement
description: 在 Nepal Studio 记忆书项目中作为独立的整本编排 skill 使用；用于设计 Gift Brief、Material Reading、Creative Treatment、Book Rhythm、页面顺序、动静节奏、机关选择、完整 Page[] 草稿、arrangementMarkdown，并在写入后做语义和预览检查。发现素材、局部页面或分享问题时，可读取并切换到同级素材、页面编辑或分享 skill。
---

# Nepal Memory Arrangement

这个 skill 是整本书的生产线，能独立完成从方向、素材取舍、页序到写入验证的闭环。只有当用户明确要“生成一本书”“重新编排”“换一版节奏”“加页重排”或需要整本结构调整时使用。

## 起手动作

1. 调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
2. 调用 `getMechanismCatalog()` 获取当前支持模板、slot、皮肤和设置项。
3. 读取 `../nepal-memory-book/references/gift-book-editorial.md`、`../nepal-memory-book/references/emotional-quality-bar.md`、`../nepal-memory-book/references/truth-boundaries.md`。
4. 生成页面前读取 `../nepal-memory-book/references/project-json-contract.md` 和 `../nepal-memory-book/references/tool-contracts.md`。
5. 执行主流程：`recipes/page-arrangement.md`。

## 行为边界

- 这是唯一默认生成完整 `Page[]` 并更新 `arrangementMarkdown` 的 skill。
- 写入前必须走 `validateBookSemantic({ draftPages })` 和 `getPagesSemanticSnapshot({ draftPages })`。
- 写入用 `applyPageDraft({ pages, arrangementMarkdown })`，写入后只渲染相关页面并自查。
- 如果用户只是改已有页面的一句话、一张图、字号、颜色或遮挡，读取 `../nepal-memory-page-editor/SKILL.md` 并切换到页面编辑流程。
- 如果项目有素材但从未做过首批素材开箱，把素材初读压缩进本轮，或读取 `../nepal-memory-materials/SKILL.md` 做素材开箱；不要机械跳到模板填充。
- 如果写入后用户问能否发送或要分享话术，读取 `../nepal-memory-share/SKILL.md` 做分享前检查。

## 互调 handoff

切换到其他 skill 前，保留并传递：Gift Brief、Material Reading、chosen treatment、Book Rhythm、受影响 pageId、页面角色、必须保留的素材/文案、未确认事实和写入/预览结果。不要让下一个 skill 推翻整本方向，除非用户明确要求重排。

## 输出给用户

默认只说明这版书的方向、页序节奏、最需要用户确认的事实或句子，以及建议先翻看的页面。不要暴露 schema、validation、snapshot、render 或工具函数名。
