# 透明抠图管线研究笔记

日期：2026-06-02

## 核心结论

Nepal Studio 的透明素材管线不能只把“抠图”理解成把背景像素 alpha 设为 `0`。

一张干净的贴纸、纸偶或邮票 cutout 至少需要同时解决三件事：

```text
1. Matte：哪些像素属于主体，透明度是多少。
2. Foreground color：半透明边缘应该是什么颜色，不能继续带背景色。
3. QA：放到白底、浅灰底、深色底和 Electron 实际页面里是否干净。
```

这次绿边问题正好卡在第 2 点：alpha 已经可用，四角也透明，但白色贴纸边的高 alpha 抗锯齿像素仍混入绿色，所以合成到浅色背景时露出一圈青绿边。

## 为什么抠图天然麻烦

Alpha matting 的基本模型是：

```text
I = alpha * F + (1 - alpha) * B
```

`I` 是图里看到的颜色，`F` 是真正前景颜色，`B` 是背景颜色，`alpha` 是透明度。问题是实际图片里通常只有 `I`，要同时反推出 `F`、`B` 和 `alpha`，本来就是欠定问题。

Chroma-key 通过固定背景色简化了 `B`，但它没有自动解决 `F`。边缘像素经常是前景和背景混合后的颜色：白色贴纸边贴着绿幕时，模型或抗锯齿会生成“近白但偏绿”的像素。把这些像素的 alpha 留下来以后，绿边就会被一起带到最终 PNG。

所以 Nepal Studio 里更准确的命名应该是：

```text
chroma-key removal + matte refinement + foreground decontamination + visual QA
```

而不是单纯 `remove background`。

## 当前脚本暴露出的具体问题

当前 `chroma_key_common.py` 的主流程大致是：

```text
sample key color
-> 用颜色距离得到 soft alpha
-> 只处理外部连通背景
-> 可选 erode / feather
-> despill
-> crop alpha
```

这条路线适合简单小物，但这次生日头像贴纸暴露了几个缺口：

- `despill` 只处理 `0 < alpha < 252`，但问题像素里不少是 `alpha = 252` 的近不透明边缘。
- `green_residue_pixels` 偏向抓接近 key color 的残留；混入白边后的像素已经不是纯绿，所以检查不到。
- 透明登记校验只看 alpha 和四角透明，不看边缘 RGB，也不看白底合成结果。
- Prompt 要求纯 `#00ff00`，但真实 sheet 的边框采样中位色是 `RGB(1, 247, 4)`，模型不能被当作逐像素工具。

对当前 8 张实际贴纸做实验后，最小修复很明显：

```text
把 despill 边缘范围扩到 0 < alpha < 255，
并在边缘把 green channel 压到非 key channel 上限，
这批图的白底偏绿边缘统计可以从每张约 291-335 个降到 0。
```

这个实验说明当前问题可以先低成本止血，但它不等于长期完整方案。

## 推荐分层管线

### 0. Prompt 只负责降低风险

Prompt 仍然要写清楚：

- 背景是 flat solid `#00ff00`。
- 背景没有阴影、渐变、纹理、地面和光照变化。
- 主体不碰边，多个主体之间有足够 gutter。
- 主体内部不要使用 key color 或相近绿色。
- 头发、毛发、烟雾、玻璃这类复杂半透明边缘要尽量简化。

但 prompt 不能作为质量保证。实际生成图仍可能出现背景不完全纯、白边混色、主体触边、局部阴影或小碎点。

### 1. Source intake：先判断源图是否适合抠

在真正抠图前，脚本应该先输出或检查：

- sampled key color：例如 `#01f704`。
- border flatness：边框像素是否接近同一背景色。
- subject touching edge：主体是否贴到 canvas 或 sheet 单元边。
- expected unit count：sheet 是否正好检测到用户要的数量。
- gutter safety：不同主体之间是否足够远，避免自动分片合并。

如果边框色差太大、主体触边或检测数量不对，优先重生成，不要硬抠。

### 2. Matte：先得到可靠外部背景 mask

对 green screen sheet，推荐继续使用外部连通背景，而不是全局删除所有绿色：

```text
sample key color from border
-> color distance 得到 candidate background
-> connected components 只保留和边框连通的背景
-> foreground = not external background
```

这样可以避免误删主体内部本来就是绿色的细节。后续再用 morphology 做：

- `open` 去小噪点。
- `close` 补断裂边。
- hole fill 填主体内部被误当背景的小洞。
- 轻微 feather 只做边缘平滑，不要把整个 mask 变糊。

OpenCV 的 erosion / dilation / morphologyEx 正适合这类二值 mask 形态处理。

### 3. Foreground color：必须做 despill / defringe

这是最关键的补课点。alpha 干净但 RGB 脏，仍然会在合成时脏。

建议脚本把去色分成两层：

```text
A. key spill suppression
   对 0 < alpha < 255 的可见边缘，如果 key channel 明显高于其他 channel，
   把 key channel 压到非 key channel 上限或局部前景估计值。

B. transparent RGB bleed
   对 alpha = 0 或低 alpha 的透明区域，不要保留绿色 RGB。
   用附近前景颜色向外扩展，或至少写成中性透明 RGB。
```

第二点容易被忽略。虽然理论上 alpha=0 的 RGB 不参与合成，但图像缩放、浏览器采样、纹理过滤和导出预览都可能把透明区域的 RGB 采进边缘。透明区域周围如果仍是绿色 RGB，缩小后仍可能发绿。

### 4. 类型专用重建：贴纸白边不要交给模型

头像贴纸、纸偶、邮票这类有明确外轮廓的素材，不应该长期依赖模型同时生成：

```text
主体 + 白色贴纸边 + 绿幕边缘
```

更稳的生产方案是：

```text
image_gen 生成主体，不生成最终白边
-> chroma-key 得到主体 alpha
-> 用主体 silhouette 程序膨胀 8-16px
-> 生成干净白色/纸色 sticker border
-> 加轻微纸色描边或阴影
-> 把主体合成上去
```

这样白边颜色由程序决定，不继承绿幕抗锯齿。对邮票、便签、票根也是同理：只要外轮廓有产品规范，就应该用 mask 或模板重建，而不是相信 AI 每张都画对。

### 5. QA：既要数字，也要图

透明素材的 QA 至少分两种：

```text
机器指标：
- alpha channel exists
- transparent pixels > 0
- corner alpha <= 8
- expected count
- touched_edge=false
- edge spill score
- transparent RGB residue score

视觉预览：
- checkerboard
- white
- light gray
- warm paper
- dark
- 2x/4x edge crop
```

边缘残色建议统计：

```text
edge = alpha > 24 and alpha < 255
green_bias = green > max(red, blue) + 8
white_composite_bias = composite_on_white.green > max(red, blue) + 2
```

如果是 green screen，这些计数超过阈值就 warning；如果超过更高阈值就 fail，不登记。

## Nepal Studio 分阶段改造建议

### P0：低成本止血

- 把去绿边做成默认内部能力，并把处理范围扩展到所有 alpha 透明边界，包括内部 key 洞边缘。
- 用 OpenCV 生成 mask/trimap；用 PyMatting alpha matting 重估外轮廓和内部 key 洞边界 alpha，再用 foreground estimation 修复半透明边缘 RGB。
- 对 alpha 边界逐层剥离低饱和、中亮度的灰紫/灰绿硬 halo；这类脏边不一定是 key 色，不能只靠绿色通道指标发现。
- 对 `alpha <= 8` 的透明像素清空 RGB，避免缩放采样带回 key 色。
- 在 `cutout-chroma-key-opencv.py` 输出 `near_key_nontransparent`、`transparent_rgb_residue`、`edge_key_tint`，超过阈值直接失败。

### P1：让质量门真正可见

- 增加内部 QA preview 能力，输出白底、浅灰、纸色、深色四宫格预览。
- 后续在自动登记前接入 Python helper 的质量结果；当前登记层仍只做 alpha 格式门。
- 在运行时 agent skill 里把“透明检查”改成“alpha 检查 + 边缘 QA”，不再只说四角透明。
- 登记工具如果后续要更严格，可以在 Node 侧补一个轻量 PNG edge spill 检查；否则至少要求 Python helper 的 QA 结果进入登记流程。

### P2：贴纸白边程序化

- 给 `transparent-cutout` / `portrait-character` 增加一个默认贴纸后处理模式，例如内部生成统一宽度和颜色的白边。
- Prompt 里逐步改成“不要求模型生成最终白边”，或只要求主体轮廓清晰。
- 程序根据 alpha silhouette 生成统一白边、细描边和轻微阴影。
- 这样同一组头像贴纸的白边宽度、颜色和边缘质量会稳定很多。

### P3：更复杂主体再考虑 matting 模型

如果未来真的要处理真人照片、宠物毛发、半透明纱、玻璃、烟雾等，就不是当前 green screen + OpenCV 能稳定解决的范围。那时可以考虑：

- trimap-based alpha matting。
- GrabCut 作为人工/半自动前景分割辅助。
- deep matting / foreground color prediction 模型。

但对 Nepal Studio 当前的 AI 生成贴纸、小物、邮票，最优先的仍是“受控生成 + deterministic postprocess + QA”。不要为了贴纸白边问题过早引入重型 matting 模型。

## 实现顺序建议

建议下一轮代码改动按这个顺序：

1. 修改 `chroma_key_common.py`，把 OpenCV mask 升级为 trimap，并让 PyMatting 同时参与 alpha 和 foreground RGB 修复。
2. 增加内部 key 洞识别，但让它是可选能力；没有内部洞时只处理外轮廓。
3. 增加 `edge_spill_pixels()`、`transparent_rgb_residue_pixels()` 和低饱和外沿 halo 测试。
4. 让 chroma-key helper 打印质量 stats，并在超过阈值时写出前失败。
5. 增加内部 QA preview 输出能力。
6. 再做 `--sticker-border` 程序白边重建。

这个顺序能先解决用户已经看到的问题，同时把长期管线往更专业的方向推进。

## 参考资料

- Levin, Lischinski, Weiss, “A Closed Form Solution to Natural Image Matting”：说明 alpha matting 的欠定本质，以及 trimap / mixed pixels 为什么难。
- W3C Compositing and Blending Level 1：说明 source-over alpha compositing 里 RGB 会按 alpha 参与合成，解释为什么边缘 RGB 脏会显色。
- ImageMagick Alpha Compositing docs：明确边界像素可以处于半透明状态，用于抗锯齿。
- OpenCV Morphological Transformations docs：erosion、dilation、open、close 适合处理二值 mask 形态。
- OpenCV GrabCut docs：可作为复杂前景分割的半自动参考，但它输出偏 segmentation，不能替代透明边缘颜色恢复。
- Color-aware Deep Temporal Backdrop Duplex Matting System：指出生产级 matting 除了 alpha，还需要 foreground color estimation 和 spill compensation。
- F, B, Alpha Matting：强调只预测 alpha 后仍需要恢复透明区域的 foreground / background colors。
