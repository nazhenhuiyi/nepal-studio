# Page Arrangement Recipe

用于规划页序、选择机关、生成或更新页面草稿。

## 流程

1. 调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
2. 调用 `getMechanismCatalog()` 获取当前支持机关和 slot 契约。
3. 阅读 `references/emotional-quality-bar.md`、`references/truth-boundaries.md` 和必要的 `references/project-json-contract.md`。
4. 先形成情绪弧线：开场、证据、停顿、推进、揭示、收纳、结尾。
5. 为每页选择机制，并说明它的页面角色、互动承诺、素材绑定和缺口。
6. 需要先沉淀方案时，调用 `applyProjectNotes({ notes: [{ path: "arrangement.md", content }] })`。
7. 用户要求写入或已接受方案时，生成完整 `Page[]` 草稿。
8. 调用 `validateBookSemantic({ draftPages })`，修掉结构问题和 semantic warnings。
9. 调用 `applyPageDraft({ pages, arrangementMarkdown })`。
10. 调用 `renderPagesForReview({ pageIds })`，优先使用返回的 `visibleText` 做自检；只有需要检查当前选中页或用户明确要求时，再调用 `getSelectedPageVisibleText({ pageId })`。
11. 如果真实预览发现空白、遮挡、素材未加载、重复文案或机械标题，先自修一轮再回复。

## 页面生成规则

- 每页都需要 `mechanism.templateId`，只能使用 `getMechanismCatalog()` 返回的 templateId。
- `asset.suggestedUses` 是素材用途提示，不是机关 templateId；不要把 `suggestedUses` 值直接传给 `getMechanismCatalog({ templateIds })`，例如 `ending` 是素材用途，不是页面机关。
- 内容文字、照片、票根、聊天截图和用户故事证据写入 `mechanism.content`。
- 外观和装饰写入 `mechanism.skin.overrides`，不得覆盖内容槽。
- 内容素材引用使用 `{ source: "project", assetId }`，不要直接写文件路径。
- 缺少必填槽位或素材时记录缺口，不要编造事实。
- `provenanceRequirement: "user"` 的槽位只能使用用户提供或用户确认过的内容。

## 最小合法 Page 草稿模板

生成 `Page[]` 时，每一页都至少包含这些字段；再按 `getMechanismCatalog()` 返回的 required content slots 填充 `mechanism.content`。

```json
{
  "id": "page_short_slug",
  "order": 0,
  "title": {
    "value": "页面标题",
    "origin": "user",
    "confirmedByUser": true
  },
  "chapter": {
    "value": "章节或节奏名",
    "origin": "ai",
    "confirmedByUser": false
  },
  "story": {
    "value": "只写用户提供或确认过的事实；AI 补的组织性文字用 ai 且 confirmedByUser: false。",
    "origin": "user",
    "confirmedByUser": true
  },
  "mechanism": {
    "id": "mech_short_slug",
    "templateId": "cover",
    "content": {
      "coverImage": {
        "type": "asset",
        "asset": {
          "ref": {
            "source": "project",
            "assetId": "asset_id_from_snapshot"
          }
        }
      },
      "bookTitle": {
        "type": "text",
        "field": {
          "value": "页面主文字",
          "origin": "user",
          "confirmedByUser": true
        }
      }
    },
    "skin": {
      "id": "default"
    }
  },
  "createdAt": "2026-05-25T00:00:00.000Z",
  "updatedAt": "2026-05-25T00:00:00.000Z"
}
```
