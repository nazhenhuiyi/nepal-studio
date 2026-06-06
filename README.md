# Nepal Studio / 所念成册

Nepal Studio 是「所念成册」的开源 macOS 记忆书创作台。它帮助用户把照片、聊天截图、票根、地点线索、原话和没说出口的话整理成一本有页序、有文案、有互动机关、可预览的数字记忆书草稿。

产品名面向用户使用「所念成册」，Nepal Studio 是仓库和内部开发名。

## What It Does

- 本地优先：项目数据、素材、笔记和对话记录保存在本机。
- 记忆整理：把真实素材沉淀为 `brief.md`、素材索引和页面编排草稿。
- Codex 协作：右侧创作 agent 通过受控 app tools 读取、校验、渲染和写入项目。
- 互动机关：支持拍立得、口袋、风琴页、翻窗、钢琴、烟花等记忆书页面机制。
- 创作端预览：在 Electron 应用里检查页序、素材绑定、文案、机关状态和真实性缺口。
- 素材生成与复用：支持项目内 AI 素材生成、透明素材处理、全局素材库和加入项目流程。

## Status

这个仓库处于早期 MVP / 研发阶段，目标是先跑通一条可信的记忆书创作链路，而不是做一个通用画布或一键电子相册生成器。

核心产品红线是：AI 可以整理、建议、润色和生成装饰素材，但不能凭空编造用户没有提供或确认过的私人记忆。

## Quick Start

需要 Node.js、pnpm 和 macOS 开发环境。

```bash
pnpm install
pnpm dev
```

`pnpm dev` 会启动 Vite 和 Electron 开发应用。使用右侧 Codex 对话时，需要设置 `CODEX_API_KEY` 或 `OPENAI_API_KEY`。

常用命令：

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm dist
```

## Repository Map

```text
src/main/       Electron main process：窗口、协议、IPC、文件系统、Codex、app tools
src/preload/    Electron 安全桥：把有限 API 暴露到 window
src/renderer/   React UI：工作台、聊天面板、素材库、页面预览、成书翻页
src/shared/     main/preload/renderer 共用的类型、schema、机制模板和 prompt
skills/         会软链到用户项目的运行时创作 skills
.codex/skills/  仓库内部研发、评估和素材生产 skills
docs/           产品、技术、架构、素材管线和 agent/eval 文档
scripts/        app tools MCP 桥、素材生成辅助脚本、eval 汇总
test/           Vitest 覆盖 project、chat、library、schema、机制和发布
assets/         互动机关与全局素材资源
eval/           agent 运行效果评估样本和记录
```

## Local Project Data

默认数据目录是 `~/.nepal-studio`，可以用 `NEPAL_STUDIO_DATA_DIR` 覆盖。项目目录大致长这样：

```text
~/.nepal-studio/projects/<project-id>/
  metadata.json
  project.json
  notes/
    brief.md
    asset-index.md
    arrangement.md
  assets/
    original/
  .codex/
    skills -> <runtime skills>
```

`project.json` 是运行时结构化数据，`notes/*.md` 是给人和 Codex 共同阅读、修改、继续推理的创作上下文。

## Docs

从这里开始读：

- [Docs index](docs/README.md)
- [产品哲学](docs/product/product-philosophy.md)
- [代码结构与数据流导读](docs/engineering/code-structure-and-data-flow.md)
- [技术栈约定](docs/engineering/tech-stack.md)
- [数据模型草案](docs/engineering/data-model.md)
- [互动机关设计文档](docs/mechanisms/overview.md)
- [素材生成与抠图经验](docs/assets/asset-generation-and-cutout.md)

## Skill Boundary

`skills/` 会暴露给记忆书项目里的创作 agent，所以这里只放产品运行时应该看到的 skill。仓库研发、评估、回归复盘和内部视觉资产生产用的 skill 应放在 `.codex/skills/`。

## License

Nepal Studio is free and open source software licensed under the GNU Affero General Public License v3.0 only.

Commercial use is allowed under the AGPL. If you modify and distribute the software, or run a modified version for users over a network, you must provide the corresponding source code under AGPL terms.

See [LICENSE](LICENSE) and [NOTICE](NOTICE).
