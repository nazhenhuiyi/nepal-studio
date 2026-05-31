# Nepal Studio 代码结构与数据流导读

这份文档按当前实现梳理，不是早期设计草案。目标是让你读代码时能先抓住主干：Electron 壳怎么启动，renderer 怎么维护工作台状态，项目数据怎么落盘，Codex/app tools 怎么写入，页面又如何被渲染、检查和发布。

## 一句话总览

Nepal Studio 是一个本地优先的 Electron + React 应用。用户在 renderer 的工作台里创建/打开一本记忆书，所有文件系统能力通过 preload 暴露的 `window.nepal`、`window.nepalChat`、`window.nepalLibrary` 进入 Electron main process；main process 读写本地项目目录、运行 Codex SDK、启动 app tools MCP 桥，并把 `project.json`、notes、素材、对话记录和 review 截图保存在本地数据目录里。

```mermaid
flowchart LR
  User["用户操作"]
  Renderer["React renderer\n工作台 / 预览 / 素材库"]
  Preload["preload bridge\nwindow.nepal*"]
  Main["Electron main\nIPC / 文件系统 / Codex"]
  Project["本地项目目录\nproject.json / notes / assets / runs"]
  Shared["shared contracts\n类型 / schema / 机制模板 / prompt"]
  Codex["Codex SDK\n项目创作 agent"]
  Tools["nepal_app_tools\n安全读写与 Electron review"]

  User --> Renderer
  Renderer --> Preload
  Preload --> Main
  Main --> Project
  Renderer --> Shared
  Main --> Shared
  Main --> Codex
  Codex --> Tools
  Tools --> Main
  Tools --> Project
```

## 先读哪些文件

如果你第一次进仓库，建议按这个顺序看：

1. `src/main/index.ts`：Electron 启动、`nepal-local://` 文件协议、IPC 注册、主窗口加载。
2. `src/preload/index.ts`、`src/preload/api.ts`、`src/preload/chat-api.ts`、`src/preload/library-api.ts`：renderer 可以调用哪些桌面 API。
3. `src/renderer/app/App.tsx`、`src/renderer/app/WorkbenchShell.tsx`、`src/renderer/app/workbench-context.ts`、`src/renderer/app/workbench-workspace-state.ts`：renderer 入口、工作台状态中心和纯状态工具。
4. `src/shared/types/*.ts`：项目核心数据结构，尤其是 `project.ts`、`asset.ts`、`page.ts`、`mechanism.ts`、`chat.ts`、`layout.ts`。
5. `src/main/project/project-paths.ts`、`src/main/project/project-document-store.ts`、`src/main/project/project-state-store.ts`：项目目录、`project.json`、应用级 `state.json`。
6. `src/main/chat/nepal-chat.ts`、`src/main/codex/codex-runner.ts`、`src/main/app-tools/nepal-app-tools.ts`：右侧 Codex 对话如何读写项目。
7. `src/shared/mechanisms/templates.ts`、`src/renderer/components/mechanisms/preview/MechanismPreview.tsx`：页面机制合同和实际预览渲染。

## 仓库结构

```text
src/
  main/       Electron main process：窗口、协议、IPC、文件系统、Codex、app tools
  preload/    Electron 安全桥：把有限 API 暴露到 window
  renderer/   React UI：工作台、聊天面板、素材库、页面预览、成书翻页
  shared/     main/preload/renderer 共用：类型、schema、校验、机制模板、prompt

docs/         产品、技术、架构和回归记录
skills/       会软链到用户记忆书项目的运行时创作 skills
.codex/skills 仓库内部研发/评估用 skills，不暴露给项目创作 agent
scripts/      app tools MCP 桥、素材生成辅助脚本、eval 汇总
test/         Vitest 覆盖 project、chat、library、schema、机制、发布等
```

`src/domain/` 和 `src/assets/` 当前没有代码文件，主要代码集中在 `main`、`preload`、`renderer`、`shared` 四层。

## 技术栈与构建边界

`package.json` 定义了主要脚本：

- `pnpm dev`：Vite + Electron 开发模式。
- `pnpm build`：TypeScript build + Vite build，输出 renderer 和 Electron bundle。
- `pnpm test`：Vitest。
- `pnpm lint`：ESLint。
- `pnpm dist`：构建后用 electron-builder 打包。

`vite.config.ts` 同时配置 renderer、Electron main 和 preload：

- renderer build 输出到 `dist/renderer`。
- main build 输出到 `dist-electron/main`。
- preload build 输出到 `dist-electron/preload`，文件名是 `index.cjs`。
- alias：`@` 指向 `src/renderer`，`@shared` 指向 `src/shared`。

## Electron 启动流程

入口是 `src/main/index.ts`。

```mermaid
sequenceDiagram
  participant App as Electron app
  participant Main as src/main/index.ts
  participant IPC as IPC handlers
  participant Window as BrowserWindow
  participant Renderer as React app

  App->>Main: app.whenReady()
  Main->>Main: registerLocalFileProtocol()
  Main->>IPC: registerProjectIpc()
  Main->>IPC: registerChatIpc()
  Main->>IPC: registerLibraryIpc()
  Main->>Window: createMainWindow()
  Window->>Renderer: load VITE_DEV_SERVER_URL or dist/renderer/index.html
```

两个细节很重要：

- `protocol.registerSchemesAsPrivileged()` 在模块加载阶段注册 `nepal-local`，`protocol.handle()` 在 `app.whenReady()` 后注册。
- `nepal-local://asset?path=...` 是 renderer 显示本地图片的协议。它要求绝对路径，但协议 handler 本身不限制必须在项目目录内；安全边界主要来自调用方的路径校验，以及 renderer 没有 Node/fs 能力。它支持 `variant=sdr`，macOS 上会用 `sips` 给 JPG/JPEG 生成 sRGB SDR 缓存到 Electron `userData/image-cache/sdr`；带 `v` 参数时会返回长期 immutable cache header。
- BrowserWindow 开启 `contextIsolation: true`、`nodeIntegration: false`。renderer 不能直接用 Node/fs，只能走 preload API。
- 主窗口初始 `show: false`，`ready-to-show` 后 maximize/show；`window.open` 统一交给 `shell.openExternal()`；macOS `activate` 时如果没有窗口会重建主窗口。

## Preload 暴露的三组 API

`src/preload/index.ts` 暴露：

- `window.nepal`：项目级 API，来自 `src/preload/api.ts`。
- `window.nepalChat`：项目内右侧 Codex 对话 API，来自 `src/preload/chat-api.ts`。
- `window.nepalLibrary`：全局素材库 API，来自 `src/preload/library-api.ts`。

这些 API 都只是 `ipcRenderer.invoke(...)` 的薄封装，channel 名称集中在 `src/shared/ipc/channels.ts`。

方法级清单：

```text
window.nepal
  loadLastProject()
  createProject(input)
  openProject()
  rememberProjectWorkspaceState(projectId, workspaceState)
  readProject(projectId)
  readProjectNotes(projectId)
  writeProject(projectId, document)
  deleteProjectAsset(projectId, assetId)
  publishProject(input)

window.nepalChat
  listConversations(projectId)
  loadConversation(projectId, conversationId)
  openConversationCodexJsonl(projectId, conversationId)
  saveImageAttachments(projectId, files, mode?)
  runTurn(payload, onProgress?)

window.nepalLibrary
  saveImageAttachments(files)
  listAssets()
  listConversations()
  loadConversation(conversationId)
  runTurn(payload, onProgress?)
  addAssetToProject(projectId, assetId)
```

### IPC channel 速查

`src/shared/ipc/channels.ts` 把 channel 分成三组，命名本身就表达数据边界：

| 分组 | channel 前缀 | preload API | main 注册点 | 主要职责 |
| --- | --- | --- | --- | --- |
| project | `project:*` | `window.nepal` | `registerProjectIpc()` | 项目创建/打开、读写 project.json、读 notes、删除素材、发布 |
| chat | `chat:*` | `window.nepalChat` | `registerChatIpc()` | 项目内 Codex 对话、项目附件保存、打开 Codex JSONL |
| library | `library:*` | `window.nepalLibrary` | `registerLibraryIpc()` | 全局素材库生成、素材库对话、加入当前项目 |

事件式进度只有两条：`chat:run-turn-progress` 和 `library:turn:progress`。preload 在 `runTurn(payload, onProgress)` 中生成 `requestId`，监听 progress channel，并在 invoke 完成后移除 listener。main 侧只在 payload 里带 `requestId` 时发送进度事件。

## Renderer 结构

renderer 入口是 `src/renderer/main.tsx`，实际路由判断在 `src/renderer/app/App.tsx`：

- 页面里有发布 payload 时，显示 `PublishedBookApp`。
- URL 参数 `?review=page` 时，显示 `ReviewPage`，供隐藏 Electron 窗口截图验收。
- 默认显示 `WorkbenchShell`。

`WorkbenchShell` 是当前 renderer 的状态中心；纯逻辑按语义拆在几个相邻模块里，避免组件文件继续膨胀：

- `workbench-context.ts`：当前 project/tab/page 上下文和 Codex context tag。
- `workbench-workspace-state.ts`：workspace state 持久化、恢复和 chat panel 状态比较。
- `workbench-chat-state.ts`：conversation 过滤、附件去 preview URL、progress 合并和错误格式化。
- `workbench-asset-state.ts`：生成素材前后的 asset id 集合、最新 AI 素材和项目素材附件构造。

它持有：

- 当前项目：`projectContext`、`projectDocument`、`projectNotes`。
- 当前工作区：`activeSurface`、`activeTab`、`chatPanelState`；当前页是 `projectContext?.pageId` 的派生值，不是单独 state。
- 聊天：`conversations`、`activeConversationId`、`messages`、`draft`、`attachments`、`progressEvents`。
- 运行态和反馈：`isBootstrapping`、`isProjectLoading`、`isRunning`、`isSavingAttachments`、`isPublishing`、`workspaceError`、`finishedBookSnapshot`、`recentGeneratedAssetId`、`projectAssetGenerationWarning`、创建项目 dialog 状态。

它把状态和写入函数放进 `WorkbenchContext`，下游组件通过专用 hook 拿需要的子集：

- `LeftSidebar`：工作区 tab、页面列表、素材生成入口。
- `PreviewPanel`：Memory/Assets/Arrangement 三个主工作区视图；素材页纯计算逻辑拆在 `asset-card-utils.ts`、`asset-generation-utils.ts` 和 `asset-review-utils.ts`。
- `CodexChatPanel`：右侧对话面板。
- `PageDetailPanel`：单页预览和编辑入口。
- `MechanismPreview`：实际页面画布渲染。

### WorkbenchShell 生命周期

`WorkbenchShell` 的启动和切换项目流程可以按这几个函数追：

```text
mount
  -> restoreLastProject()
  -> window.nepal.loadLastProject()
  -> activateProject(project)
      -> reloadProjectData(project.id)
          -> readProject(projectId)
          -> readProjectNotes(projectId)
      -> restoreWorkspaceState(project.workspaceState, document)
      -> listConversations(projectId)
      -> openConversation(first) or beginDraftConversation()
```

用户创建或打开项目后也会进入同一个 `activateProject()`，所以“恢复上次项目”和“用户显式打开项目”最终状态收敛到一处。

`CurrentProjectContext` 是发给 Codex 的当前环境，包含：

- `projectId`、`projectTitle`、`projectPath`。
- `currentTab`：`Assets`、`Memory` 或 `Arrangement`。
- `pageId`：只有 Arrangement 场景会带选中页。
- `selectionPaths`：给 Codex 的提示路径，不是权限系统。

`selectionPathsForTab()` 当前映射：

| tab | selection paths |
| --- | --- |
| `Memory` | `notes/brief.md` |
| `Assets` | `notes/asset-index.md`、`assets/original` |
| `Arrangement` | `notes/arrangement.md`、`project.json` |

### Context 与组件拆分

`WorkbenchContext.tsx` 没有存状态，只定义 context 形状和一组“窄 hook”。这样能避免所有子组件都拿整个工作台对象：

- `useWorkbenchProjectSelection()`：空项目态只关心创建/打开和错误。
- `useWorkbenchNavigation()`：左侧栏需要 tab、页面选择、素材生成入口。
- `useWorkbenchPreview()`：中间工作区需要 project document、notes、删除/写入能力。
- `useWorkbenchChat()`：右侧对话需要消息、附件、进度、草稿。
- `useWorkbenchDocumentWriter()`：页面编辑器只拿 `writePage`、`writeProjectDocument` 和变体生成。

这也是读 renderer 的一个捷径：先看 hook 返回值，就知道每块 UI 能改什么状态。

### Surface 与 workspace tab

顶部 `AppHeader` 控制 `activeSurface`：

- `Book`：正常项目工作台，显示 `BookWorkspacePage`。
- `Library`：全局素材库，显示 `AssetLibraryPage`。

Book surface 内部再由 `activeTab` 分三块：

- `Memory`：brief、readiness、下一步建议。
- `Assets`：项目素材盒、素材摘要、项目内生成素材。
- `Arrangement`：页面列表、单页详情、机制预览/编辑。

`BookWorkspacePage` 是 Book surface 的三栏布局：

```text
LeftSidebar(300px)
  + PreviewPanel(minmax)
  + CodexChatPanel(可拖宽 / 可折叠)
```

右侧 Codex 面板宽度和折叠状态存在 `chatPanelState`，并通过 workspace state 持久化到 `state.json`。旧 localStorage key 仍会被读取作为兼容初始值。

Arrangement 选页有一个默认策略：优先保留 `projectContext.pageId`，否则选第一张不是 `preview-ready` 的页，再否则选第一页。`PreviewPanel.ArrangementWorkspace` 会在当前选中页缺失时调用 `onSelectPage()` 把这个默认值写回 context。

## 本地数据目录

默认数据目录来自 `getNepalDataDirectory()`：

```text
~/.nepal-studio/
  state.json
  projects/
    <projectId>/
      metadata.json
      project.json
      notes/
        brief.md
        asset-index.md
        arrangement.md
      assets/
        original/          # scaffold 时创建
        references/chat/   # 上传参考图时按需创建
        generated/         # 生成或导入素材时按需创建
      runs/
        conversations.json # 首次对话时按需创建
        messages/
        reviews/
      .codex/
        skills -> <dataDirectory/.codex/skills 或 repo skills>
  library/
    library.json
    assets/
      generated/
      references/
    runs/
      conversations.json
      messages/
```

可以用环境变量覆盖：

- `NEPAL_STUDIO_DATA_DIR`：应用数据目录。
- `NEPAL_STUDIO_SKILLS_DIR`：项目 `.codex/skills` 指向的运行时 skills 目录。
- `NEPAL_APP_TOOLS_MCP_BRIDGE`：app tools MCP bridge 脚本路径。

注意仓库里的 `skills/` 会软链进用户项目，属于产品运行时创作 agent 的上下文；仓库内部 skill 要放 `.codex/skills/`。项目 scaffold 时会优先创建 `dataDirectory/.codex/skills -> repo skills`，再让项目 `.codex/skills` 指向这个 data-level link；如果找不到 skills 目录，就不会创建软链。

## 核心项目数据模型

运行时项目文件只有一本书需要渲染的数据，类型在 `src/shared/types`：

```text
NepalProjectDocument
  schemaVersion
  theme?
  assets: Asset[]
  pages: Page[]
  createdAt
  updatedAt

Asset
  id/type/origin
  title/description/text/dateHint/people/tags/suggestedUses: Field<T>
  file?
  capabilities?
  derivation?

Page
  id/order
  title/chapter/story: Field<string>
  mechanism: MechanismInstance
  layout?
  doodles?
  visualNote?/creatorNote?

MechanismInstance
  id/templateId/settings?
  content: Record<slotId, SlotValue>
  skin: { id, overrides? }
```

几个细字段读代码时很有用：

- `Asset.file` 保存项目内文件路径，也可能带 `width/height/sizeBytes/exif`；EXIF 里可有拍摄时间、相机和 `gps`。
- `Asset.capabilities` 描述素材能力，例如透明 cutout、纸娃娃、邮票、背景场景；`Asset.derivation` 记录 AI 派生素材的来源素材、recipe、model 和输出能力。旧项目可能还有 `derivation.prompt`，新登记不再把完整图片 prompt 写入 `project.json`。
- `AssetUse` 是页面里实际引用图片的形状：`ref` 指向 project/builtin asset，可选 `crop` 和 `focus` 给渲染器做裁切与主体位置。
- `Mechanism.settings` 当前用于 `emotionStaticVariant` 和 `songId`，分别服务 emotion-static 和 piano。
- `Page.layout.textNodes[].style` 是 `PageTextStyle`，包含颜色、字体族、字号、字重、行高和对齐。

`Field<T>` 是真实性边界的关键：

```ts
type Field<T> = {
  value: T
  origin: "user" | "ai" | "metadata"
  confirmedByUser: boolean
  sourceIds?: string[]
}
```

含义：

- `project.json` 保存可渲染状态。
- `notes/*.md` 保存创作上下文、素材开箱、编排说明、待确认问题。
- 页面引用素材时不写文件路径，而是写 `{ source: "project", assetId }` 或 `{ source: "builtin", id }`。
- `mechanism.content` 放真实内容槽位；`mechanism.skin.overrides` 放机关皮肤替换；`page.layout.decorations` 放页面装饰。

## 项目创建与打开

```mermaid
sequenceDiagram
  participant UI as WorkbenchShell
  participant API as window.nepal
  participant IPC as project-ipc
  participant Project as project-paths/create-project
  participant Store as project-state-store
  participant FS as 本地数据目录

  UI->>API: createProject({ name })
  API->>IPC: project:create
  IPC->>Project: createProject()
  Project->>FS: scaffold metadata/project.json/notes/assets/.codex
  IPC->>Store: rememberLastProject()
  Store->>FS: state.json
  IPC-->>UI: ProjectHandle
  UI->>API: readProject(), readProjectNotes(), listConversations()
  UI->>UI: activateProject()
```

打开已有项目走另一条路径：`openProject()` 只弹目录选择、校验目录必须在 `dataDirectory/projects` 下、校验 basename 是合法 project id，然后 `readProjectHandle()`；它不会补 scaffold。

`ensureProjectScaffold()` 创建：

- `project.json`：由 `createInitialProjectDocument()` 生成，初始空 assets/pages。
- `metadata.json`：项目名称。
- `notes/*.md`：固定三个 note 模板。
- `assets/original/`。
- `.codex/skills` 软链。

项目名会被 `normalizeProjectName()` 裁到 160 字；空名会变成“未命名记忆书”。项目 id 来自项目名 seed，冲突时会追加 attempt 和短 uuid。

## 应用级状态

`state.json` 由 `src/main/project/project-state-store.ts` 管理：

- `lastProjectId`：启动时恢复上次打开项目。
- `projects[projectId]`：每本书的 workspace state，包括当前 tab、当前页、聊天面板宽度/折叠状态。

renderer 每次 `activeTab`、`projectContext.pageId`、`chatPanelState` 变化时，`WorkbenchShell` 会调用 `window.nepal.rememberProjectWorkspaceState()` 写回。读取时会规范化 workspace state；`loadLastProject()` 如果项目目录不存在，会返回 `null`。

## project.json 读写与校验

所有项目文档读写集中在 `src/main/project/project-document-store.ts`。

读：

1. 根据 `projectId` 解析 `projects/<id>/project.json`。
2. JSON parse。
3. 迁移兼容旧结构：只去掉顶层 legacy `project` brief。
4. 用 Ajv + `src/shared/schemas/project-document.schema.json` 校验。
5. 如果读到 legacy 标题，同步创建/修复 `metadata.json`。
6. 若发生归一化，把新文档写回。

写：

1. `normalizeProjectDocumentForWrite()` 在 `updatedAt` 缺失或为空时补时间戳；不会强制覆盖调用方传入的 `updatedAt`。
2. schema 校验。
3. `validateProjectDocument()` 做业务校验。
4. 写回 `project.json`。
5. 返回 `{ document, validation }`，IPC 暴露给 renderer 时只返回 validation。

业务校验在 `src/shared/validation/project-document.ts`：

- 缺 title/story 时是 `draft`。
- required slot、未知 slot、错误 slot type、assetGroup 数量、缺失素材会阻塞。
- AI 字段未确认、用户来源要求不满足会变成 `needs-confirmation`。
- semantic warnings 用来提醒通用标题、重复文本、asset description 泄漏、特定机制内容质量问题。
- `canPreview` 要求至少有页面，且每页都是 `preview-ready`。

### 三层校验边界

这个项目里有三层不同的“正确”：

1. TypeScript 类型：开发期约束，不能保护用户项目里的 JSON 文件。
2. JSON Schema/Ajv：运行时结构校验，`assertProjectDocumentSchema()` 会阻止未知字段、缺字段和类型错误。schema 使用 `additionalProperties: false` 收紧结构，但 Ajv 配置了 `validateFormats: false`，所以 `date-time` 之类格式不是运行时强校验。
3. `ProjectValidation`：业务校验，检查页面是否可预览、slot 是否完整、素材引用是否存在、AI 字段是否需要确认。

`writeProjectDocument()` 会先 schema，再业务 validation；普通 renderer 写入不会因为业务 validation 失败而被阻止，只会返回 validation。`applyPageDraft()` 还会额外拒绝 `missingAssets` 和 `missingSlots`，所以 agent 生成页面草稿时不能只满足 schema。

业务校验还有几个容易漏的点：

- content slot 不允许引用 builtin asset；skin/decoration override 允许 builtin。
- `acceptedAssetTypes` 会作为 validation gate；`acceptedCapabilities` 主要给 UI/agent 做推荐和筛选，目前不阻塞 validation。
- `provenanceRequirement` 会生成 truth warning，例如要求用户来源但绑定了 AI asset。

### 兼容迁移点

`project-document-store.ts` 目前承担轻量迁移职责：

- `normalizeProjectDocumentForSchema()`：如果顶层有旧 `project` 对象，把它从 `project.json` 中移除。
- `readLegacyProjectTitle()`：如果旧 `project.title.value` 存在，用它补 `metadata.json`。

当前实现没有迁移旧 `flip` template、旧 text layout 或旧 doodle binding；这些旧字段如果不符合 schema，会在读写边界被拒绝。

## 上传图片与项目素材入库

用户在工作台上传图片有两种模式，入口都在 `WorkbenchShell.handleAddAttachments()`：

```text
reference 模式
  保存到 assets/references/chat/<uploadId>/
  只作为本轮 Codex 参考图
  不写入 project.json assets

project-asset 模式
  保存到 assets/original/<uploadId>/
  为每张图创建 Asset
  追加到 project.json assets
  触发 reloadProjectData()
```

主逻辑分两层：

- `src/main/chat/chat-attachment-store.ts`：保存图片文件、读取尺寸/EXIF、生成 `ChatImageAttachment` 和待追加的 `Asset`。
- `src/main/chat/nepal-chat.ts::saveChatImageAttachments()`：当 mode 是 `project-asset` 且返回了 assets 时，通过 `updateProjectDocument()` 追加到 `project.json.assets`。

- 限制图片类型：gif/jpeg/png/webp。
- 限制每轮数量和单张大小。
- 生成安全文件名。
- 读取图片尺寸和 EXIF/GPS/camera 信息。
- `project-asset` 模式下生成 `Asset`，`origin: "user"`，标题/标签/用途等 AI 后续可整理的字段默认 `origin: "ai"`、`confirmedByUser: false`。

### 附件对象和 Asset 的关系

上传图片后 renderer 先拿到 `ChatImageAttachment[]`：

```text
ChatImageAttachment
  id/name/mimeType/size/path/url
  mode?: reference | project-asset
  assetId?: string
  exif?
```

`reference` 附件只随本轮消息进入 Codex input；`project-asset` 附件会同时生成 `Asset`，并且 attachment 上带 `assetId`，Codex prompt 中会明确标注它是项目素材。UI 展示时会保留 `url`，发送给 main 前 `stripAttachmentPreviewUrls()` 会去掉 `url`，避免把本地预览协议混进持久消息。

## 右侧 Codex 对话数据流

这是项目创作的主链路，入口是 `window.nepalChat.runTurn()`。

```mermaid
sequenceDiagram
  participant UI as WorkbenchShell
  participant IPC as chat-ipc
  participant Chat as nepal-chat
  participant Conv as conversation/message stores
  participant Codex as Codex SDK
  participant MCP as scripts/nepal-app-tools-mcp.cjs
  participant Tools as app-tools HTTP server
  participant Project as project files

  UI->>UI: optimistic user message
  UI->>IPC: runTurn(payload, onProgress)
  IPC->>Chat: runChatTurn()
  Chat->>Conv: upsert conversation + append user message
  Chat->>Tools: createNepalAppToolsSession()
  Chat->>Codex: runCodexJsonTurn(prompt + images + MCP config)
  Codex->>MCP: call nepal_app_tools
  MCP->>Tools: POST /tools/<toolName> with bearer token
  Tools->>Project: read/write project.json, notes, assets, reviews
  Codex-->>Chat: JSON { action, reply, summary }
  Chat->>Conv: append assistant message + update conversation
  Chat-->>UI: messages, conversations, changedFiles
  UI->>Project: readProject/readProjectNotes
  UI->>UI: refresh preview
```

`src/main/chat/nepal-chat.ts` 做了几件事：

- 对同一 `projectId:conversationId` 做 single-flight，防止并发跑同一对话。
- 写 `runs/conversations.json` 和 `runs/messages/<conversationId>.json`。
- 生成给 Codex 的 prompt：`src/shared/prompts/codex-chat-turn.ts`。
- 把当前 tab、pageId、selected paths、附件、EXIF 元数据提示写进 context。
- 为 Codex 配 app tools MCP server。
- 流式 progress event 回传 renderer。
- 要求 Codex 最终返回结构化 JSON：`action`、`reply`、`summary`。
- 收集 Codex SDK 报告的 changed files，附到 assistant message。

`src/main/codex/codex-runner.ts` 封装 Codex SDK：

- `runCodexJsonTurn()` 启动或 resume thread。
- `createDefaultCodexThreadOptions()` 固定 `approvalPolicy: "never"`、`webSearchMode: "disabled"`、`networkAccessEnabled: false`，项目聊天使用 `workspace-write`。
- `buildCodexInputWithImages()` 把本地图片附件传给 Codex。
- 最终从 `~/.codex/sessions` 找对应 thread 的 JSONL 路径，供 UI 打开原始会话。

### 对话文件结构

项目内对话落在当前项目 `runs/` 下：

```text
runs/
  conversations.json
  messages/
    <conversationId>.json
```

`conversations.json` 只保存摘要：标题、状态、更新时间、Codex thread id、JSONL 路径、最后一次用户请求和 context。具体消息保存在 `messages/<conversationId>.json`。这样列表读取不需要加载所有历史消息。

消息里的附件路径是项目相对路径。读取消息给 renderer 展示时，`withLocalAttachmentUrls()` 会把合法项目内路径转成 `nepal-local://asset?...` 的 `url`。

### Codex 进度事件

Codex SDK 的流事件在 `src/main/codex-progress.ts` 中转换成 UI 能展示的 `RunProgressEvent`：

- `reasoning`：正在梳理创作思路。
- `command`：Codex 执行命令。
- `tool`：MCP/app tool 调用。
- `file`：文件更新。
- `message`：最终回复或中间消息。
- `error`：失败或连接恢复提示。

项目聊天和素材库聊天共用同一个 mapper 框架，但 copy 不同。项目聊天会显示 file changes，素材库规划不会显示文件变化。

### Conversation status

Codex 返回的 JSON `action` 会影响 conversation 状态：

- `question`：保持 `active`，表示还在追问/等待用户。
- `updated` 或 `suggestion`：标记 `completed`。

这只是对话列表状态，不等于项目已经完成或页面可送出。

## app tools 生产写入 API

项目 Codex turn 的 sandbox 是 `workspace-write`，工作目录就是当前项目目录，所以从能力上说它仍然可以直接改项目文件。产品 prompt 和 skills 要求它把 notes、素材 metadata、页面草稿、layout 修复、生成素材登记和 review 都走 `nepal_app_tools`；app tools 对通过 tool call 的写入提供路径、schema、validation 和 Electron review 护栏。

这套桥由三部分组成：

- `src/main/app-tools/app-tools-http-server.ts`：main process 内的本地 HTTP server，用一次性 token 管 session。
- `scripts/nepal-app-tools-mcp.cjs`：Codex 可见的 MCP server，收到 tool call 后 POST 回本地 HTTP server。
- `src/main/app-tools/nepal-app-tools.ts`：真正执行 tool 的 TypeScript 实现。

主要工具能力：

- `getProjectSnapshot`：读项目摘要、资产、页面、notes、validation。
- `getMechanismCatalog`：读机制模板、slot 合同、AI 编辑指南。
- `getPagesSemanticSnapshot`：读页面语义快照，包含字段来源、素材事实、未确认 AI 文案、语义风险。
- `getPageLayoutSnapshot`：读页面布局文本节点，方便只修视觉布局。
- `applyProjectNotes`：安全写固定 note 文件。
- `applyAssetMetadata`：更新素材标题、描述、标签、建议用途等；可同时写 `notes/asset-index.md`。
- `applyPageDraft`：替换 pages，先 schema + validation，缺 slot/asset 会拒绝；可同时写 `notes/arrangement.md`。
- `applyPageLayoutPatch`：只 patch textNodes 或装饰 asset replacement。
- `prepareAssetVariantRecipe`、`registerGeneratedAssetVariant`：项目素材变机关道具的准备和登记。
- `prepareProjectAssetGeneration`、`registerGeneratedProjectAsset(s)`：自由生成项目素材的准备和登记。
- `renderPagesForReview`：用真实 Electron renderer 截图检查页面。

这层是 agent 的生产写入 API：读写集中、路径受限、schema 受限、validation 可见。它不是 OS 级权限边界。

### app tools session 生命周期

每次 `runChatTurn()` 都会创建一个临时 app tools session：

```text
runChatTurnSingleFlight()
  -> createNepalAppToolsSession({ dataDirectory, projectId, defaultPageId, turnId })
      -> ensureNepalAppToolsServer()
      -> sessions.set(token, context)
      -> 返回 NEPAL_APP_TOOLS_URL 和 NEPAL_APP_TOOLS_TOKEN
  -> createChatAppToolsConfig(bridgeEnv)
      -> Codex MCP server: command = process.execPath, args = scripts/nepal-app-tools-mcp.cjs
  -> Codex run
  -> finally appToolsSession.dispose()
```

MCP bridge 自身不直接读项目文件；它只按 MCP 协议暴露工具 schema，然后用 bearer token 调 main process 里的本地 HTTP server。真正的路径校验、schema 校验、写入和 Electron review 都在 main process 里发生。

### app tools 的写入粒度

app tools 有意分成窄写入：

- notes 写入只允许 `PROJECT_NOTE_PATHS` 中的固定文件。
- asset metadata 写入只更新 `title`、`description`、`dateHint`、`people`、`tags`、`suggestedUses`；可选 `assetIndexMarkdown` 会同步写 `notes/asset-index.md`。
- page draft 写入是整组 `pages` 替换，适合编排生成或结构性修复；可选 `arrangementMarkdown` 会同步写 `notes/arrangement.md`。
- layout patch 只合并 `textNodes` 或替换已有 decoration 的 asset ref，适合视觉微调。
- generated asset registration 只接受项目 `tmp/imagegen/` 内的生成文件，复制进 `assets/generated/` 后再登记。
- `renderPagesForReview` 默认渲染全部页面，也可以传 `pageIds`；`interactionState: "activated"` 只对部分机制有特殊激活态支持。

这能让 agent 按“创作判断”和“生产写入”分层，不把任意文件编辑当成项目 API。

## 机制模板与页面渲染

机制模板定义在 `src/shared/mechanisms/templates.ts`。每个模板包含：

- `id/name/aiDescription/bestFor/directorGuidance`。
- `contentSlots`：真实内容，例如照片、文案、素材组。
- `skinSlots`：机关外观皮肤，例如口袋、背景纸、盒子。
- `decorationSlots`：可装饰但不改变真实内容的视觉槽。
- `skins`：默认内置素材。
- `aiEditingGuide`：告诉 agent 如何改这类页面。
- `interactionMode`、`animationPattern`、`difficulty`。

页面渲染入口是 `src/renderer/components/mechanisms/preview/MechanismPreview.tsx`：

1. `resolveProjectAssetSources()` 把项目内相对路径转成 `nepal-local://asset?...`。
2. 根据 `page.mechanism.templateId` 从 `mechanism-renderer-registry.ts` 找专属 renderer。
3. renderer 在 `MechanismCanvasFrame` 中画 720x960 画布。
4. `MechanismCanvasFrame` 全局追加整页 `PageDecorationLayer` 和非 mechanism-slot 的 `PageDoodleLayer`；文字层通常由各专属 renderer 自己插入 `PageTextLayer`。
5. 编辑模式下通过 `MechanismCanvasEditLayer`、各类 editor 把修改写回 Page。

本地手动编辑链路：

```text
PageDetailPanel
  -> PageTextEditor / PageDecorationEditor / PageDoodleEditor
     / PageSlotEditor / PagePaperEditor / PageMechanismSettings
  -> writePage()
  -> WorkbenchShell.handlePageChange()
  -> handleProjectDocumentChange()
  -> window.nepal.writeProject()
  -> project-document-store schema + validation + write project.json
```

`PageMechanismSettings` 负责机制级设置：piano 曲目、emotion-static variant，以及有多套 skin 的机制皮肤切换。

几个 editor 的写入语义：

- `PageTextEditor` 改页面 title/story 或机制 text slot 时，会把对应 `Field<string>` 标成 `origin: "user"`、`confirmedByUser: true`，但保留已有 `sourceIds`。
- `PagePaperEditor` 只改 `page.layout.paperPresetId`；选择“继承全书默认”时会删除这个字段，如果 layout 里没有文字节点和装饰，也会把整个 `layout` 清掉。
- `PageDecorationEditor` 可以添加内置邮戳/邮票/贴纸、胶带，也可以把项目素材或由项目素材生成的派生图作为装饰；胶带使用 `kind: "tape"` 和 `maskId`，其他装饰可带 `assetRef`。

### Canvas 编辑的 draft/commit

编辑模式不是每个 pointer move 都立即写磁盘：

```text
PageDetailPanel 切到 edit
  -> MechanismPreview 创建 editController
  -> PageCanvasEditLayer / 机制编辑层拖拽节点
      -> onDraftPageChange(nextPage) 更新本地 draftPage，画面即时跟手
      -> pointer up 后 onCommitPageChange(nextPage)
      -> writePage()
```

`MechanismPreview` 会在 `page.id`、`page.layout`、`page.doodles` 或 `page.updatedAt` 变化后清掉 draft，回到外部传入的正式 page。

### Slot 操作工具函数

机制 slot 的增删改集中在 `src/shared/mechanisms/asset-slots.ts`，renderer 和 main/app tools 都复用这些函数：

- `collectMechanismContentSlots(page)`：按 template 合同列出内容槽及当前值。
- `collectMechanismVisualSlots(page)`：列出 skin/decoration 槽及当前 override。
- `updateMechanismContentSlot()`：写 text/asset/assetGroup content。
- `updateMechanismAssetSlotIds()`：把项目 asset id 写入单图或素材组 slot。
- `addAssetToMechanismAssetGroup()`、`removeAssetFromMechanismAssetGroup()`、`moveMechanismAssetGroupItem()`：素材组操作。
- `setMechanismSkin()`、`updateMechanismSkinOverride()`、`resetMechanismSkinOverrides()`：皮肤选择和 override。
- `resolveMechanismSlots()`：把 skin 默认槽、skin overrides、content 合并成最终槽值。

读页面渲染时要记住优先级：`content` 最后合并，所以真实内容会覆盖皮肤默认值。

### 专属 renderer 与通用 fallback

`mechanism-renderer-registry.ts` 为每个 `MechanismTemplateId` 注册专属 React renderer。当前所有模板都标为 `specialized`。如果未来模板没有专属 renderer，`MechanismPreview` 会走 `GenericMechanismPreview`，展示模板名、文本和绑定素材摘要，但这不是可送出的真实机关体验。

## 页面 layout、decoration、doodle

`src/shared/types/layout.ts` 定义页面视觉布局：

- `layout.paperPresetId`：单页纸张预设，覆盖 project theme。
- `layout.textNodes`：把 `page.title/story` 或机制 text slot 显示在指定位置。
- `layout.decorations`：邮戳、邮票、贴纸、胶带等装饰，可有 `assetRef`、placement、anchor。

`src/shared/types/doodle.ts` 定义手绘：

- doodle 是事件流和渲染状态，不是图片文件。
- 可以绑定到 freeform、page field 或 mechanism slot。
- 画布层最终由 `PageDoodleLayer` 渲染。

`collectPageAssetRefs()` 会从这些地方收集项目素材引用：

- `mechanism.content`。
- `mechanism.skin.overrides`。
- `page.layout.decorations[].assetRef`。
- 文本 Field 的 `sourceIds`。

所以删除素材、校验缺失素材、语义 warning 都依赖这个收集逻辑。

### 可见文字与语义快照

`src/shared/semantic-content-snapshot.ts` 是给 agent 和 eval 使用的“页面语义视图”。它把通用 JSON 字段转成更接近礼物创作语言的结构：

- page title、story、chapter 的 field snapshot。
- 每个机制的内容摘要，例如 polaroid 的 `photoCaption`、accordion 的 folds、pocket 的 cards。
- 资产事实：当前 snapshot 重点收集 `mechanism.content` 里的项目素材，用于判断页面真实内容引用了哪些 asset；它不等同于 `collectPageAssetRefs()` 的全量引用集合。
- truth 区：哪些 AI 文案仍需确认、哪些确认事实被使用、哪些风险是禁止推断。
- warningDetails：snapshot 自己的语义告警，例如通用表达、未确认风格选择、asset description 改写风险、缺少记忆锚点和正向锚点提示；它不是 `ProjectValidation.semanticWarnings` 的简单可读版。

这解释了为什么 app tools 同时有 `validateProjectDocument()` 和 `getPagesSemanticSnapshot()`：前者看结构和引用，后者看内容语义和真实边界。

## 删除素材

入口是 `window.nepal.deleteProjectAsset()`，实现是 `src/main/project/delete-project-asset.ts`。

删除时会：

1. 从 `project.json.assets` 移除目标 asset。
2. 从所有页面的 `mechanism.content`、`skin.overrides`、`layout.decorations` 移除引用。
3. 深度移除所有 Field 里的 `sourceIds`。
4. 清理 notes 中包含该 assetId 或文件路径的行。
5. 删除项目拥有的素材文件。
6. 如果素材来自全局素材库，解除 library asset 和 project 的链接。
7. 写回项目并返回统计、warning、validation。

## 项目内图片生成与派生素材

有两条项目素材生成路径。

第一条是“原素材变机关道具”：

- renderer 入口：`PageSlotEditor` 或素材操作调用 `requestProjectAssetVariant()`。
- Workbench 请求构建：`src/renderer/app/workbenchCodexRequests.ts`；素材变体图片 prompt 本体在 runtime skill 里。
- Codex 使用 `nepal-memory-asset-variants` skill，并依赖 Codex 运行时内置 `image_gen` 能力。
- app tools `prepareAssetVariantRecipe` 返回 source image、recipe id、输出能力、透明要求和目标 slot；素材变体图片 prompt 由 `nepal-memory-asset-variants` skill 维护。
- Codex 把生成图保存到项目 `tmp/imagegen/`。
- app tools `registerGeneratedAssetVariant` 复制到 `assets/generated/<sourceAssetId>/...png`，创建 AI 派生 Asset。
- 如果传了 target，就把新 asset 绑定到对应机制 slot。
- 如果传了 `decorationTarget`，`registerGeneratedAssetVariant` 会把新 asset 作为页面装饰贴上；MCP schema 和 TS 登记实现现在都暴露这条路径。

第二条是“自由生成项目视觉素材”：

- renderer 入口：素材工作区的生成面板调用 `requestProjectAssetGeneration()`。
- metadata 由 `buildProjectAssetGenerationCodexRequest()` 预先生成；项目生成素材的图片 prompt 由 `nepal-memory-asset-variants` skill 维护。
- app tools `prepareProjectAssetGeneration` 或直接登记流程校验输出类型、透明背景需求、source asset。
- `registerGeneratedProjectAsset(s)` 复制到 `assets/generated/project/`，写入 `derivation`、`capabilities`、`suggestedUses` 等元数据。

这两条路径和全局素材库现在都遵守同一条边界：图片由 Codex 运行时的内置 `image_gen` 生成，应用代码只负责把 `tmp/imagegen/` 里的结果登记到项目或素材库。参考图会作为 Codex `local_image` 输入进入本轮上下文，由 prompt 约束其作为风格、材质、配色和形状参考；它不是旧图片编辑 API 的逐像素 edit 合约。

项目生成登记的硬约束：

- 输入文件必须在当前项目 `tmp/imagegen/` 下。
- 变体登记只接受最终 PNG；自由项目素材登记接受 PNG/JPG/WebP。
- `registerGeneratedProjectAssets` 批量最多 20 张，先校验整批路径和透明要求，再一次写入项目。
- 需要透明背景时，输出能力通常是 `transparent-cutout`，并且 PNG 必须有可用 alpha。

### 透明 PNG 护栏

项目生成和变体登记都会根据 recipe 或 `transparentBackground` 判断是否需要透明 PNG。需要透明时会调用 `assertPngHasUsableTransparency()`：

- 非 PNG 会拒绝。
- PNG 没有可用 alpha 会拒绝。
- 文件必须先位于项目允许的临时输入位置，再由登记工具复制进 `assets/generated/`。

所以看到“生成了图片但没有进素材库”时，通常要查两件事：是否保存到 `tmp/imagegen/`，以及登记工具是否因为透明/路径/类型校验失败。

## 全局素材库

全局素材库 UI 是 `src/renderer/components/library/AssetLibraryPage.tsx`。main 侧现在按职责拆在 `src/main/library/`：

- `nepal-library.ts`：公开 IPC 入口背后的编排层，负责 scaffold、turn 流程、conversation 消息和附件保存。
- `library-codex-planner.ts`：Codex 规划 turn，输出素材标题、描述、prompt、标签和分类。
- `library-codex-image-generation.ts`：Codex `image_gen` 执行 turn，分配本轮唯一输出路径并校验 `tmp/imagegen/` 图片。
- `library-store.ts`：`library.json` 读写、生成素材保存、URL 注入、路径校验和 linked project 关系。
- `library-project-link.ts`：把全局素材复制成项目 decoration asset，或解除 linked project。
- `library-reference-images.ts`：素材库参考图路径、扩展名和 mime 校验。

数据落在 `~/.nepal-studio/library/`：

- `library.json`：全局素材条目。
- `assets/generated/`：生成后的素材文件。
- `assets/references/`：素材库对话参考图。
- `runs/`：素材库对话和消息。

素材库生成流程：

1. renderer 上传参考图到 `window.nepalLibrary.saveImageAttachments()`。
2. `runLibraryTurn()` 调用 `library-codex-planner.ts` 做规划，sandbox 是 `read-only`，输出计划里的素材标题、描述、prompt、tags、category。
3. `generateLibraryImageWithCodex()` 用同一个 Codex thread 继续执行图片生成，sandbox 是 `workspace-write`，prompt 要求 Codex 调用运行时内置 `image_gen` 并把结果保存到素材库本轮唯一的 `tmp/imagegen/` 路径；这条能力由 Codex SDK 运行时提供，不是本仓库显式装配的 MCP tool。
4. `library-codex-image-generation.ts` 校验 Codex 返回的路径必须等于本轮约定路径，并确认图片文件已写入且是 PNG/JPG/WebP；随后 `library-store.ts` 保存到 `library/assets/generated/`，更新 `library.json`。
5. 用户点击“加入项目”时，`library-project-link.ts` 把文件复制到当前项目 `assets/generated/`，创建 `type: "decoration"` 的项目 Asset，id 形如 `library-<libraryAssetId>`，并记录 linked project。

素材库生成不是事务式批处理：每张生成成功后会立即写入 `library.json`，只有全部计划图跑完后才追加 assistant message。中途失败时，可能留下已经生成的素材和已开始的 conversation 状态。

素材库不再直接持有 OpenAI Images API client，也不再读取 `OPENAI_BASE_URL`、`NEPAL_STUDIO_IMAGE_MODEL` 或 `NEPAL_STUDIO_IMAGE_SIZE`。图片生成依赖 Codex SDK 运行时提供内置 `image_gen`；如果需要 Codex 凭据，仍由 `src/main/codex/codex-runner.ts` 统一读取 `CODEX_API_KEY` 或 `OPENAI_API_KEY`。

素材库聊天没有 main 侧 single-flight lock；UI 会禁用发送按钮，但不像项目聊天那样由 `nepal-chat.ts` 对同一个 `projectId:conversationId` 做并发保护。

### 素材库和项目素材的差别

`GeneratedLibraryAsset` 不是 `Asset`。全局素材库条目有自己的字段：

```text
GeneratedLibraryAsset
  id/title/description/prompt/tags/category
  path/mimeType/sizeBytes/url
  sourceConversationId/sourceMessageId
  linkedProjectIds?
```

只有加入项目后，才会转换成项目 `Asset`：

- `id`: `library-<libraryAssetId>`。
- `type`: `decoration`。
- `origin`: `ai`。
- `suggestedUses`: `["decoration"]`。
- `file.path`: 当前项目内 `assets/generated/...`。
- title、description、people、tags、suggestedUses 都会被标为 `confirmedByUser: true`，`sourceIds` 指向全局素材库 id。
- 加入项目只会进入项目素材列表，不会自动绑定到某个页面或机制 slot。

`addLibraryAssetToProject()` 是幂等的：如果项目里已经有 `library-<libraryAssetId>`，它不会再次复制文件或改项目素材，只会确保全局素材库条目的 `linkedProjectIds` 包含当前项目。

删除项目素材时，如果 id 能对应到 library asset，`delete-project-asset.ts` 会调用 `unlinkLibraryAssetFromProject()` 更新 `linkedProjectIds`。

## 页面 review 与视觉验收数据流

app tools 的 `renderPagesForReview` 会用真实 Electron renderer 生成截图，而不是普通浏览器预览。

```mermaid
sequenceDiagram
  participant Tool as nepal_app_tools.renderPagesForReview
  participant Main as review-renderer.ts
  participant Win as hidden BrowserWindow
  participant Renderer as ReviewPage
  participant Project as project.json
  participant Runs as runs/reviews/<turnId>/

  Tool->>Main: renderPagesForReview(input)
  Main->>Project: readProjectDocument + validateProjectDocument
  Main->>Win: create hidden BrowserWindow
  Win->>Renderer: load ?review=page&pageId=...
  Renderer->>Project: window.nepal.readProject(projectId)
  Renderer->>Renderer: MechanismPreview(page)
  Renderer-->>Win: __NEPAL_REVIEW_READY__ + visibleText
  Win->>Main: capturePage()
  Main->>Runs: write PNG and optional thumbnail
  Main-->>Tool: imagePath, visibleText, warnings
```

`src/renderer/app/ReviewPage.tsx` 会等待图片加载和两帧稳定后，把结果写到 `window.__NEPAL_REVIEW_RESULT__`。`review-renderer.ts` 轮询这个状态，然后 `capturePage()` 保存图片。

`src/main/app-tools/review-warnings.ts` 补充 review warning，例如：

- 某些交互页默认态可能隐藏主素材。
- 某些页面需要人工在 Electron 中点/拖检查。
- 部分机制支持 `interactionState: "activated"` 的截图。

## 预览、成书和发布

工作台内成书预览：

- `WorkbenchShell.handleOpenFinishedBookPreview()` clone 当前 document。
- `BookReaderOverlay` 用 `BookPageFlip`/`BookReaderPage` 呈现翻书体验。
- `createBookReaderModel()` 会先按 `page.order` 排序；如果第一张 cover 页面存在，就把它当封面，正文从 cover 后面开始，否则生成一个标题封面。
- 打开后的第一页是 inside cover；正文页按左右页翻页，正文数量为偶数时会追加 trailing blank，空正文会显示空白页原因。
- 目录来自 `catalogItems`，可跳回封面或跳到正文页；左右箭头、目录、重置按钮共同维护 `isClosed/currentPageIndex/pageFlipState/sessionKey`。
- `surface: "preview"` 时是 dialog，可关闭；`surface: "published"` 时 role 是 main，没有关闭按钮。

发布：

1. `window.nepal.publishProject()` 打开保存目录对话框。
2. renderer 把当前内存里的 document 作为发布 payload 传给 main；发布逻辑做 schema 校验，但不重新跑业务 validation。
3. `src/main/project/publish-project.ts` 要求目标目录为空。
4. 复制 `dist/renderer` 到发布目录，并重写 CSS 里的 `/textures/`、JS 里的 `import.meta.url`，让静态文件可以直接打开。
5. 把项目内本地素材复制到 `project-assets/`，并把 document 里的文件路径重写为相对路径；外部 `data:`/`http(s):` 资源保留，项目外或缺失文件会 omit 并返回 warning。
6. 把 `PublishedBookPayload` 写入 `index.html` 的 JSON script。
7. `PublishedBookApp` 读取 payload，展示只读成书。

发布包不是 Electron 应用，是可以直接打开的静态 renderer bundle。

## 关键读写路径清单

| 用户动作 | Renderer 入口 | Preload API | Main/Shared 入口 | 落盘位置 |
| --- | --- | --- | --- | --- |
| 启动恢复上次项目 | `WorkbenchShell.restoreLastProject()` | `window.nepal.loadLastProject()` | `project-state-store.loadLastProject()` | `state.json` |
| 创建项目 | `handleSubmitCreateProject()` | `window.nepal.createProject()` | `create-project.ts`、`project-paths.ts` | `projects/<id>/` |
| 打开项目 | `handleOpenProject()` | `window.nepal.openProject()` | `project-ipc.openProject()` | `projects/<id>/` |
| 读项目 | `reloadProjectData()` | `readProject()`、`readProjectNotes()` | `project-document-store.ts`、`project-ipc.ts` | `project.json`、`notes/*.md` |
| 写项目 | `handleProjectDocumentChange()` | `writeProject()` | `writeProjectDocument()` | `project.json` |
| 上传为项目素材 | `handleAddAttachments(..., "project-asset")` | `nepalChat.saveImageAttachments()` | `chat-attachment-store.ts`、`nepal-chat.ts::saveChatImageAttachments()` | `assets/original/`、`project.json` |
| 上传为参考图 | `handleAddAttachments(..., "reference")` | `nepalChat.saveImageAttachments()` | `chat-attachment-store.ts` | `assets/references/chat/` |
| 项目 Codex 对话 | `submitCodexTurn()` | `nepalChat.runTurn()` | `nepal-chat.ts`、`codex-runner.ts` | `runs/`、项目文件 |
| app tools 写 notes | Codex tool call | MCP bridge | `applyProjectNotes()` | `notes/*.md` |
| app tools 写 pages | Codex tool call | MCP bridge | `applyPageDraft()` | `project.json` |
| app tools patch layout | Codex tool call | MCP bridge | `applyPageLayoutPatch()` | `project.json` |
| app tools 登记生成素材 | Codex tool call | MCP bridge | `project-asset-generation.ts`、`project-asset-variants.ts` | `assets/generated/`、`project.json` |
| 页面 review 截图 | Codex tool call | MCP bridge | `review-renderer.ts` | `runs/reviews/<turnId>/` |
| 删除项目素材 | `deleteProjectAsset()` | `window.nepal.deleteProjectAsset()` | `delete-project-asset.ts` | `project.json`、notes、assets |
| 素材库生成 | `AssetLibraryPage.handleSend()` | `nepalLibrary.runTurn()` | `nepal-library.ts`、`library-codex-planner.ts`、`library-codex-image-generation.ts`、`library-store.ts` | `library/library.json`、`library/assets/generated/` |
| 素材库加入项目 | `handleAddAssetToProject()` | `nepalLibrary.addAssetToProject()` | `library-project-link.ts` | `project/assets/generated/`、`project.json` |
| 发布 | `handlePublishProject()` | `window.nepal.publishProject()` | `publish-project.ts` | 用户选择的发布目录 |

## 读代码时最容易混淆的边界

- `project.json` 不保存项目名。项目名在 `metadata.json`；读到旧结构的 `project.title` 时，会用它修复/创建 `metadata.json`。
- `notes/*.md` 是创作上下文，不是渲染必要数据；renderer 展示 readiness 时会读取它们，但页面渲染靠 `project.json`。
- `Asset.suggestedUses` 不是页面机制选择；页面真正机制在 `page.mechanism.templateId`。
- `mechanism.content` 是真实内容，`skin.overrides` 是机关外观，`layout.decorations` 是页面装饰。
- 全局素材库资产不能直接被页面引用；必须先 `addLibraryAssetToProject()` 复制进项目资产，再用 project asset id。
- 项目聊天和素材库图片生成都通过 Codex 运行时的 `image_gen`；区别在于项目内生成最终登记为项目 `Asset`，素材库生成最终登记为 `GeneratedLibraryAsset`。
- renderer 中显示图片时看到的 `asset.file.path` 可能已被转换成 `nepal-local://...`，但 project.json 里应该尽量保存项目内相对路径。
- validation 只证明结构、来源和引用基本可用；礼物质量还依赖语义快照、review 截图和人工在 Electron 窗口中翻看。

## 测试入口

测试文件按领域拆在 `test/`：

- project/schema/validation：`project-data.test.ts`、`project-schema.test.ts`、`project-validation.test.ts`、`project-normalization.test.ts`。
- chat/codex：`chat-attachment-store.test.ts`、`chat-conversation-store.test.ts`、`chat-runner.test.ts`、`codex-progress.test.ts`。
- app tools：`nepal-app-tools.test.ts`、`nepal-app-tools-mcp.test.ts`。
- assets/library：`project-asset-delete.test.ts`、`project-asset-generation.test.ts`、`project-asset-variant.test.ts`、`workbench-assets.test.ts`、`library.test.ts`、`library-codex-image-generation.test.ts`、`library-conversation-store.test.ts`。
- semantic/eval：`semantic-content-snapshot.test.ts`、`semantic-warning-copy.test.ts`、`agent-eval-summary.test.ts`。
- mechanisms/layout/renderer：`page-mechanism-assets.test.ts`、`page-layout.test.ts`、`canvas-paper.test.ts`、`page-text-editor.test.ts`、`book-reader-model.test.ts`、`doodle-reducer.test.ts`、`doodle-renderer.test.tsx`、`starry-tunnel-renderer.test.tsx`。
- publishing：`publish-project.test.ts`、`published-book-payload.test.ts`。
- smaller contracts：`project-state-store.test.ts`、`piano-songs.test.ts`、`workbench-metrics.test.ts`。

读一个流程时，通常可以先找同名 test。这个项目的测试往往比 docs 更贴近当前行为。
