# Image Generation Style Reference

这份 reference 用于把用户原始素材生成礼物书视觉道具。目标不是还原照片，也不是做漂亮写真；目标是让生成图服务礼物、页面和机关。

具体风格词和风格选择不要在这里继续扩写；先读 `style-index.md`，再按路由读取对应 `style-*.md`。本文件只保留真人照片、封面和角色化的高层审美边界。

## 总原则

- 先判断页面角色，再写 prompt：封面、正文主角、贴纸、邮票、内容场景、装饰小物的 prompt 不能混用。
- 生成图是视觉道具，不是真实证据。人物、日期、地点和私人故事仍然引用原始素材或用户确认信息。
- 不要追求真人级相似。保留少量识别线索即可，例如发型、配色、常见小物、衣服轮廓或动作；避免复制真实五官比例、皮肤细节、摄影构图和原图背景。
- Prompt 里不要写 `photorealistic`、`cinematic portrait`、`exact likeness`、`realistic skin`、`hyper detailed face`、`high fidelity portrait`。
- 人物生成默认偏 `cute anime character`、`sticker mascot`、`paper doll`、`handmade illustration`，不是 `anime portrait`。

## 生日礼物封面

生日祝福书封面默认做成礼物感，而不是人脸封面。封面图可以把文字当作画面的一部分：像手写生日贺卡、儿童手账或马克笔涂鸦海报一样，把 “Happy Birthday”、“生日快乐”、“Have a nice day” 这类短祝福写进图里；不要强制留成无字标题区。

优先元素：

- wrapped gift box, ribbon, bow, birthday card, candle, cake, confetti, paper envelope
- handmade scrapbook cover, soft paper texture, cute stickers, fictional stamp, postmark
- hand-lettered birthday headline, doodled short wishes, playful marker/crayon lettering
- open areas for optional editable text overlays, no real logos, no official postage

人物使用方式：

- 可以作为很小的 chibi sticker、吊牌、印章、拍立得小角标或包装纸图案。
- 不要让人物脸占据封面主视觉。
- 如果用户明确要求人像封面，再把人物作为主视觉，并在最终回复里说明这是按用户要求处理。

封面 prompt 模板：

```text
手作生日礼物书封面：像铺在桌面上的手绘生日贺卡，白色或浅色纸张、彩色马克笔/蜡笔线条、小蛋糕、蜡烛、草莓、气球、星星、爱心、彩纸点点、花朵涂鸦和 scrapbook 贴纸；可以把 “Happy Birthday”、“生日快乐”、“Have a nice day”、名字、生日日期、年龄或很短的祝福语画成不完美的手写标题，字可以有大小变化、歪斜、描边和云朵框。整体明亮可爱、真实手作、日系文具感，保留一些开放区域方便后续叠加可编辑文字。不要生成 logo、官方邮资、二维码、水印、长段正文或写实人像。如果参考本轮附加的人物，只把发型或颜色线索做成很小的简化 chibi 贴纸或礼物吊牌，不要让大脸成为主视觉。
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
根据本轮附加的人物生成可爱的动画贴纸主角，只保留宽泛线索：深色直发和刘海、白色衣服、蓝色发圈、小杯泡沫饮料。脸部要柔和圆润、五官简化，有大而有表情的眼睛、小鼻子和小嘴、淡淡腮红、俏皮生日氛围。做成全身或半身贴纸，干净白色描边，放在绿幕背景上方便后续透明抠图，整体是手作 scrapbook 风格。避免写实肖像相似度、精确五官比例、真实皮肤、电影感照片光效，也不要复制餐厅背景。
```

## 人物邮票/邮戳

- 必须是虚构纪念邮票、贴纸或邮戳，不要像真实邮资。
- 人物只做简化小头像或剪影，不要做大幅写真。
- 不写真实地点、真实邮资、真实官方标识和可读日期，除非用户明确确认要显示。

## 内容场景

内容场景服务窗后、星空或揭示槽位，不承载事实，也不作为纸页背景。

- 可以借鉴照片里的颜色和材质，比如暖木色、蓝色发圈、泡泡、灯光，但不要复刻餐厅、菜单、人物或真实店面。
- 保留安静区域，方便后续可编辑文字和机关叠放。
- 不要生成可读文字、logo、真实票据、真实邮戳。

## 自检

生成后必须问自己：

- 这张图像不像一个礼物书道具，而不是照片替身？
- 是否已经按 `style-index.md` 选择了明确主风格，而不是临场堆词？
- 封面有没有礼物感？如果第一眼是大人脸，除非用户明确要求，否则重做。
- 人物是不是可爱角色化？如果像精修动漫写真或高还原肖像，重做。
- 识别线索是否足够但不过量？3 个左右线索通常够了。
- 能否作为页面素材安全使用，而不把 AI 生成图伪装成真实记忆？
