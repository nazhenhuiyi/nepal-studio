# Asset Intake Recipe

用于上传素材后的录入、盘点、标题/标签/用途整理。

## 流程

1. 调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
2. 只处理已入库的 `assets/original/` 素材和对应 `assetId`；不要复制出重复素材。
3. 检查文件可见内容、EXIF capturedAt、GPS 坐标、相机信息和已有字段。
4. 准备 `assetUpdates`：
   - 标题要保守、可展示，避免“女性”“男性”“image”“照片1”。
   - GPS 坐标和 EXIF 时间可写成 `origin: "metadata"` 的 `dateHint` 或中性 tags。
   - 不做反向地理编码，不把坐标写成城市/景点。
   - 视觉推断使用 `origin: "ai"`、`confirmedByUser: false`。
   - `suggestedUses.value` 只能使用工具 schema / `project-json-contract.md` 列出的合法值；不确定时用空数组，不要自造 gallery、timeline、map、hero 等用途。
5. 准备 `assetIndexMarkdown`，记录可见内容、元数据事实、建议用途和待确认问题。
6. 调用 `applyAssetMetadata({ assetUpdates, assetIndexMarkdown })`。
7. 检查返回的 global warnings；如果出现机械标题，先自修一轮。

## 输出给用户

- 简短说明已整理哪些素材。
- 明确哪些是文件元数据事实，哪些仍需确认。
- 追问少量会影响后续页序或文案的问题。
