---
name: nepal-memory-asset-variants
description: 在 Nepal Studio 记忆书项目中，把用户原始素材通过 Codex 内置 image_gen 工具变成机关友好的派生视觉道具时使用，例如纸偶、剪纸角色、窗后纸剧场、小卡片、邮票卡和票根收藏卡。负责保护事实边界、调用图片生成工具、登记派生 asset，并可绑定到指定机关 slot。
---

# Nepal Memory Asset Variants

这个 skill 只处理“素材变道具”：用户原始素材已经在项目里，当前任务要把它生成一个更适合机关 slot 的视觉变体。

## 边界

- 图片生成直接使用 Codex 内置 `image_gen` 工具；不要依赖另一个图片生成 skill，也不要在项目代码里自己调用 OpenAI Images API。
- 当前 `image_gen` 工具只接收 `prompt` 参数；源图应来自本轮已附加的项目图片，尺寸、背景、风格和禁止项都写进 prompt。
- `image_gen` 的默认输出位置不受项目控制；项目要引用的最终 PNG 必须复制/移动到当前项目内，例如 `tmp/imagegen/`。
- 生成图是视觉道具，不是真实证据。页面事实、日期、地点、人名和故事判断仍然只引用原始 `sourceAssetId`。
- 不要把生成图写进 `assets/original/`，不要把它伪装成用户上传素材。
- 不要直接手改 `project.json`。准备、登记和绑定都走 `nepal_app_tools`。
- 正式文字不要生成进图片里；日期、标题、人名和标注仍由 Nepal Studio 的可编辑文本层承载。

## 工作流

1. 调用 `nepal_app_tools.prepareAssetVariantRecipe`：
   - 传入 `sourceAssetId`
   - 传入 `recipeId`
   - 如果用户要放入机关，同时传 `target: { pageId, slotId }`
2. 读取返回的源图路径、prompt、输出能力和背景要求；确认本轮消息里已经附加了这张源图。
3. 直接调用内置 `image_gen` 工具生成/编辑图片：
   - 只传 `prompt`
   - prompt 必须明确引用本轮附加的源图
   - prompt 必须包含 recipe 返回的风格、输出能力、禁止生成正式文字等要求
4. 保存 `image_gen` 输出：
   - `image_gen` 生成后，选择最合适的一张输出。
   - 将选中的输出复制/移动到当前项目内，例如 `tmp/imagegen/<short-name>.png`。
   - 不要把项目 asset 指向 `$CODEX_HOME/generated_images/...`。
5. 如果 recipe 要透明背景，借鉴默认 image generation 工作流做 chroma-key 后处理：
   - prompt 中要求主体在 perfectly flat solid chroma-key background 上生成，默认使用 `#00ff00`；主体里不要出现该颜色。
   - 背景必须无阴影、无渐变、无纹理、无地面和无光照变化；主体边缘清楚，并留出 padding。
   - 先把 chroma-key 源图复制到项目 `tmp/imagegen/`。
   - 运行本 skill 附带的 OpenCV helper 生成最终 alpha PNG：
     ```bash
     python <this-skill-dir>/scripts/remove-chroma-key-opencv.py \
       --input <chroma-key-source> \
       --out <final.png> \
       --auto-key border \
       --despill \
       --crop-alpha
     ```
   - 验证最终 PNG 有 alpha 通道、四角透明、主体没有明显绿色边。
   - 如果本 skill 的 OpenCV helper 不可用或去背失败，不要使用系统 imagegen skill 的脚本，也不要切到项目内 OpenAI API；向用户说明失败并停止登记。
6. 调用 `nepal_app_tools.registerGeneratedAssetVariant`：
   - `sourceAssetId`
   - `recipeId`
   - `generatedFilePath`，使用项目内相对路径
   - `prompt`，使用实际用于生成的 prompt
   - `model` 可写 `codex-image_gen`
   - 有目标 slot 时传同一个 `target`
7. 如绑定到页面，调用 `renderPagesForReview` 检查默认态图片加载、遮挡和明显异常；交互风险高时按生产工具规则补做真实交互检查。

## Recipe 意图

- `portrait-paper-doll`：人物照变成抽拉机关里的透明纸偶。
- `portrait-paper-cut`：人物照变成边缘清楚的剪纸角色。
- `portrait-cute-character`：人物照动画化为可爱角色。
- `photo-window-scene`：照片变成窗后纸剧场或动漫化场景。
- `photo-vintage-card`：照片变成口袋可抽出的小卡片。
- `object-stamp-card`：物件或照片变成纪念邮票卡。
- `ticket-scrapbook-card`：票根或纸质纪念物变成收藏卡。

## 回复用户

用人话说明：我把哪张素材变成了什么道具、放进了哪个机关位置、哪里还建议实际翻看确认。不要暴露 tool 名、slot 名或 `project.json` 字段，除非用户明确要调试细节。
