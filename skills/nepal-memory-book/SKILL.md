---
name: nepal-memory-book
description: 在 Nepal Studio 记忆书项目中整理私人记忆、盘点素材、规划页序、选择机关页、填写机关内容绑定、调整外观覆盖与设置、通过 app tools 写入页面草稿或更新 notes/arrangement.md，以及检查真实性边界、语义质检和真实预览就绪状态时使用。
---

# Nepal Memory Book

当任务是把用户的记忆和素材整理成 Nepal Studio 记忆书草稿时，使用这个 skill。

## 起手动作

1. 写入前先调用 `getProjectSnapshot()` 读取项目状态；素材盘点或资产整理任务使用 `getProjectSnapshot({ includeAssetMetadata: true })`。同时按需查看 `notes/brief.md`、`notes/memories.md`、`notes/asset-index.md` 和 `notes/arrangement.md`。
2. 如果用户上传素材并要求处理、入库、整理或盘点，编辑前先阅读 `references/project-json-contract.md` 的 Asset 与素材入库协议，以及 `references/truth-boundaries.md`。
3. 如果用户还在收集记忆，先更新 notes，并追问少量聚焦问题。
4. 如果用户要求编排页面或撰写页面，先阅读 `references/app-tools-workflow.md`、机关目录和 project JSON 契约；页面草稿写入优先使用 `applyPageDraft()`。
5. 永远不要编辑 `runs/`；运行日志和聊天历史由 Nepal Studio 管理。

## 参考文档

- 端到端创作流程见 `references/arrangement-workflow.md`。
- app tools 工具边界、页面写入和自修流程见 `references/app-tools-workflow.md`。
- 机关 ID、内容槽、外观/装饰槽、设置项和选择启发见 `references/mechanism-catalog.md`。
- 合法的 `project.json` 页面、素材和字段结构见 `references/project-json-contract.md`。
- 私人记忆的真实性边界和确认规则见 `references/truth-boundaries.md`。

## 操作规则

- 把 `notes/*.md` 视为创作上下文，把 `project.json` 视为可渲染状态。
- 页面草稿不要直接手改 `project.json.pages`；生成 `Page[]` 草稿后交给 `validateBookSemantic()` 和 `applyPageDraft()`。
- 处理系统已自动入库的上传素材时，直接使用 `assets/original/` 下的 `source` 路径和对应 `assetId`；不要再次复制文件。
- 如果附件带 `capturedAt`、`gps` 或相机信息，把它们当作从文件抽取的元数据事实；可以记录为 `origin: "metadata"` 的素材字段，或用于整理素材索引。它们不能单独确认用户的私人叙事、关系、情绪意义或行程故事。
- `project.json.assets` 的字段结构以 `references/project-json-contract.md` 为准，不要通过查看其它项目样例来猜字段。
- 更新资产标题、描述、日期线索、人物、标签、建议用途或 `notes/asset-index.md` 时，优先调用 `applyAssetMetadata()`；不要直接用脚本手改 `project.json.assets`。
- 素材入库只代表“素材可引用”，不代表私人事实已确认；地点、日期、人物身份、关系和情绪意义要么来自用户，要么保持未确认。
- 每批素材入库后同步更新 `notes/asset-index.md`，并追问少量会影响编排的问题。
- 不要把未经确认的私人事实写成确定事实。AI 生成的文字应使用 `origin: "ai"` 且 `confirmedByUser: false`。
- 只要页面声称使用了用户提供的素材，就必须绑定真实存在的 asset ID。
- 每一页都需要一个主要的 `mechanism.templateId`；只能使用目录中支持的模板 ID。
- 机关可见的用户内容应写入 `page.mechanism.content`，不要写进 `caption` 或 `hiddenNote` 这类旧字段。
- 外观和装饰修改应写入 `page.mechanism.skin.overrides`；不要替代或重复内容槽。
- 内容素材引用必须使用 `source: "project"`；builtin 引用只保留给默认外观以及外观/装饰覆盖。
- 如果缺少必填槽位或素材，记录缺口，不要编造内容。
- 写入或修改页面后检查 Nepal Studio 项目验证结果中的 `semanticWarnings`；优先修掉空风琴折页、重复口袋卡片文案、机械素材标题和重复可见文本。
- 写入页面后必须走一次真实预览检查：调用 `renderPagesForReview()` 获取 PNG、尺寸、warning 和可见文字；必要时再调用 `getSelectedPageVisibleText()`。发现空白、遮挡、重复或机械文案时，先自修一轮再回复用户。
- 素材标题会被部分机关直接显示在页面上，不要使用“女性”“男性”“image”“照片1”这类识别占位词；标题应能独立展示给用户看。
- `pocket.cardNote` 是整页共享文案，多张口袋卡片会重复同一句；如果需要逐张不同文字，优先选择 `accordion` 或其他能逐段配文的机关。
