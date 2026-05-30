# 图片生成架构记录

日期：2026-05-29

## 背景

Nepal Studio 现在有两类图片生成需求：

- 项目内“素材变道具”：把用户原始素材变成纸偶、剪纸角色、风格化场景、小卡片等可用于页面和机关的派生素材。
- 全局素材库生成：根据用户描述或参考图生成可复用的背景、贴纸、纹理、机关零件等素材库图片。

前者已经明确改成由 Codex 直接使用内置 `image_gen` 工具完成图片生成，项目代码只负责准备 recipe、登记最终 PNG 和可选绑定机关 slot。

后者目前仍在 `src/main/library/nepal-library.ts` 里保留了直接调用 OpenAI Images API 的实现。

## 当前遗留函数

以下函数仍然存在，并且还被全局素材库生成链路使用：

- `generateImageWithOpenAI`
- `generateImageFromPromptWithOpenAI`
- `editImageWithOpenAI`
- `parseOpenAIError`

调用关系是：

```text
runLibraryTurn
-> imageGenerator option 或默认 generateImageWithOpenAI
-> generateImageFromPromptWithOpenAI / editImageWithOpenAI
-> OpenAI Images API
```

所以它们现在不能只做简单删除。直接删除会破坏全局素材库生成图片能力，以及相关测试里对 `imageGenerator` 的注入模型。

## 决策

项目代码不应该继续自己实现图片生成 API client。

长期目标是：

```text
Codex image_gen 负责真正生成图片
Nepal Studio app tools 负责确定性读写、登记、复制和引用
本地脚本负责透明抠图、尺寸整理、压缩和验收
```

这意味着素材变体和全局素材库最终都应该走同一种边界：

- Electron / Node 主进程不直接调用 OpenAI Images API。
- 不要求用户在 Nepal Studio runtime 里配置 `OPENAI_API_KEY` 才能生成图片。
- 图片模型、尺寸、最终 alpha PNG 等要求写入 prompt 或 skill 工作流，由 Codex 的 `image_gen` 工具承接。
- 生成出来的图片必须复制到项目或素材库自己的目录里，再由 app tool 登记，不直接引用 Codex 默认输出目录。

## 迁移计划

### 1. 保留确定性写入能力

全局素材库需要新增类似项目素材变体的两段式工具：

```text
prepareLibraryAssetRecipe / prepareLibraryAssetGeneration
registerGeneratedLibraryAsset
```

第一段只负责：

- 读取当前素材库上下文。
- 规划要生成的素材标题、分类、标签和 prompt。
- 返回参考图路径和输出约束。
- 不写图片文件，不调用图片模型。

第二段只负责：

- 接收已经由 Codex `image_gen` 生成并保存到素材库临时目录里的最终 PNG/JPEG/WebP。
- 复制到 `library/assets/generated/...`。
- 写入 `library.json`。
- 写入对话消息和进度结果。

### 2. 把图片生成动作移出 `nepal-library.ts`

`runLibraryTurn` 不应该默认持有 `generateImageWithOpenAI`。

目标形态是：

```text
runLibraryTurn
-> Codex planner 产出 generation plan
-> app 返回计划或创建一个 Codex 生成任务
-> Codex 使用 image_gen
-> registerGeneratedLibraryAsset 登记结果
```

测试可以继续保留注入式 fake generator，但默认生产路径不再是 OpenAI HTTP client。

### 3. 删除 OpenAI Images API 代码

全局素材库迁移完成后，删除：

- `generateImageWithOpenAI`
- `generateImageFromPromptWithOpenAI`
- `editImageWithOpenAI`
- `parseOpenAIError`
- 图片生成专用的 `DEFAULT_IMAGE_MODEL`
- 图片生成专用的 `DEFAULT_IMAGE_SIZE`
- `NEPAL_STUDIO_IMAGE_MODEL` / `NEPAL_STUDIO_IMAGE_SIZE` 在图片生成链路里的使用
- `OPENAI_API_KEY` / `CODEX_API_KEY` 作为素材库图片生成前置条件的逻辑

如果仍有文本规划或 Codex runner 需要模型配置，应保留在 Codex runner 层，不和图片 API client 混在一起。

## 和素材变体的关系

项目素材变体已经采用新的边界：

```text
prepareAssetVariantRecipe
-> Codex image_gen
-> 最终 alpha PNG 固定走 OpenCV chroma-key 抠图
-> registerGeneratedAssetVariant
```

当前约束：

- `image_gen` 输出先进入项目 `tmp/imagegen/`；`registerGeneratedAssetVariant` 再复制到规范的 `assets/generated/<sourceAssetId>/...`。不要把临时图直接放到 `assets/generated/` 根目录。
- recipe prompt 描述的是通用视觉变体，不是“生成某个机关的零件”。例如 `photo-window-scene` 应生成可被不同页面裁切、遮罩、摆放或揭示的完整场景，不生成窗框、窗扇、铰链、口袋、抽拉片或按钮。
- 绑定到 `open-window`、`pull-tab` 或 `pocket` 后，优先用 `renderPagesForReview({ interactionState: "activated" })` 生成交互后稳定态截图，让 agent 看到素材实际露出后的页面，而不是依赖 Computer Use 人工点击作为常规证据。
- 素材变体流程只负责生成、登记和可选绑定 asset。生成后若发现页面文案或结构需要调整，应切到页面编辑/整本编排工具，不直接手改 `project.json`。

全局素材库迁移时可以复用这个思想，但不要复用项目 asset 的字段和 slot 绑定逻辑。素材库生成的是全局可复用素材；项目素材变体生成的是某个记忆书项目里由原始素材派生的视觉道具。

## 注意事项

- 生成图不能作为事实来源。记忆书事实仍然引用原始素材、用户原话和元数据。
- 最终 alpha PNG 不依赖图片模型直接透明输出，统一先生成 flat `#00ff00` chroma-key 源图，再用本项目或对应 skill 内的 OpenCV helper 做确定性后处理。
- 不要把内部研发 skill 放进 `skills/`，避免污染用户项目 runtime；产品运行时 agent 需要看到的 skill 才放入 `skills/`。
- 删除旧函数前必须覆盖全局素材库的端到端路径，包括参考图生成、无参考图生成、失败回滚和素材登记。
