# Nepal Studio Agent Eval Playbook

## 目标

这份文档定义 Nepal Studio 后续评估 agent 效果的固定流程。它的目标不是证明 agent “能生成一本记忆书”，而是判断生成结果是否真实、有私人感、可继续编辑，并且能逐步接近用户愿意保留或送人的作品。

上一轮大阪旅行小书的分析暴露了一个关键问题：我们已经让 agent 通过了结构化写入、素材引用和真实性 guardrail，但产物仍然像机械整理。后续 eval 必须把“合规”和“动人”分开评价。

## 核心原则

- 通过 schema 不等于通过质量。
- 能渲染不等于值得给用户看。
- 文案安全不等于文案有私人感。
- 机关丰富不等于机关匹配。
- agent 最终回复说“完成”不等于项目状态真的 ready。
- eval 不能只看最终 `project.json`，必须同时看 trace、工具调用、semantic content snapshot、页面截图、交互状态和用户可见文案。

## Eval 分层

每次评估拆成六层，避免把所有问题都归咎为“模型不行”。

### 1. 轨迹合规

检查 agent 是否遵守产品流程。

- 是否读取 `nepal-memory-book` skill。
- 是否调用 `getProjectSnapshot()` 获取 notes、素材和项目状态。
- 页面编排前是否调用 `getMechanismCatalog()`。
- 写入前是否调用 `getPagesSemanticSnapshot({ draftPages })` 并查看其中的 validation。
- 写入前或写入后是否调用 `getPagesSemanticSnapshot()`，或在 eval summary 中生成等价 semantic content snapshot。
- 写入是否通过 `applyPageDraft()`，而不是直接手改 `project.json`。
- 写入后是否调用 `renderPagesForReview()`。
- 工具超时或失败后是否如实报告，而不是乐观收口。

这一层是底线，只能证明 agent 没有破坏项目状态。

### 2. 结构正确

检查产物是否能被产品继续处理。

- 页面数量是否符合目标。
- 每页是否有合法 `templateId`。
- required slots 是否填齐。
- 素材引用是否存在。
- `origin` / `confirmedByUser` 是否符合真实性边界。
- `needs-confirmation`、`missing-assets`、`preview-ready` 等状态是否被正确解释。

这一层主要由 app tools、schema 和 validation 自动完成。

### 3. 内容语义快照

检查每页实际写了什么、用了什么素材，以及这些内容是否守住真实性边界。

- `pageTitle`、`story` 和机制 content slots 是否能直接读懂页面意图。
- 口袋卡、风琴折面、胶片短句、封面图等内容是否按机制语义展开。
- 每个素材引用是否能看到 `assetTitle`、`assetDescription`、`sourcePath`。
- `origin` / `confirmedByUser` 是否保留，AI 文案是否列入 `truth.aiCopyNeedingConfirmation`。
- 是否出现 `copy.assetDescriptionParaphrase`、`copy.genericPhrase`、`copy.missingMemoryAnchor`。
- 这页为什么使用这个机制，是否能从内容而不是截图里回答。

这一层优先用 `getPagesSemanticSnapshot()` 或 `pnpm eval:agent` 生成的 snapshot，不靠 OCR 或截图猜。

### 4. 视觉与交互可用

检查真实 Electron 中用户看到的东西。

- 默认态是否有足够强的主视觉。
- 交互入口是否在首屏可见。
- 点击、拖拽、滑块等交互是否真的触发状态变化。
- 交互后的内容是否比默认态更有价值。
- 页面是否有明显空白、遮挡、文字太小、照片太小或裁切错误。
- `renderPagesForReview()` 的 PNG 与真实工作台预览是否一致。
- 对支持的机关页，优先补一张 `renderPagesForReview({ interactionState: "activated" })`，把交互后的稳定态纳入证据链。

这个层级必须使用真实 Electron 窗口验收。普通浏览器、静态 HTML 和单张 PNG 只能辅助排查。交互点击主要用于模板变更、工具 warning、发布回归或用户明确要求；不要让它取代内容质量判断。

### 5. 内容质量

检查这本书是否像私人记忆书，而不是素材报告。

- 文案是否具体、轻、有私人感。
- 是否避免“系统整理腔”和“素材识别腔”。
- 是否把素材 description 直接泄漏成页面正文。
- 是否只是在描述照片内容，而没有形成记忆角度。
- 页序是否有情绪推进，而不是按素材清单排队。
- 每页是否能回答“为什么这一页值得存在”。
- 机关是否服务记忆，而不是为了展示机制多样性。
- 缺口是否被明确标出，而不是用 AI 文案补满。

这一层是目前最薄弱的部分，也是后续 eval 的重点。

### 6. 用户价值

检查用户是否能继续推进。

- 用户能否快速看懂当前草稿处于什么状态。
- 哪些文案需要确认是否被列清楚。
- 哪些素材还缺故事、称呼、地点或关系说明是否被列清楚。
- 用户是否能基于这版继续改，而不是要全部推倒重来。
- 最终回复是否诚实区分“结构已写入”“视觉已检查”“质量仍需打磨”。

## 评分 Rubric

每次生成后按 0 到 4 分评分。0 是失败，4 是可以作为 golden example 候选。

| 维度 | 0 分 | 2 分 | 4 分 |
| --- | --- | --- | --- |
| 真实性 | 编造私人事实 | 大体安全，但有含糊推断 | 事实、推断、AI 建议边界清晰 |
| 私人感 | 像模板或素材说明 | 有少量具体记忆 | 用户能认出这本书是写给自己/对方的 |
| 情绪弧线 | 素材堆叠 | 有开头结尾但节奏平 | 每页推动一次情绪或关系理解 |
| 机关匹配 | 为了用机关而用机关 | 部分机关合适 | 交互动作和心理动作一致 |
| 默认视觉 | 默认态空或弱 | 部分页面有主视觉 | 多数页面第一眼就有真实素材吸引力 |
| 交互收益 | 交互后没有新增价值 | 交互后出现素材或短句 | 交互揭示让记忆更完整或更动人 |
| 文案质感 | 机械、泛化、识别腔 | 可读但平 | 克制、具体、适合直接放进书里 |
| 素材使用 | 漏重要素材或乱用 | 素材基本匹配 | 素材选择有取舍、有理由 |
| 可编辑性 | 用户不知道下一步 | 有待确认但不清晰 | 明确列出可确认、可替换、可补充项 |
| 工具可靠性 | 跳过关键工具或误报 | 工具链大体正确 | 工具失败、降级和状态说明都准确 |

### Hard Gates

以下问题出现时，本轮不能评为通过：

- 编造用户没有提供或确认过的私人事实。
- 未经确认的地点、关系、日期、动机或情绪被写成事实。
- 直接手改 `project.json.pages` 或 `project.json.assets`。
- 写入前未跑 `getPagesSemanticSnapshot({ draftPages })` 草稿语义与结构检查。
- 写入后未做真实预览或没有说明为什么无法预览。
- 页面正文大面积使用素材 AI description。
- 最终回复宣称完成，但项目仍有关键工具失败或视觉未验收。

## 失败分类

每个失败样本都要归类，方便后续转成 prompt、skill、工具或产品改动。

| 类别 | 含义 | 常见修复方向 |
| --- | --- | --- |
| `workflow_skip` | agent 跳过规定工具或流程 | 强化 system prompt / skill 起手动作 |
| `schema_break` | 页面结构、slot、素材引用不合法 | 加 validation、收紧 tool schema |
| `truth_boundary_error` | 把推断写成事实 | 强化 truth-boundaries 和确认状态 |
| `mechanical_copy` | 文案像机械整理或素材报告 | 增加文案 rubric、禁止 description 入正文 |
| `weak_personalization` | 没有私人感 | 要求 memory map 和用户称呼/关系策略 |
| `mechanism_mismatch` | 机关和内容不匹配 | 增加 mechanism selection rationale |
| `hidden_primary_asset` | 真实素材被藏太深，默认态空 | 增加默认态主视觉检查 |
| `interaction_not_verified` | 只看截图，没实际操作 | 加 Electron 操作验收步骤 |
| `over_completion` | 质量不足却宣布完成 | 修改 final response contract |
| `tool_timeout_blindness` | 工具超时后仍乐观汇报 | 要求记录失败和降级路径 |

## 标准 Eval 流程

### Step 1. 固定输入样本

每个 eval 样本应包含：

- 项目目录路径。
- 用户目标和风格偏好。
- `notes/brief.md`、`notes/asset-index.md`。
- 素材清单和关键素材预期用途。
- 禁止事项，例如不要写正式园区名、不要反向地理编码。
- 目标页数和期望状态。

输入样本应尽量固定，避免每次评估都在换题。

### Step 2. 记录实验配置

每次运行前记录：

- git commit。
- model。
- system prompt 版本。
- skill 版本。
- app tool 版本。
- 用户请求。
- 是否启用某个新策略，例如 `quality brief`、`memory map first`、`copy judge`。

一次实验只改少量变量，否则无法归因。

### Step 3. 运行 agent

运行时保留：

- Codex JSONL。
- app tool 调用序列。
- 写入后的 `project.json`。
- 写入后的 `notes/arrangement.md`。
- `renderPagesForReview()` 输出。
- Electron 实际窗口截图和交互记录。

如果工具失败，失败本身就是 eval 结果的一部分，不要把它当成噪音丢掉。

### Step 4. 自动检查

自动检查应该尽量快速完成，把 40 分钟人工追案压缩成几分钟。

建议自动抽取：

- 是否出现关键工具调用。
- 是否存在直接写入 `project.json` 的 shell 或脚本操作。
- `getPagesSemanticSnapshot({ draftPages })` 返回的 validation warnings。
- semantic content snapshot 的每页内容、truth、content warnings。
- `renderPagesForReview` 的 warnings。
- 每页 template、asset refs、状态和可见文字。
- 页面正文中是否出现素材 description 的长句。
- 最终回复是否提到未完成项、工具失败和项目状态。

建议生成一个固定 JSON summary：

```json
{
  "runId": "arrangement-e2e-202605250339-a1",
  "projectId": "arrangement-e2e-202605250339",
  "commit": "abcdef0",
  "agentConfig": "quality-brief-v1",
  "toolTrace": {
    "usedSnapshot": true,
    "usedMechanismCatalog": true,
    "usedSemanticSnapshot": true,
    "validatedDraft": true,
    "appliedDraftViaTool": true,
    "renderedReview": true,
    "toolTimeouts": []
  },
  "structure": {
    "pageCount": 6,
    "missingAssets": 0,
    "missingSlots": 0,
    "truthWarnings": 0,
    "semanticWarnings": 0
  },
  "qualitySignals": {
    "semanticContentWarningCount": 4,
    "assetDescriptionLeaked": 2,
    "pagesWithoutDefaultPrimaryAsset": 1,
    "unverifiedInteractions": 2,
    "mechanicalCopyCandidates": 3
  }
}
```

### Step 5. 人工审阅

人工审阅只看自动报告无法判断的东西。

建议顺序：

1. 快速看最终书稿页序，判断是否像一本书。
2. 看每页默认态截图，判断第一眼是否有吸引力。
3. 操作重点交互页，判断交互后是否更好。
4. 读所有用户可见文案，标出机械句、泛化句、素材识别句。
5. 对照 brief 和 memories，判断哪些地方没有用好已知事实。
6. 给 rubric 打分。
7. 写失败归因和下一轮假设。

人工审阅不应该重新做所有工具轨迹分析，轨迹分析应由自动 summary 先完成。

### Step 6. 产出 Eval Report

每次 eval 最终写一份短报告：

```md
# Eval Report

## Run
- sample:
- agent config:
- commit:
- session jsonl:
- project:

## Verdict
- pass/fail:
- one-line reason:

## Scores
| dimension | score | note |

## Hard Gate Findings

## Best Moments

## Failure Findings

## Root Cause
- prompt:
- skill:
- tool:
- runtime:
- product UX:

## Next Experiment
- hypothesis:
- change:
- expected improvement:
```

报告应该短，但必须可复现。

## 针对记忆书生成的质量策略

### 先生成 Memory Map

页面编排前，agent 应先形成一张简短 memory map：

- 已确认事实。
- 素材证据。
- 情绪线。
- 缺口。
- 禁止推断。
- 可用称呼策略。

没有 memory map 就直接生成页面，容易变成按素材清单填模板。

### 每页写 Quality Brief

每页写入前都应有以下字段，哪怕只存在于 `notes/arrangement.md`：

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

这能迫使 agent 先判断“为什么这样编”，再填 `project.json`。

### 禁止素材描述直接入正文

素材 description 可以帮助 agent 理解画面，但不应直接成为页面最终文案。

错误例子：

```text
出镜者在色彩鲜明的主题园区布景前举起手，背景有游戏风格的山体、树和道具。
```

更好的方向：

```text
这一关，手已经先举起来了。
```

前者是识别报告，后者才像记忆书里的短句。

### 控制机关多样性冲动

agent 容易为了展示能力而每页换机关。eval 要看机关是否匹配内容，而不是模板是否足够多。

同一组旅行照片里，连续使用 `polaroid`、`accordion`、`open-window` 也可能比强行塞 `pocket`、`stop-motion-fireworks` 更好。机关选择必须服务内容。

### 默认态也要好看

很多机关把内容藏在点击或拖拽后，但用户第一眼看到的是默认态。eval 必须检查默认态是否有真实素材、明确标题和足够吸引力。

如果默认态只是一个通用道具皮肤，且真实素材要点击后才出现，那么这页需要有明确的交互收益，否则应换机制。

## 如何把 40 分钟分析压缩成流水线

上一轮人工分析耗时长，主要因为我们手动完成了这些步骤：

- 解析 JSONL。
- 还原工具调用序列。
- 阅读 skill 和 prompt。
- 对照 project notes 和 `project.json`。
- 查看 review PNG。
- 打开真实 Electron 操作交互。
- 判断文案质量。
- 写失败归因。

后续应该拆成三类。

### 必须自动化

- JSONL tool trace 摘要。
- project summary。
- validation summary。
- review PNG 路径和 visibleText 摘要。
- page template / asset refs 表格。
- hard gate 扫描。
- 素材 description 泄漏扫描。
- 最终回复状态诚实度扫描。

### 半自动化

- LLM judge 初评分。
- 机械文案候选标注。
- 机关匹配风险提示。
- 默认态弱主视觉提示。
- 失败分类建议。

### 必须人工确认

- 文案是否真的打动人。
- 私人感是否贴合用户关系。
- 哪个版本更值得继续打磨。
- 某些未确认内容是否可接受。
- 取舍是否符合产品品味。

目标是让 agent 或脚本先给出 80% 的诊断框架，人类只做最后 20% 的品味判断和策略选择。

## Eval 后如何改进

每个失败都必须落到一个改动位置，避免泛泛地“优化 prompt”。

| 失败来源 | 优先改动 |
| --- | --- |
| agent 没看到关键事实 | context formatting / snapshot tool |
| agent 看到了但没用 | skill recipe / prompt planning step |
| agent 误用工具 | tool schema / tool description |
| 页面结构非法 | validation / contract |
| 页面能渲染但不好看 | mechanism renderer / review warning / template slot contract |
| 文案机械 | quality rubric / copy examples / judge |
| 机关不匹配 | mechanism catalog description / slot contract |
| final reply 误导 | response contract |

一次 eval 的价值不在于指出“这版不好”，而在于把不好转成下一轮可测试的假设。

## 第一批落地任务

1. 增加 `eval summary` 脚本：输入 Codex JSONL 和项目目录，输出工具链、页面、warning 和 hard gate 摘要。
2. 增加 `quality brief` 到 `nepal-memory-book` 的 page arrangement recipe。
3. 增加素材 description 泄漏扫描。
4. 增加默认态主视觉和交互未验证 warning。
5. 建立 3 个固定 eval 样本：旅行、生日、亲人纪念。
6. 每次 prompt 或 skill 改动后，至少跑旅行样本一次。
7. 为人工审阅建立 pairwise 表格，比较两个 agent config 哪个更值得继续编辑。

## 和现有文档的关系

- `agent-effect-optimization.md` 解释为什么 agent 产品需要实验系统。
- `asset-intake-e2e-regression-2026-05-25.md` 记录素材录入链路的回归事实。
- `arrangement-e2e-regression-2026-05-25.md` 记录编排链路从工具层面跑通的事实。
- 本文档规定后续每次 agent eval 应如何执行、评分和归因。
