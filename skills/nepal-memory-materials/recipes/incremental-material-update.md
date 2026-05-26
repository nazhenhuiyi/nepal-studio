# Incremental Material Update Recipe

用于已有页面后，用户继续上传素材、补一句话、替换照片、想加一页或说“这个也放进去”。目标是保护已有书的方向，同时判断新材料如何进入。

## 流程

1. 调用 `getProjectSnapshot({ includeNotes: true, includeAssetMetadata: true })`。
2. 调用 `getPagesSemanticSnapshot({ pageIds })` 理解现有页面写了什么、用了哪些素材和有哪些未确认内容。
3. 对新材料做进入判断：
   - `replace`：替换某页主素材，让页面更准。
   - `support`：补强已有页，不改变页序。
   - `insert`：值得新增一页或改变节奏。
   - `reframe`：新材料改变整本书方向，需要重排。
   - `hold`：真实但当前不放，保留在素材库或 notes。
4. 如果用户只是补材料，先给推荐，不急着重写整本书。
5. 如果用户要求应用修改：
   - `replace` 或 `support`：读取 `../../nepal-memory-page-editor/SKILL.md` 并修改受影响页面。
   - `insert` 或 `reframe`：读取 `../../nepal-memory-arrangement/SKILL.md` 并处理插页或重排。
   - `hold`：用 `applyProjectNotes()` 在 `plan.md` 或素材索引里记录暂不进入的原因。
6. 在 `arrangement.md` 或 `plan.md` 记录新材料为何进入或暂不进入。

## 保护已有方向

- 不要因为新增一张好图就推翻整本书。
- 不要机械追加“第 N+1 页”；先判断它是否服务开场、锚点、停顿、揭示、收纳、转折或结尾。
- 如果新素材比原主图更能代表那一页，优先替换而不是加页。
- 如果新增文字是用户原话，优先考虑作为隐藏短句、结尾短句或信封内容。

## 输出给用户

```text
这张/这段我不建议单独加一页，更适合放进第 3 页作为翻开后的短句。
原因是它补强了……，但不需要打断现在的节奏。
```
