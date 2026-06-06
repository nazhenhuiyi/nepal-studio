# 自适应邮票组合渲染设计草案

日期：2026-06-06

## 背景

当前整页装饰里的邮票主要是预置 PNG 图片。项目生成的 `stamp` 素材进入装饰面板后，也会被当成一张完整图片直接放到页面上。

这个模型有几个明显限制：

- 邮票形状、齿孔、纸张质感、内容图全部绑在一张图里，难以复用。
- 默认尺寸偏固定，现有预置邮票统一接近 `116x144`，生成素材也会被套进类似尺寸。
- AI 生成图可能是 `1:1`、`4:3`、`7:3` 或更极端比例，这些比例本身可能承载构图和艺术气息，不应该被强行裁成固定竖版邮票。
- 如果要求 AI 直接生成带齿孔、纸张、边框和内容的完整邮票，稳定性会差，后续也难做统一编辑。

目标是把邮票从“固定图片素材”升级成唯一的 SVG 组合渲染系统：模板负责形状，内容素材负责画面，纹理 preset 负责纸张和印刷质感。

## 设计原则

### AI 负责内容，系统负责邮票结构

AI 生成的 `stamp` asset 只应被视为邮票内容图，或可进入邮票的主题画面。它不需要精确输出邮票比例、齿孔、边框或纸张纹理。

系统负责：

- 根据图片比例选择合适的邮票模板。
- 用 SVG 生成邮票外形、齿孔、内容窗口和边框。
- 用纹理 preset 统一纸张、印刷和边缘旧化。
- 保存组合参数，保证同一张邮票每次打开都稳定一致。

### 邮票外形适配图片比例

不要用单个固定竖版 mask 适配所有图片。更稳的做法是先读取素材比例，再选择或生成相近比例的邮票形态。

示例：

| 图片比例 | 推荐邮票形态 |
| --- | --- |
| `1:1` | 方形纪念票 |
| `4:3` | 横版经典邮票 |
| `3:4` | 竖版经典邮票 |
| `7:3` | 长条票根式邮票 |
| 极窄竖图 | 窄竖版贴票 |
| 未知尺寸 | 方形纪念票兜底 |

内容图默认应尽量保构图，优先 `meet` / `contain`，而不是无脑 `cover` / `slice`。

### Mask 服务模板，不服务素材

邮票 mask 的职责是定义整张邮票纸片的外轮廓，不直接裁 AI 图片。AI 图片进入模板的 `contentWindow`，由内容窗口决定位置、留白和裁切方式。

这可以避免 AI 图比例奇怪时被外轮廓 mask 裁坏，也让同一张内容图可以套不同邮票模板。

### 邮票只有 SVG 一种渲染路径

`postage-stamp` 不再区分预置 PNG 邮票和组合邮票。所有邮票都由 SVG renderer 输出。PNG/WebP 仍可作为纸张或印刷纹理 tile 使用，但不能作为整张邮票的最终形状或 mask。

## 渲染结构

建议新增一个统一渲染组件，例如 `PostageStampComposite`。所有 `postage-stamp` 都走这个组件。

渲染层级：

```text
outer SVG viewBox
-> stampOuter clipPath 或 mask
   -> paper base
   -> paper grain texture
   -> contentWindow clipPath
      -> AI content image
      -> print grain / ink effect
      -> paper color wash
   -> frame / inner border / denomination marks
   -> edge wear / perforation distress
   -> final shadow in DOM/CSS
```

示意结构：

```tsx
<svg viewBox={`0 0 ${width} ${height}`}>
  <defs>
    <clipPath id={outerClipId}>
      <path d={outerPath} />
    </clipPath>
    <clipPath id={contentClipId}>
      <rect
        x={content.x}
        y={content.y}
        width={content.width}
        height={content.height}
        rx={content.radius}
      />
    </clipPath>
    <pattern id={paperPatternId} patternUnits="userSpaceOnUse">
      <image href={paperTextureSource} />
    </pattern>
  </defs>

  <g clipPath={`url(#${outerClipId})`}>
    <rect width={width} height={height} fill={paperColor} />
    <rect width={width} height={height} fill={`url(#${paperPatternId})`} opacity={0.28} />

    <g clipPath={`url(#${contentClipId})`}>
      <rect {...contentRect} fill={contentBackground} />
      <image
        href={assetSource}
        x={content.x}
        y={content.y}
        width={content.width}
        height={content.height}
        preserveAspectRatio="xMidYMid meet"
      />
      <rect {...contentRect} fill={`url(#${printPatternId})`} opacity={0.16} />
      <rect {...contentRect} fill={paperColor} opacity={0.08} />
    </g>

    <path d={framePath} fill="none" stroke={frameColor} />
    <path d={outerPath} fill="none" stroke={edgeInkColor} opacity={0.28} />
  </g>
</svg>
```

## SVG Mask 方案

### 外轮廓

外轮廓建议由 SVG path 动态生成，而不是固定图片 mask。

原因：

- 可以根据宽高比例重新计算齿孔数量。
- 可以自然支持横版、竖版、方形、长条和窄版。
- 可以保持齿孔、圆角、边距和内容窗口之间的比例关系。
- 可以在运行时加入轻微 seed 抖动，制造手作感，但仍保持可复现。

外轮廓 path 可以由模板函数生成：

```ts
type StampTemplate = {
  id: string;
  family: "perforated" | "rounded" | "ticket" | "torn";
  aspectRatioRange: [number, number];
  defaultLongSide: number;
  marginRatio: number;
  perforation?: {
    radiusRatio: number;
    spacingRatio: number;
    jitterRatio?: number;
  };
  contentWindow: StampContentWindowSpec;
};
```

齿孔数量不写死，而是根据实际边长计算：

```ts
const holeCount = Math.max(4, Math.round(edgeLength / targetSpacing));
const spacing = edgeLength / holeCount;
```

对 `7:3` 这类长图，横向齿孔自然变多，纵向齿孔较少；对方形图，四边数量接近。这样模板会跟着比例长出来，而不是把所有素材塞进同一张竖版票。

### 内容窗口

内容窗口用相对坐标定义：

```ts
type StampContentWindowSpec = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius?: number;
};
```

数值范围为 `0-1`，相对于 SVG viewBox。渲染时换算成实际坐标。

示例：

```ts
{
  x: 0.12,
  y: 0.14,
  width: 0.76,
  height: 0.62,
  radius: 0.025
}
```

内容窗口不是外轮廓 mask。它只负责 AI 图的安全显示区域。

## 比例适配算法

### 读取素材比例

优先使用项目素材元数据：

```ts
const ratio = asset.file?.width && asset.file?.height
  ? asset.file.width / asset.file.height
  : undefined;
```

如果缺失，renderer 可以在图片加载后读取 `naturalWidth / naturalHeight`，并只用于本次 UI 预览和默认模板选择。不要因为单次缺失就放宽项目 schema。

### 选择模板

模板选择可以按比例区间处理：

```ts
function chooseStampTemplate(ratio: number | undefined) {
  if (!ratio) return "square-commemorative";
  if (ratio >= 1.9) return "wide-ticket";
  if (ratio >= 1.18) return "landscape-classic";
  if (ratio >= 0.86) return "square-commemorative";
  if (ratio >= 0.55) return "portrait-classic";
  return "narrow-portrait";
}
```

模板选择不是为了裁掉图片，而是为了让邮票本身尽量接近图片构图。

### 计算默认尺寸

默认尺寸由模板和比例决定，不再给所有邮票统一 `116x144`。

```ts
function defaultStampSize(template: StampTemplate, ratio: number | undefined) {
  const safeRatio = ratio ?? templateFallbackRatio(template);
  const longSide = template.defaultLongSide;

  if (safeRatio >= 1) {
    return {
      width: longSide,
      height: Math.round(longSide / safeRatio),
    };
  }

  return {
    width: Math.round(longSide * safeRatio),
    height: longSide,
  };
}
```

需要设置最小和最大边界，避免极端长图生成过薄邮票：

```ts
width = clamp(width, 96, 260);
height = clamp(height, 72, 220);
```

### 图片 fit 策略

默认规则：

- `stamp` 生成素材：默认 `contain` / SVG `meet`，优先保留构图。
- 明确为纹理、背景、图案：可用 `cover` / SVG `slice`。
- 人像、透明抠图、角色、小物：默认 `contain`。
- 极端比例：优先选择相近模板，再 `contain`。

如果 `contain` 留白明显，留白应该被设计化：

- 显示纸张底色。
- 叠纸纹。
- 加内框线。
- 加淡色 wash 或边缘印刷晕染。

不要把留白视为坏结果。

## 纹理方案

纹理应分三类，不要用一张复古纹理图盖全局。

### 纸张底纹

作用范围：整张邮票纸片，受外轮廓裁切。

用途：

- 纸张颗粒。
- 轻微纤维。
- 暖白、米白、旧纸色差。

实现：

- 推荐小尺寸 PNG/WebP tile。
- 在 SVG 中用 `<pattern>` 或在 DOM 层用背景图。
- 不要求匹配图片比例，可以 repeat。

### 图片印刷纹理

作用范围：只覆盖内容窗口。

用途：

- 让 AI 图像像印在纸上，而不是亮面贴图。
- 轻微降饱和、降对比。
- 加细颗粒、网点或 riso 风格。
- 混入少量纸色。

实现：

```text
content image
-> print grain overlay
-> paper color wash
-> optional blend mode
```

在 SVG 里可以用透明 pattern，也可以用 CSS/SVG filter。v1 推荐透明 PNG/WebP noise tile，稳定且容易调。

### 边缘旧化

作用范围：外轮廓附近和内框附近。

用途：

- 齿孔边缘不要太机械。
- 纸边轻微发毛、掉墨。
- 外框线有一点印刷不均。

实现选择：

- 外形 path 保持几何清晰。
- 边缘旧化用独立半透明噪声 mask 或 stroke overlay。
- 通过 `seed` 固定随机扰动，避免每次打开变化。

不要把边缘旧化直接烘焙进内容图，也不要让它影响内容构图。

## 数据结构建议

邮票 decoration 应直接表达组合配置，不再允许没有组合配置的 `postage-stamp` 走普通图片渲染。

```ts
type StampComposition = {
  templateId: string;
  textureId?: string;
  printEffectId?: string;
  edgeWearId?: string;
  imageFit?: "contain" | "cover";
  imagePosition?: {
    x: number;
    y: number;
  };
  backgroundColor?: string;
  seed?: number;
};
```

挂载到 decoration：

```ts
type PageDecoration = {
  kind: "postage-stamp";
  decorationAssetId: string;
  assetRef: AssetRef;
  placement: PageLayoutPlacement;
  stampComposition: StampComposition;
};
```

语义：

- `decorationAssetId` 指向模板 ID，和 `stampComposition.templateId` 保持一致，方便列表和替换工具快速定位。
- `assetRef` 指向项目生成的内容素材。没有内容素材时，应创建占位内容 asset，而不是把整张 PNG 当邮票。
- `stampComposition.templateId` 明确模板。
- `stampComposition.seed` 固定纹理扰动和齿孔轻微变化。

## 资源组织建议

建议新增：

```text
src/renderer/assets/decorations/stamp-textures/
  paper-grain-warm.webp
  paper-grain-cool.webp
  print-grain-soft.webp
  edge-wear-light.webp

src/renderer/components/decorations/stamp-templates.ts
src/renderer/components/decorations/PostageStampComposite.tsx
src/renderer/components/decorations/stamp-composition.ts
```

其他装饰路径继续按各自用途保留：

```text
src/renderer/assets/decorations/postmarks/
src/renderer/assets/decorations/tape-masks/
src/renderer/assets/decorations/tape-patterns/
```

`src/renderer/assets/decorations/postage-stamps/` 可以在实现时删除，或只临时用于视觉参考，不再被 `decorationAssetsByKind["postage-stamp"]` 注册。

## UI 建议

v1 不需要做复杂编辑器，只需要让生成素材进入邮票时更自然。

推荐最小 UI：

- 邮票 tab 里显示项目生成的 `stamp` 素材。
- 点击素材时自动选择合适模板并创建组合邮票。
- 右侧编辑面板增加模板切换。
- 右侧编辑面板增加纹理 preset 切换。
- 图片 fit 只给 `完整` / `铺满` 两个选择，对应 `contain` / `cover`。

后续再考虑：

- 内容图位置微调。
- 纸色选择。
- 边缘旧化强度。
- 邮票面值文字或小装饰。

## 统一策略

不保留旧 PNG 邮票渲染分支。产品进入新方案后，`postage-stamp` 的唯一合法形态是 SVG 组合邮票。

要求：

- 项目生成 `stamp` asset 默认创建 SVG 组合邮票。
- 内置邮票不再是整张 PNG，而是内置模板 preset。
- schema 中 `postage-stamp` 应要求 `stampComposition`。
- 如果组合配置引用的模板或纹理缺失，应显示明确错误状态或使用默认 SVG 模板修复配置，不能回退到普通图片邮票。
- `PageDecorationLayer` 对 `postage-stamp` 只保留 SVG renderer 分支。

## 测试与验收

### 单元测试

优先覆盖行为和结构，不锁死视觉坐标：

- 根据 `asset.file.width/height` 选择正确模板 family。
- `1:1`、`4:3`、`3:4`、`7:3` 能得到不同默认尺寸。
- 极端比例会被 clamp 到安全尺寸。
- `postage-stamp` 缺少 `stampComposition` 时不能静默走普通图片渲染。
- 组合邮票能解析项目 `assetRef`。
- `seed` 相同时生成的 path 或 jitter 参数稳定。

### Electron 验收

视觉验收必须在实际 Electron 应用窗口中完成：

- 确认窗口路径包含 `/Users/zilin/agent-projects/nepal-studio/`。
- 确认窗口标题为 `所念成册`。
- 确认页面 URL 为 `localhost:5173/` 或当前 Electron 加载地址。

需要实际检查：

- 方图、横图、长条图、竖图创建邮票后的外形是否自然。
- 图片构图没有被默认裁掉。
- 留白是否被纸张纹理和内框处理成设计感。
- 缩放、旋转、拖拽后 SVG 内容和外轮廓一致。
- picker 预览和画布渲染一致。

## 分阶段实现

### Phase 1：组合渲染基础

- 新增模板定义和比例选择函数。
- 新增 `PostageStampComposite`。
- 项目生成 `stamp` asset 默认创建组合邮票。
- 移除 `postage-stamp` 的普通 PNG 渲染入口。
- 加单元测试和 Electron 验收。

### Phase 2：纹理 preset

- 新增纸张底纹、印刷纹理、边缘旧化资源。
- 增加 `textureId`、`printEffectId`、`edgeWearId`。
- 编辑面板支持切换纹理。

### Phase 3：更完整的编辑能力

- 内容图位置微调。
- fit 切换。
- 纸色和边框色。
- 可选文字、面值、小图章。

## 关键结论

邮票系统不要再把 AI 生成图当成最终成品邮票。更好的模型是：

```text
AI image = 内容与构图
SVG template = 邮票比例、外形、齿孔、内容窗口
Texture preset = 纸张、印刷、旧化
Page decoration = 放置、旋转、缩放和组合参数
```

这样可以同时满足三个目标：

- 保留 AI 生成图原本的比例和艺术构图。
- 让邮票拥有统一、可控、可复用的纸张和印刷质感。
- 支持未来更多形状、尺寸和编辑能力，而不需要无限增加固定 PNG 素材。
