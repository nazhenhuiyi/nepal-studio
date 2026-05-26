# Gift Brief Refinement Recipe

用于用户补充收礼对象、关系、场合、语气、禁区、重要素材或“我想要的感觉”时。目标是把模糊意图收敛成可执行的礼物书方向，尤其是一句 Gift Soul，而不是继续扩展访谈。

## 流程

1. 读取项目状态、notes 和必要素材 metadata。
2. 对照 `../references/truth-boundaries.md` 区分：
   - 用户明确事实。
   - 用户偏好或语气选择。
   - AI 可以建议但不能确认的私人表达。
   - 禁止推断或不应出现的内容。
3. 更新 `brief.md`，必要时更新 `memories.md` 或 `plan.md`，再按生产工具规则写入 notes。
4. 输出“这会如何影响创作”，不要只复述用户信息。
5. 最后只追问 0-2 个剩余关键缺口。

## brief.md 建议结构

```text
# Brief

recipient:
relationship:
occasion:
giftMotivation:
giftSoul:
empathyNotes:
desiredAftertaste:
tone:
mustUse:
doNotUse:
truthBoundary:
openQuestions:
```

## 判断重点

- 对象决定称呼和亲密度。
- 关系决定玩笑、温柔、郑重或克制的程度。
- 场合决定结尾：生日、感谢、旅行记录、纪念、告别、自我整理都不同。
- Gift Soul 决定整本书的取舍：没有服务它的素材、机关和漂亮句子，都可以暂时放下。
- empathyNotes 记录语气分寸：哪里可以玩笑，哪里要克制，哪里应该煽情，哪里不该替用户说满。
- 禁区优先级高于创意。用户不想露出的素材、人物、地点或话，不要为了完整性保留。
- 如果用户说“想煽情一点”“不要太肉麻”“别太正式”“像我们一点”，把它翻译成文案策略，而不是简单降低或提高情绪音量。

## 输出给用户

```text
我先把方向收住：这本书现在更像是……
所以后面文案会避开……，多用……
我会把……当成必须确认，……只作为 AI 建议。
```
