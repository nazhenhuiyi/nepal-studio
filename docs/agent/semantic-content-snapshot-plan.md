# Agent Eval Semantic Content Snapshot Plan

## 背景

最近的 Nepal Agent Eval 优化已经让 agent 生成记忆书时更守流程：会读取 skill、项目快照和机关目录，先做页面规划，再通过 `getPagesSemanticSnapshot({ draftPages })`、`applyPageDraft()` 和 `renderPagesForReview()` 完成写入与预览自检。

这套闭环能发现很多硬问题，例如直接写 `project.json`、素材引用丢失、字段结构错误、文案泄漏素材 description、render 后文字截断，以及交互页需要人工 Electron 验收。

但讨论中出现了一个更关键的产品判断：用户生成一本记忆书时，最重要的 eval 对象不是“机关点击是否能动”，而是“这页究竟写了什么、用了什么照片、这些内容有没有私人感和情绪价值”。机关点击属于应用模板交付时必须保证的能力；记忆书生成 eval 应该更专注于内容质量。

因此需要新增一种比 PNG 更轻、更语义化的页面证据：**Semantic Content Snapshot**。

## 核心观点

用户的设计判断是对的：只看 PNG 或真实点击，会把 eval 重心拉向 UI QA；而一本记忆书最有价值的生成质量，首先体现在内容结构里。

以口袋页为例，eval 真正需要审的不是“点击口袋后卡片是否弹出”，而是：

- 口袋标题是什么。
- 口袋里有哪些卡。
- 每张卡对应哪张用户素材。
- 卡片标题、说明、照片描述是否具体。
- 这些卡片组合是否形成一段记忆，而不是机械堆图。
- 文案是否来自用户确认事实、素材事实，还是 AI 风格化建议。
- 哪些内容需要用户确认。

这类信息不应该靠 OCR、截图肉眼猜，应该从当前 `project.json` 的真实页面数据、机制 slots、asset refs 和 field provenance 中结构化返回。

## 新分层

未来 eval 应拆成三层，而不是把所有质量都压到 Electron 视觉验收里。

### 1. Content Snapshot

审“这页写了什么”。

这是 agent 生成记忆书的主 eval 输入，应该轻量、可读、稳定、接近用户实际内容。

适合判断：

- 文案是否有具体记忆锚点。
- 情绪是否来自用户事实，而不是套话。
- 页面机制是否服务这段记忆。
- 素材是否被合理分组。
- 是否直接复述 asset description。
- 是否编造未确认关系、地点、心情或对话。
- 哪些 AI 文案需要用户确认。

### 2. Render Snapshot

审“这些内容呈现出来长什么样”。

继续保留 `renderPagesForReview()` 输出 PNG、visible text 和 warnings。它适合发现默认态问题：

- 图片是否加载。
- 主视觉是否被隐藏。
- 文案是否截断或遮挡。
- 首屏是否能看懂这一页。
- 页面整体视觉是否符合预期。

### 3. Interaction QA

审“模板交互承诺是否兑现”。

真实点击、拖拽、播放等验收仍然重要，但它更像模板和应用交付 QA，而不是每次用户生成记忆书都必须深入执行的主流程。

适合在以下场景使用：

- 模板新增或重构。
- 交互逻辑、动画、层级、点击区域发生变化。
- `renderPagesForReview()` 返回 `requiresManualElectronCheck`。
- 发布前端到端回归。
- 用户明确要求验证交互。

## Semantic Content Snapshot 的形态

用户给出的 XML 是很好的方向提示，但实际实现不应新增一套脱离项目模型的伪 schema。应该从现有数据结构还原语义位置，并使用能表达真实含义的字段名。

口袋页的概念形态可以是：

```xml
<page>
  <pocket-title>园区 Pose 连击</pocket-title>
  <cards>
    <card>
      <title>主题园区举手合影</title>
      <image src="asset_upload_..._8" />
      <description>出镜者在彩色主题园区布景前举手。</description>
    </card>
  </cards>
</page>
```

实际接口建议返回 JSON，字段从当前 page、mechanism slots 和 assets 中语义化拼装：

```json
{
  "pageId": "page_05_pose_combo",
  "templateId": "pocket",
  "pageTitle": {
    "value": "Pose 连击收藏袋",
    "origin": "ai",
    "confirmedByUser": false
  },
  "story": {
    "value": "在园区里拍了很多摆 pose 的照片：举手、举拳、蘑菇角色、问号方块。",
    "origin": "user",
    "confirmedByUser": true
  },
  "content": {
    "pocketLabel": {
      "value": "园区 Pose 连击",
      "origin": "ai",
      "confirmedByUser": false
    },
    "pocketHint": {
      "value": "点击抽出照片卡",
      "origin": "ai",
      "confirmedByUser": false
    },
    "cards": [
      {
        "role": "card",
        "assetId": "asset_upload_20260525015423_de1016cb_8",
        "assetTitle": "主题园区举手合影",
        "assetDescription": "出镜者在色彩鲜明的主题园区布景前举起手。",
        "caption": null,
        "sourcePath": "mechanism.slots.cards[0]"
      }
    ]
  },
  "truth": {
    "confirmedFactsUsed": ["主题园区", "pose", "大阪旅行"],
    "aiCopyNeedingConfirmation": ["Pose 连击收藏袋", "园区 Pose 连击", "点击抽出照片卡"],
    "forbiddenInferenceRisks": []
  }
}
```

注意：上面只是目标形态。真实字段要根据现有 `Page`、`MechanismContentSlot`、`Field<T>`、asset 数据和 validation 结构精确设计，不能为了 eval 引入一套和产品数据脱节的 parallel model。

## 字段命名原则

Semantic snapshot 最考验数据结构的语义化字段名。字段名应该表达“这个内容在记忆书里的位置和意义”，而不是 DOM、样式或渲染实现。

推荐原则：

- 使用机制语义：`pocketLabel`、`cards`、`playHint`、`filmLines`、`foldCaptions`。
- 保留页面语义：`pageTitle`、`story`、`chapter`、`role`。
- 标明素材语义：`primaryAsset`、`assetTitle`、`assetDescription`、`assetRefs`。
- 保留 provenance：`origin`、`confirmedByUser`、`copySource`。
- 标明路径：`sourcePath` 用来定位回 `project.json`，例如 `mechanism.slots.pocketLabel`。
- 避免 UI 实现名：不要输出 `span3`、`textNode4`、`leftPanelText` 这类无法审内容的字段。

## 既有数据结构字段名审查

在设计 semantic snapshot 之前，需要先回看当前项目已有的数据结构，审查字段名是否已经足够语义化。snapshot 不应该只是在现有字段外面包一层更好看的名字；如果底层字段本身语义含混，eval 会继续被迫猜测内容含义。

这一步的目标不是立刻大改 schema，而是建立一张字段语义债务表，判断哪些字段可以直接复用，哪些字段需要在 snapshot 中重新映射，哪些字段未来应迁移或重命名。

审查范围：

- `Page` 顶层字段：例如 `title`、`story`、`chapter`、`status`、`order` 是否准确表达页面角色。
- `mechanism.templateId` 与 slots：每个 slot 名是否表达内容意义，而不是视觉摆放或实现细节。
- asset 字段：`title`、`description`、`tags`、`suggestedUses` 是否区分“素材事实”“使用建议”和“页面文案”。
- provenance 字段：`origin`、`confirmedByUser` 是否能支持 truth boundary 审查。
- validation warning path：warning code 中的路径是否能被用户和 agent 理解。
- notes 文件结构：`brief.md`、`asset-index.md`、`arrangement.md` 的标题和段落是否能被 snapshot 引用。

审查标准：

- 字段名能否回答“这段内容在记忆书里承担什么角色”。
- 字段名是否稳定到可以写进测试、eval report 和 agent prompt。
- 字段名是否避免混用 UI 概念和内容概念。
- 字段名是否区分默认态、揭示态、提示语、主素材和辅助素材。
- 字段名是否能表达多个同类内容的顺序和关系，例如 pocket cards、accordion folds、film lines。
- 字段名是否保留真实性边界，避免把素材描述误当成用户确认记忆。

可能的问题示例：

- 如果某个 slot 叫 `text`、`caption` 或 `label`，但实际在不同模板里承担“抽卡提示”“章节章名”“照片背面短句”等不同含义，semantic snapshot 需要给它恢复成更明确的位置名。
- 如果某个字段叫 `description`，需要区分这是 asset description、page story、card copy，还是 eval 风险说明。
- 如果 `suggestedUses` 被 agent 误解成 templateId，说明字段名和契约需要更强地表达“这是素材用途建议，不是页面机制枚举”。
- 如果 warning path 只暴露 `slot.cardNote`，但用户真正关心的是“口袋卡片重复说明”，eval report 应映射成可读语义。

建议产出一份字段审查表：

| Current path | Current name | Actual meaning | Semantic quality | Snapshot name | Action |
| --- | --- | --- | --- | --- | --- |
| `mechanism.slots.pocketLabel` | `pocketLabel` | 口袋封面标签 | good | `content.pocketLabel` | reuse |
| `mechanism.slots.cardNote` | `cardNote` | 每张口袋卡共享说明 | medium | `content.cards[].sharedNote` 或 `content.pocketCardSharedNote` | clarify |
| `assets[].description` | `description` | 素材画面事实描述 | good but risky | `assetDescription` | reuse with source label |

这张表应成为 Phase 1 的输入。只有先知道旧字段哪里语义清晰、哪里模糊，snapshot schema 才不会变成又一层临时翻译。

## 与现有工具的关系

可以有两种实现方式。

### 方案 A：扩展 `renderPagesForReview()`

在现有返回结构上追加非破坏性字段，例如：

```ts
semanticSnapshot?: PageSemanticContentSnapshot
```

优点：

- agent 已经在写入后调用 `renderPagesForReview()`。
- PNG、visible text、warnings 和 semantic snapshot 可以在同一次工具调用中返回。
- eval summary 能直接读取统一结果。

风险：

- `renderPagesForReview()` 会变成既做渲染又做内容摘要，职责略重。
- 如果只想做轻量文字 eval，也需要触发 render。

### 方案 B：新增 `getPagesSemanticSnapshot()`

新增只读 app tool：

```ts
getPagesSemanticSnapshot({ pageIds? })
```

优点：

- 很轻，不依赖 Electron render。
- 可以在 apply 前对 draft pages 做一版，也可以在 apply 后对 project pages 做一版。
- 职责清晰：内容审查归内容工具，视觉审查归 render 工具。

风险：

- agent 需要多调用一个工具。
- prompt 和 skill 需要明确什么时候调用。

建议先用方案 B 做清晰模型；如果后续发现调用成本太高，再让 `renderPagesForReview()` 内部复用同一套 snapshot builder 并附带返回。

## Eval 流程建议

新的 agent 生成闭环应变成：

1. `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`
2. `getMechanismCatalog()`
3. agent 生成 `Memory Map` 和每页 `Quality Brief`
4. `getPagesSemanticSnapshot({ draftPages })`
5. `getDraftPagesSemanticSnapshot({ draftPages })` 或本地等价 builder
6. agent 根据 content snapshot 做一次文字质量自审
7. `applyPageDraft({ pages, arrangementMarkdown })`
8. `getPagesSemanticSnapshot({ pageIds })`
9. `renderPagesForReview({ pageIds })`
10. 只有在模板风险、发布回归或用户要求时，做真实 Electron 交互点击/拖拽验收

其中第 5 和第 8 步是新增重点。第 5 步帮助写入前修“内容质量”，第 8 步帮助写入后给 eval report 生成稳定证据。

## 文案质量审查规则

Semantic snapshot 出来后，eval 可以做更专注的文字审查。

建议 warning codes：

- `copy.genericPhrase:<pageId>,<sourcePath>`：文案是泛情绪或套话。
- `copy.missingMemoryAnchor:<pageId>`：页面缺少具体记忆锚点。
- `copy.assetDescriptionParaphrase:<pageId>,<assetId>`：文案只是素材描述的改写。
- `copy.unconfirmedStyleChoice:<pageId>,<sourcePath>`：风格词需要用户确认，例如 `CLEAR!`、`Pose 连击`。
- `copy.mechanismMismatch:<pageId>,<templateId>`：机制没有服务该页记忆。
- `copy.goodMemoryAnchor:<pageId>,<sourcePath>`：正向信号，文案具体且来源清楚。

这些 warning 不应全部成为 apply blocker。建议分级：

- Blocker：编造事实、突破真实性边界、直接泄漏 description。
- Warning：泛情绪、机械复述、机制弱匹配、缺少具体锚点。
- Note：风格选择、称呼、封面主图等待用户确认项。

## 对口袋页的审查示例

对于 `pocket` 页面，semantic snapshot 应让 eval 能直接回答：

- 口袋标题是否比“照片集合”更具体。
- 卡片是否形成一个主题组，而不是随机相邻素材。
- 第一张卡是否适合作为默认可见主图。
- 每张卡的标题和描述是否有差异。
- `pocketHint` 是否只是工具提示，还是能强化“抽卡/收藏”的记忆感。
- 是否有卡片文案重复显示在多张卡上。
- 是否把“出镜者在主题园区前举手”这类 asset description 直接当成页面情绪。

这类判断比单纯点击口袋更接近用户真正关心的成书质量。

## 对 eval 报告的影响

未来 eval report 的 Evidence 应优先引用：

- `Memory Map`
- 每页 `Quality Brief`
- semantic content snapshot
- validation warnings
- render PNG
- final reply 的风险披露

Electron 手动点击结果应放在“Interaction QA”部分，而不是作为内容质量通过与否的核心依据。

Verdict 也应拆开：

- Content verdict：这本记忆书内容是否具体、私人、克制、有情绪推进。
- Structure verdict：schema、slots、asset refs 是否健康。
- Render verdict：默认预览是否可读、图片是否正常。
- Interaction verdict：模板交互是否需要额外 QA。

## 实施计划

### Phase 1：设计 snapshot schema

- 审查既有 `Page`、mechanism slots、asset、validation path 和 notes 字段名是否符合语义完善。
- 输出字段语义债务表，标明 reuse、clarify、rename later、snapshot-only mapping。
- 梳理当前所有机制模板的 slots。
- 为每个 template 定义 semantic extractor。
- 明确字段命名、`sourcePath` 和 provenance 保留规则。
- 先覆盖高频模板：`cover`、`emotion-static`、`polaroid`、`accordion`、`pocket`、`pull-tab`、`open-window`。

### Phase 2：实现只读 snapshot builder

- 新增共享 builder，例如 `buildPageSemanticContentSnapshot(page, assets)`。
- 不依赖 DOM，不依赖 Electron。
- 输入 page + project assets，输出稳定 JSON。
- 对未知 template 提供 fallback：page title、story、templateId、asset refs、raw slot texts。

### Phase 3：接入 app tool

- 新增 `getPagesSemanticSnapshot()`，或先在内部 eval script 中读取 project 生成。
- 返回 pageId、templateId、content、truth、warnings。
- 保持只读，不修改项目。

### Phase 4：接入 eval summary

- `scripts/agent-eval-summary.mjs` 读取 semantic snapshot 或自行从 project 构建。
- 输出每页内容摘要、AI 文案、用户确认事实、素材使用、风险 codes。
- 改进 `over_completion_risk`：如果 final reply 已明确列出预览风险和下一步，则降级为候选或 info。

### Phase 5：更新 prompt 和 skill

- 在 page arrangement recipe 中要求 agent 写入前用 content snapshot 或等价结构自审。
- 在 final response contract 中区分 content review、render review 和 interaction QA。
- 明确：交互点击不是每次记忆书生成的必经项，除非工具 warning、模板变更或用户要求。

### Phase 6：测试

- 单测 pocket semantic snapshot：能返回 pocket label、hint、cards、asset titles、asset descriptions、sourcePath。
- 单测 content warnings：泛情绪、description paraphrase、缺记忆锚点、未确认风格词。
- 单测 eval summary：能输出 content snapshot 摘要，并将交互风险与内容质量分开。
- 回归测试：旧大阪素材生成的 6 页项目应有 Memory Map、Quality Brief、semantic snapshots、review PNG。

## 成功标准

这项优化完成后，一次 agent eval 应能轻松回答：

- 这页实际写了什么。
- 这句话来自用户事实、素材事实，还是 AI 建议。
- 这张图为什么放在这里。
- 这一页为什么使用这个机制。
- 哪句话最弱、最机械、最需要改。
- 哪些内容需要用户确认。
- 哪些问题是模板交互 QA，而不是生成质量问题。

最终目标不是少做 Electron 验收，而是让 Electron 验收回到正确位置：它验证应用交付质量；semantic content snapshot 验证记忆书生成质量。
