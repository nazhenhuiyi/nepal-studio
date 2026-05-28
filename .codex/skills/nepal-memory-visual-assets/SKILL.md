---
name: nepal-memory-visual-assets
description: 在 Nepal Studio 仓库内部研发中，为记忆书生成、整理、接入和验收可复用视觉素材时使用，尤其是背景、邮票、邮戳、贴纸、纸张纹理、透明 cutout、机关零件、相框、标签、胶带和 memory book asset kit。只用于研发资产生产，不暴露给用户记忆书项目运行时 agent。
---

# Nepal Memory Visual Assets

这个 skill 负责把 AI 生成图或手工整理图变成 Nepal Studio 可复用的记忆书视觉素材。它服务仓库研发，不服务用户记忆书创作 agent。

## 边界

- 本 skill 只放在 `.codex/skills/`；不要放进 `skills/`。
- 不生成或伪装用户真实照片、真实票据、真实聊天记录、真实回忆证据。
- 不把 AI 生成素材写成用户上传素材，也不直接修改用户项目的 `project.json.assets` 或 `project.json.pages`。
- 真实用户素材的开箱、标题、标签、取舍和页面进入判断交给 `nepal-memory-materials`。
- 整本记忆书编排、页面文案和礼物方向交给对应 Nepal memory 产品 skill。
- 优先复用现有机制资产、组件结构和视觉语言；不要用新图片掩盖应由 React/CSS/SVG 修复的问题。

## 什么时候用

- 生成或重做记忆书背景、纸张、信纸、相册页、纹理和氛围底图。
- 生成邮票、邮戳、票根风装饰、标签、贴纸、胶带、角标和照片框。
- 生成机制专用素材，例如信箱、信封、口袋、转盘、刮刮层、胶片、瓶子、抽签盒、纸片、封蜡和可移动零件。
- 把视觉素材接入 `src/renderer/assets/`、mechanism component、builtin asset map 或主题资产目录。
- 验收透明边缘、默认态、交互态、遮挡、缩放、图片加载和 Electron 实际渲染。

## 什么时候不用

- 用户上传素材的整理和创作判断。
- 记忆书整本页序、Gift Soul、页面文案或分享检查。
- 纯 CSS/SVG/React 可以稳定完成的简单形状、边框、图标或布局修复。
- 产品运行时 agent 应该看到的创作流程说明。

## 素材类型标准

### 背景

背景服务照片、短句和机关默认态，不抢主角。

- 适合生成：纸张纹理、柔和相册页、信纸底、窗景、桌面氛围、轻图案背景。
- 避免强中心主体、密集可读文字、真实个人信息、品牌标志和高对比细节。
- 画面边缘不要承载关键内容，方便裁切到页面比例。
- 需要保留安静区域，供照片、标题、短句或机关层叠放置。

### 邮票、邮戳和票根

这类素材是记忆感装饰，不是事实证据。

- 可以像纪念物，但不要仿冒真实官方票据、真实可用邮资、真实条码或官方标识。
- 默认减少内嵌文字；需要日期、地点或短句时，优先由产品后期叠加可控文本。
- 适合透明 PNG/WebP cutout，边缘要有轻微纸感或印刷感。
- 不要生成可能被误解为真实凭证的细节。

### 贴纸、小物和胶带

贴纸要能叠在照片、纸张和机关上。

- 默认透明背景，主体边缘干净，保留 8-16px 安全 padding。
- 风格保持轻、手作、可送礼；避免表情包感、营销感和过度可爱。
- 同一组素材保持一致笔触、材质、阴影、色温和噪点。
- 小尺寸下仍然能读出形状。

### 机关素材

机关素材优先考虑组件可用性，而不是单张图是否完整。

- 能拆层就拆层：front、back、lid、flap、handle、paper、shadow、texture。
- 透明 PNG/WebP 优先，移动零件不要把不该移动的阴影烘死在图里。
- 关键旋转点、滑动方向、遮挡层和组件结构要匹配。
- 有交互的素材必须在真实机制里验收默认态和交互态。

## 文件落点和命名

- 机制专用素材：`src/renderer/assets/mechanisms/<mechanism>/`
- 通用记忆书素材：`src/renderer/assets/memory-kit/<category>/`
- 临时生成和筛选：`tmp/imagegen/` 或当前环境默认生成目录。
- 项目会引用的最终素材不能只留在 `$CODEX_HOME` 或临时目录。

文件名使用短横线，包含类型、用途和版本：

- `paper-page-warm-v1.png`
- `stamp-travel-soft-v1.png`
- `sticker-tape-cream-v1.png`
- `mailbox-door-front-v2.png`
- `wheel-texture-confetti-v1.png`

不要覆盖已有素材，除非任务明确要求替换。

## 生成和接入流程

1. 先读目标组件、现有 asset import、asset map、页面比例和视觉上下文。
2. 判断应该生成 bitmap，还是改 CSS/SVG/React。
3. 确定素材类型、用途、落点、尺寸、透明需求、是否需要拆层。
4. 生成或整理候选素材。需要透明图时，优先得到干净 alpha；如果使用 chroma-key 后处理，必须检查边缘色边。
5. 选择最终图，移动到仓库资产目录。
6. 更新对应 import、builtin asset map、component slot 或主题引用。
7. 跑必要的 lint、typecheck 或相关测试。
8. 按仓库要求打开真实 Electron 应用验收。
9. 检查默认态、交互态、透明边缘、遮挡、缩放、图片加载和 fallback。
10. 最终回复说明资产路径、接入点、验证命令和 Electron 验收结果。

## Prompt 规格

生成 prompt 应明确这些信息，只保留与当前素材有关的字段：

```text
Asset category: background / stamp / sticker / mechanism-part
Intended use: Nepal Studio memory book, <mechanism or asset kit>
Visual style: warm handmade memory book, paper texture, soft print, giftable, not marketing
Subject: <specific asset>
Layer role: front / back / lid / flap / handle / texture / shadow
Composition: isolated asset, generous padding, readable at small size
Transparency: transparent cutout or flat chroma-key background for removal
Constraints: no watermark, no brand, no real personal data, no official document look, no long readable text
Avoid: fake user memories, photorealistic evidence, busy details, hard-to-crop edges
```

## 验收底线

- 透明素材没有明显色边、破边或脏背景。
- 小尺寸下轮廓仍然清楚。
- 默认态第一眼不空、不乱、不遮挡主素材。
- 交互时移动层不会露出错误阴影、错位边缘或空洞。
- 背景不会压过照片和文字。
- 邮票、票据和贴纸不会被误认为真实凭证。
- 视觉气质属于 Nepal Studio 的手作记忆书，而不是通用图库或广告素材。
