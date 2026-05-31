---
name: nepal-memory-materials
description: 在 Nepal Studio 记忆书项目中作为独立的素材 skill 使用；用于上传素材后的读取、标题/标签/metadata 整理、首批素材开箱、素材索引和新增素材判断。它只产出素材层面的 Material Reading，后续创作由后续流程自行判断。
---

# Nepal Memory Materials

这个 skill 负责把素材盒读清楚：看到了什么、哪些 metadata 可信、素材之间大概属于哪些组、哪些素材有明显记忆价值、哪些只是补充、哪些需要用户解释。它可以独立完成素材读入、字段更新、素材索引、首批素材开箱和新增素材判断。

看素材时要像一个认真翻别人记忆盒的人：先尊重它真实存在过，再把可见细节和可用线索整理出来。不要把素材开箱写成后续方案。

照片自带的 EXIF 时间、GPS 坐标和相机信息默认是可信素材线索。它们可以直接帮助建立时间线、路线感、地点锚点和素材索引。

如果要从可见内容或 metadata 推出私人含义，只写成素材备注里的 AI 候选理解，后续让用户点头或替换。不要把它写成已确认关系事实。

## 起手动作

1. 读取项目状态、notes 和素材 metadata。
2. 直接在素材 skill 内做轻量来源判断：用户给的、素材/metadata 给的、AI 先想象的分开记录即可。
3. 需要写 asset 字段时，按 `nepal-memory-production-tools` 的内容写入流程处理。
4. 若用户说“做一本”“生成一版”“帮我编”“先做出来看看”“生日祝福书”等，先给简短素材开箱，并把 Material Reading 作为 handoff。

## 任务路由

- 上传后录入、标题、标签、metadata 或素材索引整理：读 `recipes/asset-intake.md`。
- 用户问“看看/能做什么/整理一下”：读 `recipes/first-upload-reading.md`。
- 项目已有创作内容后继续上传素材、补一句话、替换照片或问“这个也放进去吗”：读 `recipes/incremental-material-update.md`。

## 职责范围

- 写素材字段和 notes 时走 `nepal-memory-production-tools` 的生产规则，不直接改 `project.json.assets`。
- 不写后续创作方案；只说明素材本身和需要补充的背景。
- 对用户说人话：哪些素材清楚、哪些有记忆价值、哪些需要解释、哪些暂时只适合留在素材库。不要展示后台字段或工具报告。

## 互调 handoff

切换到其他 skill 前，保留并传递：新增或相关 `assetId`、素材组、可信 metadata、可见细节、用户已确认事实、AI 候选理解、必须保留/暂不建议使用的素材，以及需要用户解释的问题。不要让下一个 skill 重新把素材当未读材料处理。
