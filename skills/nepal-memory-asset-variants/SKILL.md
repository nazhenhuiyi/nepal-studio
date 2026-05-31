---
name: nepal-memory-asset-variants
description: 在 Nepal Studio 记忆书项目中，把用户原始素材或用户描述通过 Codex 内置 image_gen 工具变成可用于页面和机关的派生视觉素材时使用，例如纸偶、剪纸角色、风格化场景、小卡片、邮票卡、生日贴纸和装饰素材。负责保护事实边界、调用图片生成工具、登记派生 asset，并可绑定到指定页面 slot。
---

# Nepal Memory Asset Variants

这个 skill 处理两类项目内视觉生成：

- “素材变道具”：用户原始素材已经在项目里，当前任务要把它生成一个更适合页面使用的视觉变体。
- “项目生成素材”：用户在素材页用描述或参考图生成装饰图、背景纸、贴纸、邮票、冰箱贴等视觉资产，结果直接进入当前项目素材。

## 边界

- 图片生成直接使用 Codex 内置 `image_gen` 工具；不要依赖另一个图片生成 skill，也不要在项目代码里自己调用 OpenAI Images API。
- 当前 `image_gen` 工具只接收 `prompt` 参数；源图应来自本轮已附加的项目图片，尺寸、背景、风格和禁止项都写进 prompt。
- `image_gen` 的默认输出位置不受项目控制；项目要引用的最终 PNG 必须复制/移动到当前项目内的 `tmp/imagegen/`。
- 生成图是视觉道具，不是真实证据。页面事实、日期、地点、人名和故事判断仍然只引用原始 `sourceAssetId`。
- 不要把生成图写进 `assets/original/`，不要把它伪装成用户上传素材。
- 用户只上传为“参考图”的图片不能自动变成真实素材证据；它们只能影响风格、形状、材质或配色。
- 如果保存、去背或文件检查命令返回 `process running with session ID`，必须继续 poll 到命令退出；不能停在半路就结束。
- 未拿到 `registerGeneratedAssetVariant`、`registerGeneratedProjectAsset` 或 `registerGeneratedProjectAssets` 的返回结果前，不能说素材已经进入当前项目素材库。
- 不要直接手改 `project.json`。准备、登记和绑定都走 `nepal_app_tools`；如果生成后发现页面文案也要改，切到页面编辑/生产工具流程写入。
- 正式文字不要生成进图片里；日期、标题、人名和标注仍由 Nepal Studio 的可编辑文本层承载。
- recipe 是通用视觉变体建议，不等于生成某个机关的零件。target slot 只决定登记后放到哪里，不能反过来把该 slot 的外观、硬件或交互结构写进图片 prompt。贴纸、邮票、邮戳和冰箱贴优先生成边缘清楚、留白充足、适合后续抠图的视觉素材；不要期待 image_gen 直接生成可靠透明底。

## 素材变体工作流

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
   - 不要复制到 `assets/generated/`；登记工具会负责把最终文件复制到规范的 `assets/generated/<sourceAssetId>/...`。
   - 不要把项目 asset 指向 `$CODEX_HOME/generated_images/...`。
5. 如果 recipe/output plan 要最终 alpha PNG，借鉴默认 image generation 工作流做 chroma-key 后处理：
   - prompt 中要求主体在 perfectly flat solid chroma-key background 上生成，默认使用 `#00ff00`；主体里不要出现该颜色。
   - 背景必须无阴影、无渐变、无纹理、无地面和无光照变化；主体边缘清楚，并留出 padding。
   - 先把 chroma-key 源图复制到项目 `tmp/imagegen/`。
   - 运行本 skill 附带的 OpenCV helper 生成最终 alpha PNG：
     ```bash
     python3 <this-skill-dir>/scripts/remove-chroma-key-opencv.py \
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
   - `generatedFilePath`，使用 `tmp/imagegen/...` 项目内相对路径
   - `prompt`，使用实际用于生成的 prompt
   - `model` 可写 `codex-image_gen`
   - 有目标 slot 时传同一个 `target`
   - 有页面装饰目标时传 `decorationTarget`，让登记工具把生成素材作为装饰贴到目标页或机关锚点；不要手改 `project.json`
7. 确认登记工具返回了新 asset id 后，才能回复用户“已经进入素材库”或“已经贴到页面”。
8. 如绑定到页面，先调用 `renderPagesForReview` 检查默认态图片加载、遮挡和明显异常；如果目标是 `open-window`、`pull-tab` 或 `pocket`，再用 `interactionState: "activated"` 渲染交互后的稳定态，确认生成素材真的露出。
   - 若出现 `requiresManualElectronCheck`、`interactionState.unsupported`、`fallback`、`通用画布预览` 或主内容默认态隐藏，不能说“已贴好可见”；必须真实 Electron 补查，或明确告诉用户页面放置还未完成验收。

## 项目生成素材工作流

1. 如果用户请求或应用消息已经给出最终 `image_gen` prompt 和 metadata plan，跳过 `prepareProjectAssetGeneration`，直接使用该 prompt 生成图片。
2. 只有在没有最终 prompt/metadata plan、需要工具帮忙推断输出能力和素材信息时，才调用 `nepal_app_tools.prepareProjectAssetGeneration`。
3. 直接调用内置 `image_gen` 工具生成图片；不要在 Electron、Node 或项目代码里调用 OpenAI Images API。
4. 对贴纸、邮票、邮戳、冰箱贴、纸偶、头像角色等独立小物，如果最终要作为 alpha PNG 或可自由贴到页面上的装饰，prompt 必须要求主体放在 perfectly flat solid `#00ff00` chroma-key background 上：
   - 背景必须纯 `#00ff00`，无阴影、无渐变、无纹理、无纸张纤维、无地面和无光照变化。
   - 主体、白色贴纸边、邮票齿孔和内部装饰都不能使用接近 `#00ff00` 的绿色。
   - 主体之间要留出足够 padding；不要让外轮廓碰到 cell 边缘。
   - 不要让 `image_gen` 直接生成透明背景；最终透明通道由 OpenCV 去背得到。
5. 如果用户要“多个 / N 个 / 一组 / 切分成一个个单元”：
   - 可以先让 `image_gen` 生成规则 sheet 作为中间图，但不能把整张 sheet 当最终素材登记。
   - 规则 sheet 必须是固定网格，例如 3 columns x 2 rows；整张图和每个 cell 都保持同一个 `#00ff00` chroma-key 背景。
   - 优先使用本 skill 的 OpenCV sheet helper 同时完成网格裁切和去背，不要用 Pillow/Canvas 先垫不透明浅色底：
     ```bash
     python3 <this-skill-dir>/scripts/split-chroma-key-sheet-opencv.py \
       --input tmp/imagegen/<sheet>.png \
       --out-dir tmp/imagegen \
       --prefix <short-name> \
       --cols 3 \
       --rows 2 \
       --auto-key border \
       --despill \
       --crop-alpha \
       --force
     ```
   - 如果不是规则网格，先用 OpenCV 连通区域或轮廓找单元，再对每个单元运行 `remove-chroma-key-opencv.py`；不要登记还带底色的裁切图。
   - 检查实际切出的数量、每张主体完整性、边缘、留白、四角透明和 alpha 像素；数量不对或 alpha 不对时继续修正，不能声称完成。
   - 调用 `registerGeneratedProjectAssets` 一次性登记所有单元，拿到 N 个 asset id 后，才能说生成了 N 个可单独使用的素材；不要手动循环登记 N 次。
6. 将最终图片保存到当前项目 `tmp/imagegen/<short-name>.<png|jpg|webp>`；批量单元则保存每个单元自己的文件。对最终 alpha PNG，文件必须真正带 alpha，四角透明，不能只是 PNG 格式的实心浅色方块。
7. 单图调用 `nepal_app_tools.registerGeneratedProjectAsset`，批量单元调用 `nepal_app_tools.registerGeneratedProjectAssets`：
   - `generatedFilePath` 使用项目内 `tmp/imagegen/...` 相对路径
   - 批量时使用 `generatedFilePaths`，传入所有单元文件路径
   - 传入实际用于 image_gen 的 `prompt`
   - 传入同一组 `sourceAssetIds`、`outputCapability` 和 metadata 字段
   - `model` 可写 `codex-image_gen`
8. 确认登记工具返回了新 asset id；批量时确认返回数量与用户要求一致后，才能回复用户“已经进入当前项目素材库”。
9. 登记后的素材是 `origin: "ai"` 的项目视觉资产，可用于装饰、页面背景或后续编排；它不是私人记忆事实来源。
10. 如果用户的原始请求包含“放到页面中”“贴到某页”“作为机关小惊喜”等页面用途，登记完成只算半步。必须继续绑定到目标页，或切换到 `nepal-memory-arrangement` / `nepal-memory-page-editor` 制定并执行素材放置计划。没有页面绑定前，不要把“可用于后续页面”说成“已经放进页面”。

## Recipe 意图

- `portrait-paper-doll`：人物照变成透明纸偶角色。
- `portrait-paper-cut`：人物照变成边缘清楚的剪纸角色。
- `portrait-cute-character`：人物照动画化为可爱角色。
- `photo-window-scene`：照片变成通用风格化场景或背景；可被不同页面裁切、遮罩或揭示，不生成窗框、窗扇、铰链、按钮、口袋、抽拉片等页面硬件。
- `photo-vintage-card`：照片变成复古小卡片。
- `object-stamp-card`：物件或照片变成纪念邮票卡。
- `ticket-scrapbook-card`：票根或纸质纪念物变成收藏卡。
- `birthday-portrait-sticker`：头像变成手作生日贴纸，适合作为页面装饰。
- `birthday-portrait-stamp`：头像变成虚构生日纪念邮票，不能像真实邮资。
- `birthday-postmark`：头像或生日元素变成虚构纪念邮戳，不写真实地点、日期或官方标识。
- `birthday-fridge-magnet`：头像变成手绘生日冰箱贴/小相框，适合作为生日场景主角装饰。

## 回复用户

用人话说明：我把哪张素材变成了什么道具、放进了哪个机关位置、哪里还建议实际翻看确认。不要暴露 tool 名、slot 名或 `project.json` 字段，除非用户明确要调试细节。
