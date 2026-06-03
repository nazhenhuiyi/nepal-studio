# Generation Guide

这份文件统一说明 `nepal-memory-asset-variants` 怎样把用户请求、来源图片、`outputCapability` 和 style card 拼成最终 `image_gen` prompt。

新增普通风格时不要改这份文件；只新增 `style-*.md` 并在 `style-index.md` 路由。只有新增通用输出能力、透明后处理规则或所有风格共享的 prompt 边界时，才更新这里。

## 输入角色

- `source-backed`：本轮附加了项目源图。Prompt 必须说明“使用本轮附加的项目源图作为视觉来源”，并只保留需要的视觉线索。
- `reference-guided`：本轮附加图片只是参考图。Prompt 只使用它影响风格、配色、材质、形状或头像方向，不把参考图当成用户记忆事实。
- `description-only`：没有图片。Prompt 根据用户描述、场合元素、产物形态和 style card 生成。

可把素材标题和 description 当作内部理解线索；最终 prompt 跳过文件路径、EXIF、GPS、拍摄时间、坐标等技术元数据。

## Output Capability

真实字段来自 UI 请求、用户意图、页面 slot 或 agent 判断；这里只说明通用形态和后处理。

| Capability | 形态 | 透明/后处理 |
| --- | --- | --- |
| `transparent-cutout` | 透明 PNG 小物、贴纸、装饰图标 | 需要 chroma-key 后处理 |
| `portrait-character` | 真人/宠物派生角色、头像贴纸、页面主角 | 通常需要 chroma-key 后处理 |
| `paper-doll` | 人物或宠物纸偶、剪纸角色 | 通常需要 chroma-key 后处理 |
| `paper-cut-silhouette` | 分层剪纸角色、清楚轮廓剪影 | 需要 chroma-key 后处理 |
| `magnet-card` | 冰箱贴、厚实小相框、纪念磁贴、小徽章 | 通常需要 chroma-key 后处理 |
| `stamp` | 虚构邮票、邮戳、邮票灵感卡、纪念小纸片 | 独立小物需要 chroma-key；矩形收藏卡可不透明 |
| `comic-panel` | 四格漫画、漫画拍贴、连续小故事图 | 通常不需要绿幕；拆格时先生成 sheet 再切分 |
| `photo-card` | 照片卡、收藏卡、票根整理卡、复古小卡片 | 通常不需要绿幕 |
| `label-card` | 标签卡、收藏卡、手作纸片、文字底卡 | 通常不需要绿幕 |
| `background-scene` | 窗后、星空、光照揭示、内容槽位画面 | 不需要绿幕 |

邮戳不是独立 `outputCapability`，而是 `stamp` 产物下的一种装饰形态；页面装饰里可用 `kind: "postmark"`。

## 来源保留强度

- `loose`: 只保留颜色、氛围或大形状；适合场景、装饰、背景内容画面。
- `recognizable-light`: 保留发型、衣服主色、常用小物、姿态等 2-4 个线索；适合人物贴纸、纸偶和头像类小物。
- `object-faithful`: 保留物件轮廓、材质和核心颜色，但简化品牌、文字和可识别私密信息。
- `paper-feel-only`: 只保留票据/纸品的边缘、纸感、折痕和收藏感；不要复刻可读文字、条码或价格。

## Prompt 拼装顺序

1. 说明输入角色：有项目源图、参考图，还是只有用户描述。
2. 说明产物形态：透明贴纸、纸偶、邮票、冰箱贴、小卡片、矩形内容场景等。
3. 读取 `style-index.md` 选择 1 个主风格，再读取对应 `style-*.md`。
4. 需要场合氛围时读取 `occasion-motifs.md`，只选 2-4 个通用元素。
5. 从选中的 style card 抽取 `Visual DNA`、`Prompt phrases`、构图和禁止项。
6. 加入来源保留强度、构图、透明/矩形约束、文字边界。cover/coverImage 可以放装饰性短文字；其他产物默认禁止可读正式文字。

## Source-backed 写法

```text
Use the attached project source image as visual source material for a Nepal Studio memory book derived asset. Preserve only the requested visual cues from the source image: <hair/object/color/material/mood>. Do not copy the original photo background, readable text, logos, location signs, or private factual details. Transform it into <outputCapability> in <selected style>.
```

## Description-only 写法

```text
Create a new Nepal Studio memory book derived asset from the user's description: <userRequest>. It should be <outputCapability> in <selected style>, with <occasion motifs if useful>. For non-cover images, leave formal text, names, dates, captions, logos, and labels out of the image; Nepal Studio will add editable text layers later. For cover images only, decorative short titles, names, dates, ages, wishes, slogans, or hand-lettered words are allowed when they look like part of the cover artwork.
```

## 透明小物 block

用于贴纸、邮票、邮戳、冰箱贴、纸偶、头像角色和可自由摆放的小物：

```text
Background must be a perfectly flat solid #00ff00 chroma-key background for later OpenCV removal. The background has no shadow, gradient, texture, floor plane, reflection, or lighting variation. Keep every subject fully separated from the background with crisp edges and generous padding. Do not use #00ff00 or similar greens anywhere inside the subject, sticker border, perforation, or decoration.
```

## 多单元 sheet block

用户要多个、N 个或一组时：

```text
Create a clean asset sheet with exactly <N> separate units on the same perfectly flat #00ff00 chroma-key background. Keep each unit separated by wide empty gutters. No unit may touch another unit or the canvas edge. Keep style, scale, lighting, outline thickness, and material consistent across the set.
```

## 矩形内容场景 block

用于窗后、星空、揭示槽位、风格化场景：

```text
Create one complete rectangular content image. Keep important content away from the edges so Nepal Studio can crop or mask it. Include quiet negative space for editable text or overlaying page elements. Do not generate frames, windows, hinges, buttons, pockets, pull tabs, UI, or page mechanism hardware.
```

## 文字 block

非 cover 默认加入：

```text
Do not include readable text, dates, names, captions, logos, watermarks, official marks, barcodes, QR codes, prices, or UI. Nepal Studio will add all formal text later as editable layers.
```

cover/coverImage 使用这个 block，不要同时加入上面的非 cover 默认 block：

```text
Cover images may include decorative readable short text such as a title, name, date, age, greeting, blessing, slogan, occasion phrase, or hand-lettered words, drawn as part of the cover artwork. Examples include "Happy Birthday", "生日快乐", "For You", "Our Story", "Thank You", "Best Wishes", a short name, a birthday date, or similarly short phrases when appropriate. Do not include logos, watermarks, official marks, barcodes, QR codes, prices, UI, or long readable paragraphs.
```

## 通用底线

- 风格服务礼物书，不服务炫技。不要让 style 抢过用户素材、短句和页面机关。
- 生成图是派生道具，不是真实证据。人物相似度保留到“能让送礼人觉得像”，不要追求照片替身。
- 透明小物优先清楚轮廓，不追求复杂光影和软边。
- 矩形内容画面优先情绪氛围和可遮罩性，不生成页面机制硬件。
- 票据、邮票和邮戳优先虚构装饰感，不生成可被误认为真实凭证的细节。
- 不要把 target slot 的外观、硬件或交互结构写进图片 prompt；target 只作为后续页面草稿或布局写入的放置上下文。
