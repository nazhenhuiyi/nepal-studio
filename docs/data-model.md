# Nepal Studio 数据模型草案

## 核心判断

数据模型只保存程序运行需要的结构化状态。

AI 访谈、记忆整理、页序推理、机关选择理由、Codex 创作笔记不进入运行时数据模型，优先保存为 Markdown 文件。它们是给人和 Codex 阅读、修改、继续推理的创作上下文，不是创作端预览必须依赖的状态。

## P0 运行时数据

P0 只需要四类核心对象：

```text
Project  这本书是什么
Asset    用户或 AI 提供了什么素材
Page     每一页讲什么、引用哪些素材
Mechanism 这一页用什么互动机关
```

项目文件可以先保存为一个 JSON：

```ts
type NepalProjectDocument = {
  schemaVersion: 1
  project: BookProject
  assets: Asset[]
  pages: Page[]
  createdAt: string
  updatedAt: string
}
```

## 来源模型

来源只分两种：

```ts
type Origin = 'user' | 'ai'
```

- `user`：用户上传、粘贴、手写、编辑或明确确认的内容。
- `ai`：AI 识别、整理、命名、打标签、建议、润色或生成的内容。

再用 `confirmedByUser` 判断 AI 内容是否被用户确认。

```ts
type Field<T> = {
  value: T
  origin: Origin
  confirmedByUser: boolean
  sourceIds?: string[]
}
```

例子：

- 用户上传图片：`asset.origin = 'user'`。
- AI 给图片起标题：`asset.title.origin = 'ai'`。
- 用户接受 AI 标题：`asset.title.confirmedByUser = true`。
- 用户手动改标题：`asset.title.origin = 'user'`。

## BookProject

```ts
type BookProject = {
  id: string
  title: Field<string>
  recipient: Field<string>
  occasion: Field<string>
  relationship: Field<string>
  tone: Field<BookTone>
  targetPageCount: number
  creatorGoal: Field<string>
  styleIntent: Field<string>
}

type BookTone = 'quiet' | 'warm' | 'playful' | 'ritual' | 'private'
```

## Asset

素材卡。素材本体有来源，素材上的标题、描述、标签也有各自来源。

```ts
type Asset = {
  id: string
  type: AssetType
  origin: Origin
  title: Field<string>
  description?: Field<string>
  file?: AssetFile
  text?: Field<string>
  dateHint?: Field<string>
  people: Field<string[]>
  tags: Field<string[]>
  suggestedUses: Field<AssetUse[]>
  createdAt: string
  updatedAt: string
}

type AssetType =
  | 'photo'
  | 'chat'
  | 'ticket'
  | 'text'
  | 'place'
  | 'voice-note'
  | 'decoration'
  | 'other'

type AssetFile = {
  path: string
  mimeType: string
  width?: number
  height?: number
  sizeBytes?: number
  exif?: AssetFileExif
}

type AssetFileExif = {
  capturedAt?: string
  cameraMake?: string
  cameraModel?: string
  orientation?: number
  gps?: {
    latitude: number
    longitude: number
    altitudeMeters?: number
  }
}

type AssetUse =
  | 'cover'
  | 'flip'
  | 'envelope'
  | 'pocket'
  | 'accordion'
  | 'pull-tab'
  | 'fortune-draw'
  | 'polaroid'
  | 'retro-gachapon'
  | 'scratch-card'
  | 'lucky-wheel'
  | 'like-button'
  | 'calendar-tear'
  | 'love-letter-mailbox'
  | 'wish-bottle'
  | 'open-window'
  | 'light-reveal'
  | 'film-projector'
  | 'piano'
  | 'emotion-static'
  | 'stop-motion-fireworks'
  | 'ending'
  | 'decoration'
```

`file.exif` 是从图片文件抽取的技术元数据，只能作为未确认线索；如果要沉淀为地点、日期或记忆描述，仍需要用户确认。

用户口述的一段记忆，比如“那次下雨我们没打到车”，P0 不需要单独建模，直接保存为：

```ts
Asset {
  type: 'text',
  origin: 'user',
  text: { value: '那次下雨我们没打到车', origin: 'user', confirmedByUser: true }
}
```

## Page

页面配方。一页不是画布，而是一个内容和机关的结构化 recipe。

```ts
type Page = {
  id: string
  order: number
  title: Field<string>
  chapter: Field<string>
  story: Field<string>
  mechanism: MechanismInstance
  visualNote?: Field<string>
  creatorNote?: Field<string>
  createdAt: string
  updatedAt: string
}

type PageStatus = 'draft' | 'missing-assets' | 'needs-confirmation' | 'preview-ready'
```

规则：

- `story` 如果来自 AI，进入预览前需要用户确认。
- 机关实际显示的用户内容必须写入 `mechanism.content`；页面层不保存 `caption`、`hiddenNote`、`status` 或 `assetIds`。
- 皮肤和装饰替换写入 `mechanism.skin.overrides`，不得覆盖内容槽位。
- 页面引用素材通过 `mechanism.content`、`mechanism.skin.overrides` 和 `Field.sourceIds` 派生。
- 页面状态由 `ProjectValidation` 根据槽位完整度、素材绑定和用户确认状态派生。

## MechanismInstance

机关模板定义在代码里，项目文件只保存这一页填入的槽位数据。

```ts
type MechanismInstance = {
  id: string
  templateId: MechanismTemplateId
  settings?: MechanismSettings
  content: Record<string, SlotValue>
  skin: {
    id: string
    overrides?: Record<string, AssetSlotValue>
  }
}

type MechanismTemplateId =
  | 'cover'
  | 'flip'
  | 'envelope'
  | 'pocket'
  | 'accordion'
  | 'pull-tab'
  | 'polaroid'
  | 'fortune-draw'
  | 'retro-gachapon'
  | 'scratch-card'
  | 'lucky-wheel'
  | 'like-button'
  | 'calendar-tear'
  | 'love-letter-mailbox'
  | 'wish-bottle'
  | 'open-window'
  | 'light-reveal'
  | 'film-projector'
  | 'emotion-static'
  | 'piano'
  | 'stop-motion-fireworks'

type SlotValue =
  | { type: 'text'; field: Field<string> }
  | { type: 'asset'; asset: AssetUse }
  | { type: 'assetGroup'; assets: AssetUse[] }

type AssetUse = {
  ref:
    | { source: 'project'; assetId: string }
    | { source: 'builtin'; id: BuiltinMechanismAssetId }
  crop?: { x: number; y: number; width: number; height: number }
  focus?: { x: number; y: number }
}
```

规则：

- 文本槽位如果描述私人事实，`field.origin === 'ai'` 时必须 `confirmedByUser: true`。
- 图片、聊天截图、票据等私人素材只写入 content 槽位。
- 皮肤和装饰槽位只写入 `mechanism.skin.overrides`。
- 全局素材库条目不能直接持久绑定，必须先加入 `Project.assets`，再以 `source: 'project'` 引用。
- 内置皮肤资源使用 `source: 'builtin'`，不污染 `Project.assets`。

## 不进入 JSON 的内容

以下内容不作为 P0 运行时数据：

- 口述记忆片段：先并入 `Asset(type: 'text')`。
- 记忆地图：先作为 Markdown 里的整理视图，或从 `assets/pages` 临时计算。
- AI 访谈记录：先记录到 Markdown，重要回答沉淀为 text asset。
- AI 建议池：先用 `Field(origin: 'ai', confirmedByUser: false)` 表示未确认 AI 内容，不单独建建议表。

这能让 P0 保持清楚：

```text
project.json = 应用运行和预览需要的数据
notes/*.md = Codex 和用户共同创作、推理、记录的上下文
```

## 创作端校验

项目保存时可以宽松，预览前必须校验。

```ts
type ProjectValidation = {
  projectId: string
  canPreview: boolean
  pageResults: PageValidation[]
  globalWarnings: string[]
}

type PageValidation = {
  pageId: string
  canPreview: boolean
  computedStatus: PageStatus
  missingSlots: string[]
  missingAssets: string[]
  unconfirmedFields: string[]
  truthWarnings: string[]
}
```

P0 校验重点：

- 每页有标题和故事线索。
- 每页有一个机关实例。
- 机关必填槽位完整。
- 需要用户素材的槽位已绑定 `origin: 'user'` 的素材。
- AI 生成的私人表达已被用户确认。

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

后续如果需要 AI 装饰素材，再考虑增加 `assets/generated/`。
