# Generation Prompts

这份文件统一服务 `nepal-memory-asset-variants` 的所有图片 prompt。不要再把“素材变道具”和“项目生成素材”拆成两套 prompt；它们只是在输入角色上不同。

## 输入角色

- `source-backed`：本轮附加了项目源图。Prompt 必须明确“使用本轮附加的项目源图作为视觉来源”，并说明保留哪些视觉线索。
- `reference-guided`：本轮附加图片只是参考图。Prompt 只使用它们影响风格、配色、材质、形状或头像方向，不把参考图当成用户记忆事实。
- `description-only`：没有图片。Prompt 根据用户描述、场合元素、产物形态和 style card 生成。

根据用户请求、请求 metadata 和页面用途选择 `outputCapability`。生日贴纸、邮戳、纸偶、冰箱贴等只是用户意图文本，不需要单独的 recipe 或 intent id。

## 拼装规则

1. 说明输入角色：有项目源图、参考图，还是只有用户描述。
2. 说明产物形态：透明贴纸、纸偶、邮票、邮戳、冰箱贴、小卡片、矩形内容场景等。
3. 读取 `style-index.md` 选择 1 个主风格，再读取对应 `style-*.md`。
4. 需要场合氛围时读取 `occasion-motifs.md`，只选 2-4 个通用元素。
5. 用 `style-assembly.md` 拼最终 prompt，加入来源保留强度、构图、透明或矩形约束、文字禁止项。

## Source-backed 写法

```text
Use the attached project source image as visual source material for a Nepal Studio memory book derived asset. Preserve only the requested visual cues from the source image: <hair/object/color/material/mood>. Do not copy the original photo background, readable text, logos, location signs, or private factual details. Transform it into <outputCapability> in <selected style>.
```

可把 `{{sourceTitle}}` 和 `{{sourceDescription}}` 作为内部理解素材的线索，但最终 prompt 只使用视觉描述；跳过文件路径、EXIF、GPS、拍摄时间、坐标等技术元数据。

## Description-only 写法

```text
Create a new Nepal Studio memory book derived asset from the user's description: <userRequest>. It should be <outputCapability> in <selected style>, with <occasion motifs if useful>. Leave formal text, names, dates, captions, logos, and labels out of the image; Nepal Studio will add editable text layers later.
```

## 输出约束

- `background-scene` 是完整矩形内容画面，不加绿幕；不要生成窗框、铰链、按钮、口袋、抽拉片、UI 或其他页面机制硬件。
- `comic-panel` 是完整矩形黑白四格漫画或漫画拍贴，不加绿幕；默认 2x2 四宫格，背景只做符号化线描，保持 4 个清楚分隔的格子，不要生成可读标题、名字、日期、店招或 logo。
- `photo-card` 是完整矩形小卡，不加绿幕；如果是彩色胶片内芯头像图，只生成 slide mount 开窗中间那张彩色手绘头像画，不要生成外层白色胶片框、手指、桌面、可读品牌、编号、姓名、日期或 logo。
- `photo-card` 也可承载笨拙搞笑涂鸦照片改画：保留来源照片的主体和大构图，但用潦草蜡笔/马克笔、歪透视、滑稽表情和涂色出界改写，不要修成写实或精致插画。
- `transparent-cutout`、`portrait-character`、`paper-doll`、`paper-cut-silhouette`、`stamp`、`magnet-card` 等可自由摆放小物，默认需要 `#00ff00` chroma-key 背景以便后续 OpenCV 去背。
- 多个单元可以先生成 sheet，但 sheet 只是中间图；登记前必须切成独立 alpha PNG。
- 默认不要生成可读文字、日期、人名、说明、logo、水印、官方标识、真实条码、二维码、价格或 UI。
- 不要把 target slot 的外观、硬件或交互结构写进图片 prompt；target 只作为后续页面草稿或布局写入的放置上下文。
