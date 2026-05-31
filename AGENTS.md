# AGENTS.md

## Skills 与 .codex

- `skills/` 是 Nepal Studio 产品运行时会暴露给记忆书项目的 skill 目录。项目创建/打开时，应用会把这个目录软链到项目的 `.codex/skills`，所以这里只能放记忆书创作 agent 应该看到的产品 skill，例如 `skills/nepal-memory-book`。
- 不要把研发、评估、回归复盘、内部工具类 skill 放进 `skills/`；否则它们会污染用户记忆书项目里的创作 agent 上下文。
- 仓库自身使用的 Codex skill 直接放在 `.codex/skills/<skill-name>/`，例如 `.codex/skills/nepal-agent-eval`。
- 如果新增内部 skill，放进 `.codex/skills/`；不要在 `skills/` 下创建同名目录。

## 数据修复与兼容

- 如果只是某个本地项目或某次 agent 运行写坏了 `project.json`、notes 或素材 metadata，优先直接修复那份项目数据；不要为了单次坏数据在应用代码里新增 schema 放宽、读入兼容、自动迁移或 fallback 逻辑。
- 只有当这是明确的产品级格式演进、历史项目需要批量支持，或用户/维护者明确要求保留旧格式时，才把兼容或迁移逻辑写进代码。否则长期兼容债会让数据边界变模糊，后续更难维护。
- 修坏数据时要先确认真实错误来源和影响范围；修完后用当前 schema、相关 app 读入路径或真实 Electron 窗口验证项目能正常打开。

## Electron 视觉验收

- 这个项目是 Electron 应用。做界面、动效、机关预览等视觉验证时，必须打开并检查实际 Electron 应用窗口。
- 不要用 Chrome、普通浏览器、Vite 页面或临时 HTML 预览替代 Electron 应用验收；它们只能作为辅助排查。
- 如果需要验证点击、动画、遮挡、缩放、图片渲染等效果，应在 Electron 窗口里实际操作，并以 Electron 中看到的结果为准。
- 验收前必须确认抓到的是当前项目窗口：应用路径应包含 `/Users/zilin/agent-projects/nepal-studio/`，窗口标题应为 `Nepal Studio`，页面 URL 应是 `localhost:5173/` 或当前 Electron 应用实际加载地址。
- 电脑上可能同时存在多个同名 `Electron` 应用，不能只用泛名 `Electron` 或 bundle id `com.github.Electron` 作为唯一依据；优先使用完整 app 路径 `/Users/zilin/agent-projects/nepal-studio/node_modules/.pnpm/electron@33.4.11/node_modules/electron/dist/Electron.app/`。
- 如果误打开了 Electron 默认欢迎页，或路径指向 `.codex/worktrees/`、其他项目目录、`default_app.asar`，这不是本项目窗口；应立即关闭/kill 这些错误 Electron 进程，再继续验收。
- 清理 Electron 进程时不要误杀当前项目的开发窗口；保留命令行包含 `/Users/zilin/agent-projects/nepal-studio/.../Electron . --no-sandbox` 的进程。
