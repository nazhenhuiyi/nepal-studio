# Project JSON 契约

`project.json` 是可渲染状态。创作推理应保留在 `notes/*.md` 中。

## Field

文本和结构化的用户可见值使用以下结构：

```json
{
  "value": "string or array",
  "origin": "user | ai",
  "confirmedByUser": true,
  "sourceIds": ["optional-source-id"]
}
```

规则：

- 用户提供或明确确认过的内容：`origin: "user"`，`confirmedByUser: true`。
- 尚未获批的 AI 文案：`origin: "ai"`，`confirmedByUser: false`。
- AI 生成的装饰性标签如果不属于私人事实，可以使用 `origin: "ai"`；但只要暗示个人经历，仍需要确认。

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
