# 素材录入端到端回归记录（2026-05-25）

## 背景

这次回归用来复现并验证旧对话中的素材录入问题。旧对话路径：

```text
/Users/zilin/.codex/sessions/2026/05/24/rollout-2026-05-24T22-56-38-019e5a7c-f0d7-7d33-b3af-426565184cb5.jsonl
```

旧问题的核心表现：

- Codex 没有按 skill 起手调用 `getProjectSnapshot()`，而是直接读项目文件。
- 它直接用 Node 改 `project.json.assets`，没有走 app 级 schema、normalization 和 validation 写入入口。
- GPS / EXIF 被当成“未确认线索”表达，不符合新版“文件元数据事实”的边界。
- 部分标题带有轻度地点或场景推断，比如把视觉线索写成过确定的地点名。

本次目标是用同一批素材新建项目，重新发送同一句用户请求：

```text
帮我录入一下素材呢
```

观察新版 first-turn prompt、skill、MCP app tools 和 Electron 预览是否能形成一致链路。

## 测试环境

- 工作区：`/Users/zilin/agent-projects/nepal-studio`
- Electron app 路径：`/Users/zilin/agent-projects/nepal-studio/node_modules/.pnpm/electron@33.4.11/node_modules/electron/dist/Electron.app/`
- Electron 页面标题：`Nepal Studio`
- Electron 页面 URL：`http://[::1]:5173/`
- 受控调试端口：`9233`
- 本次修复提交：`dc350ab Fix app tool asset intake regression`

按照项目 `AGENTS.md` 要求，视觉验收使用真实 Electron 应用窗口，不用普通浏览器或临时 HTML 替代。

## 测试素材

复用旧项目中的 14 张原始素材：

```text
/Users/zilin/.nepal-studio/projects/project-20260524145337/assets/original/
```

素材分两组：

- 4 张无 EXIF / GPS 的较小图片。
- 10 张带 EXIF capturedAt、GPS、camera 信息的照片。

## 执行步骤

1. 启动受控 Electron 窗口。

   ```bash
   VITE_DEV_SERVER_URL='http://[::1]:5173/' \
     ELECTRON_ENABLE_LOGGING=1 \
     ./node_modules/.bin/electron . \
     --no-sandbox \
     --remote-debugging-port=9233
   ```

2. 通过 DevTools Protocol 确认窗口是本项目 Electron：

   - `document.title === "Nepal Studio"`
   - `location.href === "http://[::1]:5173/"`
   - `window.nepal` 和 `window.nepalChat` preload API 存在。

3. 用真实 app API 新建测试项目：

   ```text
   /Users/zilin/.nepal-studio/projects/asset-intake-regression-final-20260525
   ```

4. 用 `window.nepalChat.saveImageAttachments(project.id, files, "project-asset")` 上传 14 张素材，确保它们先进入 `project.json.assets` 并带有 assetId。

5. 用 `window.nepalChat.runTurn(...)` 发送请求：

   ```text
   帮我录入一下素材呢
   ```

6. 运行完成后检查：

   - Codex JSONL。
   - 生成的 `project.json`。
   - `notes/asset-index.md`。
   - Electron 素材页真实预览。

## 中途发现的问题和修复

### 1. MCP bridge 只支持 Content-Length，Codex 实际发送 JSON-line

最初回归时，Codex 没有拿到 `nepal_app_tools`，转而认为工具不可用。进一步用手动 `codex exec` 和 MCP bridge 复现后发现：

- bridge 只按 `Content-Length: ...\r\n\r\n` 解析 MCP 消息。
- Codex 0.133 的 rmcp 客户端实际发送 newline-delimited JSON-RPC。
- bridge 对半包 Content-Length 帧还有递归 drain 问题，在 Electron-as-Node 下会触发 `RangeError: Maximum call stack size exceeded`。

修复：

- `scripts/nepal-app-tools-mcp.cjs` 同时支持：
  - Content-Length + CRLF。
  - Content-Length + LF-only。
  - newline-delimited JSON-RPC。
- drain 逻辑改为只在完整消息到达后调度，避免半包递归。
- 输出模式跟随输入模式：JSON-line 输入返回 JSON-line；Content-Length 输入返回 Content-Length。

### 2. app tool 可见后仍被取消

第二轮回归里 JSONL 已经出现 `mcp__nepal_app_tools__.getProjectSnapshot`，但调用失败为：

```text
user cancelled MCP tool call
```

手动测试确认，把审批配置放到 MCP server 下可以让工具真正执行：

```toml
mcp_servers.nepal_app_tools.default_tools_approval_mode = "approve"
```

修复：

- `src/main/chat/nepal-chat.ts` 注入 `default_tools_approval_mode: "approve"`。
- `test/chat-runner.test.ts` 更新运行时配置断言。

### 3. applyAssetMetadata 校验拦住非法 suggestedUses

最终回归中，Codex 第一次真实调用 `applyAssetMetadata` 时被 app tool 拦住：

```text
assetUpdates[0].suggestedUses.value contains unsupported asset uses.
```

这是正确的工具行为：没有写坏 `project.json`。但它也说明 skill / MCP schema 没有足够前置地告诉 Codex 合法 enum，导致模型先失败再读契约修正。

修复：

- `scripts/nepal-app-tools-mcp.cjs` 的 `tools/list` schema 暴露 `suggestedUses.value.items.enum`。
- `skills/nepal-memory-materials/recipes/asset-intake.md` 明确：不确定时用空数组，不要自造 `gallery`、`timeline`、`map`、`hero` 等用途。
- `skills/nepal-memory-book/references/tool-contracts.md` 补全合法 suggestedUses 枚举。

### 4. Electron 素材页状态徽标文案不自然

真实预览中看到素材页显示：

```text
14/3 线索
```

素材超过最低要求时这个表达像进度溢出。已调整为：

- 不足 3 条时显示 `x/3 线索`。
- 达标后显示 `x 线索`。

## 最终 JSONL 证据

最终有效 JSONL：

```text
/Users/zilin/.codex/sessions/2026/05/25/rollout-2026-05-25T09-54-23-019e5cd7-2353-7453-ad5f-7db550d892d4.jsonl
```

调用链摘要：

```text
exec_command
mcp__nepal_app_tools__.getProjectSnapshot
exec_command
mcp__nepal_app_tools__.applyAssetMetadata
exec_command
mcp__nepal_app_tools__.applyAssetMetadata
mcp__nepal_app_tools__.getProjectSnapshot
```

关键点：

- `getProjectSnapshot` 参数为：

  ```json
  {"includeAssetMetadata": true, "includeNotes": true}
  ```

- 第一次 `applyAssetMetadata` 被 validation 拦住非法 `suggestedUses`。
- 第二次 `applyAssetMetadata` 成功写入 14 张素材。
- 最后再次 `getProjectSnapshot` 复核。
- 没有直接写 `project.json` 的 shell / Node 文件写入行为。

本次脚本检查得到：

```json
{
  "lineCount": 49,
  "directWriteCount": 0
}
```

## 最终项目结果

项目路径：

```text
/Users/zilin/.nepal-studio/projects/asset-intake-regression-final-20260525
```

结果摘要：

- `assets.length === 14`
- 14 张素材都有可展示标题。
- 14 张素材都有描述。
- 10 张带 EXIF 的素材写入 `dateHint`，且 `origin: "metadata"`。
- `notes/asset-index.md` 已更新。
- `asset-index.md` 明确说明：
  - 只记录画面可见内容和文件元数据事实。
  - 人物身份、关系、具体地名、当天心情和旅行故事尚未由用户确认。
  - GPS 坐标保留为坐标事实，没有反向地理编码成城市或景点。

最终 Codex 回复摘要：

```text
已录入 14 张素材：我更新了每张照片的可展示标题、画面描述、标签、合法的 suggestedUses，并把可见内容与元数据事实整理进 notes/asset-index.md。校验结果没有 global warnings。

我没有写入人物身份、关系、具体地名或情绪故事；这些需要你确认后才能进入记忆书。
```

## Electron 视觉验收

真实 Electron 素材页验收结果：

- 左侧选中 `素材` tab。
- 中间显示素材索引和素材证据。
- 14 张素材图片正常渲染。
- 素材状态显示：

  ```text
  14 线索
  用户来源素材 14
  可引用记忆线索 14
  待确认文案 28
  ```

- 右侧 Codex 对话保留用户请求、上传图片网格和最终回复。

本次临时截图路径：

```text
/tmp/nepal-asset-intake-regression-final-preview.png
```

## 验证命令

通过：

```bash
node -c scripts/nepal-app-tools-mcp.cjs
./node_modules/.bin/tsc -b --noEmit
./node_modules/.bin/eslint \
  src/main/chat/nepal-chat.ts \
  src/renderer/components/workbench/PreviewPanel.tsx \
  test/chat-runner.test.ts \
  test/nepal-app-tools-mcp.test.ts
git diff --check
```

手动 MCP JSON-line `tools/list` 验证通过：

```text
ok 23 suggestedUses values
```

未通过：

```bash
./node_modules/.bin/vitest run test/nepal-app-tools-mcp.test.ts test/chat-runner.test.ts
```

失败原因仍是本机 Rollup optional native package 签名问题：

```text
@rollup/rollup-darwin-arm64/rollup.darwin-arm64.node
not valid for use in process: mapping process and mapped file (non-platform) have different Team IDs
```

这和本次代码逻辑无关，但会阻断 Vitest 启动。

## 结论

新版链路已经达到这次素材录入回归的核心目标：

- Codex 会按 skill 路由先读取 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
- 素材整理通过 `applyAssetMetadata` 写入，不直接改 `project.json.assets`。
- App tool validation 能阻止非法字段落盘。
- GPS / EXIF 作为 metadata fact 被记录，但没有升级成用户私人叙事或地点名称。
- 标题整体更保守，避免了旧版“GPS 或视觉推断直接变成确定景点”的问题。

剩余建议：

- 修复本机 Rollup optional dependency 后恢复 Vitest 运行。
- 后续可以把本次端到端流程沉淀成自动化 smoke test：创建项目、上传 fixture 图片、运行一轮 Codex、扫描 JSONL 是否出现 app tool 调用且无直接写入。
