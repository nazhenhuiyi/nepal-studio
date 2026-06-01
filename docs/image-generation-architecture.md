# 图片生成架构记录

日期：2026-06-01

## 当前边界

Nepal Studio 当前只在“项目内素材”链路暴露 AI 图片生成能力。全局素材库暂时不接入 AI 生成，只提供已有素材的浏览、筛选、预览，以及加入当前记忆书。

项目内图片生成包括两类：

- 素材变体：把用户原始素材变成机关友好的纸偶、剪纸角色、风格化场景、小卡片等派生素材。
- 自由项目视觉素材：按用户描述或参考图生成贴纸、背景纸、邮票、冰箱贴等当前项目可用素材。

图片本身由 Codex 运行时的内置 `image_gen` 能力生成。应用代码不直接调用 OpenAI Images API，不维护图片模型名、尺寸配置或图片 API client。

## 项目生成链路

项目素材生成遵守同一条确定性登记边界：

```text
renderer 发起项目素材生成请求
-> Codex 使用 nepal-memory-asset-variants skill 组织 image_gen prompt
-> image_gen 输出保存到当前项目 tmp/imagegen/
-> app tools 校验路径、格式和透明背景要求
-> registerGeneratedAssetVariant / registerGeneratedProjectAsset(s)
-> 复制到 assets/generated/ 并写入 project.json
```

关键约束：

- 输入文件必须先位于当前项目 `tmp/imagegen/`。
- 素材变体登记只接受最终 PNG。
- 自由项目素材登记接受 PNG、JPG、WebP。
- 需要透明背景时，PNG 必须有可用 alpha。
- 登记后才可以说素材已经进入当前项目素材库。

## 全局素材库

全局素材库现在是静态/预置素材的管理入口，不再运行 Codex turn，也不再保存素材库对话或参考图。

现有职责：

- `src/renderer/components/library/AssetLibraryPage.tsx`：浏览、搜索、筛选、预览全局素材。
- `src/main/library/nepal-library.ts`：公开素材库 IPC 背后的编排入口。
- `src/main/library/library-store.ts`：读取 `library.json`、注入本地预览 URL、校验素材路径。
- `src/main/library/library-project-link.ts`：把全局素材复制成当前项目的 decoration asset，或解除 linked project。

保留的数据：

```text
~/.nepal-studio/library/
  library.json
  assets/generated/
```

已移除的全局素材库生成链路：

- `runLibraryTurn`
- `saveLibraryImageAttachments`
- `library-codex-planner.ts`
- `library-codex-image-generation.ts`
- `library-reference-images.ts`
- `shared/prompts/library-asset-generation.*`
- `library:turn:*`、`library:conversation:*`、`library:image-attachments:*` IPC channels

如果以后重新引入全局素材库生成，应优先采用和项目素材一致的两段式 app tools：先准备 recipe，再登记已生成文件；不要恢复让 UI 直接驱动素材库 Codex 对话的旧路径。
