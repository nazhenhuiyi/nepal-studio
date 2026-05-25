# App Tools 工作流

页面编排、页面修复、素材整理、notes 更新、语义校验和真实预览检查都走 `nepal_app_tools`。Codex 负责创作判断；Nepal Studio app 负责读取、渲染、校验、保存和状态流转。

## 工具职责

- `getProjectSnapshot({ projectId?, pageId?, includeNotes?, includeAssetMetadata?, assetIds? })`：读取当前项目概要、素材概要、页面概要、选中页和验证结果。开始编排、修页面或解释状态前优先调用；记忆书任务通常传 `includeNotes: true`，素材整理任务再传 `includeAssetMetadata: true`。
- `getMechanismCatalog({ templateIds? })`：读取当前支持机关、页面角色、slot 契约、皮肤和 settings。页面规划、机关选择和 slot 修复前使用。
- `applyProjectNotes({ projectId?, notes })`：安全更新固定 notes：`brief.md`、`memories.md`、`asset-index.md`、`arrangement.md`、`plan.md`。不接受未知路径、空内容或重复路径。
- `applyAssetMetadata({ projectId?, assetUpdates, assetIndexMarkdown? })`：由 app 更新资产标题、描述、日期线索、人物、标签和建议用途，可选同步 `notes/asset-index.md`。写入前会做 schema 和项目校验。
- `validateBookSemantic({ projectId?, draftPages? })`：复用 app 的 schema、project 和 semantic validation。传 `draftPages` 时只验证草稿，不落盘。
- `applyPageDraft({ projectId?, pages, arrangementMarkdown? })`：由 app 替换 `project.json.pages`，可选同步 `notes/arrangement.md`。写入前会做 schema、asset 引用、template 和 slot 校验。
- `renderPagesForReview({ projectId?, pageIds? })`：用真实 Electron renderer 渲染页面预览，返回 PNG 路径、尺寸、可见文字和 warning。
- `getSelectedPageVisibleText({ projectId?, pageId? })`：读取当前或指定页面真实渲染后的可见文字。

## 页面编排流程

1. `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })` 获取 pages、assets、notes、validation 和选中页。
2. `getMechanismCatalog()` 获取机制和 slot 契约。
3. 形成情绪弧线和 `notes/arrangement.md` 草案；需要单独沉淀方案时用 `applyProjectNotes()`。
4. 生成完整 `Page[]` 草稿，保留无关项目字段和素材；不要写 `status`、旧字段或直接文件路径。
5. 调用 `validateBookSemantic({ draftPages })`，先修正 schema、缺素材、缺槽位、机械标题、重复文本、空风琴和口袋页共享文案问题。
6. 用户已要求写入或已接受方案时，调用 `applyPageDraft({ pages, arrangementMarkdown })`。
7. 调用 `renderPagesForReview({ pageIds })`；检查 PNG 路径、尺寸、warning 和 visibleText。
8. 对当前页或重点页调用 `getSelectedPageVisibleText()`，确认真实可见文字不是空白、重复、占位或机械描述。
9. 如果发现问题，改草稿并重新走 `validateBookSemantic()`、`applyPageDraft()`、`renderPagesForReview()`；至少自修一轮再回复。

## Notes 与阻断

- 固定 notes 用 `applyProjectNotes()` 更新；`notes/asset-index.md` 可随 `applyAssetMetadata()` 更新，`notes/arrangement.md` 可随 `applyPageDraft()` 更新。
- 修改 `project.json.assets` 时必须使用 `applyAssetMetadata()`；不要直接手改资产数组。
- 如果 app tools 不可用，不要写入或修改 `project.json` 或固定 notes；在回复中说明阻断和待保存内容，请用户稍后重试或重新打开 Nepal Studio。
- 不要直接写 `runs/`。review PNG 由 `renderPagesForReview()` 写入 `runs/reviews/<turnId>/`。

## 常见自修信号

- `page.title.generic` 或 `asset.<id>.title.generic`：页面或素材标题像“女性 / 男性 / image / 照片1”，需要换成可展示的具体标题。
- `slot.accordionItems.emptyFolds`：风琴页素材或短句不足，补足素材、短句或换机关。
- `slot.cardNote.repeatedAcrossPocketItems`：`pocket.cardNote` 会在多张卡片上重复；需要逐张不同文字时改用 `accordion` 等机关。
- `text.duplicate:*`：页面标题、槽位文案或可见文字重复，改成分工明确的短句。
