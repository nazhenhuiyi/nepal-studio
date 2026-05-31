# 生日祝福书素材生成链路回归记录

## 验证目标

这次验证的目标不是只看某个工具是否能调用成功，而是完整走一遍生日祝福书的真实创作链路：

```text
生成一张新视觉素材
-> 登记进当前项目素材库
-> 让右侧 Codex 把素材应用到页面
-> 检查页面渲染
-> 在真实 Electron 成品预览里翻看
```

验证对象是本地项目 `~/.nepal-studio/projects/tnt-2`，应用窗口为真实 Electron 开发窗口：

- App 路径：`/Users/zilin/agent-projects/nepal-studio/node_modules/.pnpm/electron@33.4.11/node_modules/electron/dist/Electron.app/`
- 窗口标题：`Nepal Studio`
- 页面地址：`localhost:5173/`
- 项目名：`TNT 的生日书 2`

## 本轮做了什么

在素材页使用“生成新素材”功能，选择自由素材，生成了一张柔和日系手作生日背景纸。生成意图是给 TNT 的生日祝福书增加更精致的暖白纸张底、淡粉浅蓝水彩角花、彩纸碎片、胶带和生日蛋糕氛围，并保留大面积留白，避免可读文字、日期、人物、logo 或真实票据感。

生成链路成功完成：

- `image_gen` 生成了竖版 PNG。
- 文件先保存到项目内 `tmp/imagegen/tnt-soft-japanese-birthday-background.png`。
- 登记工具复制并注册为项目 AI 派生素材。
- 项目素材库 AI 数量从 11 增加到 12。

新素材信息：

- Asset ID：`asset_item_project-asset-generation_generated-20260531080010-3ef355ea`
- 文件：`assets/generated/project/asset_item_project-asset-generation_generated-20260531080010-3ef355ea.png`
- 类型：`decoration`
- 能力：`background-scene`
- 尺寸：`1024 x 1536`
- 大小：`2103624` bytes

随后在右侧 Codex 中要求把这张背景纸应用到第 2 页和第 4 页，只做视觉背景增强，不改事实和文案。右侧 Codex 使用页面编辑流程写入后，项目更新于 `2026-05-31T08:03:57.486Z`。

写入结果：

- 第 2 页 `page_0509_small_wish` 增加 `dec_bg_page_0509_small_wish`，作为低层整页背景，`zIndex: 1`。
- 第 4 页 `page_keep_a_smile` 增加 `dec_bg_page_keep_a_smile`，作为低层整页背景，`zIndex: 1`。
- 原来的蛋糕贴纸、星星开心贴纸和小心心贴纸保留在更高层，`zIndex: 4`。
- 第 2 页和第 4 页的正文、日期、称呼和祝福内容没有被改动。

## 视觉结果

右侧 Codex 调用 `renderPagesForReview` 渲染了两页：

- `~/.nepal-studio/projects/tnt-2/runs/reviews/20260531080042-54ae5424/page_0509_small_wish.png`
- `~/.nepal-studio/projects/tnt-2/runs/reviews/20260531080042-54ae5424/page_keep_a_smile.png`

工具渲染结果里两页都没有 warning，可见文字完整。

随后在真实 Electron 里手动检查：

- 编排页第 2 页：背景已显示，文字可读，贴纸没有盖住正文。
- 编排页第 4 页：背景已显示，文字可读，两个贴纸保持在背景上方。
- 成品预览第一页展开：第 2 页背景正常。
- 成品预览 `2-3 / 4`：第 4 页背景正常，右页整体像手作生日信纸。
- 成品预览 `4 / 4`：最后拍立得页仍能按快门出片，说明这次背景增强没有破坏后续页面交互。

结论：这条“生成素材 -> 入库 -> 应用到页面 -> 成品预览”的主链路已经跑通，生日书第 2 页和第 4 页确实变得更完整、更像暖白手作生日信纸。

## 覆盖结论

截至 2026-05-31，这轮测试不能算“所有功能完整覆盖”。更准确的结论是：

- 自动化代码层检查已经完整跑完，全部通过。
- 生日祝福书核心创作链路已经跑通，并在真实 Electron 里看过主要页面和两个互动机关。
- 真实 Electron 的非破坏性 UI 覆盖已经扩展到记忆、素材、编排、页面编辑、装饰面板、成品预览、目录跳转和互动重置。
- 发布、打开项目、真实素材导入、删除素材、删除装饰、新建项目提交这类会拉起系统对话框或会改变本机/项目状态的动作，本轮没有点最终确认，只记录为待单独人工确认或增加专门 E2E。
- 成品预览的“重置互动状态”触发过白屏，并且后续 Electron/Computer Use 窗口恢复失败，阻断了继续扩展 UI 覆盖。

所以这份记录不是“全绿报告”，而是一份更诚实的回归记录：主链路可用，但产品还有几个会影响完整交付信心的问题。

## 自动化检查

在仓库根目录运行的代码层检查：

| 检查 | 结果 | 备注 |
| --- | --- | --- |
| `pnpm typecheck` | 通过 | TypeScript 编译检查无错误。 |
| `pnpm lint` | 通过 | ESLint 无错误。 |
| `pnpm test` | 通过 | 35 个测试文件、329 个测试通过。 |
| `pnpm build` | 通过 | Vite 构建成功；仍有部分 chunk 超过 500 kB 的既有提示。 |

这些检查覆盖了数据模型、项目读写、素材生成/删除、发布包生成、页面渲染、Book Reader、布局逻辑、聊天 runner 和一批共享工具。但它们不能替代真实 Electron 里的点击、遮挡、动画和系统对话框验收。

## 功能覆盖矩阵

| 功能区 | 覆盖情况 | 结果 |
| --- | --- | --- |
| 项目恢复 | Electron 启动后自动恢复 `TNT 的生日书 2`。 | 通过，能进入工作台并看到项目内容。 |
| 记忆页 | 打开“记忆”tab，检查 Brief/记忆/准备度。 | 初测能打开但 readiness 没吃到已聊过上下文；后续已让 readiness 从 `arrangement.md` 等 notes 兜底派生，待 Electron 复测。 |
| 素材页列表 | 打开“素材”tab，检查 AI 素材数量。 | 通过，显示 12 个 AI 素材。 |
| 素材大图预览 | 点击素材卡片查看大图、标签、来源、用途、删除按钮。 | 通过，弹窗可打开和关闭。 |
| 生成素材入口 | 打开“生成新素材”，切换“自由素材/生日贴纸”。 | 通过；项目源图下拉因没有导入原始图片处于禁用状态，符合当前项目数据。 |
| Codex image_gen 生成 | 真实生成一张生日背景纸并登记入项目。 | 通过，PNG 入库并可渲染。 |
| 右侧 Codex 应用素材 | 要求 Codex 把新背景应用到第 2 页和第 4 页。 | 通过，但写入粒度偏重，使用了整本 `applyPageDraft`。 |
| 编排页 | 切换页面列表并检查第 2、3、4、5 页。 | 通过，页面能切换，新增背景可见。 |
| 页面编辑模式 | 打开编辑态和“装饰”面板。 | 通过，能看到内置装饰和当前页面已挂载装饰。 |
| 抽签页 | 在编排页点击抽签页。 | 点击触发可用；拖拽自动化不稳定，未稳定覆盖。 |
| 拍立得页 | 点击快门出片，再翻到背面并翻回。 | 通过，机关状态和翻面可用。 |
| 成品预览 | 打开成品预览，查看封面、目录和页面。 | 部分通过；目录跳转后页码状态不对，重置互动触发白屏。 |
| 设置 | 点击“设置”。 | 初测无响应；后续已改为明确禁用态和“设置暂未开放”提示，待 Electron 复测。 |
| 新建 | 代码确认只打开可取消 dialog。 | 计划补测“打开并取消”，但 Electron 窗口恢复失败，未完成。 |
| 打开 | 代码确认会拉起系统目录选择器。 | 本轮未点，避免系统对话框干扰；需单独手测取消/选择项目。 |
| 发布 | 自动化覆盖 `publishProjectPackage`，UI 会拉起保存目录对话框。 | 未点真实导出；需单独测试取消、空目录导出、非空目录报错和产物打开。 |
| 导入真实素材 | 涉及文件选择和项目写入。 | 本轮未测，需要带 fixture 的 E2E。 |
| 删除素材/删除装饰 | 属于破坏性操作。 | 本轮未点最终删除；自动化已有删除工具覆盖，但 UI 确认流需单独测。 |

## 继续修复记录

根据本轮测试暴露的问题，已经先做了几处低风险修复：

- 成品预览 reset：`BookReaderOverlay` 不再对旧的 PageFlip 实例直接 `updateFromHtml`，而是通过 `sessionKey` 重建翻页实例，并保留当前页作为新实例的初始页。
- 目录跳转页码：移除了 `onUpdate` 对页码状态的同步，避免 PageFlip 更新事件里的旧页码把 catalog jump 后的当前页改回第一页；后续 review 又发现直接用正文页码会破坏双页 spread 语义，已改为复用 `positionForCatalogItem` 的展开页规则。
- 素材标题：前端不再把 `"由登记工具推断"` 写进登记 metadata；登记工具也会把这类占位标题当成缺失标题，改走 `userRequest` 和能力推断。
- 素材登记 metadata：项目生成素材提示里不再输出 register 工具 schema 不接受的 `referenceFiles` 字段，避免 agent 原样复制 metadata 时触发 MCP schema invalid。
- 设置入口：顶部“设置”按钮从无行为按钮改为禁用态，并给出“设置暂未开放”的 tooltip。
- Electron 窗口显示：主窗口显示逻辑从只依赖 `ready-to-show` 改为 `ready-to-show`、`did-finish-load` 和 3 秒兜底显示；显示顺序改为先 `show/focus`，再尝试最大化。
- 记忆页 readiness：`deriveBriefSignals` 现在仍优先读取标准 `brief.md` 栏目；当这些栏目为空时，会从 `arrangement.md`、`asset-index.md`、`plan.md` 的同义标题和关键行里派生对象、动机、用户原话、页面线索、视觉语气、事实边界和待确认项；真实记忆片段保持保守，只从明确记忆/已确认事实类标题或关键行派生。

修复后已重新运行：

| 检查 | 结果 |
| --- | --- |
| `pnpm typecheck` | 通过 |
| `pnpm lint` | 通过 |
| `pnpm test` | 通过，35 个测试文件、329 个测试 |
| `pnpm build` | 通过，仍只有既有 chunk size warning |

但真实 Electron 复测仍被当前环境阻断：Vite 返回 200，Electron 主进程和 renderer helper 都能启动，但 macOS Accessibility 里该 Electron 进程仍是 `windows=0`，Computer Use 也无法抓到窗口。因此 reset 和目录跳转修复目前只能确认代码和自动化检查通过，不能宣称真实 Electron 已复测通过。

2026-05-31 追加复测：重新执行 `pnpm dev --host 127.0.0.1`，`http://127.0.0.1:5173/` 返回 200，项目 Electron 进程为 `/Users/zilin/agent-projects/nepal-studio/node_modules/.pnpm/electron@33.4.11/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron . --no-sandbox`。但 `System Events` 对该 PID 返回 `Electron, <pid>, false, true, 0`，即进程可见但窗口数仍为 0；Computer Use 对完整 Electron app 路径调用 `get_app_state` 仍 120 秒超时。复测结束后已关闭本轮 dev/Electron 进程。

## 问题清单

### P1：成品预览点击“重置互动状态”后出现白屏

在真实 Electron 成品预览里，从目录跳到第 2 页附近后，点击“重置互动状态”，窗口内容变成空白白屏，只剩系统窗口壳。随后需要强制刷新或重启才能回到工作台。

这不是小视觉问题，会直接打断用户预览整本书的流程。

建议：

- 给 `BookReaderOverlay` 的 reset 流程补回归测试，覆盖“目录跳转后 reset”和“互动页激活后 reset”。
- reset 不应该重建到一个缺少必要 page/spread 状态的 reader 状态。
- 如果 reset 后发生异常，至少保留错误边界和关闭预览入口，不能整窗白屏。

当前状态：已做代码修复，但真实 Electron 复测被窗口不可见问题阻断。

### P1：Electron/Computer Use 窗口恢复失败，阻断继续 UI 全覆盖

白屏后尝试继续验收时，Computer Use 多次无法抓到项目 Electron 窗口，出现 `cgWindowNotFound`、`noWindowsAvailable` 或直接超时。系统进程里能看到项目 Electron 进程，但 `System Events` 读不到窗口列表。重启 Vite 和按 `VITE_DEV_SERVER_URL=http://127.0.0.1:5173/` 手动启动 Electron 后，服务可访问，但主窗口仍没有稳定出现。

这条暂时归为“验收工具/开发窗口恢复阻断”，还不能完全归因到产品功能本身。但它会影响后续自动化验收，必须单独处理。

建议：

- 增加一个明确的开发启动脚本，例如 `pnpm dev:electron`，保证 Vite ready 后再带正确 `VITE_DEV_SERVER_URL` 启动 Electron。
- `createMainWindow` 可以考虑在开发环境记录 `did-fail-load`、`render-process-gone`、`ready-to-show` 超时日志，避免窗口隐藏后无信息。
- Electron 视觉验收前增加窗口健康检查：路径、标题、URL、窗口可见性、可被辅助功能读取。

当前状态：已增加窗口显示兜底和加载失败日志；当前 Codex shell/LaunchServices 启动出的 Electron 仍无法被 AX 读到窗口，需要后续在用户正常开发窗口里复测。

### P2：成品预览目录跳转后页码状态不一致

在成品预览里打开目录，点击“第 2 页 / 今天抽到：TNT 开心签”后，内容区域已经跳到包含抽签页和后续静态页的展开页，但底部页码仍显示 `1 / 4`。用户看到的内容和 reader 状态提示不一致。

建议：

- 目录跳转时同时更新当前 spread/page index。
- 给目录跳转补测试，断言页面内容、页码和上一页/下一页按钮状态一致。

当前状态：已移除 PageFlip `onUpdate` 对当前页的 stale 同步，并让目录跳转复用 `positionForCatalogItem` 的双页展开规则；reset 仍通过重建实例保留当前页。真实 Electron 复测被窗口不可见问题阻断。

### P2：记忆/Brief 准备度没有吃到已聊过的上下文

记忆页里仍显示“补充：对象和关系”、`brief.md` 缺少很多项、准备度 14%、大量“待补充”和“待确认文字 36”。但这本项目和右侧 Codex 已经聊过 TNT、生日、生日祝福、日系可爱风格、希望每天开心等上下文。

这和前面讨论过的问题一致：UI readiness 主要看结构化字段或固定检查项，而不是把 `brief.md` / `memories.md` 当作创作事实源来展示和派生。

建议：

- 左侧 Brief 展示优先读取 notes 中的人话上下文。
- readiness 从 notes 派生信号，而不是只盯结构化字段。
- 对“用户已聊过但 UI 仍空”的情况补一个项目 fixture 回归。

当前状态：已做代码修复并补测试。新增用例覆盖标准 `brief.md`、旧英文/freeform 标题，以及当前 TNT 生日书这类 `brief.md` 为空但 `arrangement.md` 已有人话上下文的项目；同时补了“任意引号文案不能算用户原话”和“素材取舍不能让真实记忆 ready”的回归。真实 Electron 复测仍被窗口不可见问题阻断。

### P3：设置按钮没有实际行为

真实 Electron 中点击“设置”没有可见响应。代码里 `AppHeader` 的“设置”按钮也没有绑定 `onClick`。

建议：

- 如果设置暂未实现，按钮应隐藏或禁用，并有明确 tooltip。
- 如果要保留入口，应至少打开一个设置面板或项目设置 dialog。

当前状态：已改为禁用态并显示“设置暂未开放”提示；真实 Electron 复测被窗口不可见问题阻断。

### P1：素材标题被登记成“由登记工具推断”

新素材在素材库卡片上展示为“由登记工具推断”，描述也是“根据用户描述生成的项目视觉素材。”这对用户很突兀，也让后续指令不得不用这个奇怪名字来引用素材。

更合理的结果应该是“柔和生日背景纸”或“TNT 柔和生日背景纸”。

建议：

- 登记工具把 `title: "由登记工具推断"` 当作空值或占位符，而不是可落库标题。
- 如果调用方没有给出明确标题，优先从 `userRequest`、`outputCapability` 和标签中生成一个可读标题。
- 素材库 UI 可以在卡片高亮时提示“可重命名”，但默认标题不能是内部流程语言。

当前状态：已修复前端 metadata 和登记工具兜底，并补了回归测试。

### P1：`canPreview=false` 语义容易误导 agent

登记素材和页面验证结果多次返回 `canPreview: false`，但实际 Electron 成品预览可以正常打开，页面也能渲染。这里的 `false` 主要来自“仍有未确认 AI 文案”，不是来自缺素材、缺 slot 或无法渲染。

这个命名会误导 agent：它容易把“还需要用户确认”理解成“不能预览”。

建议：

- 拆成 `canRender` / `needsUserConfirmation` / `readyToShare` 三层。
- `canPreview` 如果保留，应该只表达“技术上能不能预览”，不要混入真实性确认状态。
- 右侧 Codex 最终回复应避免因为 `canPreview=false` 说出“预览不行”。

### P2：两页视觉增强触发了整本 `applyPageDraft`

这次只是给第 2 页和第 4 页加背景，但右侧 Codex 最终调用的是 `applyPageDraft`，工具结果显示 `appliedPageCount: 5`。虽然实际内容保留住了，但这个行为对“局部视觉修复”来说偏重。

风险：

- 不必要地重写整本书，增加误改其他页面的概率。
- 多 agent 并发时更容易产生覆盖。
- 回归定位时很难一眼看出本轮只想改两页背景。

建议：

- 增加窄写入工具，例如 `applyPageDecorations` 或 `patchPageLayout`。
- 对“只加/换背景装饰”提供明确 fast path，不需要构造完整 `Page[]`。
- 工具返回应能精确说明哪些 page、哪些 decoration 被新增、替换或删除。

### P2：素材生成后校验出现过误报警告

生成图片保存到 `tmp/imagegen/` 后，子 Codex 并行执行了文件检查。其中 `file` 能识别 PNG，但 `sips` 曾返回：

```text
Warning: tmp/imagegen/tnt-soft-japanese-birthday-background.png not a valid file - skipping
```

之后登记成功，Electron 也能正常显示该 PNG，说明这更像是保存/复制和校验并行导致的时序问题，或校验命令选型不稳定。

建议：

- 图片生成后的复制、尺寸读取和登记按顺序执行。
- 用一个稳定校验函数封装 PNG 存在性、尺寸、mime、alpha 信息，避免多个命令并行互相打架。
- 如果某个校验失败但后续登记成功，最终回执里也应该记录“已恢复”。

### P2：调试日志会被图片结果撑得很大

这次 `image_gen` 的 JSONL 里包含大量图片结果内容，直接 `tail` 或搜索时很容易输出巨量内容，影响开发者排查真正关键的工具调用。

建议：

- Codex JSONL 查看器默认折叠图片二进制或大字段。
- “打开 Codex JSONL”旁边可以提供“摘要视图”：只显示用户请求、工具名、输入摘要、asset id、文件路径、最终回复。
- 对 `image_gen` 结果统一记录生成图片路径和尺寸，而不是在普通日志视图里展开完整 payload。

### P3：Computer Use 的拖拽和滚动验收不稳定

前面检查抽签页时，Computer Use 的 `drag` 曾返回 `noWindowsAvailable`。后续素材页滚动、Electron 窗口恢复也出现过类似窗口不可用问题。实际页面可以通过点击触发抽签，编辑器和成品预览都能显示结果，但拖拽手势本身没有被自动化稳定覆盖。

建议：

- 对需要拖拽的机制增加键盘或点击 fallback，方便无障碍和自动化测试。
- Electron 视觉验收记录里区分“产品交互问题”和“自动化工具问题”。
- 后续如果抽签页强调拖动体验，仍需要人工或更稳定的端到端工具补一次拖拽验收。

## 后续优化建议

优先继续修验证语义。当前主链路能跑通，素材占位标题已经修掉；下一步最容易误导 agent 和用户的是 `canPreview=false` 这类把“可渲染”和“待确认”混在一起的状态。

其次把页面视觉修复变成真正的窄写入。生成素材后应用到页面是很高频的链路，应该允许 agent 只 patch 背景、贴纸、位置和层级，不必每次重写整本页面数组。

最后补一条固定回归用例：

```text
创建生日书项目
-> 生成 background-scene
-> 登记素材
-> 应用到两个 emotion-static 页面
-> renderPagesForReview
-> 打开真实 Electron 成品预览
-> 翻到相关页并检查可见文字
```

这条用例可以作为以后“Codex image_gen 全链路”的基础冒烟测试。

还需要补的专门回归：

- 成品预览目录跳转后 reset，不允许白屏。
- 发布 UI：取消、成功导出、非空目录报错、发布产物打开。
- 打开项目 UI：取消、选择合法项目、误选 projects 根目录。
- 新建项目 UI：打开、取消、创建、恢复最后项目。
- 文件导入 UI：导入原始图片后，素材页和聊天 reference 的边界一致。
- 删除类 UI：素材删除、页面装饰删除必须有确认和可恢复策略。
- Computer Use/Electron 启动健康检查：窗口必须可见且路径、标题、URL 都匹配后才开始视觉验收。
