# Project JSON 契约

`project.json` 是可渲染状态。本契约只说明字段结构和素材绑定规则；写入顺序、校验、预览和工具调用交给 `nepal-memory-production-tools`。

## Field

文本和结构化的用户可见值使用以下结构：

```json
{
  "value": "string or array",
  "origin": "user | ai | metadata",
  "confirmedByUser": true,
  "sourceIds": ["optional-source-id"]
}
```

规则：

- 用户提供或明确确认过的内容：`origin: "user"`，`confirmedByUser: true`。
- 尚未获批的 AI 文案：`origin: "ai"`，`confirmedByUser: false`。
- 从文件或系统元数据直接抽取的事实：`origin: "metadata"`，`confirmedByUser: true`。例如 EXIF 拍摄时间、GPS 坐标和相机信息。这里的 `confirmedByUser: true` 表示它不需要进入用户确认队列，不表示用户亲口讲过；它们仍然不等于用户确认过的私人叙事、关系、情绪意义或行程故事。
- AI 生成的装饰性标签如果不属于私人事实，可以使用 `origin: "ai"`；但只要暗示个人经历，仍需要确认。

## Asset

`assets` 是当前项目可被页面引用的素材清单。用户上传、粘贴或提供的原始素材应先登记成 project asset，再被页面的 `mechanism.content` 引用。

每个素材对象包含：

- `id`：稳定、唯一、可读的字符串，例如 `asset_nijojo_castle_tickets`。
- `type`：`photo | chat | ticket | text | place | voice-note | decoration | other`。
- `origin`：素材来源；用户上传或用户原文使用 `user`，AI 生成的装饰或文字素材使用 `ai`。
- `title`：Field。AI 依据图片写的标题应为 `origin: "ai"`、`confirmedByUser: false`。
- `description`：可选 Field。只写素材可见内容或已确认事实；视觉推断保持未确认。
- `file`：图片、音频等文件素材使用。`path` 写当前项目内的相对路径，通常位于 `assets/original/`。`mimeType` 必填，`width`、`height`、`sizeBytes` 尽量填写。`exif` 可记录从文件抽取的拍摄时间、GPS 坐标和相机信息；这些是默认可信的文件元数据事实，但不能直接当作用户确认过的私人叙事。
- `text`：文字素材或聊天摘录使用。用户原文可为 `origin: "user"`、`confirmedByUser: true`；OCR 或 AI 整理文案保持未确认。
- `dateHint`：可选 Field，只记录用户提供、素材明确显示或元数据抽取的日期线索。EXIF 拍摄时间写为 `origin: "metadata"`、`confirmedByUser: true`，并作为可信时间线线索使用。
- `people`：Field string array。不要凭照片识别人名或关系；未知时用空数组并保持 AI 未确认。
- `tags`：Field string array。可包含中性主题标签；涉及私人经历的标签保持未确认。
- `suggestedUses`：Field string array，素材建议用途，不等同于 `mechanism.templateId`。具体合法值以当前 app schema 为准；页面机关必须来自当前机制目录。素材录入阶段不要用它承载“结尾/装饰/收束”这类编辑角色，这些判断写到 asset-index.md 或 arrangement.md。
- `capabilities`：可选，描述素材可作为哪类视觉道具使用，例如 `original-photo`、`paper-doll`、`photo-card`、`background-scene`。
- `derivation`：可选，仅用于 AI 派生素材，记录 `sourceAssetIds`、`recipeId`、生成模型/工具、prompt、输出能力和创建时间。派生素材不替代原始素材作为事实来源。
- `createdAt`、`updatedAt`：ISO 时间戳。

最小图片素材示例：

```json
{
  "id": "asset_nijojo_castle_tickets",
  "type": "photo",
  "origin": "user",
  "title": {
    "value": "二条城门票留影",
    "origin": "ai",
    "confirmedByUser": false
  },
  "description": {
    "value": "照片前景是两张写有“元離宮 二条城 / NIJO-JO CASTLE”的票券，背景为虚化的建筑与广场。",
    "origin": "ai",
    "confirmedByUser": false,
    "sourceIds": ["asset_nijojo_castle_tickets"]
  },
  "file": {
    "path": "assets/original/upload-20260523224350-a1b2c3d4/04-nijojo-castle-tickets.jpg",
    "mimeType": "image/jpeg",
    "width": 1279,
    "height": 1706,
    "sizeBytes": 128668,
    "exif": {
      "capturedAt": "2025-04-03T15:42:10+09:00",
      "gps": {
        "latitude": 35.01424,
        "longitude": 135.74827
      },
      "cameraMake": "Apple",
      "cameraModel": "iPhone"
    }
  },
  "dateHint": {
    "value": "2025-04-03T15:42:10+09:00",
    "origin": "metadata",
    "confirmedByUser": true,
    "sourceIds": ["asset_nijojo_castle_tickets"]
  },
  "people": {
    "value": [],
    "origin": "ai",
    "confirmedByUser": false
  },
  "tags": {
    "value": ["票券", "城堡票据"],
    "origin": "ai",
    "confirmedByUser": false,
    "sourceIds": ["asset_nijojo_castle_tickets"]
  },
  "suggestedUses": {
    "value": ["love-letter-mailbox", "calendar-tear", "film-projector"],
    "origin": "ai",
    "confirmedByUser": false,
    "sourceIds": ["asset_nijojo_castle_tickets"]
  },
  "createdAt": "2026-05-23T22:43:50+08:00",
  "updatedAt": "2026-05-23T22:43:50+08:00"
}
```

机器真相是 `src/shared/types/asset.ts` 和 `src/shared/schemas/project-document.schema.json`；如果本契约和 schema/app tool 冲突，以 schema/app tool 为准。

## 槽位值

文本槽：

```json
{ "type": "text", "field": { "value": "text", "origin": "ai", "confirmedByUser": false } }
```

单素材槽：

```json
{
  "type": "asset",
  "asset": {
    "ref": { "source": "project", "assetId": "asset_id_from_project_assets" }
  }
}
```

素材组槽：

```json
{
  "type": "assetGroup",
  "assets": [
    { "ref": { "source": "project", "assetId": "asset_id_1" } },
    { "ref": { "source": "project", "assetId": "asset_id_2" } }
  ]
}
```

## Page

每一页都应包含：

- `id`：稳定字符串。
- `order`：从 0 开始的页序。
- `title`、`chapter`、`story`：字段。
- `mechanism.id`：稳定的机关实例 ID。
- `mechanism.templateId`：受支持的模板 ID。
- `mechanism.settings`：仅当该机关支持设置时填写。
- `mechanism.content`：按 slot ID 写入的 text、asset 和 assetGroup 内容槽。
- `mechanism.skin`：`{ "id": "default", "overrides": { ... } }`；`overrides` 为空时可省略。
- `visualNote` 和 `creatorNote`：可选字段。
- `createdAt` 和 `updatedAt`：ISO 时间戳。

不要写入 `status`；Nepal Studio 会从校验结果推导页面状态。

最小合法 Page 草稿模板由 `nepal-memory-arrangement` 生成。生产、校验和写入流程交给 `nepal-memory-production-tools`。

## 素材绑定

- 如果页面使用用户素材，通过 `mechanism.content` 或 `mechanism.skin.overrides` 绑定 project asset ref。
- `mechanism.content` 中的素材引用必须使用 `source: "project"`，因为 content 表示用户可见的故事材料。
- Builtin ref 只保留给模板默认外观和可选的 `mechanism.skin.overrides`，永远不要用于内容槽。
- 不要写入 `page.assetIds`、`mechanism.slots` 或 `mechanism.skinId`。
- 页面中不要直接引用文件路径。必须引用 `project.json.assets` 里的 asset ID。
- 如果页面需要的素材不存在，不要伪造 assetId；回到素材流程或向用户确认。
