# Chroma-key 抠图绿边问题记录

日期：2026-06-02

## 现象

用户截图里，透明抠图素材外侧仍可见一圈很细的浅绿色/青绿色边。问题集中出现在主体外轮廓和白色贴纸边的抗锯齿区域：文件已经有 alpha，四角也透明，但半透明边缘像素的 RGB 仍带有 chroma-key 背景色，合成到白色或浅灰背景上时会露出绿边。

这不是“整张图没有透明通道”的问题，而是“透明通道可用，但边缘颜色没有被充分去色”的问题。

## 当前判断

现有默认路线仍然成立：

```text
image_gen 生成 flat #00ff00 背景
-> OpenCV 去背生成 alpha PNG
-> 登记最终 PNG
```

但这次暴露出一个质量缺口：`assertPngHasUsableTransparency` 只检查 alpha 通道、透明像素和四角透明，无法发现半透明边缘带绿色残色。`green_residue_pixels` 也更偏向抓接近 key color 的不透明/较高 alpha 像素；如果绿边已经混进白边抗锯齿，或者不是严格接近 `#00ff00`，就可能漏掉。

## 2026-06-02 JSONL 复盘证据

关联运行记录：

```text
/Users/zilin/.codex/sessions/2026/06/02/rollout-2026-06-02T10-19-11-019e8620-b536-7a91-a272-9402a8cc8c9d.jsonl
```

这次用户请求是生成 `4 x 2` 的 Q 版头像表情包贴纸。Agent 读取了 `nepal-memory-asset-variants`，用 `image_gen` 生成一张绿幕 sheet，再执行：

```bash
python3 /Users/zilin/agent-projects/nepal-studio/skills/nepal-memory-asset-variants/scripts/cutout-chroma-key-opencv.py \
  --input tmp/imagegen/birthday-avatar-sticker-sheet-green.png \
  --out-dir tmp/imagegen \
  --prefix birthday-avatar-sticker \
  --expected-count 8 \
  --force
```

脚本输出的关键事实：

```text
Detected units: 8
Key color: #01f704
partial alpha pixels: 每张约 2507-2902
touched_edge=false
```

随后 Agent 只额外检查了每张图是否有 alpha、四角 alpha 是否为 `0`，并据此登记素材。最终回复里的“透明检查通过”是真的，但检查范围太窄：它没有检查白底/浅灰底合成效果，也没有统计半透明边缘的绿色偏色。

对这 8 张实际产物追加像素统计后，结论更明确：

```text
每张约有 251-335 个半透明边缘像素，在合成到白底后 green channel 仍明显高于 red/blue。
near-key pure green residue 基本为 0。
```

也就是说，问题不是残留了纯 `#00ff00` 背景块，而是生成图的白色贴纸边和绿幕发生了抗锯齿混色。`despill` 后仍有一些近白但偏青绿的边缘像素，例如：

```text
RGBA(169, 251, 188, 252)
RGBA(186, 250, 185, 252)
RGBA(183, 246, 171, 252)
```

这些像素 alpha 很高，接近不透明，所以在浅色背景上会形成一圈细绿边；但因为它们已经不是接近 key color 的纯绿，`green_residue_pixels` 这类 near-key 检查很容易漏掉。

这次生成 prompt 已经写了：

```text
Background must be a perfectly flat solid #00ff00 chroma-key background...
Do not use #00ff00 or similar greens anywhere inside the subject...
Use a clean white or warm paper-colored sticker border around every unit.
```

但实际 sheet 的边框采样中位色是 `RGB(1, 247, 4)`，不是完美 `#00ff00`；并且白边抗锯齿区域仍混入绿色。这说明 prompt 约束只能降低风险，不能替代后处理和 QA。

## 相关路径

- `docs/asset-generation-and-cutout.md`：当前素材生成与抠图经验，已记录固定 chroma-key + OpenCV 是默认 alpha 素材管线。
- `skills/nepal-memory-asset-variants/scripts/cutout-chroma-key-opencv.py`：统一 chroma-key cutout 脚本，自动识别一个或多个前景单元并去背。
- `skills/nepal-memory-asset-variants/scripts/chroma_key_common.py`：通用 `build_alpha`、`despill`、`green_residue_pixels` 等逻辑。
- `src/main/project/png-alpha.ts`：项目素材登记前的 alpha 可用性校验。
- `test/chroma-key-cutout-script.test.ts`：当前脚本回归测试，覆盖单图、多图、透明像素、四角透明和部分 near-key green 检查。

## 可能原因

- 图片模型在主体边缘做了抗锯齿，白色贴纸边与绿色背景发生颜色混合，导致边缘 RGB 本身偏绿。
- 图片模型没有真正输出完美纯色绿幕。该次 sheet 边框采样中位色是 `#01f704`，虽接近绿幕，但已经说明背景并非逐像素严格 `#00ff00`。
- 当前 alpha 由颜色距离生成，边缘透明度变软后，RGB 仍保留原图的绿色混合色；渲染时按 alpha 合成，绿边就显出来。
- 旧版 `--despill` 只在 alpha 边缘限制 key channel，但对接近白色的贴纸边、浅色边缘或已经变成低饱和青绿色的残色不一定够强。
- 当前验收更关注“有没有透明背景”，还没有专门检查“半透明边缘是否有色偏”。

## 建议修复方向

1. 先补一个可执行的边缘残色检查，而不是只靠肉眼或 alpha 校验。

   检查对象可以限定在 `0 < alpha < 255` 的半透明边缘像素，以及 alpha 边界外扩 1-2 px 的窄环。对这些像素统计：

   - `green > max(red, blue) + threshold` 的数量和比例。
   - hue 接近 key color 且 saturation 明显高于主体边缘预期的数量。
   - 在白底、浅灰底、粉色纸底、深色底上的合成预览。

2. 调整 `despill`，专门处理半透明边缘。

   对 `0 < alpha < 255` 的边缘像素，尤其是白边贴纸外圈，可以把 key channel 压到非 key channel 的上限，或进一步向局部前景颜色/中性白边靠拢。对于贴纸白边类素材，白色轮廓不应该继承 chroma-key 的色相。该次问题像素里有不少 alpha 接近 `252` 的近不透明边缘，所以不要只处理低 alpha 像素。

3. 对白边贴纸使用“轮廓重建”而不是只做背景删除。

   如果素材本身有明确白色 sticker border，可以先得到主体/白边 silhouette，再生成干净白色边，再把内部图案合成回去。这样最终边缘颜色由程序控制，不继承绿幕抗锯齿。

4. 在登记或工具输出阶段生成 QA 预览。

   最低限度应该生成一张 2x2 预览：

   ```text
   透明棋盘背景
   白色背景
   浅灰背景
   深色背景
   ```

   绿边问题通常在白色/浅灰背景上最明显，只看透明 PNG 或四角 alpha 不够。

5. 在最终回复或登记结果里区分“alpha 检查通过”和“视觉边缘 QA 通过”。

   这次 Agent 的最终回复说“透明检查通过”，这句话本身不假，但容易让人误以为视觉 cutout 已经完全干净。后续如果没有做白底合成或边缘色偏统计，不应该声称“边缘干净”。

## 验收补充

后续修复后，除了现有检查，还应该确认：

- 半透明边缘没有明显绿色/青绿色描边。
- 白色贴纸边在浅色背景上仍然干净，不发绿。
- 内部本来就是绿色的内容没有被误删或去色。
- alpha 边缘没有被过度收缩，头发丝、手指、细线等细节没有被吃掉。
- Electron 实际预览窗口里合成效果正常，尤其是素材叠到记忆书浅色纸张背景上时。

## 当前优先级

建议标为 P1 质量问题。它不会阻塞素材登记，也不是 schema 或项目数据损坏，但会直接影响最终记忆书视觉质感。尤其是贴纸、头像、纸偶、人物 cutout 这类用户会反复看到的素材，绿边会显得很脏，需要在下一轮素材生成/登记链路里修掉。
