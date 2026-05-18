# AGENTS.md

## Electron 视觉验收

- 这个项目是 Electron 应用。做界面、动效、机关预览等视觉验证时，必须打开并检查实际 Electron 应用窗口。
- 不要用 Chrome、普通浏览器、Vite 页面或临时 HTML 预览替代 Electron 应用验收；它们只能作为辅助排查。
- 如果需要验证点击、动画、遮挡、缩放、图片渲染等效果，应在 Electron 窗口里实际操作，并以 Electron 中看到的结果为准。
- 验收前必须确认抓到的是当前项目窗口：应用路径应包含 `/Users/zilin/agent-projects/nepal-studio/`，窗口标题应为 `Nepal Studio`，页面 URL 应是 `localhost:5173/` 或当前 Electron 应用实际加载地址。
- 电脑上可能同时存在多个同名 `Electron` 应用，不能只用泛名 `Electron` 或 bundle id `com.github.Electron` 作为唯一依据；优先使用完整 app 路径 `/Users/zilin/agent-projects/nepal-studio/node_modules/.pnpm/electron@33.4.11/node_modules/electron/dist/Electron.app/`。
- 如果误打开了 Electron 默认欢迎页，或路径指向 `.codex/worktrees/`、其他项目目录、`default_app.asar`，这不是本项目窗口；应立即关闭/kill 这些错误 Electron 进程，再继续验收。
- 清理 Electron 进程时不要误杀当前项目的开发窗口；保留命令行包含 `/Users/zilin/agent-projects/nepal-studio/.../Electron . --no-sandbox` 的进程。
