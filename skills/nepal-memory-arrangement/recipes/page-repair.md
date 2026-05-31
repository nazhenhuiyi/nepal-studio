# Page Repair Recipe

用于修复成品页面。修复对象不只有 validation，也包括文案干、机关不匹配、节奏太吵、默认态弱、素材 description 外露、遮挡、空白和用户反馈。

## 先分类

1. **Production blocker**：缺素材、未知 template、缺 required slot、schema 无效、无法预览。
2. **Source labeling problem**：AI 想象、GPS/视觉推断或代写正文可以保留；问题只在它们被标成已确认用户事实，或完全没有来源标记。
3. **Visible text blocker**：素材 description 外露、识别报告式正文、重复/截断/遮挡。
4. **Soul problem**：结构合法，但读起来像制作说明、素材报告、模板文案或通用礼物话，缺少“这个人写给这个人”的偏心视角。
5. **Editorial problem**：机关太多、静态停顿缺失、文案干、主题词过载、结尾太吵、素材使用散。

Production 和来源标记先修；Visible text 是 hard gate；Soul problem 和 Editorial problem 即使 validation 通过也要修。

## 流程

1. 读取项目、相关页面、必要素材 metadata 和当前机制目录；具体工具语义交给 `nepal-memory-production-tools`。
2. 对相关页面做语义诊断和预览判断，不把工具结果当成礼物质量结论。
3. 形成 Repair Diagnosis：
   - whatFailed:
   - whyItHappened:
   - repairStrategy:
   - privateAnchor:
   - readerFeelingBeforeAfter:
   - whatToPreserve:
   - userConfirmationNeeded:
4. 选择修复方式：
   - notes 说明、取舍或待确认问题：走 notes 写入。
   - asset 标题/标签/用途：走素材 metadata 写入。
   - 页面文案、slot、素材绑定、静态/机关选择：只编辑受影响页面对象，但必须把它们合并回当前完整 `Page[]`，再交给 `nepal-memory-production-tools` 生产；不要只写页面子集。
5. 写入后按 `nepal-memory-production-tools` 做语义快照和预览。
6. 如果是交互页、模板变更、render warning 或用户要求，做真实交互补查或明确说明未完成。

## Visual-only layout repair fast path

当用户只反馈字号、颜色、文字位置、留白、遮挡、文字层或静态页排版时，先判断是否不需要改文案、素材、template、slot、页序或 notes。满足这个条件时走轻量路径：

1. 使用 `nepal-memory-production-tools` 的 layout fast path 读取 layout 和默认态预览。
2. 只更新相关页的 layout text nodes。
3. 写入后只检查被改的页面；必要时再做真实可见文字或截图补查。

这个路径禁止生成整本 `Page[]`、禁止更新 `arrangementMarkdown`。如果修复中发现需要改文案、换机关、换素材或重排页序，再退出 fast path，回到完整页面修复流程；需要整本重排时回到 `page-arrangement.md`。

## Editorial Repair

修“干巴巴”时，不要只换词。优先改结构：

- 如果每页都在动，优先把受影响页改出一个安静页；若必须插入新页或重排节奏，回到 `page-arrangement.md` 做整本重排。
- 如果主题词太多，保留全书隐喻，删掉页内重复口号。
- 如果素材丰富感弱，先找安全的 per-asset caption 机制；找不到就保留单图并写明取舍。
- 如果文案像说明书，把它压成动作、物件、时间、一句可确认短句，或更有画面感的 AI 候选句。
- 如果结尾太复杂，改成静态、拍立得或短句收束。

## Soul Repair

修“没灵魂”时，不是把句子润得更漂亮，也不是把情绪压得更安全。先把页面拉回收礼人和制作者之间：

- 先接住用户反馈：如果用户说“不像我们”“像中间态”“缺少灵魂”，这就是有效创作判断，不要只用 validation 反驳。
- 找 `privateAnchor`：这页为什么只有这个收礼人适合看到。
- 找 `senderBias`：用户为什么偏偏想保留这一幕。
- 找 `readerFeelingBeforeAfter`：翻到/操作前后，读者感受有没有变化。
- 找 `empathyMismatch`：这页是太远、太满、太解释、太漂亮，还是太像 AI 在替用户说话。
- 找 `sentimentalOpportunity`：这页有没有一个地方应该更动情、更直接、更煽情。
- 删除元叙述：`这一页用来`、`为了避免像 PPT`、`作为素材`、`节奏`、`页面`、`机关`、`模板`。
- 删除通用礼物话：`珍贵回忆`、`美好时光`、`每一刻都值得`，除非用户原话就是这样。
- 不要删除情绪本身。把空话式煽情换成更具体、更有画面、更像礼物的煽情；AI 候选句可以先保留，只要来源标清。
- 如果局部页面找不到私人锚点，先做成 AI 想象层明确的候选表达；如果仍然不成立，再回到 brief、materials 或 arrangement，让用户确认这页该不该存在。

## Description 外露修法

- 不要改写 asset.description 来掩盖问题；先改页面 content slot 或模板。
- 多素材页需要逐张短句时，优先选择支持 per-asset/fold caption 的模板。
- `pocket.cardNote` 是共享文字，不适合逐张不同短句。
- 如果模板 revealed state 会 fallback 到 description，换模板或补对应 revealed 文案槽。

## 最终回复

默认只说用户需要知道的创作结果：

- 修好了哪些页面或哪种感觉。
- 保留了哪些创作取舍。
- 哪些句子或私人事实仍需用户确认。
- 哪几页建议用户实际翻看。

不要默认暴露 validation、snapshot、render、Electron、fallback、文件路径或工具函数名；用户要求调试细节时才说明。
