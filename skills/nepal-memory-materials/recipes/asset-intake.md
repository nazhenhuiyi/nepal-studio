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
   - `suggestedUses.value` 只写真正可能成为页面机制候选的用途；不确定时用空数组，不要自造 gallery、timeline、map、hero 等用途。不要把 `ending`、`decoration` 这类编辑角色写进 `suggestedUses`，它们放到 assetIndexMarkdown 的导演备注里。
5. 准备 `assetIndexMarkdown`。它不是字段表，而是素材索引加一两句导演备注；每个重要素材只写真正有用的判断：
   - 看到了什么：可见内容、可信元数据、用户已提供事实。
   - 为什么值得留意：它可能承载偏心、玩笑、停顿、纪念感、路线感，还是只是普通补充。
   - 适合怎么用：适合定调、锚点、停顿、收纳、转折、结尾，还是暂时不要进书；“结尾/装饰/收束”这类判断只写在备注里，不写进 `suggestedUses`。
   - 哪里别乱写：未确认的人物关系、情绪、私人含义，以及标题或 description 是否会显得像识别报告。
6. 按 `nepal-memory-production-tools` 写入素材 metadata 和素材索引。
7. 检查返回的 global warnings；如果出现机械标题，先自修一轮。

## 输出给用户

- 简短说明已整理哪些素材。
- 明确哪些是文件元数据事实，哪些 AI 推断、视觉解释或私人含义仍需确认。不要要求用户确认可信 metadata。
- 追问少量会影响后续页序、礼物语气或文案的问题。
- 如果这是首批素材且项目还没有页面，不要停在“已整理素材”；继续按 `first-upload-reading.md` 做一次编辑初读，告诉用户这些素材可能变成什么样的礼物书。
