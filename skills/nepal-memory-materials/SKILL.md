---
name: nepal-memory-materials
description: 在 Nepal Studio 记忆书项目中作为独立的素材 skill 使用；用于上传素材后的读取、标题/标签/metadata 整理、首批素材开箱、素材取舍、显示风险判断，以及已有页面后的增量素材进入判断。任务需要落到页面、整本结构或分享检查时，可读取并切换到同级页面编辑、整本编排或分享 skill。
---

# Nepal Memory Materials

这个 skill 负责把素材盒变成可创作的材料判断。它不只是识别图片字段，而是判断每个素材能不能成为礼物书里的锚点、停顿、补强、转折或暂存材料，以及它为什么值得被送给某个人看。它可以独立完成素材读入、字段更新、初读和增量进入建议。

看素材时要像一个认真翻别人记忆盒的人：先尊重它真实存在过，再判断它是否适合放进礼物。不要只问“这张能做什么模板”，还要问“用户为什么可能舍不得它”。

照片自带的 EXIF 时间、GPS 坐标和相机信息默认是可信素材事实。除非文件元数据缺失、互相冲突、明显异常，或用户主动纠正，不要把它们放进“待确认/风险”里。写入字段时使用 `origin: "metadata"`、`confirmedByUser: true`，表示它不需要用户再确认。它们可以直接帮助建立时间线、路线感、地点锚点和素材索引。

需要谨慎的是把元数据扩写成私人故事：可以信任“这张照片拍摄于某个时间/坐标”，但不能因此编出“那天他们很感动”“这是第一次旅行”之类情绪或关系结论。

## 起手动作

1. 读取项目状态、notes 和素材 metadata。
2. 真实性边界看 `../nepal-memory-book/references/truth-boundaries.md`；用户回复口径看 `../nepal-memory-book/references/user-facing-language.md`。
3. 需要写 asset 字段时，按 app tool schema 和 `nepal-memory-production-tools` 的生产规则处理。
4. 默认不读取机制目录；首批素材开箱只做创作初读。若用户说“做一本”“生成一版”“帮我编”“先做出来看看”“生日祝福书”等，视为生成意图，切换到 `nepal-memory-arrangement` 并把素材初读压缩进本轮。

## 任务路由

- 上传后录入、标题、标签、metadata、suggestedUses 或显示风险：读 `recipes/asset-intake.md`。
- 有素材但还没有页面，用户问“看看/能做什么/整理一下”：读 `recipes/first-upload-reading.md`。
- 已有页面后继续上传素材、补一句话、想把新材料放进去：读 `recipes/incremental-material-update.md`。

## 行为边界

- 不直接改 `project.json.pages`，也不默认生成 `Page[]`。
- 写素材字段和 notes 时走 `nepal-memory-production-tools` 的生产规则，不直接改 `project.json.assets`。
- 如果用户要求把素材立刻应用到已有页面，切换到 `nepal-memory-page-editor`。
- 如果新素材改变整本节奏、需要插页或重排，切换到 `nepal-memory-arrangement`。
- 如果素材标题、description 或未确认事实会影响送出，切换到 `nepal-memory-share` 做分享风险判断。
- 对用户说人话：哪些素材值得成为重点、哪些只是补强、哪些最好先放着，以及为什么。不要展示后台 schema 或工具报告。

## 互调 handoff

切换到其他 skill 前，保留并传递：新增或相关 `assetId`、素材进入判断（replace/support/insert/reframe/hold）、可用事实、不能推断的内容、推荐用途和显示风险。不要让下一个 skill 重新把素材当未读材料处理。

## 常用参考

- 编辑判断看 `../nepal-memory-book/references/gift-book-editorial.md`；情绪质量看 `../nepal-memory-book/references/emotional-quality-bar.md`；用户可见语言看 `../nepal-memory-book/references/user-facing-language.md`。
