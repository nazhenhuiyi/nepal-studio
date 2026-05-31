# Nepal Studio 互动机关设计文档

## 当前范围

机关先只服务 **创作端编辑和预览**。

暂时不设计：

- 最终阅读体验。
- 发布与分享。
- 访问控制。

创作端预览可以模拟机关效果，但它的目的只是帮助创作者检查页面是否成立。

## 定义

机关是一种互动结构，用来让私人记忆以更有仪式感的方式被看见。

```text
机关 = 内容槽位 + 互动方式 + 纸张动效 + 真实性约束 + 创作端预览
```

## 已确认决策

- 每页只有一个主机关。
- 不设计访问控制。
- 内容来源只在创作端展示。
- 机关动效偏真实纸张质感，而不是强动效。
- 移动端交互暂不深入设计。
- 第一版是否真实图片上传，暂时待定。

## 设计原则

1. 机关服务记忆，不服务炫技。
2. AI 可以建议机关，但不能为了让机关成立而编造经历。
3. 用户填槽位，不从零搭结构。
4. 每页只有一个主机关，页面可以有装饰和细节动效。
5. 创作端必须显示槽位缺口、素材来源和真实性提醒。

## 技术模型

机关系统分成四层：

```text
MechanismTemplate   系统内置机关模板
MechanismInstance   某一页填入后的机关数据
MechanismValidator  完整度和真实性校验
MechanismRenderer   创作端预览组件
```

核心类型：

```ts
type MechanismTemplate = {
  id: string
  name: string
  aiDescription: string
  aiEditingGuide: MechanismAiEditingGuide
  bestFor: string[]
  contentSlots: MechanismContentSlot[]
  skinSlots: MechanismVisualSlot[]
  decorationSlots: MechanismVisualSlot[]
  skins: MechanismSkinDefinition[]
  interactionMode: InteractionMode
  animationPattern: AnimationPattern
  sourcePolicy: SourcePolicy[]
  difficulty: 1 | 2 | 3
}

type AssetRef =
  | { source: 'project'; assetId: string }
  | { source: 'builtin'; id: BuiltinMechanismAssetId }

type AssetUse = {
  ref: AssetRef
  crop?: { x: number; y: number; width: number; height: number }
  focus?: { x: number; y: number }
}

type MechanismContentSlot = {
  id: string
  label: string
  purpose: string
  aiRules: string[]
  type: 'text' | 'asset' | 'assetGroup'
  role: 'content'
  required: boolean
  provenanceRequirement: 'user' | 'ai' | 'any'
}

type MechanismVisualSlot = {
  id: string
  label: string
  purpose: string
  aiRules: string[]
  type: 'asset'
  role: 'skin' | 'decoration'
  required: boolean
  provenanceRequirement: 'user' | 'ai' | 'any'
}

type MechanismInstance = {
  id: string
  templateId: string
  settings?: MechanismSettings
  content: Record<string, SlotValue>
  skin: {
    id: string
    overrides?: Record<string, AssetSlotValue>
  }
}

type SlotValue =
  | { type: 'text'; field: Field<string> }
  | { type: 'asset'; asset: AssetUse }
  | { type: 'assetGroup'; assets: AssetUse[] }

type SourcePolicy = {
  slotId: string
  provenanceRequirement: 'user' | 'ai' | 'any'
  requiresUserConfirmation: boolean
}
```

渲染器接口：

```ts
type MechanismRendererProps = {
  page: PageRecipe
  template: MechanismTemplate
  instance: MechanismInstance
  assets: Record<string, MemoryAsset>
  showEditorHints: boolean
}
```

创作端预览允许显示缺槽位、素材来源、AI 未确认内容和真实性提醒。

## 真实性校验

每个机关预览前都要校验：

- 必填槽位是否完整。
- 需要用户素材的槽位是否绑定用户素材。
- 需要用户确认的文本是否已确认。
- 是否存在 AI 生成但未确认的私人叙述。

如果校验失败，创作端显示缺口并引导用户补素材或确认内容，而不是让 AI 自动补故事。

AI 只能输出结构化建议：

```ts
type MechanismSuggestion = {
  pageId: string
  suggestedTemplateId: string
  reason: string
  slotSuggestions: Record<string, unknown>
  missingAssets: string[]
  truthWarnings: string[]
}
```

建议必须经过应用校验和用户确认，才能写入 `MechanismInstance`。

## P0 机关

### 1. 封面页

用途：作为整本书的入口，建立对象、语气和视觉风格。

槽位：

- `coverImage`：封面礼物化主视觉，优先使用礼盒、包装纸、生日卡、蛋糕、蜡烛、丝带、邮戳、手帐封套或用户明确确认的封面图；除非用户明确要求人像封面，不要把人物近景、头像或肖像贴纸作为封面大主图。
- `bookTitle`：书名，用户确认。
- `subtitle`：短句，可由 AI 建议但需用户确认。
- `openingHint`：进入提示，可生成。

预览：点击封面，展示轻微纸张浮动或翻开效果。

### 2. 翻翻页

用途：表面一个内容，翻开后出现更私密的一层。

适合：聊天截图、照片加隐藏话、表面玩笑加背面认真表达。

槽位：

- `frontContent`：正面内容。
- `backContent`：背面内容。
- `flipHint`：翻开提示。

预览：点击纸片翻转，动效为轻翻纸片。

真实性：背面如果描述私人事实，必须来自用户或经用户确认。

### 3. 信封页

用途：承载更长、更私密、更正式的话。

适合：生日祝福、感谢、道歉、不适合直接露出的信。

槽位：

- `envelopeLabel`：信封标签。
- `letterTitle`：信件标题。
- `letterBody`：信件正文。
- `sealDecoration`：封口装饰。

预览：点击打开信封，信纸从信封中展开。

真实性：信件正文必须由用户写，或由 AI 基于用户原文润色后用户确认。

## 第二批候选

- 口袋页：收纳票据、截图、照片卡、小纸条。
- 风琴页：展开一次旅行、一段连续经历或一组连续照片。
- 时间线页：展示关系发展、共同经历顺序。
- 抽拉页：展示以前/现在、表面/背后、拉开才看到的对比。

## 机关灵感池

### 光束阅读页

黑色背景上放置几乎不可见的黑色文字，用户拖动黄色光束卡片，光束经过哪里，哪里才显现文字。

适合：秘密、告白、道歉、只有慢慢找才看见的话。

实现方向：

- 暗色 `PageSurface`。
- 文字层接近黑色。
- 光束层使用黄色径向渐变、SVG mask 或 CSS `mask-image`。
- 需要提供“显示全文”降级。

真实性：隐藏文字必须来自用户手写或用户确认。

### 定格烟花页

用纸片/贴纸感的定格动画展示烟花，而不是普通粒子特效。

适合：生日、纪念日、结尾祝福、庆祝场景。

实现方向：

- CSS sprite、一组 PNG/WebP 帧图，或 SVG 分帧。
- 8-12 fps，保留定格动画质感。
- 可点击触发，也可在预览中自动播放一次。

真实性：烟花和夜空属于生成装饰；庆祝语和具体祝福需要用户确认。

### 抽签页

从蓝白纸质签盒中向上抽出一支木签，签文以可编辑竖排文字叠加在木签上。

适合：好运签、毕业祝福、轻仪式感的短句。

实现方向：

- 内置纸页背景、空白木签 PNG，以及拆成后槽、前挡、口沿盖片的签盒 PNG。
- 点击或向上拖动触发抽出，键盘支持 Enter、空格和上下方向键。
- 渲染层级为签盒后槽、木签、签盒前挡、口沿盖片，保证木签像从盒口抽出。
- `fortuneText` 保持文本槽位，不烙进图片，方便后续改成用户确认短句。

真实性：通用祝福可以由 AI 建议；如果签文包含具体私人事实，需要用户确认。

## MVP 实现顺序

1. 建立 `MechanismTemplate`、`MechanismInstance`、`SlotValue` 类型。
2. 实现机关注册表和真实性校验。
3. 先做封面页、翻翻页、信封页。
4. 实现创作端页面预览容器。
5. 接入 AI 建议结构，先用本地 mock。
6. 再补口袋页、风琴页、时间线页、抽拉页。
