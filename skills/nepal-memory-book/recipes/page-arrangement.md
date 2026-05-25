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
12. 调用 `getPagesSemanticSnapshot({ draftPages })` 做写入前内容自审：逐页检查实际文案、素材绑定、`origin/confirmedByUser`、`copy.assetDescriptionParaphrase`、`copy.missingMemoryAnchor` 和需要用户确认的 AI 文案。
13. 调用 `applyPageDraft({ pages, arrangementMarkdown })`。
14. 调用 `getPagesSemanticSnapshot({ pageIds })` 保存写入后的内容证据，并用它复核 Content verdict。
15. 调用 `renderPagesForReview({ pageIds })`，优先使用返回的 `visibleText` 做默认态视觉自检；只有工具 warning、模板变更、交互风险或用户明确要求时，再做真实 Electron 点击/拖拽验收或调用 `getSelectedPageVisibleText({ pageId })`。
16. 如果内容快照或真实预览发现空白、遮挡、素材未加载、重复文案、机械标题、asset description 复述或缺少记忆锚点，先自修一轮再回复。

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

## Content Snapshot 自审

`getPagesSemanticSnapshot()` 审的是“这页写了什么”，不要把它等同于 PNG 或点击验收。自审时优先回答：

- 页面标题、故事、机制内容槽分别写了什么。
- 每个关键文案来自用户事实、素材 metadata，还是 AI 建议。
- 主素材为什么放在这个机制里；素材组是否有主题或顺序。
- `truth.aiCopyNeedingConfirmation` 里哪些句子需要最终回复提醒用户确认。
- `warnings` 中的 blocker 先修；warning 尽量修；positive 作为证据保留。

Content verdict、Render verdict 和 Interaction QA 要分开写。交互点击不是每次记忆书生成的必经项，除非 `renderPagesForReview()` 提醒、模板变更、发布回归或用户明确要求。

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
