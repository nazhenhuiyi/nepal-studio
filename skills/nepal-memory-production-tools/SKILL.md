---
name: nepal-memory-production-tools
description: 在 Nepal Studio 记忆书项目中作为独立的生产工具 skill 使用；用于判断 app tools 什么时候调用、返回结果代表什么、预览不可靠时如何处理，以及页面/素材/notes 如何通过工具安全写入。它不负责创作方向、文案审美或礼物书取舍，只负责让已经成立的创作判断被可靠保存和验收。
---

# Nepal Memory Production Tools

这个 skill 只管生产，不管灵魂。

当任务重点是工具调用、写入、校验、预览失败、页面或素材保存方式时使用它。创作方向、素材取舍、文案口吻和礼物方向应该先由对应创作 skill 决定。

## 使用方法

先判断当前任务属于哪条生产通道。只有需要具体字段、失败判定或复杂生产顺序时，再读取 `references/production-tool-guide.md` 的相关小节；不要为了纯排版修复先通读整份 guide。

### 快速入口：文字/装饰窄修复

当用户只要改已有页的文字位置、字号、颜色、对齐、留白、文字重点、静态页手绘标记或替换装饰素材时，默认走 `applyPageLayoutPatch` 窄修复：

1. `getPageLayoutSnapshot({ pageIds })` 读取当前 layout。
2. `applyPageLayoutPatch({ patches })` 只 patch 相关页。已有文字节点可只传 `id` 和要改的 `placement` / `style` / `expression`；新文字节点才需要补齐 `binding` 和完整 `placement`。
3. `renderPagesForReview({ pageIds, includeThumbnail: true })` 检查可见画面。

这条通道不要生成整本 `Page[]`，不要调用 `applyPageDraft`，不要更新 `arrangementMarkdown`。没有改文案、slot、template 或素材绑定时，也不要为了“完整检查”调用 `getPagesSemanticSnapshot`。

需要具体工具语义时，只读这里的生产说明。其他 Nepal memory skills 只交代创作意图和生产目标，不展开工具顺序。

记住三句话：

- 工具是护栏，不是方向盘。
- 结构检查通过不等于礼物质量通过。
- 备用预览文本不能当真实预览或真实交互验收。

## 边界

- 不决定页数、主题、模板风格或文案口吻。
- 不为了“跑完整流程”推动页面生产。
- 不直接手改 `project.json.assets` 或 `project.json.pages`。
- 如果发现创作方向不成立，回到 `nepal-memory-arrangement` 或 `nepal-memory-share`，不要在本 skill 里硬修审美。
