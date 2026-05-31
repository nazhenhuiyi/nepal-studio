# 图片生成架构记录

日期：2026-05-31

## 背景

Nepal Studio 现在有两类图片生成需求：

- 项目内“素材变道具”：把用户原始素材变成纸偶、剪纸角色、风格化场景、小卡片等可用于页面和机关的派生素材。
- 全局素材库生成：根据用户描述或参考图生成可复用的背景、贴纸、纹理、机关零件等素材库图片。

前者已经明确改成由 Codex 运行时的内置 `image_gen` 能力完成图片生成，项目代码只负责准备 recipe、登记最终 PNG 和可选绑定机关 slot。

后者也已经切到同一条原则：素材库图片生成依赖 Codex SDK 运行时提供内置 `image_gen` 能力；Electron main 只负责指定每轮唯一的 `tmp/imagegen/` 输出路径、校验文件确实写入且格式可识别，然后登记进全局素材库。

## 当前状态

全局素材库现在的调用关系是：

```text
runLibraryTurn
-> Codex planner 产出素材 metadata 和 image prompt
-> generateLibraryImageWithCodex
-> Codex 运行时 image_gen 保存 tmp/imagegen/<...>.png
-> main 读取 tmp/imagegen 输出
-> saveGeneratedLibraryAsset 写 library/assets/generated 和 library.json
```

实现分布：

- `src/main/library/nepal-library.ts`：素材库公开入口和 turn 编排。
- `src/main/library/library-codex-planner.ts`：默认规划器，负责 Codex read-only planning turn。
- `src/main/library/library-codex-image-generation.ts`：默认图片生成器，负责调用 Codex `image_gen`，给每张图分配本轮唯一输出路径，并校验 `tmp/imagegen/` 输出。
- `src/main/library/library-store.ts`：`library.json`、生成素材文件、URL 注入、路径校验和 linked project 关系。
- `src/main/library/library-project-link.ts`：把全局素材复制为项目 decoration asset。
- `src/main/library/library-reference-images.ts`：素材库参考图路径和类型校验。
- `src/shared/prompts/library-asset-generation.ts`：素材规划 prompt 和图片生成执行 prompt。

测试仍然保留 `imageGenerator` 注入点，用 fake generator 覆盖确定性登记路径；同时 `test/library-codex-image-generation.test.ts` 通过 fake Codex runner 覆盖默认生成器的 thread options、local image seam，并覆盖路径、缺文件、格式和参考图边界。生产默认路径不再直接调用 OpenAI Images API。

## 决策

项目代码不应该继续自己实现图片生成 API client。

当前目标是：

```text
Codex 运行时 image_gen 负责真正生成图片
Nepal Studio app tools 负责确定性读写、登记、复制和引用
本地脚本负责透明抠图、尺寸整理、压缩和验收
```

这意味着素材变体和全局素材库都走同一种边界：

- Electron / Node 主进程不直接调用 OpenAI Images API。
- 图片生成依赖 Codex SDK 运行时提供内置 `image_gen` 能力；项目仓库不再单独维护图片 API client、模型名和尺寸配置。
- 图片模型、尺寸、最终 alpha PNG 等要求写入 prompt 或 skill 工作流，由 Codex 的 `image_gen` 工具承接。
- 生成出来的图片必须复制到项目或素材库自己的目录里，再由 app tool 登记，不直接引用 Codex 默认输出目录。
- 参考图会作为 Codex 本轮 `local_image` 输入，由 prompt 要求 agent 用作风格、材质、配色和形状参考；这不是旧 `/images/edits` 那种低层像素编辑 API 语义。

## 后续整理计划

### 1. 保留并收窄确定性写入能力

全局素材库后续可以继续演进成类似项目素材变体的两段式工具：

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

- 接收已经由 Codex 运行时 `image_gen` 生成并保存到素材库临时目录里的最终 PNG/JPEG/WebP。
- 校验登记路径属于本轮约定输出，避免同名旧 tmp 图片被误登记。
- 复制到 `library/assets/generated/...`。
- 写入 `library.json`。
- 写入对话消息和进度结果。

### 2. 继续收敛 `nepal-library.ts`

`runLibraryTurn` 已经不再默认持有 OpenAI HTTP client，且主要边界已经从 `nepal-library.ts` 拆出：

- `library-store.ts`：`library.json` 读写、url 注入、path 校验。
- `library-project-link.ts`：全局素材加入项目和 unlink。
- `library-codex-planner.ts`：Codex 规划 turn。
- `library-codex-image-generation.ts`：Codex `image_gen` 执行。

下一步如果继续收敛，可以把素材库 conversation/message 的读写再拆成 `library-conversation.ts`，让 `nepal-library.ts` 更接近纯公开 API 编排。

### 3. 已删除 OpenAI Images API 代码

已从素材库生产路径删除：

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
- 素材变体 prompt 由 `nepal-memory-asset-variants` skill 维护，描述的是通用视觉变体，不是“生成某个机关的零件”。例如 `photo-window-scene` 应生成可被不同页面裁切、遮罩、摆放或揭示的完整场景，不生成窗框、窗扇、铰链、口袋、抽拉片或按钮。
- 绑定到 `open-window`、`pull-tab` 或 `pocket` 后，优先用 `renderPagesForReview({ interactionState: "activated" })` 生成交互后稳定态截图，让 agent 看到素材实际露出后的页面，而不是依赖 Computer Use 人工点击作为常规证据。
- 素材变体流程只负责生成、登记和可选绑定 asset。生成后若发现页面文案或结构需要调整，应切到页面编辑/整本编排工具，不直接手改 `project.json`。

全局素材库迁移时可以复用这个思想，但不要复用项目 asset 的字段和 slot 绑定逻辑。素材库生成的是全局可复用素材；项目素材变体生成的是某个记忆书项目里由原始素材派生的视觉道具。

## 注意事项

- 生成图不能作为事实来源。记忆书事实仍然引用原始素材、用户原话和元数据。
- 最终 alpha PNG 不依赖图片模型直接透明输出，统一先生成 flat `#00ff00` chroma-key 源图，再用本项目或对应 skill 内的 OpenCV helper 做确定性后处理。
- 不要把内部研发 skill 放进 `skills/`，避免污染用户项目 runtime；产品运行时 agent 需要看到的 skill 才放入 `skills/`。
- 改这条链路时要同时覆盖两层测试：素材库登记流程的 fake generator 测试，以及默认 Codex 生成边界的 seam-level 测试。
