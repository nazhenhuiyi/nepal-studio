# Page Review And Repair Recipe

用于修 validation、修页面、检查真实预览、解决遮挡/空白/重复/机械文字。

## 流程

1. 调用 `getProjectSnapshot({ includeNotes: true })`，如果修素材标题再加 `includeAssetMetadata: true`。
2. 调用 `getMechanismCatalog({ templateIds })` 查看相关页面机制的 slot 契约。
3. 调用 `validateBookSemantic()` 获取当前 validation。
4. 针对问题选择修复方式：
   - 资产标题、标签、用途问题：`applyAssetMetadata()`。
   - notes 说明或待确认问题：`applyProjectNotes()`。
   - 页面结构、slot、素材绑定或文案：生成完整 `Page[]` 后走 `validateBookSemantic({ draftPages })` 和 `applyPageDraft()`。
5. 调用 `renderPagesForReview({ pageIds })` 复核真实 Electron 预览，并优先使用返回的 `visibleText` 检查可见文字。
6. 只有需要检查当前选中页或用户明确要求时，再用 `getSelectedPageVisibleText({ pageId })` 补查重点页。
7. 如果仍有空白、重复、遮挡、机械标题或 slot 缺失，至少自修一轮。

## 优先级

1. 会导致无法预览的问题：缺 asset、未知 template、缺 required slot。
2. 会误导用户的问题：未经确认的私人事实、GPS 被写成地点叙事。
3. 会伤害观感的问题：空白、遮挡、重复可见文字、机械标题。
4. 情绪质量问题：页面角色不清、机关和内容不匹配、连续节奏太重复。
