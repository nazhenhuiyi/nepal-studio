# Style Index

这份文件是 `nepal-memory-asset-variants` 的风格路由表。先确定产物形态和来源角色，再选择 1 个主风格；只有当用户明确要求混合质感时，才额外读取 1 个辅助风格。不要一次加载所有 style 文件。

## 选择顺序

1. 先按用户意图、请求 metadata 或页面 slot 确定 `outputCapability`，必要时读取 `generation-guide.md`。
2. 判断来源角色：真人/宠物、物件、票据纸品、场景照片、纯描述。
3. 判断场合：生日、纪念日、旅行、感谢、道歉、告别、日常友情等；需要时读取 `occasion-motifs.md`。
4. 从下面表格选择一个主风格文件。
5. 用 `generation-guide.md` 拼 prompt，并补上透明、文字和事实边界约束。

## 风格库

| Style family | File | Use when | Avoid when |
| --- | --- | --- | --- |
| handmade-scrapbook | `style-handmade-scrapbook.md` | 默认礼物书气质、cover、贴纸、标签、小卡片、轻装饰 | 用户要极简、科技感或照片级真实 |
| soft-anime-sticker | `style-soft-anime-sticker.md` | 真人/宠物派生头像、生日贴纸、纸偶、可爱角色 | 需要成熟克制、票据整理、场景内容 |
| layered-paper-cut | `style-layered-paper-cut.md` | 剪纸角色、纸偶、清楚轮廓、可移动层 | 细节很复杂、需要柔和水彩场景 |
| watercolor-storybook | `style-watercolor-storybook.md` | 窗后场景、温柔记忆画面、故事书小插图 | 需要透明小物、邮票、硬边贴纸 |
| four-panel-comic | `style-four-panel-comic.md` | 黑白四格漫画、2x2 漫画样张、漫画拍贴、人物连续小故事 | 需要透明独立小物、成熟克制票据、完整写实照片 |
| color-slide-portrait | `style-color-slide-portrait.md` | 彩色胶片内芯头像图、slide mount 中间那张手绘照片、现场彩绘头像 | 需要生成外层胶片框、透明独立小物、黑白四格漫画、真实证件/胶片文字 |
| clumsy-doodle-meme | `style-clumsy-doodle-meme.md` | 笨拙搞笑涂鸦、潦草蜡笔速写、沙雕表情包式照片改画 | 需要精致完整、写实肖像、成熟克制纪念卡、透明独立小物 |
| kawaii-acrylic-frame | `style-kawaii-acrylic-frame.md` | 手作亚克力生日相框、红金头像框、猫咪配件挂件、厚实相框磁贴 | 需要平面照片卡、完整场景、无框头像图、成熟克制票据 |
| retro-stationery | `style-retro-stationery.md` | 票根、邮票卡、标签卡、复古纸品 | 用户素材是现代鲜艳贴纸或儿童感 |
| risograph-print | `style-risograph-print.md` | 需要印刷颗粒、俏皮图形、纪念卡、派对感 | 真人脸部需要柔和可爱或清晰识别 |
| clay-magnet | `style-clay-magnet.md` | 冰箱贴、厚实小相框、生日磁贴、可爱小物 | 需要轻薄纸张、邮票、窗后矩形场景 |
| felt-fabric | `style-felt-fabric.md` | 布贴、温暖手工小物、安静可爱的装饰 | 需要清楚纸质边、票据或邮戳 |
| night-window-scene | `style-night-window-scene.md` | 星空、窗后、灯光揭示、夜晚氛围内容槽 | 需要独立透明小物或官方感票据 |

## 默认路由

- 贴纸、纸偶、头像角色：`soft-anime-sticker` 或 `layered-paper-cut`。
- 四格漫画、漫画拍贴、连续小故事：`four-panel-comic`，通常配合 `comic-panel`。
- 彩色胶片内芯头像图、幻灯片开窗里的手绘照片、现场彩绘头像：`color-slide-portrait`，通常配合 `photo-card`。
- 笨拙搞笑涂鸦、潦草蜡笔照片改画、沙雕表情包图：`clumsy-doodle-meme`，通常配合 `photo-card`。
- 手作亚克力生日相框、头像框挂件、猫咪红金相框：`kawaii-acrylic-frame`，通常配合 `magnet-card`。
- 手作标签、普通装饰卡：`handmade-scrapbook`。
- 封面、coverImage、手绘贺卡式封面：`handmade-scrapbook`，通常配合 `photo-card` 或 `label-card`，不需要绿幕。
- 邮票、邮戳、票根、纪念卡：`retro-stationery`，需要更俏皮时加 `risograph-print`。
- 冰箱贴、小相框、厚实磁贴：`clay-magnet`。
- 布贴、柔软小物、安静装饰：`felt-fabric`。
- 窗后、星空、梦境、光照揭示：`watercolor-storybook` 或 `night-window-scene`。

## 风格选择底线

- 风格服务礼物书，不服务炫技。不要让 style 抢过用户素材、短句和页面机关。
- 生成图是派生道具，不是真实证据。人物相似度保留到“能让送礼人觉得像”，不要追求照片替身。
- Prompt 里不要同时堆 3 个以上强风格词，例如 `anime + clay + watercolor + risograph`。
- 如果用户指定风格，优先尊重；但仍保留 Nepal Studio 的安全边界：非 cover 不生成正式文字，cover 可以生成短标题、人名、日期、年龄、祝福或手写字；无真实凭证、无官方标识、无伪造票据。
