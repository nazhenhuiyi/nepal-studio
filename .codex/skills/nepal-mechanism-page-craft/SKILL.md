---
name: nepal-mechanism-page-craft
description: 在 Nepal Studio 仓库内部研发中，设计、实现、重做或验收记忆书机关页时使用。用于把抽拉、信封、口袋、翻页、刮刮、开窗等机关拆成可信的 DOM/SVG 结构、交互状态、遮挡层、材质层、装饰锚点和 Electron 验收流程。只用于内部机关页制作，不暴露给用户记忆书项目运行时 agent。
---

# Nepal Mechanism Page Craft

这个 skill 用来制作 Nepal Studio 的记忆书机关页。目标不是把页面“装饰得好看”，而是让用户第一眼相信它是一个能被操作的纸本机关。

核心原则：

**先做物理关系，再做材质；先做部件比例，再做装饰；先做 closed/open 终态，再做中间动画。**

## 工作边界

- 不把整个机关烘成一张大 PNG。能用 DOM/SVG/CSS 表达的结构，应保持可交互、可缩放、可接入用户照片和文字。
- 不用随机贴纸、纹理、渐变去掩盖部件关系错误。
- 不因为单次项目数据坏掉而放宽 schema 或添加长期 fallback。
- 首选 template-first：每个机关保留自己的组件结构，只抽可复用材质、动作和装饰推荐。

## 交付物

做一次机关页研发，通常应该交付这些东西：

- 一个清楚的物理隐喻：例如票盒、信封、口袋、相框、窗、刮刮卡。
- 一组部件：固定件、移动件、遮挡件、reveal target、操作热区、阴影层。
- 一个状态图：closed、dragging/opening、open/activated。
- 一个 renderer：DOM/SVG/CSS 结构明确，带可检查的 `data-*` layer。
- 一组材质 primitive：paper part、grain、edge、crease、contact shadow、perforation。
- 一组 motion helper：progress、threshold、keyboard、tap/drag、activated review state。
- 一组装饰 anchor/recommendation：只推荐，不自动创建 decorations。
- 测试：结构、skin/material 映射、state、decoration anchor，不锁像素坐标。
- 真实 Electron 验收：默认态、拖拽态、open 态、三种 skin、缩放和遮挡。

## 机关拆解方法

不要从“我要画什么样子”开始，从“用户操作了什么物体”开始。

### 1. 命名物体

用一个名词把机关定住，不要混用隐喻。

好的命名：

```text
抽拉票盒
信封开盖
口袋抽卡
相纸翻面
窗门打开
刮刮卡揭示
```

不好的命名：

```text
纸片组合
礼物感抽拉
有质感的互动页
漂亮机关
```

命名之后，所有部件都要服务这个物体。比如“票盒”就应该有盒身、盒盖、票根、槽口；

### 2. 分固定件、移动件、遮挡件

每个机关至少分三类：

```text
fixed:       不动的主体，例如盒身、口袋正面、信封底纸
moving:      跟手或随 progress 移动的部件，例如盒盖、票根、翻页纸
occluder:    专门负责挡住内容的层，例如口袋前片、槽口、窗框
reveal:      被揭示的照片、文字、票根、角色或下一层纸片
hit area:    用户真正拖动或点击的区域
shadow:      移动件和固定件的接触阴影
```

一个部件不要承担太多职责。比如盒身可以遮挡票根下半部分，但不应该同时是用户拖动热区；盒盖可以是拖动热区，但 open 后不应该继续压住 reveal target。

### 3. 先画两个终态

写代码前，先定 closed/open 终态。

closed 要回答：

- 第一眼看起来像什么物体？
- 用户知道该拖哪里吗？
- reveal target 被谁挡住？
- 移动件是否处在合理初始位置？

open 要回答：

- reveal target 是否完整可读？
- 移动件停在哪里才合理？
- 移动件是否仍留在页面内？
- 固定件还是否保持主体感？
- 装饰有没有跟错层？

中间态只连接这两个终态，不应该在中间态临时发明新结构。

### 4. 定比例

先定大比例，再定细节。

机关比例一般按这个顺序：

```text
page frame
  main object bounding box
    fixed body
    moving part closed rect
    moving part open rect
    reveal target rect
    hint text rect
```

经验值：

- 盖子和盒身如果属于同一个盒子，宽度应接近或一致。
- 盒身不能太矮，否则盖子像独立纸板。
- reveal target 要比固定遮挡层窄，让遮挡关系显得自然。
- hit area 可以比可见操作件略大，但不要变成看不见的大按钮。
- open 态移动件可以留在页面里，但不能压住主体阅读区。
- closed rect 和 open rect 分开建模；只想修 closed 态时，不要顺手移动 open 终点。

### 5. 排层级

先写层级表，再写 JSX。

推荐顺序：

```text
stage material
page decorations
moving reveal shadow
moving reveal object
moving reveal decorations
fixed body shadow
fixed body / occluder
fixed body decorations
moving operation part
hint text
edit overlays
```

把每一层标上 `data-*`，例如：

```text
data-pull-tab-layer="card-anchor"
data-pull-tab-layer="pocket-surface"
data-pull-tab-layer="box-lid"
data-pull-tab-layer="box-lid-shadow"
```

这些 layer 名是研发沟通和测试的抓手，不是装饰。

遇到“露馅”或“口子怪”，先查 occluder 是否真的盖住 reveal/moving 的边界，再调纹理、阴影或胶带。

### 6. 定动作

动作只驱动少数关键变量：

- position
- rotation
- opacity
- shadow blur/offset/scale
- optional clip/mask/reveal progress

不要让动画同时改太多东西。先保证移动件从 closed rect 到 open rect，遮挡关系正确；再加影子响应和轻微旋转。

多卡片、多折页机关默认保留已展开内容，除非产品隐喻明确是替换或轮播。

drag 机关至少要支持：

- pointer drag
- tap toggle
- keyboard enter/space
- arrow key step
- snap threshold
- activated review state

### 7. 加材质

材质在结构稳定后再加。

每个纸质部件至少考虑：

- surface: 纸张底色、纹理、grain
- edge: soft/deckled/ticket/folded
- crease: 折痕或压痕
- contact shadow: 随 progress 变化
- print marks: 轻微印刷线、票根齿孔、邮戳、胶带

材质应该来自共享 primitive，不要每个 renderer 散落一套阴影和纹理。

## PullTab 拆解样例

目标物体：**抽拉票盒**。

不是“拉一个漂亮卡片”，也不是“礼盒蝴蝶结”。它应该像一个纸质票盒：下面是盒身，上面有盒盖，票根藏在盒身后面，拖开盒盖后票根露出。

### 部件

```text
fixed body:
  盒身正面，宽 464，高约 330，固定在页面下半部
  职责：提供主体、遮挡票根下半部分、承载口袋邮票/胶带装饰

moving lid:
  盒盖，宽度与盒身一致，高约 130
  职责：闭合时压住盒身上沿，作为用户拖动对象
  open：移到页面上方留白区，仍在画面内，但不遮挡票根主体

moving reveal:
  抽拉票根，窄于盒身，位于盒身后方
  职责：承载照片/文字/票根内容，随 progress 上移

occluder:
  盒身前片和槽口
  职责：挡住票根下半部分，制造“从盒里抽出来”的关系

decorations:
  page 胶带/邮戳不压主机关
  body 邮票/胶带贴在盒身正面
  ticket sticker 跟随票根移动
```

### 状态

```text
closed:
  盒盖压住盒身上沿
  票根只露出少量上缘或被盒盖/盒身遮住
  用户看到一个完整票盒

dragging:
  盒盖和票根沿同一方向上移
  盒盖阴影拉长
  槽口 shadow 加深
  票根逐步露出

open:
  盒盖停在页面上方留白区
  票根主体完整可读
  盒身仍在下方作为固定遮挡层
```

### 做好的关键

- 先把盒身加高，再调盖子，否则盖子永远显得像单独纸板。
- 盖子和盒身用同一宽度、边框、圆角、paper part、折痕语言。
- 盖子 open 态不飞出画布，而是停在页面上方，让用户感觉它被移开了。
- 票根内容使用透明印刷或用户内容，不把旧小卡硬塞进票根窗口。
- 口袋/盒身装饰 anchor 使用真实盒身尺寸，避免编辑器和 AI 推荐位错位。

## 材质层规范

机关材质分五层实现。

### Surface

用于纸面基础质感。

实现方式：

- CSS 变量控制纸色、border、edge、highlight。
- 背景叠加 texture image、grain、非常淡的 gradient。
- 插入图片上叠 `image material overlay`，让用户内容融入纸面。

### Edge

用于纸边和票据感。

实现方式：

- `soft`：普通圆角纸边。
- `deckled`：轻微手撕/毛边。
- `ticket`：票根齿孔或边缘孔。

边缘效果要和部件物理对象匹配。票根用齿孔，信封用折边，盒盖用统一纸边。

### Crease

用于折痕和压痕。

实现方式：

- 横向 crease 表示折线或盒盖前缘。
- 竖向 crease 表示盒身侧折。
- opacity 要低，不要变成 UI 分割线。

### Contact Shadow

用于建立“压在纸上”的关系。

实现方式：

- 移动件、固定件各自有 shadow。
- shadow 随 progress 插值。
- shadow 不烘在 bitmap 里，避免移动时错位。

### Print Marks

用于手作和印刷痕迹。

实现方式：

- 邮票、邮戳、胶带走 decorations。
- 印刷线、票根孔、grain 走 renderer primitive。
- 可读文字尽量由 slot/text layer 控制，避免写死在 bitmap。

## 装饰锚点规范

装饰锚点必须绑定真实部件，而不是设计稿想象尺寸。

推荐：

```text
page:
  corner tape, postmark, background small marks

fixed body:
  stamp, tape, label, seal

moving reveal:
  sticker, small tape, printed badge

moving lid:
  very light mark only, never cover gesture slot
```

不推荐：

- 自动创建 decorations。
- 把装饰贴到错误层，导致拖动时不跟随。
- 用页面级装饰模拟应该属于机关结构的阴影或折痕。

## 测试规范

测试结构，不测试设计稿坐标。

应该断言：

- renderer 有正确 `data-*-structure`。
- closed/default state 正确。
- activated state 正确。
- skin 映射到 material preset。
- 关键部件 layer 存在：body、lid、reveal、shadow、slot。
- 废弃部件不存在。
- decoration layer anchor 存在。

不要断言：

- 绝对坐标、像素位置、某个设计数字。
- prompt 文案和 skill 段落快照。
- 只为了锁视觉词句的字符串。

## Electron 验收规范

机关页必须在真实 Electron 窗口验收。

验收项目：

- closed/default：物体是否成立，操作对象是否明确。
- dragging：移动件、reveal、shadow 是否同步。
- activated/open：reveal target 是否完整可读，移动件是否停在合理位置。
- skins：material preset 是否切换正确。
- decorations：body/ticket/page anchor 是否渲染在正确层。
- 缩放：文字、图片、盖子、盒身不重叠。
- 真实用户视角：如果用户说“不像”，先回到物理拆解，不要先加质感。

## 开发流程

1. 读现有 template、renderer、slot、decoration anchor、tests。
2. 写出物理对象名和一句话结构。
3. 列 fixed/moving/occluder/reveal/hit area/shadow。
4. 定 closed/open 两个终态和关键 rect。
5. 排 layer 顺序和 `data-*` 名称。
6. 实现 DOM/SVG 结构和 motion progress。
7. 加 material primitive，不先堆 decoration。
8. 更新 template 文案、editBounds、anchor size、design hints。
9. 更新 renderer 结构测试。
10. 跑 `pnpm typecheck`、目标 vitest、`git diff --check`。
11. 用真实 Electron 验收 closed/dragging/open。
12. 根据视觉反馈定位具体 layer 和物理变量，再调整比例；不要直接换纹理或顺手重构无关代码。

## 质量底线

- 用户能说出“我在操作哪个物体”。
- 固定件、移动件、遮挡件职责清晰。
- closed 态像一个完整机关，不像散落纸片。
- open 态 reveal target 完整可读。
- 多张卡片或折页的文字、资产语义可独立编辑。
- 移动件最终位置符合物理隐喻。
- 盖子、盒身、票根、口袋等比例协调。
- 材质统一，但不会糊掉层级。
- 装饰有理由，且贴在正确 anchor。
- 代码 template-first，可维护，不把一个机关过早抽象成万能零件系统。
