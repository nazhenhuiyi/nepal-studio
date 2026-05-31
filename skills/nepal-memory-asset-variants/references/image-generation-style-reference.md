# Image Generation Style Reference

这份 reference 用于把用户原始素材生成礼物书视觉道具。目标不是还原照片，也不是做漂亮写真；目标是让生成图服务礼物、页面和机关。

## 总原则

- 先判断页面角色，再写 prompt：封面、正文主角、贴纸、邮票、背景纸、装饰小物的 prompt 不能混用。
- 生成图是视觉道具，不是真实证据。人物、日期、地点和私人故事仍然引用原始素材或用户确认信息。
- 不要追求真人级相似。保留少量识别线索即可，例如发型、配色、常见小物、衣服轮廓或动作；避免复制真实五官比例、皮肤细节、摄影构图和原图背景。
- Prompt 里不要写 `photorealistic`、`cinematic portrait`、`exact likeness`、`realistic skin`、`hyper detailed face`、`high fidelity portrait`。
- 人物生成默认偏 `cute anime character`、`sticker mascot`、`paper doll`、`handmade illustration`，不是 `anime portrait`。

## 生日礼物封面

生日祝福书封面默认做成礼物感，而不是人脸封面。

优先元素：

- wrapped gift box, ribbon, bow, birthday card, candle, cake, confetti, paper envelope
- handmade scrapbook cover, soft paper texture, cute stickers, fictional stamp, postmark
- big blank title area, no readable text, no real logos, no official postage

人物使用方式：

- 可以作为很小的 chibi sticker、吊牌、印章、拍立得小角标或包装纸图案。
- 不要让人物脸占据封面主视觉。
- 如果用户明确要求人像封面，再把人物作为主视觉，并在最终回复里说明这是按用户要求处理。

封面 prompt 模板：

```text
Handmade birthday gift-book cover, wrapped gift box with soft ribbon, tiny cake candle, cute fictional stamp and scrapbook stickers, warm paper texture, airy blank title area, charming Japanese stationery style, no readable text, no logos, no realistic human portrait. If referencing the uploaded person, include only a tiny simplified chibi sticker or gift tag inspired by their hair/color cues, not a large face.
```

## 人物可爱角色

人物派生默认目标是“像她，但更像可爱角色”，不是“照片重绘”。

保留：

- 发型轮廓、刘海方向、衣服主色、发圈/手表/包/杯子等 1-3 个小物线索。
- 一个可爱的动作或姿态，比如捧杯、挥手、托腮、抱礼物。

弱化：

- 真实脸型、鼻梁、眼距、唇形、皮肤纹理、真实餐厅背景。
- 真实照片构图和镜头光效。

推荐词：

- cute anime sticker, chibi-inspired, soft rounded face, simplified features
- big expressive eyes, tiny nose and mouth, warm blush, gentle smile
- handmade sticker outline, clean silhouette, transparent-ready
- whimsical, playful, birthday mascot, paper cutout

人物 prompt 模板：

```text
Cute anime sticker mascot inspired by the uploaded person, keeping only broad cues: straight dark hair with bangs, white outfit, blue scrunchie, small foamy drink. Make the face softly rounded with simplified features, big expressive eyes, tiny nose and mouth, gentle blush, playful birthday mood. Full body or bust sticker with clean white outline, transparent-ready on chroma key green, handmade scrapbook style. Avoid realistic portrait likeness, exact facial proportions, realistic skin, cinematic photo lighting, and copying the restaurant background.
```

## 人物邮票/邮戳

- 必须是虚构纪念邮票、贴纸或邮戳，不要像真实邮资。
- 人物只做简化小头像或剪影，不要做大幅写真。
- 不写真实地点、真实邮资、真实官方标识和可读日期，除非用户明确确认要显示。

## 背景纸

背景纸服务页面气氛，不承载事实。

- 可以借鉴照片里的颜色和材质，比如暖木色、蓝色发圈、泡泡、灯光，但不要复刻餐厅、菜单、人物或真实店面。
- 保留大面积留白，方便后续可编辑文字和机关叠放。
- 不要生成可读文字、logo、真实票据、真实邮戳。

## 自检

生成后必须问自己：

- 这张图像不像一个礼物书道具，而不是照片替身？
- 封面有没有礼物感？如果第一眼是大人脸，除非用户明确要求，否则重做。
- 人物是不是可爱角色化？如果像精修动漫写真或高还原肖像，重做。
- 识别线索是否足够但不过量？3 个左右线索通常够了。
- 能否作为页面素材安全使用，而不把 AI 生成图伪装成真实记忆？
