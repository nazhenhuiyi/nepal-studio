# Page Arrangement Recipe

用于规划页序、选择机关、生成或更新页面草稿。

## 流程

1. 调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
2. 调用 `getMechanismCatalog()` 获取当前支持机关和 slot 契约。
3. 阅读 `references/emotional-quality-bar.md`、`references/truth-boundaries.md` 和必要的 `references/project-json-contract.md`。
4. 先形成 `Memory Map`：已确认事实、素材证据、情绪线、缺口、禁止推断、可用称呼策略。
5. 再形成情绪弧线：开场、证据、停顿、推进、揭示、收纳、结尾。
6. 为每页选择机制，并说明它的页面角色、互动承诺、素材绑定和缺口。
7. 每页写入前必须形成 `Quality Brief`，并把它保留在 `notes/arrangement.md` 或传给 `applyPageDraft({ arrangementMarkdown })`。
8. `Quality Brief` 每页至少包含：`pageRole`、`whyThisPageExists`、`whyThisMechanism`、`primaryAsset`、`initialState`、`revealedState`、`copySource`、`risk`、`userConfirmationNeeded`。
9. 需要先沉淀方案时，调用 `applyProjectNotes({ notes: [{ path: "arrangement.md", content }] })`。
10. 用户要求写入或已接受方案时，生成完整 `Page[]` 草稿。
11. 调用 `validateBookSemantic({ draftPages })`，修掉结构问题和 semantic warnings。
12. 调用 `applyPageDraft({ pages, arrangementMarkdown })`。
13. 调用 `renderPagesForReview({ pageIds })`，优先使用返回的 `visibleText` 做自检；只有需要检查当前选中页或用户明确要求时，再调用 `getSelectedPageVisibleText({ pageId })`。
14. 如果真实预览发现空白、遮挡、素材未加载、重复文案或机械标题，先自修一轮再回复。

## Memory Map

页面编排前先写一个短 `Memory Map`，不要直接按素材清单排页面：

```text
confirmedFacts:
assetEvidence:
emotionalLine:
gaps:
forbiddenInferences:
addressingStrategy:
```

如果缺少事实或关系线索，用 `gaps` 标明，不要用 AI 猜测补成真实记忆。

## Quality Brief

每页的 `Quality Brief` 用来先判断页面价值，再写 `project.json`：

```text
pageRole:
whyThisPageExists:
whyThisMechanism:
primaryAsset:
initialState:
revealedState:
copySource:
risk:
userConfirmationNeeded:
```

- `whyThisPageExists` 要能回答“这一页为什么值得存在”，不能只写“展示照片”。
- `whyThisMechanism` 要说明交互动作和记忆动作如何一致。
- `initialState` 必须说明默认态第一眼看见什么；如果真实素材默认被藏起来，要说明交互收益。
- `copySource` 标明来自用户原文、已确认事实、素材 metadata，还是 AI 建议。
- `risk` 和 `userConfirmationNeeded` 明确列出未确认关系、地点、称呼、情绪或故事缺口。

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
