# Gift Readiness Check Recipe

用于用户准备分享、送出、最终检查，或问“现在能不能发给 TA 看”。这一步不是普通 validation，而是礼物视角 QA。

## 流程

1. 调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
2. 对全部页面调用 `getPagesSemanticSnapshot({ pageIds })`。
3. 调用 `renderPagesForReview({ pageIds })` 检查默认态图片、文字、遮挡、截断和 warnings。
4. 如果 render warning、交互页风险、用户明确要求真实交互验收，或页面依赖点击后内容成立，再用真实 Electron 或 `getSelectedPageVisibleText()` 补查。
5. 对照 `../../nepal-memory-book/references/emotional-quality-bar.md` 做礼物视角审查。
6. 把问题分成：
   - `mustFixBeforeShare`：误读、未确认私人事实、description 外露、错字、明显遮挡、素材失效。
   - `shouldPolish`：太 AI、太满、机关太吵、结尾用力、默认态弱。
   - `safeToLeave`：不影响分享的审美取舍或可后续打磨项。
7. 如果用户要求修复，局部页面问题读取 `../../nepal-memory-page-editor/SKILL.md`，整本节奏问题读取 `../../nepal-memory-arrangement/SKILL.md`；不要只给清单。

## 检查标准

- 第一眼是否知道这是给具体对象看的书。
- 开场是否让收礼人愿意继续翻。
- 默认态是否已经有真实素材或情绪，不依赖点击后才成立。
- 是否至少有一个安静停顿。
- 机关是否服务打开、揭示、收纳、定格或余味，而不是炫技。
- 文案是否像用户会接受的礼物话，不像素材报告或广告语。
- 未确认 AI 文案是否被清楚标注。
- 结尾是否体面、轻一点、有余味。

## 输出给用户

最终回复使用礼物视角，不要写后台检查清单：

- “可以接近送出 / 还不建议直接发 / 需要先修几处”。
- 分享前必须修的页面和原因。
- 可以打磨但不阻断分享的页面。
- 仍需用户确认的句子或事实。
- 建议用户实际翻看的页面。

不要默认写 validation、render review、Electron、fallback、schema 等内部词。需要表达检查状态时说“我看过预览”“结构是稳的”“这几页还建议你亲手翻一下”。
