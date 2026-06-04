---
name: nepal-memory-asset-variants
description: 在 Nepal Studio 记忆书项目中，把用户原始素材或用户描述通过 Codex 内置 image_gen 工具变成可用于页面和机关的派生视觉素材时使用，例如纸偶、剪纸角色、风格化场景、小卡片、彩色胶片内芯头像图、笨拙搞笑涂鸦图、邮票卡、四格漫画、漫画样张、生日贴纸和装饰素材。负责大胆生成视觉想象、标记来源、调用图片生成工具、登记派生 asset，并可绑定到指定页面 slot。
---

# Nepal Memory Asset Variants

这个 skill 处理两类项目内视觉生成：

- “素材变道具”：用户原始素材已经在项目里，当前任务要把它生成一个更适合页面使用的视觉变体。
- “项目生成素材”：用户在素材页用描述或参考图生成装饰图、贴纸、邮票、冰箱贴、四格漫画、彩色胶片内芯头像图、笨拙搞笑涂鸦图、小卡片或窗后/星空内容画面等视觉资产，结果直接进入当前项目素材。

## 生成判断边界

- 本 skill 只决定生成意图、来源标记、`image_gen` prompt 和是否需要页面放置；保存、登记、绑定和预览按 `nepal-memory-production-tools` 的生成素材流程执行。
- 图片生成直接使用 Codex 内置 `image_gen` 工具，且当前只传 `prompt`；源图、尺寸、背景、风格和禁止项都写进 prompt。
- 正式文字默认不要生成进图片里；cover/coverImage 是例外：可以生成装饰性的短标题、祝福、标语、人名、日期、年龄或手写字，像真实礼物封面上的马克笔字、贴纸字或标题字，但不要生成 logo、水印、二维码、官方标识或长段正文。
- 需要写最终图片 prompt 时统一读取 `references/generation-guide.md`。不要为“有源图”和“无源图”维护两套 prompt 系统，也不要维护 recipe/intent 预设表。
- 生图风格不靠临场发挥：需要写最终 prompt 时先读取 `references/style-index.md`，再按路由读取 1 个主风格文件；需要混合风格时最多再读 1 个辅助风格文件。
- 需要判断产物形态、来源保留强度、透明/矩形约束和 prompt 拼装顺序时读取 `references/generation-guide.md`；需要补场合元素时读取 `references/occasion-motifs.md`。
- 贴纸、邮票、邮戳和冰箱贴优先生成边缘清楚、留白充足、适合后续抠图的视觉素材；不要期待 `image_gen` 直接生成可靠透明底。
- 具体风格的触发词、默认 `outputCapability` 搭配、构图和禁止项只维护在 `references/style-index.md` 与对应 `style-*.md`；不要在这里为单个风格重复写规则。

## 风格选择规则

- 每次生成只选一个主风格；不要把 anime、clay、watercolor、risograph 等强风格堆在同一张图里。
- 产物形态优先于审美偏好：透明小物先保证轮廓和去背，矩形内容场景先保证可裁切和可遮罩，票据邮票先保证虚构装饰而非真实凭证。
- 用户明确指定风格时优先尊重，但仍套用本 skill 的文字、事实和透明输出底线。
- 用户明确指定具体风格、参考店铺风格或某类实体小物时，不要泛化成普通插画；先让 `style-index.md` 路由到对应 style card，再按该文件写 prompt。
- 如果生成结果像通用图库、广告素材、写真重绘、官方凭证或表情包，而不是 Nepal Studio 的手作记忆书道具，应该重写 prompt 再生成。

## 统一生成工作流

有项目源图、有外部参考图、或只有用户描述，本质都是同一条 prompt 流程。差别只在输入模式：

- `source-backed`：有项目源图。源图已作为本轮图片附件提供；按用户目标、`outputCapability` 和 skill reference 判断产物形态。
- `reference-guided`：有参考图但不作为项目事实，只用于风格、配色、材质、形状或头像方向。
- `description-only`：没有图片，只根据用户描述、场合和产物形态生成。

如果要生成人物贴纸、人物邮票、生日封面、窗后/星空内容画面或任何从真人照片派生的礼物书道具，先读取 `references/image-generation-style-reference.md`。它决定“礼物感封面”和“可爱角色化”的默认审美边界：封面不默认用大人脸，人物不默认做高还原写真。

1. 确定输入模式、用户目标、`outputCapability`、是否需要透明背景、是否需要生成多个单元。
2. 读取 `references/generation-guide.md`、`references/style-index.md` 和必要的 style 文件；如需场合元素，读取 `references/occasion-motifs.md`。
3. 按 `references/generation-guide.md` 组织最终 `image_gen` prompt：输入角色、产物形态、主风格、来源保留强度、构图、透明/矩形约束、文字边界和禁止项。
4. 直接调用内置 `image_gen` 工具生成/编辑图片：
   - 只传 `prompt`
   - 有源图或参考图时，prompt 必须明确说明本轮附加图片的角色
   - prompt 必须包含产物要求、选中 style 的视觉语言、输出能力和文字边界；cover/coverImage 可放装饰性短文字，其他产物仍默认禁止生成正式文字
5. 选择最合适的一张输出，保存到当前项目 `tmp/imagegen/`，再交给登记流程。
6. 对贴纸、邮票、邮戳、冰箱贴、纸偶、头像角色等独立小物，如果最终要作为 alpha PNG 或可自由贴到页面上的装饰，prompt 必须要求主体放在 perfectly flat solid `#00ff00` chroma-key background 上：
   - 背景必须纯 `#00ff00`，无阴影、无渐变、无纹理、无纸张纤维、无地面和无光照变化。
   - 主体、白色贴纸边、邮票齿孔和内部装饰都不能使用接近 `#00ff00` 的绿色。
   - 需要多个小物时，主体之间要留出足够 padding；不要让外轮廓碰到 cell 边缘。
   - 不要让 `image_gen` 直接生成透明背景；最终透明通道由 OpenCV + PyMatting 后处理得到。
   - 运行本 skill 附带的 OpenCV helper；helper 依赖 `scripts/requirements-cutout.txt`，会自动识别前景单元、按外部背景和可选内部 key 洞生成 trimap、重估边界 alpha、修复半透明边缘 RGB、剥离低饱和脏描边，并输出 `prefix-01.png`、`prefix-02.png`：
     ```bash
     python3 <this-skill-dir>/scripts/cutout-chroma-key-opencv.py \
       --input tmp/imagegen/<chroma-key-source>.png \
       --out-dir tmp/imagegen \
       --prefix <short-name> \
       --force
     ```
   - 如果用户明确要求 1 个或 N 个，给命令增加 `--expected-count <N>`；登记前仍要确认实际输出数量和用户要求一致。
   - 内部空洞不是必需条件；如果画面里有纯 key 色内部洞，helper 会把它当背景处理；没有内部洞时，只处理外轮廓边界。
   - 如果检测数量不对、主体触边、alpha 检查失败，或 helper 因 `near_key_nontransparent`、`transparent_rgb_residue`、`edge_key_tint` 质量门失败，优先重生成主体更分散、背景更纯的图；不要登记还带底色或误拆的裁切图。
   - 验证最终 PNG 有 alpha 通道、四角透明、主体没有明显绿色边或灰紫脏描边。
   - 如果本 skill 的 OpenCV helper 不可用或去背失败，不要使用系统 imagegen skill 的脚本，也不要切到项目内 OpenAI API；向用户说明失败并停止登记。
7. 将最终 PNG 保存到当前项目 `tmp/imagegen/`，调用 `registerGeneratedAssets` 登记；`sourceAssetIds` 是项目内 reference image，不是页面放置目标。如果用户要求放到页面，使用登记返回的 assetId 继续走页面放置流程，不要为了改标题、改用途或贴到页面重复登记同一张 PNG。

## 回复用户

用人话说明：我把哪张素材变成了什么道具、是否已经放到页面、哪里还建议实际翻看确认。不要暴露内部字段，除非用户明确要调试细节。
