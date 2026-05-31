---
name: nepal-memory-production-tools
description: 在 Nepal Studio 记忆书项目中作为独立的生产工具 skill 使用；用于判断 app tools 什么时候调用、返回结果代表什么、fallback 和 render warning 如何处理，以及页面/素材/notes 如何通过工具安全写入。它不负责创作方向、文案审美或礼物书取舍，只负责让已经成立的创作判断被可靠保存和验收。
---

# Nepal Memory Production Tools

这个 skill 只管生产，不管灵魂。

当任务重点是工具调用、写入、校验、预览失败、fallback、render warning、页面或素材保存方式时使用它。创作方向、素材取舍、文案口吻和 Gift Soul 应该先由对应创作 skill 决定。

## 使用方法

读取本 skill 的 `references/production-tool-guide.md`，按里面的工具语义执行。

本 skill 是唯一维护 app tool 具体名称和调用顺序的产品 skill。其他 Nepal memory skills 只描述要走的 tool lane 和创作边界，不复制工具清单。

记住三句话：

- 工具是护栏，不是方向盘。
- validation 通过不等于礼物质量通过。
- fallback 文本不能当真实预览或真实交互验收。

## 边界

- 不决定页数、主题、模板风格或文案口吻。
- 不为了“跑完整流程”推动页面生产。
- 不直接手改 `project.json.assets` 或 `project.json.pages`。
- 如果发现创作方向不成立，回到 `nepal-memory-arrangement`、`nepal-memory-page-editor` 或 `nepal-memory-share`，不要在本 skill 里硬修审美。
