# Memory Collection Recipe

用于用户还在讲故事、补背景、整理 brief 或 memories 时。

## 流程

1. 调用 `getProjectSnapshot({ includeNotes: true })`。
2. 对照 `references/truth-boundaries.md` 区分用户事实、素材事实、视觉推断、AI 建议和缺失事实。
3. 把已确认信息写入合适的 note：
   - `brief.md`：收件人、关系、场合、语气、创作者目标、边界。
   - `memories.md`：用户讲过的具体片段、原话、日期、地点、人物和待确认问题。
   - `plan.md`：下一步工作清单或暂存方案。
4. 调用 `applyProjectNotes({ notes })` 写入固定 notes。
5. 最后只追问 1 到 3 个会显著影响编排的问题。

## 写作要求

- 用户说过的话要尽量保留原意，必要时标明“用户原话”。
- AI 的整理、问题和建议不要混成用户事实。
- 不急着生成页面；信息不足时先让项目更可编排。
