# Nepal Studio 技术栈约定

## 核心栈

P0 使用这套前端技术栈：

- pnpm：唯一包管理器。
- Electron：macOS 桌面应用外壳。
- Vite：前端构建和开发服务器。
- React：工作台和创作端预览 UI。
- TypeScript：运行时数据结构、机制渲染器和校验逻辑。
- Tailwind CSS：主要样式写法。
- shadcn/ui：基础 UI 组件来源。
- Motion for React：机关动效和交互动画。
- lucide-react：图标库。
- Zustand：轻量前端状态管理。
- JSON Schema + Ajv：校验 Codex 生成的 `project.json`。
- electron-builder：macOS 打包方案。

## 包管理器

项目统一使用 pnpm。

所有安装和脚本命令都优先使用：

```bash
pnpm install
pnpm add [package]
pnpm add -D [package]
pnpm dlx [command]
```

避免在同一项目中混用 npm、yarn 或 bun 生成锁文件。

## Electron 边界

renderer 不能直接访问 Node.js 文件系统 API。

文件系统能力必须走这条边界：

```text
React renderer
-> preload 暴露的 window.nepal API
-> Electron main process
-> project.nepal 文件系统
```

main process 负责：

- 创建项目文件夹。
- 复制素材到项目目录。
- 读写 Markdown 笔记。
- 读写 `project.json`。
- 执行 JSON schema 校验。

renderer 负责：

- 展示工作台 UI。
- 触发项目操作。
- 展示校验结果。
- 渲染创作端预览。

preload 只暴露最小 API，不把 `fs`、`path` 或任意 shell 能力直接泄漏给 renderer。

## 项目文件和素材策略

P0 使用本地优先项目目录：

```text
project.nepal/
  project.json
  assets/
    original/
  notes/
    brief.md
    memories.md
    asset-index.md
    arrangement.md
```

素材导入策略：

- 用户拖拽或粘贴的文件，复制到 `project.nepal/assets/original/`。
- `project.json` 只保存项目内相对路径。
- 不依赖用户原始文件路径，避免原文件移动后项目损坏。

`project.json` 从第一版开始必须包含：

```ts
schemaVersion: 1
```

后续 schema 变化需要通过 migration 处理，不直接破坏旧项目。

## JSON 校验

Codex 生成的 `project.json` 不能直接进入预览。

流程必须是：

```text
Codex output -> JSON parse -> JSON Schema/Ajv validate -> ProjectValidation -> preview
```

校验失败时：

- 不渲染为完成态。
- 在检查面板展示错误。
- 让 Codex 或用户修正结构。

TypeScript 类型用于开发期约束，JSON Schema + Ajv 用于运行时校验。两者都需要维护，但运行时以 schema 校验结果为准。

## Prompt 存放

Codex prompt 是产品资产，不能散落在组件里。

推荐结构：

```text
src/shared/prompts/
  director-collect.md
  asset-tagging.md
  readiness-check.md
  arrangement-output.md
```

prompt 文件需要进入版本管理。业务组件只引用 prompt id 或 prompt loader，不直接内联长 prompt。

## 状态管理和路由

P0 使用 React state + Zustand。

Zustand 负责：

- 当前项目。
- 当前页面。
- 素材列表。
- 页面列表。
- 校验结果。
- 预览状态。

P0 暂不引入 Redux。

如果第一版只有项目工作台，可以不引入 React Router。如果需要欢迎页、项目选择页和工作台页，再引入 React Router。

## 仓库结构

P0 推荐使用单包应用结构，不先做 monorepo。

推荐目录：

```text
nepal-studio/
  package.json
  pnpm-lock.yaml
  vite.config.ts
  electron-builder.yml
  components.json
  tsconfig.json
  docs/
  scripts/
  test/
  src/
    main/
      index.ts
      ipc/
      project/
      validation/
    preload/
      index.ts
      api.ts
    renderer/
      main.tsx
      app/
      components/
        ui/
        workbench/
        project/
        mechanisms/
      stores/
      styles/
        app.css
    shared/
      data/
      types/
      schemas/
      prompts/
      mechanisms/
      fixtures/
```

目录职责：

- `src/main/`：Electron main process。只放桌面壳、IPC handler、文件系统读写、项目服务和运行时校验。
- `src/preload/`：安全桥接层。只暴露 `window.nepal` 需要的最小 API。
- `src/renderer/`：React 工作台和创作端预览。不能直接访问 Node.js API。
- `src/shared/data/`：跨进程共用的数据常量、输入规范化、项目 ID、初始文档和 workspace state 解析规则。
- `src/shared/types/`：main、preload、renderer 都可以复用的 TypeScript 类型定义。
- `src/shared/` 其他目录：schema、prompt、机关模板和测试 fixture。
- `docs/`：产品、技术和实现约定。
- `test/`：项目读写、schema、机制校验等测试。
- `scripts/`：脚手架、schema 生成、fixture 检查等工程脚本。

## Electron 目录细分

`src/main/` 推荐结构：

```text
src/main/
  index.ts
  ipc/
    project-ipc.ts
    asset-ipc.ts
    prompt-ipc.ts
  project/
    create-project.ts
    project-document-store.ts
    project-note-store.ts
    read-project.ts
    project-state-store.ts
    write-project.ts
    import-asset.ts
    project-paths.ts
  validation/
    validate-project-document.ts
```

`src/preload/` 推荐结构：

```text
src/preload/
  index.ts
  api.ts
```

`window.nepal` 至少包含：

```ts
type NepalDesktopApi = {
  createProject(input: CreateProjectInput): Promise<ProjectHandle>
  openProject(): Promise<ProjectHandle | null>
  readProject(projectId: string): Promise<NepalProjectDocument>
  writeProject(projectId: string, document: NepalProjectDocument): Promise<ProjectValidation>
  importAssets(projectId: string, files: FileImportInput[]): Promise<Asset[]>
  readNote(projectId: string, path: NotePath): Promise<string>
  writeNote(projectId: string, path: NotePath, content: string): Promise<void>
}
```

API 名字可以调整，但边界不能变：renderer 只能通过 preload API 请求 main process。

`src/main/project/` 内部职责边界：

- `project-paths.ts`：只处理数据目录、项目目录、脚手架和 `ProjectHandle`。
- `project-document-store.ts`：集中处理 `project.json` 路径、读取、写入规范化、schema 校验和 `ProjectValidation`。
- `project-note-store.ts`：集中处理 `notes/*.md` 白名单路径、读取和写入。
- `project-state-store.ts`：集中处理应用级 `state.json`，包括最近项目和 workspace state。
- `create-project.ts`、`read-project.ts`、`write-project.ts`：保留为外部项目服务入口，不直接堆文件系统细节。

## Renderer 目录细分

`src/renderer/` 推荐结构：

```text
src/renderer/
  main.tsx
  app/
    App.tsx
    WorkbenchShell.tsx
  components/
    ui/
    workbench/
      LeftSidebar.tsx
      PageEditor.tsx
      PreviewPanel.tsx
      CheckPanel.tsx
    project/
      AssetCard.tsx
      AssetInbox.tsx
      ProjectBrief.tsx
      PageRecipeEditor.tsx
    mechanisms/
      MechanismPreview.tsx
      CoverMechanism.tsx
      FlipMechanism.tsx
      EnvelopeMechanism.tsx
  stores/
    project-store.ts
    preview-store.ts
  styles/
    app.css
```

组件规则：

- `components/ui/` 只放 shadcn CLI 生成的基础组件。
- `components/workbench/` 放工作台布局和面板。
- `components/project/` 放项目、素材和页面配方相关业务组件。
- `components/mechanisms/` 放机关渲染器，每个机关一个组件。
- `stores/` 只放 renderer 状态，不放文件系统逻辑。

## Shared 目录细分

`src/shared/` 推荐结构：

```text
src/shared/
  types/
    project.ts
    asset.ts
    page.ts
    mechanism.ts
    validation.ts
  schemas/
    project-document.schema.json
  prompts/
    director-collect.md
    asset-tagging.md
    readiness-check.md
    arrangement-output.md
  mechanisms/
    templates.ts
    validate-mechanism.ts
  fixtures/
    sample-project.json
```

规则：

- 类型优先放 `src/shared/types/`。
- JSON Schema 放 `src/shared/schemas/`。
- Codex prompt 放 `src/shared/prompts/`。
- 机关模板和纯校验逻辑放 `src/shared/mechanisms/`。
- fixture 必须是可被 schema 校验通过的真实样例。

## Import 边界

允许：

- `main` import `shared`
- `preload` import `shared`
- `renderer` import `shared`

禁止：

- `renderer` import `main`
- `renderer` import `preload`
- `main` import `renderer`
- `shared` import `main`、`preload` 或 `renderer`

如果某段逻辑需要跨端复用，先把它提到 `src/shared/`。

## 样式原则

Tailwind CSS 是项目的主要样式系统。

默认写法：

- 布局、间距、颜色、字号、圆角、边框、阴影、响应式状态，都优先使用 Tailwind utility classes。
- 组件状态优先使用 Tailwind variants，例如 `hover:`、`focus-visible:`、`disabled:`、`data-[state=...]`。
- 设计 token 优先通过 Tailwind theme variables 和 CSS variables 表达。
- 纸张质感、机关阴影、遮罩、光束等特殊视觉可以使用少量自定义 CSS，但应该被封装在具体组件里。

避免：

- 不引入 CSS Modules 作为主要样式方案。
- 不引入 styled-components、emotion 这类 CSS-in-JS 作为主要样式方案。
- 不写一套大而散的全局 CSS。
- 不让 AI 手写 shadcn 风格组件来替代官方 CLI 安装。
- 不为了单个页面创建大量语义化 CSS class，例如 `.leftPanelCardHeaderTitle`。

允许例外：

- 全局 `app.css` 可以放 Tailwind import、主题变量、基础 reset 和少量全局 token。
- 复杂机关需要的 `mask-image`、`transform-style`、`perspective`、纸张纹理变量，可以写自定义 CSS。
- 从运行时数据来的动态颜色、尺寸或坐标，可以用 inline style 设置 CSS variables，再用 Tailwind class 引用。

## Tailwind 安装方式

P0 使用 Tailwind CSS 的 Vite 插件方式。

推荐命令：

```bash
pnpm add -D tailwindcss @tailwindcss/vite
```

Vite 配置需要加入：

```ts
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  plugins: [
    tailwindcss(),
  ],
})
```

主 CSS 文件只需要引入 Tailwind：

```css
@import "tailwindcss";
```

## shadcn/ui 约定

shadcn/ui 只能通过官方 CLI 初始化和添加组件。

初始化：

```bash
pnpm dlx shadcn@latest init
```

添加组件：

```bash
pnpm dlx shadcn@latest add button dialog sheet tabs scroll-area separator badge textarea input
```

后续新增组件也必须走 CLI：

```bash
pnpm dlx shadcn@latest add [component]
```

Codex 实现 UI 时必须遵守：

- 先检查已有 `components/ui` 里是否已经有组件。
- 没有组件时，使用 shadcn CLI 添加。
- 不手写 shadcn 基础组件。
- 可以在业务组件中组合 shadcn 组件和 Tailwind classes。
- 可以修改 shadcn 生成的组件以适配项目，但修改要克制，并保留 shadcn/Radix 的可访问性结构。

## Motion for React 约定

机关动效使用 Motion for React。

安装：

```bash
pnpm add motion
```

导入：

```ts
import { motion, AnimatePresence } from "motion/react"
```

适合用 Motion 的场景：

- 封面轻微浮动和翻开。
- 翻翻页点击翻转。
- 信封打开和信纸展开。
- 口袋卡片抽出。
- 风琴页展开。
- 光束阅读页的拖动光束。
- 定格烟花页的入场和退出状态。
- 页面切换、检查提示、AI 建议面板的进出场。

不需要 Motion 的场景：

- 普通 hover 颜色变化。
- 普通 focus ring。
- 简单透明度或颜色 transition。
- 静态布局和尺寸。

这些简单状态优先用 Tailwind。

## 组件分层

推荐分层：

```text
src/renderer/components/ui/             shadcn CLI 生成的基础组件
src/renderer/components/workbench/      三栏工作台、素材箱、检查面板
src/renderer/components/mechanisms/     封面、翻翻页、信封页等机关渲染器
src/renderer/components/project/        项目 brief、素材卡、页面配方
src/main/project/                       project.nepal 路径、JSON、notes、state 分层读写
src/shared/prompts/                     Codex 模式 prompt
src/shared/mechanisms/                  机关模板注册表和校验
src/shared/schemas/                     JSON Schema
src/main/validation/                    Ajv 和 ProjectValidation
src/renderer/stores/                    Zustand stores
```

业务组件可以组合 shadcn、Tailwind 和 Motion。基础 UI 组件不直接包含业务逻辑。

## P0 技术边界

P0 要做：

- 本地项目文件读写。
- Tailwind 样式系统。
- shadcn 基础组件。
- Motion 机关动效。
- JSON Schema + Ajv 校验。
- Codex prompt 模式入口。
- Zustand 工作台状态。
- Electron preload IPC 边界。
- 素材复制到项目目录。

P0 暂缓：

- 自由画布。
- 复杂设计系统编辑器。
- 主题市场。
- 多人协作。
- 云同步。
- 发布和分享。
- 高级时间轴动画库。

如果 Motion 无法支撑某个复杂机关，再单独评估 GSAP 或 canvas。P0 不预先引入。

## 测试策略

P0 优先测试数据和校验逻辑。

必须覆盖：

- `project.nepal` 创建、读取、保存。
- 素材导入后的路径写入。
- `project.json` schema 校验。
- 机关槽位校验。
- AI 未确认内容校验。

UI 自动化测试可以晚一点，但数据读写和预览前校验必须尽早有测试。
