---
name: nepal-memory-materials
description: 在 Nepal Studio 记忆书项目中作为独立的素材 skill 使用；用于上传素材后的读取、标题/标签/metadata 整理、首批素材开箱、素材取舍、显示风险判断，以及已有页面后的增量素材进入判断。任务需要落到页面、整本结构或分享检查时，可读取并切换到同级页面编辑、整本编排或分享 skill。
---

# Nepal Memory Materials

这个 skill 负责把素材盒变成可创作的材料判断。它不只是识别图片字段，而是判断每个素材能不能成为礼物书里的锚点、停顿、补强、转折或暂存材料。它可以独立完成素材读入、字段更新、初读和增量进入建议。

## 起手动作

1. 调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
2. 读取主 skill 的真实性边界：`../nepal-memory-book/references/truth-boundaries.md`。
3. 需要写 asset 字段时读取 `../nepal-memory-book/references/project-json-contract.md` 和 `../nepal-memory-book/references/tool-contracts.md`。
4. 默认不调用 `getMechanismCatalog()`；首批素材开箱只做创作初读，除非用户明确要求马上生成页面。

## 任务路由

- 上传后录入、标题、标签、metadata、suggestedUses 或显示风险：读 `recipes/asset-intake.md`。
- 有素材但还没有页面，用户问“看看/能做什么/整理一下”：读 `recipes/first-upload-reading.md`。
- 已有页面后继续上传素材、补一句话、想把新材料放进去：读 `recipes/incremental-material-update.md`。

## 行为边界

- 不直接改 `project.json.pages`，也不默认生成 `Page[]`。
- 写素材字段只用 `applyAssetMetadata()`；写取舍和待确认问题用 `applyProjectNotes()`。
- 如果用户要求把素材立刻应用到已有页面，读取 `../nepal-memory-page-editor/SKILL.md` 并切换到页面编辑流程。
- 如果新素材改变整本节奏、需要插页或重排，读取 `../nepal-memory-arrangement/SKILL.md` 并切换到整本编排流程。
- 如果素材标题、description 或未确认事实会影响送出，读取 `../nepal-memory-share/SKILL.md` 做分享风险判断。
- 对用户说人话：哪些素材值得成为重点、哪些适合补强、哪些还需要确认。不要展示后台 schema 或工具报告。

## 互调 handoff

切换到其他 skill 前，保留并传递：新增或相关 `assetId`、素材进入判断（replace/support/insert/reframe/hold）、可用事实、不能推断的内容、推荐用途和显示风险。不要让下一个 skill 重新把素材当未读材料处理。

## 常用参考

- 编辑判断：`../nepal-memory-book/references/gift-book-editorial.md`。
- 情绪质量：`../nepal-memory-book/references/emotional-quality-bar.md`。
- 用户可见语言：`../nepal-memory-book/references/user-facing-language.md`。
