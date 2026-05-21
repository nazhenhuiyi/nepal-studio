# 机关页素材替换与换装问题记录

## 问题

旧的机关页数据层把“页面素材列表”“机关内容槽位”和“换装状态”混在一起。AI 或编辑器想替换一张照片时，需要猜这个素材应该写到页面层还是机关层；想更换背景、口袋、盒盖、边框时，又容易误伤真实内容。

这会带来几个结果：

- 内容和外观没有明确边界，换装可能覆盖用户照片、票根或聊天截图。
- 渲染和编辑如果依赖不同来源，会出现数据和预览不一致。
- AI 无法只读模板定义就判断应该修改哪个字段。

## 新数据原则

机关页只保留四类清晰数据：

- 页面叙事：`title`、`chapter`、`story` 和可选创作说明。
- 机关内容：`mechanism.content`，只放真实内容槽位，如照片、票根、素材组、用户可见文字。
- 皮肤选择：`mechanism.skin.id`，选择模板声明的皮肤。
- 外观覆盖：`mechanism.skin.overrides`，只放背景、口袋、盒盖、框、贴纸等 skin 或 decoration 槽位。

页面不再持久化素材列表。页面引用的素材由 `mechanism.content`、`mechanism.skin.overrides` 和字段 `sourceIds` 派生。

## 持久化素材引用

素材槽位保存的是使用关系，而不是裸 ID：

```json
{
  "type": "asset",
  "asset": {
    "ref": { "source": "project", "assetId": "asset_photo_1" }
  }
}
```

素材组保存为有序数组：

```json
{
  "type": "assetGroup",
  "assets": [
    { "ref": { "source": "project", "assetId": "asset_photo_1" } },
    { "ref": { "source": "project", "assetId": "asset_ticket_1" } }
  ]
}
```

引用来源只有两种：

- `project`：当前项目素材。
- `builtin`：模板内置皮肤资源。

全局素材库不是持久来源。选择全局素材库条目时，必须先加入当前项目，再以 `project` 引用绑定。

## 模板定义

每个机关模板必须定义：

- `contentSlots`：用户内容槽位。
- `skinSlots`：背景、口袋、盒盖等主要外观槽位。
- `decorationSlots`：边框、贴纸、完成章等装饰槽位。
- `skins`：至少包含 `default`，内置皮肤资源使用 builtin 引用。
- `aiDescription` 和 `aiEditingGuide`：让 AI 明确知道适用场景、内容规则、换装规则和常见修改落点。

## 编辑落点

- 换照片：改 `mechanism.content.<slotId>`。
- 调整素材组顺序：重排 `mechanism.content.<slotId>.assets`。
- 换背景或视觉零件：改 `mechanism.skin.overrides.<slotId>`。
- 恢复默认外观：清空 `mechanism.skin.overrides`。
- 切换内置皮肤：改 `mechanism.skin.id`，保留 `mechanism.content`。

换装永远不覆盖内容槽位。
