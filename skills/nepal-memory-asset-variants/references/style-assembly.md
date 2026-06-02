# Style Assembly

这份文件说明如何把 `outputCapability`、style card、场合元素和输出要求拼成最终 `image_gen` prompt。不要把这里当固定模板逐字复制；按顺序组织即可。

## Prompt 拼装顺序

1. **任务和来源**：说明本轮附加图片是源图、参考图还是用户描述，不把它当新事实证据。
2. **产物形态**：说明是透明小物、纸偶、邮票卡、冰箱贴、矩形内容场景等。
3. **主风格**：从选中的 `style-*.md` 抽取 `Visual DNA` 和必要 `Prompt phrases`。
4. **场合元素**：从 `occasion-motifs.md` 选择 2-4 个元素；不要编造具体日期、地点、人名或私人事件。
5. **来源保留强度**：说明保留哪些视觉线索，弱化哪些真实细节。
6. **构图和尺寸行为**：说明独立主体、留白、可裁切、安全边距、是否多单元 sheet。
7. **透明或矩形约束**：需要 alpha 时加入 chroma-key block；矩形内容场景不加绿幕。
8. **禁止项**：正式文字、logo、水印、官方凭证、UI、页面机关硬件、额外人物、虚构事实。

## 来源保留强度

- `loose`: 只保留颜色、氛围或大形状；适合场景、装饰、背景内容画面。
- `recognizable-light`: 保留发型、衣服主色、常用小物、姿态等 2-4 个线索；适合人物贴纸和纸偶。
- `object-faithful`: 保留物件轮廓、材质和核心颜色，但简化品牌、文字和可识别私密信息。
- `paper-feel-only`: 只保留票据/纸品的边缘、纸感、折痕和收藏感；不要复刻可读文字、条码或价格。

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

## 四格漫画 block

用于 `comic-panel`、漫画拍贴和连续小故事卡：

```text
Create one complete rectangular black-and-white four-panel marker comic image. Use a clean 2x2 rounded panel grid by default; use a vertical strip only if the user explicitly asks for a photo-strip layout. Use thick uneven black marker outlines, white paper fill, minimal grey hatching, chunky black hair shapes with simple white highlight patches, and an outer frame with repeating tiny non-text line doodles. Keep each panel mostly empty white space; background cues should be symbolic only, such as a counter line, round light circles, bubbles, sparkles, speed lines, or tiny blank menu-card shapes. Keep formal text, dates, names, captions, logos, signs, and watermarks out of the image because Nepal Studio will add editable text later.
```

## 彩色胶片内芯头像 block

用于 `photo-card`、彩色胶片内芯头像和现场手绘 slide mount 中间那张画：

```text
Create only the inner illustration that would sit inside a slide mount window, not the outer slide mount frame. Make one complete opaque square or near-square colorful hand-drawn portrait image with a close-up face and hair filling the composition. Use loose colored pencil and fine marker lines, translucent watercolor marker fills, soft blush, visible paper grain, tiny pastel sticker symbols, and subtle glitter-pen sparkle accents. Preserve only a few visual cues from the source person or pet, such as hairstyle, clothing color, glasses, watch, cup, bag, or pose. Keep the real background out; replace it with blank white space, soft pink-blue-purple washes, and small non-text decorative symbols. Do not include the white slide frame, fingers, table, camera, photographed scene, readable text, names, serial numbers, club names, camera labels, logos, dates, signs, or watermarks.
```

## 笨拙搞笑涂鸦 block

用于 `photo-card`、潦草蜡笔照片改画和沙雕表情包式场景图：

```text
Transform the source photo into one complete opaque rectangular intentionally clumsy funny doodle illustration. Make it look like a rushed drawing made with cheap markers, crayons, and colored pencils on plain paper: messy childish sketch lines, repeated wobbly outlines, uneven coloring, color outside the lines, visible crayon grain, marker streaks, and random scribble details. Preserve the source photo's main people, objects, and scene layout only as loose cues, then simplify the background into a goofy comic version with distorted perspective and awkward proportions. Exaggerate faces slightly for meme-like humor with round eyes, silly mouths, blush, confused or goofy expressions. Do not make it photorealistic, polished anime, clean professional line art, delicate watercolor, accurate architecture rendering, or a refined illustration. Do not include readable text, logos, real signs, watermarks, official marks, barcodes, QR codes, dates, or UI.
```

## 文字 block

默认加入：

```text
Do not include readable text, dates, names, captions, logos, watermarks, official marks, barcodes, QR codes, prices, or UI. Nepal Studio will add all formal text later as editable layers.
```

## 风格冲突处理

- 透明小物优先清楚轮廓，不追求复杂光影和软边。
- 人物角色优先礼物感和温柔识别，不追求真实五官或精确相似。
- 票据、邮票和邮戳优先虚构装饰感，不生成可被误认为真实凭证的细节。
- 窗后场景优先情绪氛围和可遮罩性，不生成硬件边框。
- 四格漫画优先 2x2 清楚分格、黑白马克笔样张感、外框小图案和可爱的轻识别；背景只做符号，不生成可读店名、校名、日期或品牌字。
- 彩色胶片内芯头像优先近景大头像、松散彩色笔线、轻甜小贴纸和闪粉笔触；外层 slide 框、文字和编号全部留给后续页面层或可编辑文字层。
- 笨拙搞笑涂鸦优先滑稽、潦草、比例歪和笔触出界；不要把它修正成精致干净的儿童插画。
