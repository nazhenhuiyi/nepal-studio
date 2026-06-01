# Production Tool Guide

这份参考只讲生产、校验、写入和预览。创作判断不从这里开始；先决定这份礼物为什么值得送，再用工具保护它不出错。

## 使用原则

- 工具是护栏，不是方向盘。结构检查通过只能说明内容能写入，不代表礼物有灵魂。
- 先有 Gift Direction，再进入 Page[] 生产。不要为了调用工具而提前决定页数、模板或机关。
- 用户看到的是礼物，不是工程流程。最终回复默认不要暴露工具名、内部字段、备用预览或文件名。
- 任何备用预览文本都不能当真实预览或真实交互验收。
- 具体参数以当前 app tools 返回的说明为准；运行时 skill 不另维护一份重复字段契约。
- 其他 Nepal memory skills 只说创作判断和生产目标；具体写入、预览和失败判定在这份 guide 里处理。

## 生产流程

把 app tools 当成少数几条生产流程，而不是一串同级按钮：

- **读取/诊断**：`getProjectSnapshot`、`getMechanismCatalog`、`getPagesSemanticSnapshot`、`getPageLayoutSnapshot`。先理解当前项目、机制、页面语义或 saved layout。
- **内容写入**：`applyProjectNotes`、`applyAssetMetadata`、`applyPageDraft`。只在素材判断、页面内容或 notes 已经成立后落盘；写入前的 Page[] validation 已并入 `getPagesSemanticSnapshot({ draftPages })`。
- **窄修复**：`applyPageLayoutPatch`。处理文字 layout 和装饰素材替换，不重写整本 Page[]。
- **生成素材登记**：`prepareAssetVariantRecipe`、`prepareProjectAssetGeneration`、`registerGeneratedAssetVariant`、`registerGeneratedProjectAsset`、`registerGeneratedProjectAssets`。图片由 `image_gen` 生成，app tools 只负责准备 recipe、登记和复制到项目素材库。
- **预览验收**：`renderPagesForReview`。用于页面预览、可见文字和交互后稳定态证据；不能代替真实 Electron 手动检查。

## 常用工具

### getProjectSnapshot

用来了解项目现在有什么：notes、素材、页面、当前状态。

- 只看 brief、页面概要：`includeNotes: true`。
- 涉及素材标题、description、tags、metadata、素材取舍：加 `includeAssetMetadata: true`。
- 不要把 snapshot 当成创作结论；它只是材料台面。

### getMechanismCatalog

只在要选页面机制、改 template、填 slot 或修结构时用。

- 纯素材开箱、brief 收敛、分享话术不需要先调它。
- `asset.suggestedUses` 只是素材线索，不是 templateId；例如 `ending` 没有独立机制模板，结尾页也要从 catalog 里的静态、翻面、拍立得等模板中选择。素材录入不要把 `ending`、`decoration` 这类编辑角色写进 `suggestedUses`。
- 创作侧应先说明为什么需要静态页或互动页；本工具只负责确认当前 catalog、slot 和写入约束。

### getPagesSemanticSnapshot

用来看页面真正写了什么、引用了什么素材、哪些字段可能外露，同时检查待写入页面/current pages 的 schema、slot、asset 和语义 warning。

- 写入前用 `{ draftPages }` 检查待写入的 Page[]；它会返回 semantic snapshot 和 validation，不再另跑独立 validation tool。
- 写入后用 `{ pageIds }` 检查实际页面。
- 用它找：schema issue、缺 slot、缺素材、素材 description 外露、元叙述、重复口号、未确认事实、字段漏填。
- 通过后仍要回到导演判断；`needs-confirmation` 不一定是坏事，私人礼物里 AI 建议本来就需要用户确认。

### applyPageDraft

只在方向、结构和编辑检查都过后写入。

- 整本编排可以替换完整 Page[]。
- 局部页面编辑也要把受影响页合并回当前完整 Page[]，不要只传页面子集。
- 写入后要再看语义快照和预览。

### renderPagesForReview

用来做真实页面预览，检查默认态、图片加载、遮挡、截断和明显怪字。

- 失败时不要声称“我看过画面”。
- 默认调用看合上/初始态；对支持的机关页，可传 `interactionState: "activated"` 获取交互后的稳定态截图。
- 有 warning 时先判断是硬风险、可接受取舍，还是需要真实 Electron 补查。
- `requiresManualElectronCheck`、`interactionState.unsupported`、`fallback`、`通用画布预览` 或默认态主内容隐藏，都不能被当成已验收通过。能打开 Electron 就实际补查；不能补查就把它作为未完成验收告诉用户。
- `activated` 截图能验证开窗、抽拉、口袋抽卡后的最终画面；模板变更、动效手感、真实点击/拖拽仍需要真实 Electron 补查。

### applyProjectNotes / applyAssetMetadata

- notes 只记录固定项目笔记：brief.md、asset-index.md、arrangement.md，以及取舍和待确认问题。
- asset metadata 只写素材字段和素材索引。
- 不要直接手改 `project.json.assets` 或 `project.json.pages`。

### prepareAssetVariantRecipe / registerGeneratedAssetVariant

用于“素材变道具”的确定性半段。图片本身由 Codex 直接调用内置 `image_gen` 工具生成；这两个工具只负责读取 recipe、给出源图路径、复制最终 PNG、登记派生 asset 和可选绑定 slot。具体图片 prompt 由 `nepal-memory-asset-variants` skill 维护。

- `prepareAssetVariantRecipe` 不写项目，只返回 recipe id、输出能力、透明要求、源图路径和目标 slot 信息。
- `registerGeneratedAssetVariant` 只接收已经保存到项目内 `tmp/imagegen/` 的 PNG，例如 `tmp/imagegen/*.png`；不要登记 `$CODEX_HOME/generated_images/...`，也不要先复制到 `assets/generated/`。
- 生成图是 `origin: "ai"` 的视觉道具，不是真实素材事实来源。
- `image_gen` 当前只接收 `prompt` 参数；需要最终 alpha PNG 时，固定生成 flat `#00ff00` chroma-key background。单图只用 `nepal-memory-asset-variants/scripts/remove-chroma-key-opencv.py` 得到 alpha PNG；多个小物 sheet 用 `nepal-memory-asset-variants/scripts/split-chroma-key-sheet-opencv.py` 自动识别单元、切分并去背；最后只登记最终 alpha PNG，不要登记浅色底裁切图，也不要使用系统 imagegen skill 的脚本。
- 最终 alpha PNG 登记前必须检查：有 alpha 通道、存在透明像素、四角透明、主体无明显绿色边。登记工具会拒绝没有透明像素或四角不透明的 alpha 输出 PNG。
- 如果保存、去背或检查命令返回 `process running with session ID`，继续 poll 到命令退出；没拿到 register 返回的新 asset 前，不要宣称已入库。
- 如果生成素材放入页面后发现文案、页面故事或 template 也要调整，退出素材变体流程，按 `nepal-memory-arrangement` 的页面修复或整本编排流程写入；不要直接手改 `project.json`。

### prepareProjectAssetGeneration / registerGeneratedProjectAsset / registerGeneratedProjectAssets

用于素材页“生成项目素材”。图片仍由 Codex 内置 `image_gen` 生成；工具只负责必要时辅助规划，以及把 `tmp/imagegen/` 里的最终图片登记为当前项目素材。

- 如果应用消息已经给出登记 metadata plan，跳过 `prepareProjectAssetGeneration`；具体 `image_gen` prompt 由 `nepal-memory-asset-variants` skill 维护。单张生成调用 `registerGeneratedProjectAsset`，多个切分单元调用 `registerGeneratedProjectAssets`。
- `prepareProjectAssetGeneration` 不写项目，只在缺少最终 prompt/metadata plan 时返回 prompt、输出能力、项目源图路径和素材 metadata plan。
- `registerGeneratedProjectAsset` 只接收 `tmp/imagegen/` 下的单张 PNG/JPG/WebP；批量单元使用 `registerGeneratedProjectAssets`，一次传入所有 `generatedFilePaths`。
- 贴纸、邮票、邮戳、冰箱贴、纸偶、头像角色等自由装饰默认走最终 alpha PNG：先生成干净边缘、留白充足的 `#00ff00` chroma-key 源图，再用 OpenCV 得到 alpha PNG 后登记。
- 用户要多个小物时，整张 sheet 只是中间图；必须用 auto sheet helper 切成单独 PNG，并调用 `registerGeneratedProjectAssets` 一次性登记所有单元。用户明确数量时，切分命令要传 `--expected-count`；没有拿到对应数量的 asset id 前，不要说完成了多个素材。
- 生成素材默认是 `origin: "ai"`、`type: "decoration"` 的视觉资产。它可以进入页面装饰或编排，但不能当真实照片、聊天、票据或私人事实。
- 参考图只影响风格、配色、材质或形状；只有明确传入 `sourceAssetIds` 时，derivation 才记录项目素材来源。
- 如果保存或检查命令返回 `process running with session ID`，继续 poll 到命令退出；没拿到 register 返回的新 asset 前，不要宣称已进入当前项目素材库。
- 如果原始请求或 agent 主动生成计划包含“放到页面”“贴到某页”“作为机关小惊喜”等页面用途，最终状态必须是：素材已登记、放置计划已执行、受影响页面已渲染检查。否则只能说“素材已入库，页面放置还未完成”。

### getPageLayoutSnapshot / applyPageLayoutPatch

用于不需要重写 Page[] 的窄修复，例如字号、颜色、文字位置、留白、遮挡、层级，以及“素材已经重做，只要把某页装饰从旧 asset 换成新 asset”。

- 最短路径：`getPageLayoutSnapshot({ pageIds })` -> `applyPageLayoutPatch({ patches })` -> `renderPagesForReview({ pageIds, includeThumbnail: true })`。
- 文字修复传 `textNodes`。已有文字节点可以只传 `id` 和要改的 `placement` / `style` / `expression`，工具会保留原来的 binding、字号、颜色、行高和位置；新增文字节点才需要传 `binding` 和完整 `placement`。
- 静态页文字情绪可在 `textNodes[].expression` 写 `preset` 和少量 `emphasis` 短语；装饰替换传 `decorationReplacements`，优先用 `decorationId`，不知道时可用 `fromAssetId`。
- 静态页 expression 只做重点表达：最多 1 个主重点和 1-2 个轻重点，不要整段都高亮；短语用原文匹配，重复短语可加 `occurrence`。常用 treatment：`warm-marker` 荧光笔、`rough-underline` 手绘下划线、`rough-circle` 手绘画圈、`quiet-aside` 低声；标记颜色会按字色派生为纸面上可读的对照色。
- 装饰替换只改该页 `layout.decorations` 里的 `assetRef` / `variantId` / 标题，保留位置、旋转、层级和 anchor。
- 只 patch 相关页的 layout；不要生成整本 Page[]，不要更新 arrangement。
- 如果只改文字位置、字号、颜色、对齐、行高、层级或 expression，不需要 `getPagesSemanticSnapshot`；直接看渲染图是否截断、遮挡、溢出、重点是否落对。只有改了文案、slot、template、素材绑定或发现语义风险时才补语义快照。
- 如果修复中发现要改文案、换素材、换模板或重排页序，退出 layout fast path，回到 `nepal-memory-arrangement` 的页面修复或整本编排流程。

已有文字节点的最小 patch 示例：

```json
{
  "patches": [
    {
      "pageId": "page_opening_static",
      "textNodes": [
        {
          "id": "text-mechanismSlot-headline",
          "placement": { "x": 76, "y": 216, "width": 560 },
          "style": { "fontSize": 52, "fontWeight": 700, "color": "#2f211c" },
          "expression": {
            "preset": "birthday-bright",
            "emphasis": [
              { "text": "生日快乐", "treatment": "warm-marker" }
            ]
          }
        },
        {
          "id": "text-mechanismSlot-body",
          "style": { "textAlign": "center", "lineHeight": 1.45 },
          "expression": {
            "emphasis": [
              { "text": "我很庆幸", "treatment": "warm-marker" },
              { "text": "这个世界有你", "treatment": "rough-underline" }
            ]
          }
        }
      ]
    }
  ]
}
```

新增文字节点才补全 binding 和 placement：

```json
{
  "id": "text-mechanismSlot-tinyNote",
  "binding": { "type": "mechanismSlot", "slotId": "tinyNote" },
  "placement": {
    "x": 180,
    "y": 790,
    "width": 360,
    "height": 44,
    "rotation": -1,
    "zIndex": 56
  },
  "style": { "fontSize": 20, "color": "#6f5b51", "textAlign": "center" }
}
```

## 生产顺序

当 Gift Direction 已经成立后，按这个顺序走：

1. 把成品页面转成 Page[]。
2. 做结构 gate：整本生成/重排，或局部编辑改变 `templateId`、页面角色、机关依赖、关键 slot、封面/正文第一组呼应时，都必须符合 arrangement 已定的通用成书结构。若缺默认封面、正文双页组断裂或明显违背 arrangement，停止写入并回到 arrangement；production 不补写创作方向，也不把坏结构落盘。
3. `getPagesSemanticSnapshot({ draftPages })`，同时看 Page[] 语义快照和 validation。
4. validation 里若有 schema issue、缺 slot 或缺素材，停止写入并修 Page[]。
5. 若本轮生成或承诺了页面用途素材，对照 placement plan 检查待写入 Page[] 里是否有对应 asset refs、defaultVisible 计划和受影响页；否则最终回复必须说“素材已入库，页面放置未完成”。
6. 确认 `nepal-memory-arrangement` 已完成导演回看；如发现说明感、素材报告感、泛礼物话、无意义机关或断裂双页组，标记风险并回到对应创作流程。
7. `applyPageDraft({ pages, arrangementMarkdown })`。
8. `getPagesSemanticSnapshot({ pageIds })`。
9. `renderPagesForReview({ pageIds })`；涉及页面用途素材时必须覆盖受影响页，确认放置真的可见或如实说明未完成。
10. 有交互风险或 render 不可靠时，再做真实 Electron 补查；做不到就诚实告诉用户。

如果本轮新增、删除、重排页面、给整本书补封面，或局部修改了 `templateId`、页面角色、机关依赖、关键 slot、封面/正文第一组呼应，最终复检必须覆盖当前完整 Page[] 的默认态。局部补页可以先只看受影响页；最小复检范围至少包含受影响页、同组另一页，以及封面/第一组关系。最终回复前要确认没有留下“最新 review 只覆盖部分页面”的状态；否则只能说完成了局部修改，不能说整本已经检查完。
