# 素材生成与抠图经验

## 核心判断

装饰素材生成不能只看“生成一张图”。

对 Nepal Studio 来说，一张可复用素材至少要同时满足：

- 视觉上符合项目风格。
- 文件上有稳定尺寸、透明通道和干净边缘。
- 结构上能进入全局素材库，被项目引用和复用。
- 元数据上有标题、分类、标签、描述和来源说明。

这次动物邮票素材的经验说明：如果素材边缘本身有明确结构，比如邮票锯齿、贴纸白边、纸张撕边，不应该只把它当成“背景抠图”问题，而应该当成“轮廓重建”问题。

## 工具能力边界

### ImageMagick 适合做什么

ImageMagick 很适合做确定性的像素处理：

- `floodfill`：从画布边缘找连通背景。
- `threshold` / `fuzz`：按颜色或亮度生成 mask。
- `connected-components`：找独立图形或碎片。
- `morphology`：膨胀、腐蚀、闭合、开运算、去毛刺。
- `alpha extract` / `CopyAlpha`：提取或替换透明通道。
- `trim` / `crop` / `extent`：裁切、居中、规整尺寸。
- `montage`：批量生成预览图。

它不适合做语义理解。它不知道什么是“邮票”、什么是“动物眼睛”、什么是“应该保留的黑线”。所以脚本策略必须把语义问题转成可靠的像素约束。

### OpenCV 适合做什么

OpenCV 更适合做图像分析和自动分片：

- 按颜色阈值生成前景 mask，例如把黑底 sprite sheet 里的非黑像素找出来。
- `connectedComponentsWithStats`：找每个互相连通的素材区域，并返回 `x/y/width/height/area`。
- `findContours`：找轮廓，适合需要外接矩形或轮廓近似的场景。
- morphology：膨胀、腐蚀、开闭运算，用来合并断裂边缘或去掉噪点。
- 批量处理大图和视频帧。

它适合解决“素材在哪里”的问题，不适合凭语义判断“这个散开的光点应该属于哪个素材”。如果两个素材碰在一起，或一个素材本身由很多分离碎片组成，OpenCV 可能会把它们合并或拆碎，需要靠网格、atlas 坐标、最小面积、padding 或人工规则修正。

### Pillow 适合做什么

Pillow 是 Python 里的图片读写和基础处理库，适合负责：

- 打开 PNG/JPEG/WebP 并转成 `RGBA`。
- 裁剪、缩放、旋转和合成。
- 处理 alpha 通道。
- 把 NumPy/OpenCV 得到的裁切结果保存成透明 PNG。

在素材脚本里，推荐分工是：

```text
Pillow 负责读写和 RGBA
NumPy 负责像素数组
OpenCV 负责找区域、轮廓和边界框
ImageMagick 负责后续批量检查、预览、压缩和格式转换
```

### rembg 适合做什么

`rembg` 是 AI 去背景工具，适合人物、商品、物体照片这类语义抠图。它不适合作为 sprite sheet 分片工具，因为它解决的是“主体和背景是什么”，不是“这一张大图里有多少个素材、每个素材的坐标是什么”。

对黑底 sprite 素材，优先用 ImageMagick 或 OpenCV。只有在单个素材已经裁出来、背景复杂且需要语义去背景时，再考虑 `rembg`。

### AI 生成适合做什么

AI 生成更适合负责视觉内容：

- 可爱动物、人物、物件、插画风格。
- 同一套素材的情绪、配色和造型统一。
- 参考图风格迁移。
- 装饰性元素扩展。

AI 不适合负责精确边缘：

- 锯齿边。
- 贴纸白边。
- 精准透明通道。
- 统一的 256x256 图标规范。
- 可批量复用的模板结构。

最佳分工是：

```text
AI 负责内容和风格
脚本负责尺寸、轮廓、透明通道和素材库登记
```

## 反面经验：黑底直接抠图

这次最开始的处理路线是：

```text
黑色背景
-> 从边缘 floodfill 找连通黑色区域
-> 把背景设为透明
-> 按 8x8 裁出 64 张
```

这个路线只适合背景颜色非常干净、边缘没有复杂抗锯齿的图。

动物邮票的问题在于：

- 生成图的黑底不是完美纯黑。
- 白色邮票锯齿边和黑底之间有黑灰抗锯齿。
- 原图实际尺寸不是理想的 2048x2048，而是较小图再放大到 256x256。
- 半透明黑灰像素放在透明背景上不明显，放到应用白色卡片上会显脏。

典型残留像素类似：

```text
srgba(35,35,36,24)
srgba(31,30,31,82)
srgba(51,51,51,104)
```

这些像素会在浅色背景上形成脏边。

## 推荐方案：轮廓重建

对邮票、贴纸、纸张这类有明确外轮廓的素材，推荐反过来处理：

```text
不要识别要删除的背景
而是识别要保留的纸张轮廓
```

动物邮票最终采用的管线：

```text
原始单张邮票 PNG
-> 用亮度阈值找白色纸张区域
-> morphology close/open 补连续性和去碎点
-> floodfill 填洞，得到完整邮票纸张 silhouette
-> 生成纯白锯齿底纸
-> 把内侧动物、数字和装饰贴回去
-> 输出 256x256 透明 PNG
```

这个方案的关键好处：

- 外轮廓来自 paper mask，不继承黑底脏边。
- 锯齿边颜色被重建为干净白色。
- 动物、数字、内部装饰仍来自原始生成图。
- 透明通道稳定，适合放在任意背景上。

## 默认 alpha 素材管线：固定 chroma-key + OpenCV + PyMatting

对 Nepal Studio 的贴纸、邮票、邮戳、冰箱贴、纸偶和头像角色这类最终要自由叠放的素材，默认不要让图片模型直接输出透明背景，也不要先生成浅色纸底再凭亮度硬抠。推荐固定使用 `#00ff00` 作为 chroma-key 背景，然后用 OpenCV 生成 alpha/mask，并用 PyMatting 修复半透明边缘 RGB，生成最终 alpha PNG：

```text
image_gen 生成 chroma-key 图
-> 背景必须是 flat #00ff00，无阴影、无渐变、无纹理
-> 用 cutout-chroma-key-opencv.py 自动识别一个或多个前景单元
-> helper 默认自动采样 key，基于外部背景和可选内部 key 洞生成 trimap
-> PyMatting 重估边界 alpha 和 foreground RGB
-> 清空透明区 RGB，并剥离外轮廓/内部洞边缘的低饱和脏描边
-> helper 对 near_key_nontransparent / transparent_rgb_residue / edge_key_tint 做硬质量门
-> 检查有 alpha、透明像素 > 0、四角透明、无明显绿色边或灰紫脏描边
-> 只登记最终 alpha PNG
```

这个方案把模型负责的部分限制在“内容、风格和大体轮廓”，把透明通道、边缘 foreground RGB 和外沿脏描边交给确定性脚本。内部空洞不是前置要求；如果生成图里有纯 key 色挂孔或镂空，helper 会把它作为内部背景处理，没有内部洞时则只处理外轮廓。尤其不要在裁切时用 `(250, 246, 238, 255)` 这类浅色不透明底做 padding；padding 必须是透明，或在 OpenCV 去背后再加。

登记工具也应作为最后一道门：最终 alpha PNG 如果没有 alpha 通道、没有透明像素或四角不透明，就拒绝登记，避免素材库里出现“看起来像贴纸、文件也是 PNG、但实际是一整块白底”的资产。

## Sprite sheet 分片策略

从 sprite sheet 里把每个素材拆出来时，先判断大图的结构。不要一上来就抠图。

### 规则网格

如果素材是规则 `8x8`、每格同尺寸，最稳的是按格子裁：

```bash
magick sheet.png -crop 256x256 +repage tiles/tile_%02d.png
```

这种方式不会误判素材边界，也不会因为主体内部的黑色、白色或断裂笔画把一张素材拆成几块。动画帧或需要固定坐标的素材，优先保留统一 cell 尺寸，不要随便 `trim`。

### Atlas 坐标

如果生成或外部素材包有 JSON/atlas 坐标，应按坐标裁切：

```bash
magick sheet.png -crop 80x60+120+40 +repage out/item.png
```

这是最可控的方案。裁切结果可以再统一套 mask、加模板、压缩和登记入库。

### 不规则摆放

如果一张黑底图上是不规则散布的素材，可以用 OpenCV 做连通区域检测：

```text
读入 RGBA
-> 用黑色容差生成 foreground mask
-> morphology 轻微膨胀或闭合
-> connectedComponentsWithStats 找每块区域
-> 按边界框裁切
-> 把外部背景设为透明
-> 保存单张 PNG
```

这个方案适合彼此分开的图标、贴纸、装饰物。对于粒子、烟雾、爆炸、魔法光效这类本来就是散开的素材，连通区域会把它们拆碎；这类素材在游戏或动效里常常更适合保留黑底，用 `screen` / `additive` 混合模式，而不是强行抠透明。

### 黑底转透明的注意事项

黑底素材有两类：

- 普通图标、角色、物体：可以把背景透明化。
- 火焰、光效、烟雾、爆炸：黑色往往表示“无光”，更适合混合模式。

如果主体内部也有黑色细节，避免全局 `-transparent black`，优先从四角或边缘 floodfill 只删除和外部连通的黑背景。

## ImageMagick 管线示例

以下命令是核心思路，不是唯一实现。

先根据亮度找白纸区域：

```bash
magick "$src" -alpha off -colorspace Gray -threshold 68% "$raw"
```

修补锯齿边连续性：

```bash
magick "$raw" -morphology Close Disk:3 -morphology Open Disk:1 "$closed"
```

填洞，得到整张邮票纸张轮廓：

```bash
magick "$closed" -negate -fill black -draw 'color 0,0 floodfill' "$holes"
magick "$closed" "$holes" -compose Lighten -composite -morphology Close Disk:2 "$mask"
```

生成干净白色底纸：

```bash
magick "$src" -alpha off -fill white -colorize 100 "$mask" \
  -compose CopyAlpha -composite "$clean_base"
```

只取内侧图案，避免把旧边缘黑线带回来：

```bash
magick "$mask" -morphology Erode Disk:5 "$inner"
magick "$src" "$inner" -compose CopyAlpha -composite "$art"
```

合成最终素材：

```bash
magick "$art" "$clean_base" -compose DstOver -composite "$out"
```

生成预览：

```bash
magick montage "$dir"/*-stamp.png \
  -tile 8x8 -geometry 128x128+8+8 \
  -background '#f4f4f4' "$dir/animal-stamps-preview.png"
```

## 什么时候用哪种方案

### 适合边缘背景抠图

使用“边缘 floodfill 背景透明化”：

- 背景是纯色。
- 主体边缘不需要保留复杂结构。
- 主体内部同色区域不和背景连通。
- 允许少量抗锯齿自然过渡。

例如简单图标、规则贴纸、纯色背景产品图。

### 适合轮廓重建

使用“识别纸张或白边轮廓，再重建外形”：

- 邮票锯齿边。
- 贴纸白边。
- 纸张、便签、票据、卡片。
- 原图边缘有黑灰残留。
- 最终素材要放在浅色 UI 或打印页面上。

### 适合模板合成

最可靠的生产方案是“AI 内容 + 程序模板”：

```text
AI 只生成动物或物件
代码生成干净邮票模板
把主体合成进模板
```

这种方案比后处理更稳定，尤其适合之后批量生成同一套素材。

### 适合固定 mask 裁切

如果素材边缘有明确规范，例如邮票齿边、贴纸白边、票据圆角，最稳定的路线是让 AI 生成规则矩形内容，然后用同一张 mask 批量裁切：

```text
AI 生成规则矩形图
-> 按网格或 atlas 坐标切出每张 tile
-> 套统一 stamp_mask.png
-> 输出透明 PNG
```

这条路线的原则是：

```text
AI 负责画面内容
mask 负责最终轮廓
脚本负责批量一致性
```

它能避免 AI 每张图都生成略有不同的锯齿边、透明脏边或半透明黑灰像素。邮票边缘、留白、齿距、圆角、阴影和边框都应该尽量由固定模板控制。

## 生成提示词建议

生成素材表时，提示词要尽量降低后处理难度：

- 要求纯色背景，例如黑色或品红色 chroma key。
- 要求每个格子留足间距。
- 要求主体不接触格子边界。
- 要求不要阴影、投影、纸张纹理和渐变背景。
- 如果要切单张，明确每个 cell 的尺寸和数量。
- 如果后续要重建模板，避免让 AI 生成太强的边框阴影。

对邮票素材，更推荐拆成两步：

```text
第一步：生成没有边框的动物插画
第二步：用程序加白底、锯齿、数字和统一边距
```

如果必须先批量生成整套邮票图，也应尽量要求：

- 每张是规则矩形构图。
- 主体在安全区内，不贴边。
- 背景纯色且不要阴影。
- 不要求 AI 生成透明通道。
- 不要求 AI 精确生成邮票齿边。

后处理时再用固定的 `stamp_mask.png` 或程序生成的 mask 决定最终边缘。

## 全局素材库登记规范

全局素材库实际目录是：

```text
~/.nepal-studio/library
```

推荐结构：

```text
library/
  assets/
    generated/
      animal-stamps/
        01-cat-stamp.png
        02-dog-stamp.png
        ...
        animal-stamps-preview.png
        animal-stamps-sheet-transparent.png
        manifest.json
  library.json
```

`library.json` 是应用读取的主索引，每张可加入项目的素材都应该有一条记录。

装饰素材记录建议：

```json
{
  "id": "asset-202605160000-01-cat",
  "title": "橘猫邮票",
  "description": "256x256 透明 PNG，使用纸张轮廓 mask 重建的干净白底锯齿动物邮票贴纸，适合做记忆书装饰、贴纸和页面点缀。",
  "prompt": "Generated from a cute animal postage stamp sprite sheet, then reconstructed with a clean white paper mask: perforated stamp silhouette, transparent outside, playful hand-drawn animal illustration, 256x256 PNG.",
  "tags": ["动物邮票", "可爱动物", "白底", "锯齿边", "透明PNG", "256x256", "猫", "橘猫"],
  "category": "sticker",
  "path": "assets/generated/animal-stamps/01-cat-stamp.png",
  "mimeType": "image/png",
  "sizeBytes": 83745,
  "linkedProjectIds": [],
  "createdAt": "2026-05-16T00:00:00.000Z",
  "updatedAt": "2026-05-16T00:00:00.000Z"
}
```

一组素材还应该额外写 `manifest.json`，用于批量管理：

```json
{
  "schemaVersion": 1,
  "id": "animal-stamps-20260516",
  "title": "可爱动物邮票贴纸套组",
  "description": "64 枚 256x256 透明 PNG 白底锯齿动物邮票素材，已用纸张轮廓 mask 重建干净边缘。",
  "category": "sticker",
  "tags": ["动物邮票", "可爱动物", "白底", "锯齿边", "透明PNG", "256x256"],
  "processing": "paper-mask-reconstruct",
  "files": []
}
```

## 验收清单

批量素材进入公共素材库前，至少检查：

- 文件数量正确。
- 每张尺寸正确，例如 `256x256`。
- 每张有 alpha 通道。
- 四角为透明。
- 浅色背景预览没有黑灰脏边。
- 深色背景预览没有白色破洞。
- 内部文字、眼睛、线条没有被误删。
- `library.json` 的 `path` 指向 `assets/generated/...`。
- `sizeBytes` 与实际文件同步。
- `pnpm test test/library.test.ts` 通过。

常用检查命令：

```bash
magick identify -format '%f %wx%h %[channels] trim=%@ corner=%[pixel:p{0,0}]\n' "$file"
```

批量预览比单张检查更重要：

```bash
magick montage "$dir"/*.png \
  -tile 8x8 -geometry 128x128+8+8 \
  -background '#f4f4f4' preview-light.png
```

## 备份策略

所有批量覆盖前都应该先备份：

```text
backup-before-edge-clean-YYYYMMDD-HHMMSS
backup-before-paper-mask-reconstruct-YYYYMMDD-HHMMSS
```

不要直接删除中间版本。

素材后处理很容易出现“看起来更干净，但误切细节”的情况。有备份才能快速比较和回滚。

## 后续建议

动物邮票这类素材后续最好不要依赖 AI 生成完整邮票。

更稳定的生产管线：

```text
1. AI 生成规则矩形动物插画或物件插画，背景用纯色 chroma key。
2. 按规则网格或 atlas 坐标切出每张 tile。
3. 用固定 `stamp_mask.png` 或程序生成统一邮票模板。
4. 把插画内容套入模板，必要时再加数字、边框和纸张纹理。
5. 统一输出 256x256 透明 PNG。
6. 写入 library/assets/generated/<set-id>/。
7. 写入 manifest.json 和 library.json。
```

这样邮票锯齿边、白底、留白、数字位置和透明通道都由程序控制，质量比后处理一张完整 AI 生成图更稳定。
