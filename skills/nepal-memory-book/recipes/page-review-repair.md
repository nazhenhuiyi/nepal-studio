# Page Review And Repair Recipe

用于修复页面草稿。修复对象不只有 validation，也包括文案干、机关不匹配、节奏太吵、默认态弱、素材 description 外露、遮挡、空白和用户反馈。

## 先分类

1. **Production blocker**：缺素材、未知 template、缺 required slot、schema 无效、无法预览。
2. **Truth blocker**：未确认私人事实、GPS/视觉推断被写成真实故事、AI 代写信件正文。
3. **Visible text blocker**：素材 description 外露、识别报告式正文、重复/截断/遮挡。
4. **Editorial problem**：机关太多、静态停顿缺失、文案干、主题词过载、结尾太吵、素材使用散。

Production 和 Truth 先修；Visible text 是 hard gate；Editorial problem 即使 validation 通过也要修。

## 流程

1. 调用 `getProjectSnapshot({ includeNotes: true })`；涉及素材标题/标签/description 时加 `includeAssetMetadata: true`。
2. 针对相关页面调用 `getMechanismCatalog({ templateIds })` 或完整 catalog。
3. 调用 `validateBookSemantic()` 和/或 `getPagesSemanticSnapshot({ pageIds, includeFieldAudit: true })`。
4. 形成 Repair Diagnosis：
   - whatFailed:
   - whyItHappened:
   - repairStrategy:
   - whatToPreserve:
   - userConfirmationNeeded:
5. 选择修复方式：
   - notes 说明、取舍或待确认问题：`applyProjectNotes()`。
   - asset 标题/标签/用途：`applyAssetMetadata()`。
   - 页面文案、slot、素材绑定、静态/机关选择：生成完整 `Page[]`，走 `validateBookSemantic({ draftPages })`、`getPagesSemanticSnapshot({ draftPages })`、`applyPageDraft()`。
6. 写入后跑 `getPagesSemanticSnapshot({ pageIds })` 和 `renderPagesForReview({ pageIds })`。
7. 如果是交互页、模板变更、render warning 或用户要求，做真实 Electron 交互或明确说明未完成。

## Editorial Repair

修“干巴巴”时，不要只换词。优先改结构：

- 如果每页都在动，插入或改出一个安静页。
- 如果主题词太多，保留全书隐喻，删掉页内重复口号。
- 如果素材丰富感弱，先找安全的 per-asset caption 机制；找不到就保留单图并写明取舍。
- 如果文案像说明书，把它压成动作、物件、时间或一句可确认短句。
- 如果结尾太复杂，改成静态、拍立得或短句收束。

## Description 外露修法

- 不要改写 asset.description 来掩盖问题；先改页面 content slot 或模板。
- 多素材页需要逐张短句时，优先选择支持 per-asset/fold caption 的模板。
- `pocket.cardNote` 是共享文字，不适合逐张不同短句。
- 如果模板 revealed state 会 fallback 到 description，换模板或补对应 revealed 文案槽。

## 最终回复

默认只说用户需要知道的创作结果：

- 修好了哪些页面或哪种感觉。
- 保留了哪些创作取舍。
- 哪些句子或私人事实仍需用户确认。
- 哪几页建议用户实际翻看。

不要默认暴露 validation、snapshot、render、Electron、fallback、文件路径或工具函数名；用户要求调试细节时才说明。
