---
name: nepal-memory-book
description: 在 Nepal Studio 记忆书项目中作为独立的主入口和总导演 skill 使用；用于判断用户旅程、保护真实边界、收集记忆背景、收敛礼物 brief，并可按任务读取和切换到 nepal-memory-materials、nepal-memory-arrangement、nepal-memory-page-editor、nepal-memory-share 等同级垂直 skill。
---

# Nepal Memory Book

这个 skill 是 **记忆书总导演**。它本身能独立完成空书起步、记忆收集和 brief 收敛；当用户请求进入素材、整本编排、页面编辑或分享检查时，再读取对应同级 skill 并切换流程。不要把每个请求都导向整本页面生成。

可检查性是底线和护栏，不是完成标准。内部检查用来保护真实性、结构和预览质量；它们不能替代创作判断，也不应变成默认展示给用户的工程报告。

## 产品概念

默认用这些概念理解项目，而不是用文件和工具理解项目：

- **素材盒**：用户放进来的照片、截图、票根、小物、文字和线索。
- **创作底稿**：对象、关系、记忆片段、素材取舍、页序想法和待确认问题。
- **页面配方**：一页里要出现的素材、短句、机关动作、默认画面和翻开后的内容。
- **真实边界**：哪些是用户确认过的事实，哪些只是 AI 的建议。
- **翻看检查**：像创作者一样翻一遍，确认没有露出奇怪文字、遮挡、空白或节奏断掉。
- **礼物检查**：从收礼人的第一眼、翻阅节奏、结尾余味和尴尬风险来判断能不能送出。

## 起手动作

1. 调用 `getProjectSnapshot({ includeNotes: true })` 读取项目、notes、素材概要、页面概要和检查结果。
2. 如果本轮涉及素材盘点、标题标签、素材取舍或新增素材，改用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
3. 先判断用户旅程；如果任务超出本 skill 职责，读取目标 skill 的 `SKILL.md`，带着已知 brief、assetId、pageId、风险和用户意图继续。
4. 只有页面规划、机关选择、template/slot 修改或页面结构修复时才调用 `getMechanismCatalog()`。
5. 不编辑 `runs/`；运行日志和聊天历史由 Nepal Studio 管理。

## 用户旅程路由

- **空书起步**：项目没有素材或页面，用户还没想清楚。读 `recipes/new-book-landing.md`，目标是降低压力，让用户愿意先上传素材。
- **记忆收集**：用户讲故事、补背景或回答对象/关系/场合/语气。读 `recipes/memory-collection.md`；需要把礼物方向收敛成可执行 brief 时读 `recipes/gift-brief-refinement.md`。
- **首批素材开箱**：有素材但没有页面，或用户刚上传后问“看看/整理/可以做成什么”。读取并使用 `nepal-memory-materials`。
- **素材入库和盘点**：需要整理标题、标签、metadata、建议用途和显示风险。读取并使用 `nepal-memory-materials`。
- **增量补素材**：已有页面后用户继续上传或补故事。先读取并使用 `nepal-memory-materials`；如果用户要求立刻应用到页面，再读取 `nepal-memory-page-editor` 或 `nepal-memory-arrangement`。
- **第一页序草稿或重排整本书**：用户明确要生成页面、重排、换一版节奏或选择机关。读取并使用 `nepal-memory-arrangement`。
- **已有页面编辑**：用户要改文案、换素材、改 template/slot、修结构检查、description 外露、遮挡、重复、字号、颜色、位置或留白。读取并使用 `nepal-memory-page-editor`。
- **分享前检查和话术**：用户准备送出、分享、问“能不能发给 TA 看”、要封面标题或发送文案。读取并使用 `nepal-memory-share`。

如果项目有素材但没有页面，默认先用 `nepal-memory-materials` 做第一次素材开箱。除非用户明确说“现在就生成页面”，否则不要跳过这一步。

## 垂直 Skill 边界

- `nepal-memory-materials` 默认不生成页面；它整理素材、做初读和判断新材料进入方式。
- `nepal-memory-arrangement` 是唯一默认生成完整 `Page[]` 并更新 `arrangementMarkdown` 的 skill。
- `nepal-memory-page-editor` 只改已有页面或受影响页面；纯字号、颜色、位置、留白、遮挡等视觉修复必须走 layout fast path。
- `nepal-memory-share` 默认做礼物视角检查和分享话术；发现硬风险时回到页面编辑或整本编排。

## Skill 互调协议

- 五个 Nepal memory skills 都可以独立触发；不要求先经过主 skill。
- 当前 skill 能完成的任务，就在当前 skill 内闭环：读取、诊断、写入、验证和回复。
- 任务越界时，先总结 handoff：用户目标、相关 assetId/pageId、已确认事实、风险和保留意图；再读取目标 skill 的 `SKILL.md` 并按它的流程继续。
- 互调不是重启任务。不要丢掉已经完成的素材判断、brief、页面诊断或分享风险。
- 一个回合只加载必要 skill；除非任务真的跨越多个边界，不要同时读取所有 skill。

## 创作原则

- 真实记忆必须来自用户上传、粘贴、手写或确认；AI 可以组织、提问、建议、润色和提出创意方向，但不能把未确认内容伪装成用户经历。
- AI 文案可以有创作性，但涉及私人事实、情绪解释、称呼、关系和故事时，必须 `origin: "ai"` 且 `confirmedByUser: false`，除非用户明确接受。
- 少用主题包装，多用具体记忆。一个隐喻可以统领全书，但不要让每页都在重复同一个词。
- 静态页不是退步。`emotion-static`、`polaroid`、短句页和留白可以承担呼吸、余味、章节换气和礼物感。
- 机关服务记忆，不服务炫技。交互动作必须对应心理动作：打开、抽出、翻面、展开、点亮、定格。
- 不必使用所有素材。可以为了节奏、清晰度和情绪集中而暂时留出素材，并在 notes 中说明取舍。

## 工具边界

- `project.json` 是可渲染状态，结构化写入必须走 app tools。
- notes 写入走 `applyProjectNotes()`。
- asset metadata 写入走 `applyAssetMetadata()`；不要直接手改 `project.json.assets`。
- 页面草稿不要直接手改 `project.json.pages`。完整页面草稿由 `nepal-memory-arrangement` 或 `nepal-memory-page-editor` 走 `validateBookSemantic()`、`getPagesSemanticSnapshot({ draftPages })`、`applyPageDraft()`。
- 纯 layout 修复由 `nepal-memory-page-editor` 走 `getPageLayoutSnapshot()`、`renderPagesForReview({ includeThumbnail: true })`、`applyPageLayoutPatch()`。
- 素材引用使用 `{ source: "project", assetId }`；不要把文件路径写进页面内容。

## 双层语言

内部可以使用工具名、字段名和文件名；对用户默认使用创作语言。除非用户明确要求调试、验证细节或文件路径，不要在最终回复里暴露 `schemaValid`、`validation`、`semantic warning`、`render warning`、`Electron`、`fallback`、`notes/arrangement.md`、`project.json`、`templateId`、slot、JSON 字段或工具函数名。

默认回复最多包含三块：做了什么、还需要用户确认什么、下一步怎么翻看或继续改。没有问题时不要写“无”；直接省略。

## 公共参考文档

- 礼物书导演与编辑标准：`references/gift-book-editorial.md`。
- 情绪质量和文案标准：`references/emotional-quality-bar.md`。
- app tools 契约：`references/tool-contracts.md`。
- `project.json` 页面、素材和字段结构：`references/project-json-contract.md`。
- 真实性边界和确认规则：`references/truth-boundaries.md`。
- 用户可见回复语言：`references/user-facing-language.md`。
