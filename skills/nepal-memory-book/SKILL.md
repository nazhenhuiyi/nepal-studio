---
name: nepal-memory-book
description: 在 Nepal Studio 记忆书项目中整理私人记忆、盘点素材、规划页序、选择机关页、填写机关内容绑定、调整外观覆盖与设置、更新 notes/arrangement.md 或 project.json，以及检查真实性边界和预览就绪状态时使用。
---

# Nepal Memory Book

当任务是把用户的记忆和素材整理成 Nepal Studio 记忆书草稿时，使用这个 skill。

## 起手动作

1. 写入前先读取项目状态：如果存在，依次查看 `project.json`、`notes/brief.md`、`notes/memories.md`、`notes/asset-index.md` 和 `notes/arrangement.md`。
2. 如果用户还在收集记忆，先更新 notes，并追问少量聚焦问题。
3. 如果用户要求编排页面或撰写页面，编辑 `project.json` 前先阅读机关目录和 project JSON 契约。
4. 永远不要编辑 `runs/`；运行日志和聊天历史由 Nepal Studio 管理。

## 参考文档

- 端到端创作流程见 `references/arrangement-workflow.md`。
- 机关 ID、内容槽、外观/装饰槽、设置项和选择启发见 `references/mechanism-catalog.md`。
- 合法的 `project.json` 页面、素材和字段结构见 `references/project-json-contract.md`。
- 私人记忆的真实性边界和确认规则见 `references/truth-boundaries.md`。

## 操作规则

- 把 `notes/*.md` 视为创作上下文，把 `project.json` 视为可渲染状态。
- 不要把未经确认的私人事实写成确定事实。AI 生成的文字应使用 `origin: "ai"` 且 `confirmedByUser: false`。
- 只要页面声称使用了用户提供的素材，就必须绑定真实存在的 asset ID。
- 每一页都需要一个主要的 `mechanism.templateId`；只能使用目录中支持的模板 ID。
- 机关可见的用户内容应写入 `page.mechanism.content`，不要写进 `caption` 或 `hiddenNote` 这类旧字段。
- 外观和装饰修改应写入 `page.mechanism.skin.overrides`；不要替代或重复内容槽。
- 内容素材引用必须使用 `source: "project"`；builtin 引用只保留给默认外观以及外观/装饰覆盖。
- 如果缺少必填槽位或素材，记录缺口，不要编造内容。
