# Asset Intake Recipe

用于上传素材后的录入、盘点、标题/标签/用途整理。素材录入要服务礼物书编排，不只是把图片识别成字段。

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
   - 额外记录 `giftBookUse`：这张素材可能适合定调、锚点、停顿、收纳、转折、结尾，还是暂时不用。
   - 记录 `displayRisk`：标题或 description 是否可能在机关里显得像识别报告。
   - 记录 `emotionalTexture`：轻松、安静、热闹、郑重、日常、余味等中性观察，避免写成用户情绪事实。
6. 调用 `applyAssetMetadata({ assetUpdates, assetIndexMarkdown })`。
7. 检查返回的 global warnings；如果出现机械标题，先自修一轮。

## 输出给用户

- 简短说明已整理哪些素材。
- 明确哪些是文件元数据事实，哪些仍需确认。
- 追问少量会影响后续页序、礼物语气或文案的问题。
- 如果这是首批素材且项目还没有页面，不要停在“已整理素材”；继续按 `first-upload-reading.md` 做一次编辑初读，告诉用户这些素材可能变成什么样的礼物书。
