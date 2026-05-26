# Asset Intake Recipe

用于上传素材后的录入、盘点、标题/标签/用途整理。素材录入要服务礼物书编排，不只是把图片识别成字段。

## 流程

1. 读取项目状态、notes 和素材 metadata。
2. 只处理已入库的 `assets/original/` 素材和对应 `assetId`；不要复制出重复素材。
3. 检查文件可见内容、EXIF capturedAt、GPS 坐标、相机信息和已有字段。
4. 准备 `assetUpdates`：
   - 标题要保守、可展示，避免“女性”“男性”“image”“照片1”。
   - EXIF capturedAt、GPS 坐标和相机信息默认可信；没有冲突时直接写成 `origin: "metadata"`、`confirmedByUser: true` 的事实，不要降级成待确认。
   - EXIF 时间优先写入 `dateHint`，也可以作为素材索引里的时间线线索。
   - GPS 坐标可作为地点锚点和路线线索；如果没有可靠地名字段，就保留坐标或中性位置线索，不要凭空写成城市/景点。
   - 视觉推断使用 `origin: "ai"`、`confirmedByUser: false`。
   - `suggestedUses.value` 只能使用 app tool schema 支持的合法值；不确定时用空数组，不要自造 gallery、timeline、map、hero 等用途。
5. 准备 `assetIndexMarkdown`，记录可见内容、元数据事实、建议用途和待确认问题。
   - 额外记录 `giftBookUse`：这张素材可能适合定调、锚点、停顿、收纳、转折、结尾，还是暂时不用。
   - 记录 `privateGiftRole`：这张素材如果进礼物书，它是在帮用户偏心地看见谁/什么。
   - 记录 `senderBias`：制作者可能为什么舍不得删这张；不确定就写待确认。
   - 记录 `readerReaction`：收礼人第一眼可能会笑、停顿、害羞、回想，还是可能无感；不要写成事实。
   - 记录 `careNote`：这张素材在礼物里需要轻一点、好笑一点、克制一点、煽情一点，还是先别写太多。
   - 记录 `sentimentalWeight`：这张素材能不能承受更重的情绪；如果能，情绪证据是什么。
   - 记录 `displayRisk`：标题或 description 是否可能在机关里显得像识别报告。
   - 记录 `emotionalTexture`：轻松、安静、热闹、郑重、日常、余味等中性观察，避免写成用户情绪事实。
6. 按 `nepal-memory-production-tools` 写入素材 metadata 和素材索引。
7. 检查返回的 global warnings；如果出现机械标题，先自修一轮。

## 输出给用户

- 简短说明已整理哪些素材。
- 明确哪些是文件元数据事实，哪些 AI 推断、视觉解释或私人含义仍需确认。不要要求用户确认可信 metadata。
- 追问少量会影响后续页序、礼物语气或文案的问题。
- 如果这是首批素材且项目还没有页面，不要停在“已整理素材”；继续按 `first-upload-reading.md` 做一次编辑初读，告诉用户这些素材可能变成什么样的礼物书。
