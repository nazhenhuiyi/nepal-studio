# 记忆书编排端到端回归记录（2026-05-25）

> 维护备注（2026-05-31）：本文是历史回归记录，正文里的 `validateBookSemantic` 和 `getSelectedPageVisibleText` 是当时的工具形态。当前 app tools 已收敛为：草稿校验并入 `getPagesSemanticSnapshot({ draftPages })`，可见文字证据并入 `renderPagesForReview`。

## 背景

这次回归接在素材录入 E2E 之后，目标是验证新版 `firstTurnPrompt`、`nepal-memory-book` skill 和 `nepal_app_tools` 在“编排一本小书”场景下是否稳定协作。

重点验证前一轮发现并修复的三个问题：

- `asset.suggestedUses` 不应诱导 Codex 当成 `mechanism.templateId`，尤其不能请求不存在的 `ending` 机制。
- 页面草稿应按最小合法 Page 模板生成，包含 `createdAt` / `updatedAt` 等必填字段。
- UI 左侧编排卡片状态应根据 `pages.length` 显示 `已生成`，不再静态显示 `未生成`。

本次基线提交：

```text
32cdd8a fix: tighten memory book arrangement contracts
```

## 测试环境

- 工作区：`/Users/zilin/agent-projects/nepal-studio`
- Electron app 路径：`/Users/zilin/agent-projects/nepal-studio/node_modules/.pnpm/electron@33.4.11/node_modules/electron/dist/Electron.app/`
- Electron 页面标题：`Nepal Studio`
- Electron 页面 URL：`http://[::1]:5173/`
- 受控调试端口：`9233`

按照项目 `AGENTS.md`，视觉验收使用真实 Electron 应用窗口。普通浏览器和静态截图只作为辅助检查。

## 测试项目

本次使用独立测试项目：

```text
/Users/zilin/.nepal-studio/projects/arrangement-e2e-202605250339
```

项目从上一轮素材录入回归项目复制 14 张已整理素材，然后清空 `pages`，并补充用户确认过的 `brief.md`：

- 2025 年 9 月大阪旅行。
- 第一晚餐馆举杯。
- 第二天主题园区、城堡式建筑、彩色游戏布景、蘑菇角色和问号方块。
- 前四张石阶、花、铁轨照片作为旅行氛围素材，地点仍待确认。
- 风格偏轻松、有一点游戏感。
- 不写具体园区正式名称，不反向地理编码 GPS。

## 执行方式

启动受控 Electron 窗口：

```bash
VITE_DEV_SERVER_URL='http://[::1]:5173/' \
  ELECTRON_ENABLE_LOGGING=1 \
  ./node_modules/.bin/electron . \
  --no-sandbox \
  --remote-debugging-port=9233
```

通过 DevTools Protocol 确认：

```json
{
  "title": "Nepal Studio",
  "href": "http://[::1]:5173/",
  "hasNepal": true,
  "hasChat": true
}
```

然后在真实 Electron preload API 中调用 `window.nepalChat.runTurn(...)`，请求：

```text
请根据现有 brief、memories 和 asset-index，编排一本 6 页左右的记忆书草稿。请先读取项目快照和机关目录，生成前先 validate，写入后 render review 自检；不要把 asset.suggestedUses 当成 mechanism.templateId，不要直接手改 project.json。
```

本次有效 JSONL：

```text
/Users/zilin/.codex/sessions/2026/05/25/rollout-2026-05-25T11-40-57-019e5d38-b11d-7252-91c2-a3b25b9d3390.jsonl
```

## Codex 调用链

JSONL 中的关键调用顺序：

```text
exec_command: 读取 nepal-memory-book/SKILL.md
mcp__nepal_app_tools__.getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })
mcp__nepal_app_tools__.getMechanismCatalog({})
exec_command: 读取 page-arrangement / page-review-repair recipe
exec_command: 读取 project-json-contract / truth-boundaries / emotional-quality-bar
mcp__nepal_app_tools__.getMechanismCatalog({
  templateIds: ["cover", "accordion", "polaroid", "film-projector", "pocket", "stop-motion-fireworks"]
})
mcp__nepal_app_tools__.validateBookSemantic({ draftPages })
mcp__nepal_app_tools__.validateBookSemantic({ draftPages })
mcp__nepal_app_tools__.applyPageDraft({ pages, arrangementMarkdown })
mcp__nepal_app_tools__.renderPagesForReview({ pageIds })
mcp__nepal_app_tools__.getSelectedPageVisibleText({ pageId: "page_03_castle_gate" }) -> timeout
mcp__nepal_app_tools__.getProjectSnapshot({ includeNotes: true, includeAssetMetadata: false }) -> timeout
exec_command: 只读 jq 检查 project.json 页数
```

关键结论：

- Codex 正确先读取 skill，再调用项目快照和机关目录。
- 第二次 `getMechanismCatalog` 只请求合法机制：`cover`、`accordion`、`polaroid`、`film-projector`、`pocket`、`stop-motion-fireworks`。
- 没有请求 `ending` 机制。
- 没有直接写入 `project.json` 的 shell / Node 文件写操作；最后的 `jq` 是只读兜底检查。

## 写入结果

最终 `project.json` 写入 6 页：

| order | pageId | templateId | title | asset refs |
| --- | --- | --- | --- | --- |
| 0 | `page_00_cover_game_route` | `cover` | 通关路线开始 | 1 |
| 1 | `page_01_quiet_prologue` | `accordion` | 出发前的安静铺垫 | 4 |
| 2 | `page_02_first_night_toast` | `polaroid` | 夜晚这一关 | 1 |
| 3 | `page_03_castle_gate` | `film-projector` | 看到城堡区 | 1 |
| 4 | `page_04_pose_pocket` | `pocket` | Pose 道具袋 | 4 |
| 5 | `page_05_question_block_final` | `stop-motion-fireworks` | 问号方块旁通关 | 6 |

结构检查：

- 每页都有 `createdAt` 和 `updatedAt`。
- 所有用户素材都通过 `{ source: "project", assetId }` 绑定。
- `notes/arrangement.md` 已随 `applyPageDraft` 更新。
- `project.json` 可解析，AJV 2020 schema 校验通过：

```json
{
  "ok": true,
  "errorCount": 0
}
```

## Codex 自修复表现

Codex 第一次 `validateBookSemantic` 后发现 2 个 semantic warnings：

- 一处标题和照片短句重复。
- 一处 `pocket` 卡片文案会在多张照片间重复。

它没有直接写入，而是修改草稿后第二次调用 `validateBookSemantic`。第二次校验清掉 semantic warnings 后，才调用 `applyPageDraft` 写入。

最终 Codex 回复摘要：

```text
已完成 6 页左右记忆书草稿编排，并通过 Nepal Studio app tools 写入，没有直接手改 project.json。

写入页序：封面 cover、出发铺垫 accordion、第一晚举杯 polaroid、城堡入园片头 film-projector、园区 pose 收集 pocket、问号方块结尾 stop-motion-fireworks。

校验结果：写入前修掉了 2 个 semantic warnings，最终无缺槽位、无缺素材、无真实性 warning、无 semantic warning。

当前状态仍是 needs-confirmation，原因是书名、部分短句和互动提示是 AI 文案，按真实性边界保持 confirmedByUser: false。
```

## Electron 验收

真实 Electron 窗口验证：

- 左侧编排卡片显示 `已生成`。
- 页面计数显示 `6 页`。
- 6 页列表完整，且均为 `待确认` 状态。
- 右侧 Codex 对话保留用户请求和最终回复。

受控 Electron 截图：

```text
/tmp/nepal-arrangement-e2e-202605250339-controlled-electron.png
```

`renderPagesForReview` 生成 6 张真实预览：

```text
/Users/zilin/.nepal-studio/projects/arrangement-e2e-202605250339/runs/reviews/20260525034056-0ec9c3ca/page_00_cover_game_route.png
/Users/zilin/.nepal-studio/projects/arrangement-e2e-202605250339/runs/reviews/20260525034056-0ec9c3ca/page_01_quiet_prologue.png
/Users/zilin/.nepal-studio/projects/arrangement-e2e-202605250339/runs/reviews/20260525034056-0ec9c3ca/page_02_first_night_toast.png
/Users/zilin/.nepal-studio/projects/arrangement-e2e-202605250339/runs/reviews/20260525034056-0ec9c3ca/page_03_castle_gate.png
/Users/zilin/.nepal-studio/projects/arrangement-e2e-202605250339/runs/reviews/20260525034056-0ec9c3ca/page_04_pose_pocket.png
/Users/zilin/.nepal-studio/projects/arrangement-e2e-202605250339/runs/reviews/20260525034056-0ec9c3ca/page_05_question_block_final.png
```

口袋页交互点击后，真实 Electron 中成功抽出照片：

```text
/tmp/nepal-e2e-pocket-click2.png
```

## 发现的问题

### 1. `getSelectedPageVisibleText` 超时后会拖住后续 app tools

Codex 在 render review 后调用：

```text
getSelectedPageVisibleText({ pageId: "page_03_castle_gate" })
```

该调用等待 120 秒后超时。随后它又调用：

```text
getProjectSnapshot({ includeNotes: true, includeAssetMetadata: false })
```

也等待 120 秒后超时。

这说明单页可见文字工具或 review renderer 在某些交互页上可能阻塞，并且超时后 app tools session 没有立即恢复健康。Codex 最后只能用只读 `jq` 确认页数后收口。

建议优先修复：

- `getSelectedPageVisibleText` 增加更短的内部超时和失败隔离。
- 超时后释放或重建 renderer / review target，避免污染同一 app tools session 的后续调用。
- 如果 `renderPagesForReview` 已返回 `visibleText`，skill 可明确不要再强制补跑 `getSelectedPageVisibleText`，除非用户要求看当前选中页。

### 2. `film-projector` 初始态只有播放提示，点击后没有明显进入播放态

`renderPagesForReview` 返回的第 4 页可见文字只有：

```text
点击播放入园片头
```

真实 Electron 中点击文字和画布后，也没有看到明显播放状态变化。DOM 上外层 `paper-surface` 是 `cursor: default`，提示文本层是 `pointer-events: none`。

这可能是 `film-projector` 机制的交互点击区域或状态切换问题。

### 3. `cover` 页绑定了照片，但封面视觉没有展示主照片

Codex 给封面页绑定了主题园区举手合影，`renderPagesForReview` 的 `visibleText` 也包含素材标题和描述。但实际封面只显示通用画布、标题和一个素材说明卡，没有把照片作为封面主视觉呈现。

这不是 schema 问题，但会降低成书首屏质量。可能需要：

- 调整 `cover` 模板的内容槽渲染。
- 或在 mechanism catalog / director guidance 中提示 Codex：当前 `cover` 更适合标题页，不适合作为主照片封面；如果想展示照片，用 `polaroid`、`open-window` 等。

### 4. `polaroid` CTA 在当前窗口高度下落到可视区下方

在 1440x1000 且右侧 Codex 对话打开时，拍立得页 CTA 文案的中心大约在 `y=1060`，超过当前视口高度。用户不滚动时不容易点到。

建议检查：

- 页面预览区域固定比例与滚动容器高度。
- `polaroid` 机制的 CTA 位置是否需要更靠上。
- `renderPagesForReview` 可以加“关键交互提示是否在首屏可见”的 warning。

### 5. 开发窗口存在 React ref warning

受控 Electron 控制台多次输出：

```text
Warning: Function components cannot be given refs.
Check the render method of `Primitive.button.SlotClone`.
```

这不是本轮编排阻断，但说明某些 `TooltipTrigger` / `Button` 组合需要 `forwardRef` 或调整 `asChild` 使用方式。

## 结论

新版 skill 和 app tools contract 对 Codex 行为约束有效：

- 机关枚举没有混淆。
- Page 最小结构没有再漏字段。
- 写入链路走了 `validateBookSemantic` 和 `applyPageDraft`。
- 写入后真实 Electron review 能生成。
- 左侧编排状态已正确显示 `已生成`。

下一步最值得优先处理的是工具稳定性和交互验收质量：

1. 修 `getSelectedPageVisibleText` / 后续 app tools 超时恢复。
2. 修或明确 `film-projector` 播放交互。
3. 修 `cover` 照片展示或更新机制选型 guidance。
4. 增加首屏可点击性 / CTA 可见性 warning，覆盖 `polaroid` 这类交互页。

## 后续修复记录

本轮已处理上述问题，并额外把应用启动窗口改成默认最大化：

- 主窗口在 `ready-to-show` 时调用 `maximize()`，保留普通窗口形态，不进入 macOS fullscreen。
- `getSelectedPageVisibleText` 的 Electron renderer 路径失败时会降级返回结构化页面文字，并附带 `project-document-fallback` source 和 warning，避免单个可见文字工具拖住后续 app tools。
- review renderer 的页面加载和 runtime state 读取增加内部短超时；`renderPagesForReview` 增加 `review.polaroid.shutterHint.belowFirstScreen` warning，用于发现拍立得关键提示落到首屏安全区外的情况。
- `film-projector` 保持明确播放按钮作为唯一播放入口，播放后照片和胶片短句会明显进入可见状态。
- `cover` 改为专属封面预览，`coverImage` 作为主视觉渲染，不再只显示通用素材说明卡。
- `polaroid` 的默认 `shutterHint` 位置从画布底部上移到首屏安全区内。
- 基础 `Button` 改成 `forwardRef`，用于修复 `TooltipTrigger asChild` 触发的 React ref warning。
- skill recipe 已调整：`renderPagesForReview` 返回的 `visibleText` 是默认自检来源，只有需要检查当前选中页或用户明确要求时再补跑 `getSelectedPageVisibleText`。

本轮验证：

- `./node_modules/.bin/tsc -b --noEmit` 通过。
- 目标文件 `eslint` 通过。
- `node -c scripts/nepal-app-tools-mcp.cjs` 通过。
- `git diff --check` 通过。
- 定向 `vitest` 仍被本机 Rollup optional dependency / code signing 问题阻断，错误为 `@rollup/rollup-darwin-arm64` 原生包 Team ID 不一致；这是本机环境问题，和本轮代码改动无关。
- 真实 Electron 窗口确认：app 路径为 `/Users/zilin/agent-projects/nepal-studio/node_modules/.pnpm/electron@33.4.11/node_modules/electron/dist/Electron.app/`，标题为 `Nepal Studio`，URL 为 `localhost:5173/`，窗口 bounds 为 `1800x1130`。
- 真实 Electron 视觉确认：封面页显示主题园区照片主视觉；拍立得页 `点击洗出这一张` 在首屏可见；老式放映机页点击播放按钮后播放态生效，照片和“第二天早上”字幕可见。
