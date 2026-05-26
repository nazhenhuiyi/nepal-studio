# Page Arrangement Recipe

用于把素材和故事设计成一份可作为礼物分享的记忆书方向稿。核心不是产出固定数量页面，而是判断这份礼物为什么值得送、哪些素材应该被偏心保留、读者翻看时的情绪路径是什么，以及哪些机制真正服务这段记忆。

页数由礼物承诺、素材密度、读者耐心和停顿需求共同决定。宁可少而有力，不为覆盖素材而凑页。

## 总流程

1. 先找 `Gift Soul`：这本礼物为什么只适合送给这个人？用户对 TA 的偏心在哪里？翻完后应该留下什么余味？
2. 写 `Director Read`：用人话说出用户可能想表达什么、哪里值得用力煽情、哪里怕说满、收礼人可能怎样接住这份礼物。只写可从用户事实和素材感受到的，不装懂。
3. 如果项目有素材但从未做过首批素材开箱，先使用 `nepal-memory-materials` 完成素材初读；如果用户明确要求马上生成，也要把初读压缩进本轮 arrangement。
4. 做 `Material Reading`：把素材分成 mustUse、supporting、maybeLater、riskyOrUnconfirmed，并写清楚取舍理由。
5. 做 `Gift Brief`：收礼对象、关系、场合、观看体验、语气、真实性边界；缺失时保持中性，不编造。
6. 选择 `Creative Treatment`：可以给 2-3 个方向；如果用户方向已清楚，只写 chosen treatment、为什么选它、删掉了什么冲动。
7. 设计 `Book Rhythm`：入口、真实证据、停顿、互动、回声、收束；先想读者感受，再想页面数量。
8. 写 `Page Directions`：每页先写读者体验和私人锚点，再写素材、文案、静态/机关、风险和确认问题。
9. 做 `Editorial Review`：删掉说明感、素材报告感、泛礼物话、主题词堆叠、默认态弱和为了热闹而热闹的机关。
10. 只有 Gift Direction 和 Editorial Review 都成立后，才进入 Page[] 生产；生产、校验、写入和预览交给 `nepal-memory-production-tools`。

## arrangement.md 结构

`arrangementMarkdown` 应像编辑案，而不是只有工具记录：

```text
# Gift Book Direction

## Gift Brief
recipient:
occasion:
relationship:
giftSoul:
directorRead:
emotionalPromise:
tone:
truthBoundary:

## Material Reading
mustUse:
supporting:
maybeLater:
riskyOrUnconfirmed:

## Creative Treatments
optionA:
optionB:
optionC:
chosenTreatment:
whyChosen:
whyNotOthers:

## Book Rhythm
pageCount:
opening:
quietBeats:
interactiveBeats:
turningPoint:
ending:
motionBalance:

## Page Directions
### page_id
pageRole:
readerExperience:
privateAnchor:
feltReason:
material:
copyVoice:
mechanismOrStatic:
mechanismPayoff:
whyItFits:
initialState:
revealedState:
sourceAndTruth:
risk:
userConfirmationNeeded:

## Editorial Review
whatFeelsHuman:
whatFeelsOnlyForThisPerson:
whatFeelsEmpathetic:
whereToBeSentimental:
whatFeltDryAndWasChanged:
mechanismDensity:
quietPageReasoning:
copyRisks:

## Production QA
validation:
semanticSnapshot:
renderReview:
interactionRisk:
```

## Material Reading

素材阅读不是素材清单。要判断素材在礼物里的私人价值：

- `mustUse`：没有它，书的承诺会塌掉。
- `supporting`：能加强某页，但不必单独成页。
- `maybeLater`：真实但当前节奏里用不上；不要硬塞。
- `riskyOrUnconfirmed`：容易引入未确认地点、关系、情绪或素材 description 的内容。
- `senderBias`：为什么制作者可能偏偏舍不得这张。
- `readerReaction`：收礼人看到时可能会笑、停顿、害羞、想起当时，还是可能无感。
- `sentimentalEvidence`：如果这张素材适合煽情，支撑情绪的具体证据是什么；没有证据就不要硬煽。

可以为了礼物书的集中度少用素材，但必须在 notes 里说明取舍。

## Gift Brief

Gift Brief 决定整本书的导演方向：

- 这份礼物的 Gift Soul 是什么？如果一句话说不清，先不要排页。
- 用户在这份礼物里可能有什么不好直接说出口、但礼物可以帮 TA 说出来的心意？哪些地方应该大胆煽情，哪些地方需要轻一点、不要替 TA 说满？
- 这本书送给谁？如果未知，写未确认并保持中性称呼。
- 这是生日、旅行、纪念日、毕业、告别、感谢、回忆整理，还是用户未说明？
- 观看者应该感到：被记得、被逗笑、被安慰、被认真对待、一起回到某段时间，还是别的？
- 语气是克制、轻松、玩心、温柔、郑重、日记感，还是混合？
- 哪些内容不能推断？

## Creative Treatments

在生成页前，先想“这本书可以怎么被读”。常见方向：

- **路线型**：适合旅行、时间线、移动、从出发到抵达。
- **收藏型**：适合票根、聊天、小物、pose 组、碎片记忆。
- **信件型**：适合送礼、告别、感谢、生日，但正文需要用户原文或确认。
- **通关/任务型**：适合用户明确喜欢游戏感；要少用主题词，避免每页都喊 Level。
- **安静回望型**：适合老照片、亲人、成长、纪念；多用静态和留白。
- **同伴日记型**：适合朋友旅行、日常小片段；文案应像轻声记账，不像广告语。

如果用户没有要求多个方案，agent 可以自选一个 chosen treatment，但必须写明为什么选它、删掉了什么冲动。

## Book Rhythm

一本礼物书通常需要：

- 一个入口或定调。
- 一两个真实证据锚点。
- 至少 1 页停顿或呼吸页，可以是 `emotion-static`、`polaroid` 或低互动短句页。
- 必要时加入互动展开页，用来揭示、收纳、对照或回看。
- 一个收束，通常比中段更安静。

不要连续堆满强互动。连续 3 页都需要点击/拖动时，重新考虑节奏。

## Page Direction

每页先回答“读者体验”，再选模板：

```text
pageRole:
readerExperience:
privateAnchor:
material:
copyVoice:
mechanismOrStatic:
mechanismPayoff:
whyItFits:
initialState:
revealedState:
sourceAndTruth:
risk:
userConfirmationNeeded:
```

- `readerExperience`：翻到这页时，观看者应该停一下、笑一下、想起某个动作、还是进入下一段。
- `privateAnchor`：这页为什么只有这个收礼人/这段关系适合看到。
- `feltReason`：这页为什么会让人有一点感觉，而不是只是在展示素材。
- `copyVoice`：朋友之间、家人之间、恋人之间、中性记录、轻松玩笑、克制旁白。
- `mechanismOrStatic`：写 templateId，也写为什么不是另一个更花的机关。
- `mechanismPayoff`：操作前后读者多获得了什么情绪，不只是“能拖动/能展开”。
- `sourceAndTruth`：说明文案来自用户事实、素材事实、metadata、视觉推断还是 AI 建议。
- `asset.suggestedUses` 只是素材可能适合的用途提示，不是机关 templateId；页面机关必须来自当前机制目录。

## 文案写法

- 优先短、具体、留白。不要把素材 description 改写成正文。
- 可以煽情，但要有来处。强情绪最好从一个具体动作、物件、照片细节、用户原话或已确认关系里长出来。
- 少用“我们一起走过”“珍贵回忆”“永远记得”这类泛词，除非用户原文就是这样，或这句话已经被更具体的私人细节托住。
- 避免元叙述：不要写“这一页用来”“为了避免像 PPT”“作为素材展示”“这里安排一个机关”。
- 一句话拿掉名字后还能送给别人，通常就不够私人。
- 主题词要克制：可以有“通关”这个整体隐喻，但不要每页都写 Level、进度、完成。
- AI 可以提供漂亮、动情、甚至煽情的句子，但要保持未确认；如果句子暗示私人情绪，必须提醒用户确认。
- 一页只做一件事，不要同时说明所有素材。

## 机关与静态页选择

- 先判断记忆动作，再选模板：打开、翻面、抽出、展开、定格、停顿。
- `emotion-static` 是正当页面机制，适合章节呼吸、余味、安静短句、礼物感。它不是缺素材占位。
- `polaroid` 适合一张有力量的照片；不要因为“只用一张”就自动认为质量差。
- 多素材页需要顺序或共同问题；没有顺序时，优先收纳或静态拼接，不要强行风琴。
- 如果某模板会 fallback 到 asset.description，必须补可见短句槽或换模板。

## Editorial Review

写入前必须做一轮编辑审查：

- 这本书像不像给具体的人看的礼物？
- 有没有至少一个安静停顿？
- 哪些文案像素材报告或主题口号？删或改。
- 哪个机关只是为了热闹？换成更安静的页。
- 默认态是否已经有吸引力，而不是必须点击后才成立？
- 结尾是否有余味？如果最后照片已经强，不要再堆复杂机关。

不通过时先自修，再进入写入。

## Production QA

生产阶段严格遵守 `nepal-memory-production-tools`。内部记录检查结果，但最终回复按 `nepal-memory-book` 的用户可见语言转成创作语言：这版想送出什么感觉、哪些句子需要用户确认、建议先翻看哪些页。

## 最小 Page 草稿

生成 Page 时遵守当前 app schema、项目页面契约和当前机制目录返回的 slot。最小合法 Page 草稿模板：

```json
{
  "id": "page_short_slug",
  "order": 0,
  "title": { "value": "页面标题", "origin": "ai", "confirmedByUser": false },
  "chapter": { "value": "章节节奏", "origin": "ai", "confirmedByUser": false },
  "story": { "value": "真实事实或明确标注的 AI 组织性文字", "origin": "ai", "confirmedByUser": false },
  "mechanism": {
    "id": "mech_short_slug",
    "templateId": "emotion-static",
    "content": {},
    "skin": { "id": "default" }
  },
  "createdAt": "2026-05-25T00:00:00.000Z",
  "updatedAt": "2026-05-25T00:00:00.000Z"
}
```
