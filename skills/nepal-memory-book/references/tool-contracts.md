# App Tool Contracts

Codex 负责判断、创作和提问；Nepal Studio app tools 负责读取项目状态、暴露 app 当前能力、校验、保存和真实预览。

## 读取

- `getProjectSnapshot({ projectId?, pageId?, includeNotes?, includeAssetMetadata?, assetIds? })`
  - 起手工具。返回项目概要、素材概要、页面概要、选中页和 validation。
  - `includeNotes: true` 返回固定 notes：`brief.md`、`memories.md`、`asset-index.md`、`arrangement.md`、`plan.md`。
  - `includeNotes: ["brief.md", "memories.md"]` 只读指定 notes。
  - `includeAssetMetadata: true` 返回 asset file、EXIF/GPS、字段 origin/confirmed/sourceIds 等完整摘要。

- `getMechanismCatalog({ templateIds? })`
  - 页面规划、机关选择、slot 填写或修复前使用。
  - 返回每个机制的页面角色、交互承诺、选用/避免条件、content slots、skin/decoration slots、skins 和 settings。
  - 不要把未返回的 templateId 写入 `project.json`。
  - `templateIds` 只接受机制 templateId，不接受素材 `suggestedUses`。两套枚举重名较多但语义不同；例如 `ending` 是素材用途，不是机制 templateId。

- `getPagesSemanticSnapshot({ projectId?, pageIds?, draftPages?, includeFieldAudit? })`
  - 只读内容语义快照，审“这页写了什么”，不依赖 DOM、PNG 或 Electron 点击。
  - `draftPages` 存在时对草稿页生成快照，不写入项目；适合 `validateBookSemantic({ draftPages })` 后、`applyPageDraft()` 前自审。
  - 返回 `pageTitle`、`story`、按机制语义命名的 `content`、素材事实、`truth.aiCopyNeedingConfirmation`、`warnings` 和 validation。
  - `warnings` 中 `copy.assetDescriptionParaphrase` 是 blocker；`copy.genericPhrase`、`copy.missingMemoryAnchor` 是需要优先修的内容 warning；`copy.unconfirmedStyleChoice` 通常提醒最终回复让用户确认。
  - `includeFieldAudit: true` 只在设计/评估字段语义时使用，普通创作不需要。

## 写入

- `applyProjectNotes({ projectId?, notes })`
  - 更新固定 notes：`brief.md`、`memories.md`、`asset-index.md`、`arrangement.md`、`plan.md`。
  - `notes` 是数组：`[{ path: "memories.md", content: "..." }]`。
  - 不接受未知路径、空内容或重复路径。需要“清空”时先向用户确认。

- `applyAssetMetadata({ projectId?, assetUpdates, assetIndexMarkdown? })`
  - 更新 `title`、`description`、`dateHint`、`people`、`tags`、`suggestedUses`。
  - `suggestedUses.value` 只能使用支持的素材用途枚举：`cover`、`flip`、`envelope`、`pocket`、`accordion`、`pull-tab`、`fortune-draw`、`polaroid`、`retro-gachapon`、`scratch-card`、`lucky-wheel`、`like-button`、`calendar-tear`、`love-letter-mailbox`、`wish-bottle`、`open-window`、`light-reveal`、`film-projector`、`piano`、`emotion-static`、`stop-motion-fireworks`、`ending`、`decoration`。
  - `suggestedUses` 只是资产可能适合的用途提示，不是页面机关 id；页面机关必须来自 `getMechanismCatalog()`。
  - 可同步写入 `notes/asset-index.md`。
  - 写入前走 project normalization 和 validation；拒绝未知 assetId、重复 assetId、非法 field 或非法 suggestedUses。

- `validateBookSemantic({ projectId?, draftPages? })`
  - 验证当前项目或草稿页面，不落盘。
  - 写入页面前必须先用它检查 draft。

- `applyPageDraft({ projectId?, pages, arrangementMarkdown? })`
  - 替换 `project.json.pages`，可同步写入 `notes/arrangement.md`。
  - 写入前会检查 schema、asset 引用、template、slot 和必填内容。

## 预览与自修

- `renderPagesForReview({ projectId?, pageIds? })`
  - 用真实 Electron renderer 生成页面 PNG、尺寸、visibleText 和 warnings。
  - 页面编排或修复后必须调用，用来审默认态视觉、图片加载、文字截断和遮挡。
  - 它不是内容质量主证据；内容质量先看 `getPagesSemanticSnapshot()`。

- `getSelectedPageVisibleText({ projectId?, pageId? })`
  - 读取当前或指定页面真实渲染后的可见文字。
  - 用于复核空白、重复、机械文案和文字遮挡风险。
  - 只有需要补查当前选中页、工具 warning 或用户明确要求时使用；不要替代 content snapshot。

## 阻断

- 如果 app tools 不可用，不要写 `project.json.pages` 或 `project.json.assets`。
- 可以说明阻断并把需要用户确认的问题整理出来，但不要绕过 app validation 做结构化写入。
