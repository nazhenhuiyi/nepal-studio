# AGENTS.md

## Electron 视觉验收

- 这个项目是 Electron 应用。做界面、动效、机关预览等视觉验证时，必须打开并检查实际 Electron 应用窗口。
- 不要用 Chrome、普通浏览器、Vite 页面或临时 HTML 预览替代 Electron 应用验收；它们只能作为辅助排查。
- 如果需要验证点击、动画、遮挡、缩放、图片渲染等效果，应在 Electron 窗口里实际操作，并以 Electron 中看到的结果为准。
