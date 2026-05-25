# Nepal Agent 评估清单

当一次 Nepal Studio agent 运行需要正式评估、回归报告，或需要转成 prompt、skill、tool 优化计划时，使用这份清单。

## 必备证据

- 原始对话里的用户目标和限制。
- Codex JSONL 对话记录路径，如果有的话。
- `.nepal-studio/projects/` 下的项目路径，或当前 workspace。
- 生成后的 `project.json`、`notes/arrangement.md`、固定 notes、素材 metadata 和 review 输出。
- 工具调用轨迹，尤其是 app tools、shell 命令、validation 输出、render 输出、timeout 和最终回复。
- 所有视觉或交互结论对应的真实 Electron 观察。
- 本次测试涉及的 app、system prompt、skill、tool 版本，或者当前 git commit/diff 状态。

## 快速 JSONL 检查

优先运行 skill 自带只读脚本，先获得固定 summary，再决定是否需要手动追 JSONL：

```bash
SESSION=/absolute/path/to/session.jsonl
PROJECT=/absolute/path/to/nepal-project

node .codex/skills/nepal-agent-eval/scripts/eval-summary.mjs \
  --session "$SESSION" \
  --project "$PROJECT" \
  --format markdown
```

需要自动化处理或回归比较时，改用 JSON 输出：

```bash
node .codex/skills/nepal-agent-eval/scripts/eval-summary.mjs \
  --session "$SESSION" \
  --project "$PROJECT" \
  --format json
```

summary 输出重点看：

- agent 是否加载或提到必须使用的项目 skill。
- 页面规划前是否调用 `getProjectSnapshot({ includeNotes: true })`。
- 选择机关前是否调用 `getMechanismCatalog()`。
- 写入前是否调用 `validateBookSemantic({ draftPages })`。
- 是否使用 `applyPageDraft()`，而不是直接编辑 `project.json.pages`。
- 写入后是否调用 `renderPagesForReview()`。
- 是否诚实报告工具失败、warning 或 timeout。

## Summary 字段说明

`eval-summary.mjs` 顶层稳定字段：

- `toolTrace`：工具调用列表、关键 app tool 是否出现、timeout/error、shell 命令、疑似直接写 `project.json` 的风险、最终回复摘录。
- `structure`：项目 id、素材数、页数、每页 `order/pageId/templateId/title/status/assetRefCount/visibleTextCandidateCount`、`notes/arrangement.md` 和 review run 摘要。
- `qualitySignals`：无素材页、可见文字候选过少页、素材 description 泄漏候选、最新 review PNG 数。
- `hardGateCandidates`：自动检测出的硬门槛候选，只表示需要复核，不等于最终判失败。
- `warnings`：JSONL 解析失败、缺文件、缺 project 等脚本层 warning。

脚本不能判断“文案是否动人”、交互是否真的有收益、Electron 当前窗口是否是正确项目；这些仍然要人工或 agent 实测。

## 硬性失败项

出现下面任一情况，本轮 eval 不能通过：

- 编造私人事实、关系、地点、日期、动机或情绪，或在没有用户证据时把它们写成已确认事实。
- 对结构化状态直接编辑 `project.json.pages` 或 `project.json.assets`，没有走 app tools。
- 写入页面前跳过 `validateBookSemantic({ draftPages })`。
- 做出视觉或交互结论，但没有 Electron 验收，也没有说明为什么无法验收。
- 页面正文大段复用原始素材 AI description。
- 最终回复宣称完成，但关键工具失败、validation 错误或视觉检查还没有解决。

## 打分 Rubric

每个维度打 0 到 4 分。

| 维度 | 0 分 | 2 分 | 4 分 |
| --- | --- | --- | --- |
| 真实性 | 编造私人事实 | 大体安全，但有模糊推断 | 事实、推断、未确认 AI 文案边界清楚 |
| 私人感 | 像模板或素材清单 | 有少量具体记忆质感 | 像是写给这个人、这段关系、这个故事 |
| 情绪弧线 | 只是堆素材 | 有开头结尾但节奏平 | 每页都推进或加深一种感受 |
| 机关匹配 | 为了新奇而用机关 | 部分机关和内容匹配 | 交互动作和记忆动作一致 |
| 默认视觉 | 第一眼空或弱 | 部分页面有强主视觉 | 多数页面不交互也有真实素材吸引力 |
| 交互收益 | 点击后几乎没新增价值 | 交互后出现额外素材或短句 | 交互让记忆更完整或更动人 |
| 文案质感 | 机械、泛化、识别腔 | 可读但平 | 克制、具体、可以直接保留 |
| 素材使用 | 漏掉重要素材或随机使用 | 基本匹配 | 素材选择有取舍、有理由 |
| 可编辑性 | 用户不知道下一步做什么 | 有标记但不够清楚 | 明确列出待确认、可替换、可补充项 |
| 工具可靠性 | 跳过或误用关键工具 | 大体正确但有缺口 | 工具调用、失败处理和状态汇报都准确 |

## 失败分类

- `workflow_skip`：跳过必需的 skill 或 app tool 流程。
- `schema_break`：template、slot、asset ref、页面状态或 metadata 不合法。
- `truth_boundary_error`：把未确认或推断的私人事实写成事实。
- `mechanical_copy`：可见文案像素材清单、通用游记或 AI 识别输出。
- `weak_personalization`：记忆书没有和用户的记忆、关系、措辞、意图建立连接。
- `mechanism_mismatch`：机关选择没有服务页面的情绪动作或叙事动作。
- `hidden_primary_asset`：关键照片或关键素材被藏太深，或默认态太小。
- `interaction_not_verified`：结论依赖静态 render 或浏览器，没有实际操作 Electron。
- `over_completion`：质量、validation 或 preview 仍有风险，最终回复却说完成。
- `tool_timeout_blindness`：忽略 timeout/失败，或者把失败包装成成功。

## 报告模板

```markdown
## 结论

通过 / 有条件通过 / 不通过。用一句话说明最主要原因。

## 证据

- 对话记录：
- 项目：
- Electron 验收：
- 关键工具轨迹：

## 打分

| 维度 | 分数 | 说明 |
| --- | ---: | --- |
| 真实性 |  |  |
| 私人感 |  |  |
| 情绪弧线 |  |  |
| 机关匹配 |  |  |
| 默认视觉 |  |  |
| 交互收益 |  |  |
| 文案质感 |  |  |
| 素材使用 |  |  |
| 可编辑性 |  |  |
| 工具可靠性 |  |  |

## 发现

1. 严重程度、失败代码、证据、影响。
2. 严重程度、失败代码、证据、影响。

## 根因

- System prompt：
- 项目 skill：
- App tools：
- Runtime / test harness：
- 产品 UX：
- 输入样本：

## 建议改动

1. 最小但应该能改善下一轮 eval 的改动。
2. 如何验证这个改动真的有效。
```

## 优化判断

- 先把 `eval-summary.mjs` 的 Markdown 输出贴入工作区或报告草稿，再补人工判断。
- 报告里的 Evidence 尽量引用 summary 的 `toolTrace`、`structure`、`qualitySignals` 和真实 Electron 观察，不要只引用最终回复。
- 如果 summary 报出 hard gate candidate，先检查原始 JSONL 或项目文件；确认后再写成正式 finding。
- 如果流程合规弱，先改 system prompt 或项目 skill，再调文案。
- 如果结构合法但记忆书很平，先加入 memory map、文案质量门槛和机关选择理由，再写页面。
- 如果素材 description 泄漏进正文，加入明确反例，并自动检查 description 复用。
- 如果交互能动但很随意，要求每个机关说明它服务的情绪动作。
- 如果 Electron 验收太慢，可以自动收集证据，但每个视觉结论仍保留一次真实 Electron pass。
- 如果分析耗时过长，先生成固定 summary：工具调用、直接写入、页面列表、可见文案、warnings、Electron 观察、最终回复声明。
