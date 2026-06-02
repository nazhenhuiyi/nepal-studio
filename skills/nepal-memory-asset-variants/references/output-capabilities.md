# Output Capabilities

这些能力描述用于项目生成素材的输出形态理解。真实能力字段来自 UI 请求、用户意图、页面 slot 或 agent 判断；这里帮助 agent 写更稳定的 prompt。

## `transparent-cutout`

- 产物：透明 PNG 小物、贴纸、头像角色、装饰图标。
- 构图：单主体或少量主体，清楚外轮廓，8-16px 以上安全 padding。
- 风格：`handmade-scrapbook`、`soft-anime-sticker`、`layered-paper-cut`、`felt-fabric`。
- 透明：需要 chroma-key 后处理。
- 避免：复杂背景、软烟雾、发丝、半透明玻璃、贴边主体、可读文字。

## `portrait-character`

- 产物：真人或宠物派生的可爱角色、头像贴纸、页面主角素材。
- 构图：半身或全身都可以，识别线索清楚，但五官简化。
- 来源：`recognizable-light`，保留 2-4 个识别线索即可。
- 风格：`soft-anime-sticker`、`handmade-scrapbook`。
- 透明：通常需要 chroma-key 后处理。
- 避免：照片级写实、精修肖像、真实皮肤细节、复制原图背景。

## `paper-doll`

- 产物：人物或宠物派生的纸偶、剪纸角色、可贴到页面上的主角。
- 构图：尽量全身或半身，边缘完整，姿态可爱但不过度夸张。
- 来源：`recognizable-light`，保留 2-4 个识别线索即可。
- 风格：`layered-paper-cut`、`soft-anime-sticker`。
- 避免：照片级写实、精修肖像、真实皮肤细节、复制原图背景。

## `paper-cut-silhouette`

- 产物：分层剪纸角色、清楚轮廓的小纸片、可叠放的剪影小物。
- 构图：大色块和纸层优先，外轮廓完整，少细碎边缘。
- 来源：`recognizable-light` 或 `object-faithful`。
- 风格：`layered-paper-cut`。
- 透明：需要 chroma-key 后处理。
- 避免：复杂发丝、透明材质、真实摄影光影、背景场景。

## `background-scene`

- 产物：完整矩形内容画面，用于窗后、星空、光照揭示、内容槽位。
- 构图：重要内容远离边缘，保留安静区域供页面遮罩和可编辑文本叠加。
- 风格：`watercolor-storybook`、`night-window-scene`。
- 透明：不需要绿幕；不要作为整页纸底或信纸底。
- 避免：机关硬件、窗框、门、铰链、抽拉片、按钮、UI、满版高对比拼贴。

## `magnet-card`

- 产物：冰箱贴、厚实小相框、纪念磁贴、小徽章。
- 构图：小而厚实，外轮廓清楚，内部可以有轻微阴影和材质。
- 风格：`clay-magnet`、`soft-anime-sticker`。
- 透明：通常需要 chroma-key 后处理。
- 避免：薄纸票据感、真实品牌磁贴、可读文字和真实日期。

## `stamp`

- 产物：虚构装饰邮票、邮戳、邮票灵感卡、纪念小纸片。
- 构图：齿孔边、中央主体、轻油墨质感；必须看起来是装饰物。
- 风格：`retro-stationery`、`risograph-print`。
- 透明：独立邮票、邮戳或页面装饰小物需要 chroma-key；矩形收藏卡可不透明。
- 避免：真实邮资、官方标识、真实条码、真实地点、可读长文字。

邮戳不是 `outputCapability`，而是 `stamp` 产物下的一种装饰形态；页面装饰里可用 `kind: "postmark"`。

## `comic-panel`

- 产物：黑白四格漫画、2x2 漫画样张、竖向漫画拍贴、纪念照摊位风格的小故事图。
- 构图：默认完整矩形，不透明；优先 2x2 四宫格，用户明确要拍贴长条时才用竖向四连格；每格一个瞬间，外层可有重复小图案边框。
- 来源：`recognizable-light`，保留人物关系、发型、衣服主色、眼镜、小物或地点氛围等 2-4 个线索。
- 风格：`four-panel-comic`，需要更贴纸化的人物时可参考 `soft-anime-sticker`，但不要堆成多个强风格。
- 透明：通常不需要绿幕；如果要拆成独立格子，先生成 sheet，再切成独立 alpha PNG 后登记。
- 避免：可读标题/店名/校名/日期、官方 logo、水印、真实凭证、菜单墙、木纹、路人、每格塞满复杂背景、把目标页面机关硬件画进图里。

## `photo-card`

- 产物：照片卡、收藏卡、票根整理卡、复古小卡片、彩色胶片内芯头像图、slide mount 中间那张手绘照片、笨拙搞笑涂鸦照片改画。
- 构图：完整矩形或近正方形画面，保留安静区域给后续可编辑文字；胶片内芯头像图只生成开窗内的彩绘头像，不生成外层白色硬纸框；涂鸦照片改画可保留原照片大构图但要简化背景。
- 风格：`retro-stationery`、`handmade-scrapbook`、`color-slide-portrait`、`clumsy-doodle-meme`。
- 透明：通常不需要绿幕。
- 避免：把正式标题直接生成进图里、复刻票据可读信息、生成官方凭证、外层胶片框、手指、桌面、真实胶片品牌、相机型号、姓名编号、框上可读文字、可读店招或真实 logo。

## `label-card`

- 产物：小标签卡、收藏卡、手作纸片、可承载后续可编辑文字的底卡。
- 构图：低对比纸纹、安静区域、轻边框或胶带痕。
- 风格：`handmade-scrapbook`、`retro-stationery`。
- 透明：通常不需要；如要自由叠放可做透明 cutout。
- 避免：把正式标题直接生成进图里、满版装饰导致文字不可读。
