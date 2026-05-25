# 编排流程

## 收集

- 先调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })` 获取项目概要、notes、素材概要、页面概要、选中页和验证结果。
- 调用 `getMechanismCatalog()` 获取当前 app 支持的机关、slot 契约、皮肤和 settings。
- 从 `brief.md` 确认收件人、关系、场合、语气、创作者目标和边界。
- 从 `memories.md` 提取用户确认过的事实和仍未确认的线索。
- 从 `asset-index.md` 与 snapshot assets 掌握可用 asset ID、类型、标签、日期、人物和建议用途。
- 区分用户事实、视觉推断、AI 建议和待确认缺口。

## 判断就绪度

如果项目素材还不足，不要直接编排一本完成态的书。出现以下缺口时，优先追问聚焦问题：

- 这本书送给谁，以及为什么要做。
- 至少若干条用户确认过的记忆片段。
- 可用素材，或明确允许制作纯文字页面。
- 清晰的语气方向和事实边界。

## 规划

写入页面前，先形成或更新 `notes/arrangement.md`，并通过 `applyProjectNotes()` 或 `applyPageDraft({ arrangementMarkdown })` 保存。内容包括：

- 预期页序。
- 每一页在情绪弧线中的作用。
- 所选机关，以及为什么适合。
- 已绑定的 asset ID 和缺失的 asset ID。
- 仍需用户审阅的未确认事实或 AI 文案。

页面角色要有变化：开场、主照片、隐藏揭示、集合、序列、安静停顿和结尾。除非有意营造重复感，否则避免相邻页面使用同一种揭示节奏。

## 写入

只有当用户要求创建或更新草稿，或已经接受规划时，才写入页面草稿。

写入页面时：

- 生成完整 `Page[]` 后先调用 `validateBookSemantic({ draftPages })`，再用 `applyPageDraft({ pages, arrangementMarkdown })` 写入；不要直接手改 `project.json.pages`。
- 如果 app tools 不可用，不要写入页面草稿或固定 notes；在回复中说明阻断和待保存内容，并请用户稍后重试或重新打开 Nepal Studio。
- 保留无关的现有项目字段和素材。
- 使用稳定的 page ID。
- `order` 从 0 开始，并保持连续。
- 填写 `title`、`chapter`、`story`、`mechanism`、`createdAt` 和 `updatedAt`。
- 不要写入 `status`；Nepal Studio 会从校验结果推导状态。
- 必填机关文本和内容素材写入 `mechanism.content`。
- 外观和装饰覆盖只写入 `mechanism.skin.overrides`。
- 区分内容素材和视觉素材：照片、票据、聊天记录、用户故事证据放在内容槽；纸页背景、口袋、相框、盒子、丝带、封蜡等放在外观/装饰槽。
- 遵守每个模板槽位接受的素材类型和素材组数量边界。
- 如果措辞基于特定素材或 notes，在字段中使用 `sourceIds`。

## 检查

写入后：

- 调用 `validateBookSemantic()`，确认每个 `assetId` 都存在、`mechanism.templateId` 受支持、必填内容槽非空、asset group 满足 `minItems` 和 `maxItems`、内容槽没有 builtin asset ref。
- 检查 `semanticWarnings` 和 `globalWarnings`，优先修掉机械标题、空风琴折页、口袋页共享文案重复和可见文本重复。
- 调用 `renderPagesForReview()`，查看真实 Electron 预览的 PNG 路径、尺寸、warning 和 visibleText；重点页再用 `getSelectedPageVisibleText()` 复核。
- 确认 `provenanceRequirement: "user"` 的槽位使用用户来源或用户确认过的字段。
- 未确认的 AI 私人文案保持 `confirmedByUser: false`。
- 如果真实预览显示空白、文字遮挡、素材未加载或可见文字生硬重复，先自修一轮再回复用户。
- 在 `notes/arrangement.md` 中总结缺口和下一步要问用户的问题，并通过 app tools 保存。
