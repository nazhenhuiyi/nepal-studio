# Project JSON 契约

`project.json` 是可渲染状态。创作推理应保留在 `notes/*.md` 中。页面草稿写入必须通过 `nepal_app_tools.applyPageDraft()` 完成；本契约说明的是数据结构。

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
- 从文件或系统元数据直接抽取的事实：`origin: "metadata"`。例如 EXIF 拍摄时间、GPS 坐标和相机信息。它们是素材事实，但不等于用户确认过的私人叙事、关系、情绪意义或行程故事。
- AI 生成的装饰性标签如果不属于私人事实，可以使用 `origin: "ai"`；但只要暗示个人经历，仍需要确认。

## Asset

`assets` 是当前项目可被页面引用的素材清单。用户上传、粘贴或提供的原始素材应先登记成 project asset，再被页面的 `mechanism.content` 引用。

每个素材对象包含：

- `id`：稳定、唯一、可读的字符串，例如 `asset_nijojo_castle_tickets`。
- `type`：`photo | chat | ticket | text | place | voice-note | decoration | other`。
- `origin`：素材来源；用户上传或用户原文使用 `user`，AI 生成的装饰或文字素材使用 `ai`。
- `title`：Field。AI 依据图片写的标题应为 `origin: "ai"`、`confirmedByUser: false`。
- `description`：可选 Field。只写素材可见内容或已确认事实；视觉推断保持未确认。
- `file`：图片、音频等文件素材使用。`path` 写当前项目内的相对路径，通常位于 `assets/original/`。`mimeType` 必填，`width`、`height`、`sizeBytes` 尽量填写。`exif` 可记录从文件抽取的拍摄时间、GPS 坐标和相机信息；这些是文件元数据事实，但不能直接当作用户确认过的私人叙事。
- `text`：文字素材或聊天摘录使用。用户原文可为 `origin: "user"`、`confirmedByUser: true`；OCR 或 AI 整理文案保持未确认。
- `dateHint`：可选 Field，只记录用户提供、素材明确显示或元数据抽取的日期线索。EXIF 拍摄时间可写为 `origin: "metadata"`。
- `people`：Field string array。不要凭照片识别人名或关系；未知时用空数组并保持 AI 未确认。
- `tags`：Field string array。可包含中性主题标签；涉及私人经历的标签保持未确认。
- `suggestedUses`：Field string array，素材建议用途，不等同于 `mechanism.templateId`。值只能来自支持的素材用途枚举：`cover`、`flip`、`envelope`、`pocket`、`accordion`、`pull-tab`、`fortune-draw`、`polaroid`、`retro-gachapon`、`scratch-card`、`lucky-wheel`、`like-button`、`calendar-tear`、`love-letter-mailbox`、`wish-bottle`、`open-window`、`light-reveal`、`film-projector`、`piano`、`emotion-static`、`stop-motion-fireworks`、`ending`、`decoration`。页面机关必须来自 `getMechanismCatalog()`；例如 `ending` 和 `decoration` 只是素材用途，不是合法页面机关。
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
  "people": {
    "value": [],
    "origin": "ai",
    "confirmedByUser": false
  },
  "tags": {
    "value": ["票券", "城堡票据", "待确认地点", "待确认日期"],
    "origin": "ai",
    "confirmedByUser": false,
    "sourceIds": ["asset_nijojo_castle_tickets"]
  },
  "suggestedUses": {
    "value": ["envelope", "calendar-tear", "film-projector"],
    "origin": "ai",
    "confirmedByUser": false,
    "sourceIds": ["asset_nijojo_castle_tickets"]
  },
  "createdAt": "2026-05-23T22:43:50+08:00",
  "updatedAt": "2026-05-23T22:43:50+08:00"
}
```

维护时以 `src/shared/types/asset.ts` 和 `src/shared/schemas/project-document.schema.json` 为机器真相；本契约是给 Codex 使用的写入说明。修改字段、枚举或必填项时，三处需要一起更新。

## 素材入库协议

当用户上传一批素材并要求“处理、入库、整理、盘点”时：

1. 先调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`，并阅读本契约与真实性边界。
2. 如果附件上下文包含 `assetId` 且 `source` 位于 `assets/original/`，说明系统已经自动入库；直接使用该 asset，不要再次复制文件或新建重复 asset。
3. 保留已有 assets，不要覆盖或重排无关素材。
4. 只把图片可见内容、文件元数据、用户明确提供的信息写入 asset；EXIF GPS/拍摄时间/相机信息可作为 `origin: "metadata"` 的素材事实。不要联网反向地理编码，也不要把坐标自动转换成城市或景点名。人物身份、关系、情绪意义和行程故事如未确认，应标成 `origin: "ai"`、`confirmedByUser: false` 或写进待确认问题。
5. 通过 `applyAssetMetadata({ assetUpdates, assetIndexMarkdown })` 同步更新资产字段和 `notes/asset-index.md`，用人类可读方式记录可见内容、建议标签、可考虑机关和待确认问题。
6. 入库完成后追问少量聚焦问题，优先问能影响编排的事实：这批素材属于什么事件、谁必须出现、哪几张最重要、是否有日期地点、有没有想藏起来的话。
7. 除非用户明确要求编排或生成页面，不要因为素材已入库就写 `project.json.pages`。
8. 如果需要更新 `project.json.assets` 或同步 `notes/asset-index.md`，调用 `nepal_app_tools.applyAssetMetadata()`，不要直接手改资产数组。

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

最小合法 Page 草稿模板见 `../../nepal-memory-arrangement/recipes/page-arrangement.md`。生成页面前先按该模板填齐必填字段，再调用 `validateBookSemantic({ draftPages })`。

## 页面写入入口

- 不要直接手改 `project.json.pages`。先生成完整 `Page[]`，调用 `validateBookSemantic({ draftPages })`，再调用 `applyPageDraft({ pages, arrangementMarkdown? })`。
- `applyPageDraft()` 只替换 pages，并可选更新固定的 `notes/arrangement.md`；它不会提供任意路径写入能力。
- `applyPageDraft()` 会在写入前执行 schema、asset 引用、template 和 slot 校验。未知 template、缺失 asset、错误 project id 或结构错误应修正后重试。
- 写入后调用 `renderPagesForReview()`，用真实 Electron 预览检查图片、尺寸、返回的可见文字和 warning；仅在需要检查当前选中页或用户明确要求时，再补用 `getSelectedPageVisibleText()`。
- 如果 app tools 不可用，不要写入页面草稿；更新 notes 并说明阻断即可。

## 素材绑定

- 如果页面使用用户素材，通过 `mechanism.content` 或 `mechanism.skin.overrides` 绑定 project asset ref。
- `mechanism.content` 中的素材引用必须使用 `source: "project"`，因为 content 表示用户可见的故事材料。
- Builtin ref 只保留给模板默认外观和可选的 `mechanism.skin.overrides`，永远不要用于内容槽。
- 不要写入 `page.assetIds`、`mechanism.slots` 或 `mechanism.skinId`。
- 页面中不要直接引用文件路径。必须引用 `project.json.assets` 里的 asset ID。
- 如果页面需要的素材不存在，把缺失素材记录到 `notes/arrangement.md`，并询问用户。

## 保留原则

编辑时：

- 除非用户明确要求删除或重写，否则保留现有素材。
- 保留无关页面和字段。
- 不要触碰 `runs/`。
- JSON 保持两空格缩进、漂亮打印，并以换行结尾。
