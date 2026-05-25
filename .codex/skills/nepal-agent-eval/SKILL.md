---
name: nepal-agent-eval
description: 在 Nepal Studio 项目中复盘或评估 agent 运行效果时使用，尤其是分析 Codex JSONL 对话记录、app tool 调用轨迹、eval/ 原始素材 fixture、记忆书 project.json、notes、渲染预览、Electron 真实交互验收，以及诊断生成结果为什么机械、不动人或无法作为端到端 eval 样本通过。也用于把失败归因到 system prompt、项目 skill、app tools、验证流程或产品交互，并产出可执行的优化建议。
---

# Nepal Agent Eval

## 目标

这个 skill 用来把一次 Nepal Studio agent 运行从“最后看起来完成了”拆成可审计的证据链。评估重点不是 agent 有没有生成一本书，而是它是否遵守流程、产物是否真实可编辑、视觉交互是否在 Electron 中可用，以及记忆书是否有私人感和情绪价值。

## 起手动作

1. 明确 eval 输入：用户请求、Codex JSONL、项目目录、生成后的 `project.json`、notes、review PNG、Electron 实测结果、当前 git 状态和本轮改动目标。
2. 如果用户提到原始素材、fixture、`eval/` 或要重跑 E2E，先查看 `eval/<case>/README.md`、`manifest.json`、`seed-notes/` 和 `source-assets/`。这些是本地 gitignored 输入样本，不是生成后的项目。
3. 如果有 JSONL 或项目目录，先运行只读 summary 脚本获取硬证据：

   ```bash
   pnpm eval:agent -- --session /path/to/session.jsonl --project /path/to/project
   ```

4. 如果是正式评估或要产出文档，读 `docs/agent-eval-playbook.md`；需要细则、打分表或模板时读 `references/eval-checklist.md`。
5. 如果评估记忆书生成流程，同时读 `skills/nepal-memory-book/SKILL.md` 和本轮相关 recipe/reference，判断 agent 是否遵守该 skill。
6. 不要只相信 summary 或最终回复。summary 只负责加速证据抽取；Electron 验收、文案品味、私人感和根因判断仍需人工或 agent 复核。

## Eval Fixture 使用

`eval/` 保存可复用的本地 E2E 输入样本，顶层目录被 git 忽略，适合放私密或体积较大的原始素材。不要把这些素材挪进 `skills/`，也不要把 fixture 当成产品 skill。

使用 fixture 时保持三件事分开：原始输入样本、agent 新建或打开的 `.nepal-studio/projects/<id>` 项目、以及本次 JSONL/截图/报告证据。报告里写清楚 fixture id 和项目路径。

当前大阪主题园区样本位于 `eval/osaka-theme-park-20260525/`：

- `source-assets/`：14 张原始照片。
- `seed-notes/brief.md` 和 `seed-notes/memories.md`：用户确认事实与编排偏好。
- `seed-notes/asset-index.reference.md`：一次素材录入的参考文本；asset id 重新上传后会变化，只能作为画面事实和元数据证据，不能直接 patch 到项目。
- 关键边界：可以写“大阪”“主题园区”“城堡区”“问号方块”，不要写具体园区正式名称，除非用户或素材明确确认。
- 目标形态：约 6 页、playful、像游戏通关路线，页序从安静出发/第一晚碰杯，到城堡和主题园区 pose，最后落在问号方块合影。

重跑 arrangement E2E 时，创建干净 Nepal Studio 项目，上传 `source-assets/`，运行素材录入或对照参考索引，把 brief/memories 作为确认事实输入，再运行编排 agent。评估素材使用时按画面、标题、元数据和 source path 对齐，不按旧 asset id 对齐。

## 六层评估

每次 eval 都按六层拆开，不要把问题笼统归因为“模型不行”。

- 轨迹合规：是否读取项目 skill、调用 snapshot/catalog/validate/apply/render，是否如实处理工具失败。
- 结构正确：页数、template、required slots、asset refs、truth metadata、状态标记是否可被产品继续处理。
- 内容语义快照：每页实际意图、story、slot 内容、素材标题/描述/source path、truth 边界和 warning 是否能从 `getPagesSemanticSnapshot()` 或 `pnpm eval:agent` 里读出来。
- 视觉交互：必须按项目 `AGENTS.md` 打开真实 Electron app 验收；Chrome/Vite/静态 PNG 只能辅助排查。
- 内容质量：文案是否私人、克制、具体；是否泄漏 asset description；机关是否服务记忆而不是展示机制。
- 用户价值：用户是否知道下一步该确认什么、补什么、替换什么；最终回复是否诚实区分完成度和风险。

## Electron 验收底线

涉及界面、动效、机关预览、点击、遮挡、缩放或图片渲染时，必须验证真实 Electron 窗口：

- 应用路径包含 `/Users/zilin/agent-projects/nepal-studio/`。
- 窗口标题是 `Nepal Studio`。
- 页面 URL 是 `localhost:5173/` 或当前 Electron app 实际加载地址。
- 优先使用完整 Electron app 路径，而不是只凭 `Electron` 泛名。
- 不要误把默认欢迎页、其他项目窗口或 `.codex/worktrees/` 窗口当成本项目。

## 分析方法

先做证据摘要，再做质量判断。优先使用 `pnpm eval:agent` 抽取 JSONL、工具调用、shell 写入、错误/超时、最终回复、semantic content snapshot、每页 template、asset refs、状态、可见文字候选和 review 结果。

summary 脚本只标记 `hardGateCandidates`，不直接宣判失败；你需要结合真实 Electron 观察、项目 notes、fixture seed notes 和用户目标确认是否真的命中 hard gate。

把“结构有效”和“质量足够好”分开写结论。通过 schema 只能说明没有破坏项目，不代表能打动人。

常见问题要显式标注：`workflow_skip`、`schema_break`、`truth_boundary_error`、`mechanical_copy`、`weak_personalization`、`mechanism_mismatch`、`hidden_primary_asset`、`interaction_not_verified`、`over_completion`、`tool_timeout_blindness`。

## 输出格式

评估报告优先短而硬：

- Verdict：是否通过；如果不通过，最主要的阻断原因是什么。
- Evidence：引用 fixture id、JSONL、项目文件、工具输出或 Electron 观察到的事实。
- Scores：按真实性、私人感、情绪弧线、机关匹配、默认视觉、交互收益、文案质感、素材使用、可编辑性、工具可靠性打 0-4 分。
- Root Causes：分别归因到 system prompt、project skill、app tool、runtime/test harness、产品 UX 或样本输入。
- Actions：列出下一轮最小改动，优先能被 eval 直接验证的改动。

如果用户要求“优化流程”或“整理 eval 文档”，先输出评估发现和流程改动建议；只有用户明确要求实现时，才修改 prompt、skill、tools 或测试。
