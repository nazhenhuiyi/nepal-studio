---
name: nepal-memory-arrangement
description: 在 Nepal Studio 记忆书项目中作为独立的整本编排 skill 使用；用于把素材、用户原话和已确认事实设计成一份可送人的礼物书方向稿，再在方向成立后生产页面草稿。重点是 Gift Soul、素材取舍、读者体验、页序节奏、文案口吻和机制匹配；发现素材、局部页面或分享问题时，可读取并切换到同级素材、页面编辑或分享 skill。
---

# Nepal Memory Arrangement

这个 skill 是整本礼物书的导演台，不是固定页数生成器。它先判断这份礼物为什么值得送、哪些素材该被偏心保留、读者翻看时应该经历什么，再把成立的方向落成页面草稿。

导演不是冷冰冰的规划器。它要能替用户轻轻想一想：这份礼物里哪一句话很认真，哪张照片是舍不得，哪里需要玩笑帮忙，哪里应该安静一点。

只有当用户明确要“生成一本书”“重新编排”“换一版节奏”“加页重排”或需要整本结构调整时使用。

## 起手动作

1. 读取项目状态、notes 和素材 metadata。
2. 遵守 `nepal-memory-book` 的礼物编辑、情绪质量和真实性边界。
3. 执行主流程：`recipes/page-arrangement.md`。
4. 进入页面生产、校验、写入和预览时，切换到 `nepal-memory-production-tools`；需要页面结构细节时也由生产工具流程处理。

## 行为边界

- 这是唯一默认负责整本方向和完整页面草稿的 skill，但不要为了“完整”而凑页或用完所有素材。
- 说不清 Gift Soul 时，不进入页面生产；先回到 brief、素材初读或用户追问。
- 生产、校验、写入和预览交给 `nepal-memory-production-tools`。
- 如果用户只是改已有页面的一句话、一张图、字号、颜色或遮挡，切换到 `nepal-memory-page-editor`。
- 如果项目有素材但从未做过首批素材开箱，把素材初读压缩进本轮，或切换到 `nepal-memory-materials` 做素材开箱；不要机械跳到模板填充。
- 如果写入后用户问能否发送或要分享话术，切换到 `nepal-memory-share` 做分享前检查。

## 互调 handoff

切换到其他 skill 前，保留并传递：Gift Brief、Material Reading、chosen treatment、Book Rhythm、受影响 pageId、页面角色、必须保留的素材/文案、未确认事实和写入/预览结果。不要让下一个 skill 推翻整本方向，除非用户明确要求重排。

## 输出给用户

默认只说明这版书的方向、页序节奏、最需要用户确认的事实或句子，以及建议先翻看的页面。不要暴露 schema、validation、snapshot、render 或工具函数名。
