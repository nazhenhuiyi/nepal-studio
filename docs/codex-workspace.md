# Nepal Studio Codex 工作区

## 核心判断

Codex 交互内容优先用 Markdown 文件记录，不进入程序运行数据模型。

程序运行数据只保存创作端真正需要交互、预览和校验的结构化状态：项目 brief、素材卡、页面配方、机关槽位。

而下面这些内容更适合 Markdown：

- 用户口述的记忆。
- AI 访谈过程。
- 记忆地图。
- 页序推理。
- 机关选择理由。
- 创作备忘。
- Codex 对下一步的建议。

这些内容本质上是创作上下文，是给人和 Codex 阅读、修改、继续推理的，不是程序渲染页面必须依赖的状态。

## 推荐文件结构

```text
project.nepal/
  project.json
  assets/
    original/
  notes/
    brief.md
    memories.md
    plan.md
```

P0 可以先实现：

```text
project.json
assets/original/
notes/brief.md
notes/memories.md
notes/plan.md
```

## 文件职责

### `project.json`

程序运行文件。

保存：

- `BookProject`
- `Asset[]`
- `Page[]`
- `MechanismInstance`

不保存：

- 长访谈记录。
- Codex 推理过程。
- 多版本创作建议。
- 大段记忆散文。

### `notes/brief.md`

给 Codex 的项目上下文。

建议包含：

- 这本书送给谁。
- 关系是什么。
- 为什么现在做。
- 想要什么语气。
- 不应该碰的边界。

### `notes/memories.md`

用户和 Codex 共同整理的记忆材料，也可以包含 AI 访谈摘要。

适合记录：

- 用户口述的真实记忆。
- Codex 问过的关键问题和用户回答摘要。
- 只有双方懂的话。
- 重要时间点。
- 可能适合做页面的片段。
- 哪些内容还没确认。

当某条记忆要进入应用结构化数据时，再沉淀为：

```ts
Asset {
  type: 'text',
  origin: 'user',
  text: ...
}
```

### `notes/plan.md`

页序、机关和 Codex 工作计划。

适合记录：

- 当前 6-8 页草稿顺序。
- 每页讲什么。
- 为什么使用某个机关。
- 哪些页缺素材。
- 哪些 AI 文案需要确认。
- 光束阅读页、定格烟花页等灵感。
- 技术或表现风险。
- 下一步要问用户什么。
- 当前缺什么素材。
- 哪些地方不能编造。
- 已经做过的修改。

当页序被用户接受后，再写入 `project.json` 的 `pages`。

## 数据沉淀规则

Markdown 是创作上下文，不是最终结构化状态。

内容进入 `project.json` 必须经过明确动作：

- 用户手动填写。
- 用户接受 AI 建议。
- Codex 根据用户确认执行结构化写入。

映射关系：

```text
notes/memories.md 里的真实记忆
-> Asset(type: 'text', origin: 'user')

notes/plan.md 里的已确认页序
-> Page[]

notes/plan.md 里的 AI 文案建议
-> Field(origin: 'ai', confirmedByUser: false)

用户确认 AI 文案
-> Field.confirmedByUser = true
```

## 产品边界

应用可以提供 Markdown 编辑入口，但不应该把 Markdown 里的所有内容都解析成复杂数据库。

P0 原则：

- 结构化数据少而稳。
- Markdown 上下文宽而自由。
- Codex 读 Markdown 来理解创作意图。
- 应用读 JSON 来渲染和校验创作端预览。
