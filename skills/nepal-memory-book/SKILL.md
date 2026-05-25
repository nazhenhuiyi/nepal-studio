---
name: nepal-memory-book
description: 在 Nepal Studio 记忆书项目中整理私人记忆、盘点素材、规划页序、选择机关页、填写机关内容绑定、调整外观覆盖与设置、通过 app tools 写入页面草稿或更新 notes/arrangement.md，以及检查真实性边界、语义质检和真实预览就绪状态时使用。
---

# Nepal Memory Book

当任务是把用户的记忆和素材整理成 Nepal Studio 记忆书草稿时，使用这个 skill。目标不是“填满页面”，而是产出真实、有情绪弧线、能被用户检查并继续打磨的记忆书。

## 起手动作

1. 先调用 `getProjectSnapshot({ includeNotes: true })` 读取项目状态、固定 notes、素材概要、页面概要和验证结果。
2. 如果任务涉及素材盘点或资产元数据整理，改用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
3. 如果任务涉及页面规划、机关选择或页面修复，调用 `getMechanismCatalog()` 获取当前 app 支持的机关、slot 契约、皮肤和设置项。
4. 按下面的任务路由读取对应 recipe；只读取本轮需要的 recipe 和必要参考文档。
5. 永远不要编辑 `runs/`；运行日志和聊天历史由 Nepal Studio 管理。

## 任务路由

- 收集、整理或追问记忆：读 `recipes/memory-collection.md`。
- 上传素材后录入、盘点或改标题标签：读 `recipes/asset-intake.md`。
- 规划页序、选择机关或生成页面草稿：读 `recipes/page-arrangement.md`。
- 修复 validation、预览、遮挡、空白或重复文案：读 `recipes/page-review-repair.md`。

## 工具优先规则

- `project.json` 是可渲染状态，结构化写入必须走 app tools。
- `notes/*.md` 是创作上下文，固定 notes 写入必须走 `applyProjectNotes()`；`notes/asset-index.md` 可随 `applyAssetMetadata()` 更新，`notes/arrangement.md` 可随 `applyPageDraft()` 更新。
- 页面草稿不要直接手改 `project.json.pages`；生成 `Page[]` 草稿后调用 `validateBookSemantic()`、`getPagesSemanticSnapshot({ draftPages })` 和 `applyPageDraft()`。
- 资产标题、描述、日期线索、人物、标签、建议用途不要直接手改 `project.json.assets`；调用 `applyAssetMetadata()`。
- 处理系统已自动入库的上传素材时，直接使用 `assets/original/` 下的 `source` 路径和对应 `assetId`；不要再次复制文件。

## 共同边界

- 私人记忆必须来自用户上传、粘贴、手写或确认；AI 可以整理、提问、建议和润色，但不能编造经历。
- EXIF capturedAt、GPS 坐标和相机信息是文件元数据事实，可记录为 `origin: "metadata"`；它们不能单独确认用户的私人叙事、关系、情绪意义或行程故事。
- 不要联网反向地理编码，不要把 GPS 坐标自动写成城市、景点或“他们去过某处”的叙事。
- AI 生成的私人措辞使用 `origin: "ai"` 且 `confirmedByUser: false`，除非用户明确接受。
- 素材标题会被部分机关直接显示在页面上，不要使用“女性”“男性”“image”“照片1”这类识别占位词。

## 参考文档

- app tools 详细契约见 `references/tool-contracts.md`。
- 合法的 `project.json` 页面、素材和字段结构见 `references/project-json-contract.md`。
- 私人记忆的真实性边界和确认规则见 `references/truth-boundaries.md`。
- 情绪质量标准见 `references/emotional-quality-bar.md`。
