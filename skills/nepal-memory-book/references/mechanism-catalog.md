# 机关目录

选择页面机关，或填写 `mechanism.content` 与 `mechanism.skin` 时，使用这份目录。

应用里的事实源是 `src/shared/mechanisms/templates.ts`；本目录是面向 skill 的摘要，必须与该文件保持一致。

槽位标记：`slotId(标签, 类型, 是否必填, 来源要求[, 数量])`。
内容槽写入 `mechanism.content`。外观槽和装饰槽写入 `mechanism.skin.overrides`；不要把外观或装饰素材放入 `mechanism.content`。内容素材引用必须使用 `source: "project"`；builtin 引用只用于默认外观或明确的视觉覆盖。

## cover - 封面页

- 页面角色：全书的入口和承诺。
- 适合用于：开场、收件人、整体语气。
- 选择条件：第一页或章节开场需要标题、封面图和一句定调文案。
- 避免用于：页面需要承载多张素材、长段记忆文字或结尾总结。
- 交互：点击。难度：1。
- 内容槽：
  - `coverImage(封面图, asset, required, any)`
  - `bookTitle(书名, text, required, any)`
  - `subtitle(副标题, text, optional, any)`
  - `openingHint(进入提示, text, optional, any)`
- 外观槽：无。
- 装饰槽：无。

## flip - 翻翻页

- 页面角色：轻巧的正反面揭示，通常正面俏皮，背面更真诚。
- 适合用于：聊天截图、隐藏文字、对照关系。
- 选择条件：一个短笑点、照片正反面的留言，或前后对比需要快速揭示。
- 避免用于：内容需要连续展开、素材需要成组呈现，或需要一封完整长信。
- 交互：点击。难度：1。
- 内容槽：
  - `frontContent(正面内容, text, required, any)`
  - `backContent(背面内容, text, required, any)`
  - `flipHint(翻开提示, text, optional, any)`
- 外观槽：无。
- 装饰槽：无。

## envelope - 信封页

- 页面角色：更慢、更正式的一封私密信件。
- 适合用于：长信、祝福、正式表达。
- 选择条件：用户提供了完整信件、感谢、道歉、毕业寄语或生日祝福的源文字。
- 避免用于：没有用户源文本，或信件正文尚未获得明确确认。
- 交互：点击。难度：2。
- 内容槽：
  - `envelopeLabel(信封标签, text, required, any)`
  - `letterTitle(信件标题, text, required, any)`
  - `letterBody(信件正文, text, required, user)`
- 外观槽：无。
- 装饰槽：
  - `sealDecoration(封口装饰, asset, optional, any)`

## pocket - 口袋页

- 页面角色：把零散证据收进一个小纸袋。
- 适合用于：照片组、票据、截图、碎片化记忆。
- 选择条件：2 到 5 个素材共享同一主题，但不需要严格顺序。
- 避免用于：素材本身构成清晰的有序旅程；这种情况使用 `accordion`。
- 注意：`cardNote` 是整页共享文字，不是每张卡片各自的文字；多素材需要逐张不同配文时不要选 `pocket`。
- 交互：点击。难度：2。
- 内容槽：
  - `pocketItems(口袋素材, assetGroup, optional, any, 1-5)`
  - `pocketLabel(口袋标签, text, optional, any)`
  - `cardNote(抽出卡片文字, text, optional, any)`
  - `pocketHint(抽卡提示, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `pocketBack(口袋后片, asset, optional, any)`
  - `pocketFront(口袋前片, asset, optional, any)`
- 装饰槽：
  - `cardFrame(卡片框, asset, optional, any)`

## accordion - 风琴展开页

- 页面角色：把一段连续经历展开成几折面板。
- 适合用于：连续记忆、旅行片段、关系时间线、照片组。
- 选择条件：3 到 5 个素材之间有顺序、阶段、路线移动或关系推进；渲染会呈现 5 折，素材或每折短句不足时会出现空折或无意义折页。
- 避免用于：素材只是松散合集，没有顺序线索。
- 交互：拖拽。难度：2。
- 内容槽：
  - `accordionItems(风琴素材组, assetGroup, optional, any, 2-5)`
  - `foldCaptions(每折短句, text, optional, any)`
  - `closingNote(最后一折隐藏话, text, optional, any)`
  - `pullHint(展开提示, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
- 装饰槽：无。

## pull-tab - 礼盒抽拉页

- 页面角色：通过抽出隐藏卡片制造惊喜。
- 适合用于：惊喜、隐藏角色、礼物。
- 选择条件：生日、礼物、支持、可爱角色登场，或一个俏皮惊喜时刻很重要。
- 避免用于：页面需要严肃长文、时间线，或需要仔细查看真实照片。
- 交互：拖拽。难度：2。
- 内容槽：
  - `pullHint(抽拉提示, text, optional, any)`
  - `pullCard(隐藏卡片, asset, optional, any)`
  - `pullCardText(卡片竖排文字, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `giftPocket(礼盒口袋, asset, optional, any)`
  - `guideStrip(顶部盒盖, asset, optional, any)`
- 装饰槽：
  - `ribbonBow(蓝色蝴蝶结, asset, optional, any)`

## fortune-draw - 抽签页

- 页面角色：把一句短祝愿做成仪式感抽签。
- 适合用于：幸运签、祝福、仪式感。
- 选择条件：页面需要短祝福、鼓励、生日愿望或章节开场的好运符。
- 避免用于：页面叙述真实事件，或包含多张素材；签文必须保持简短。
- 交互：拖拽。难度：2。
- 内容槽：
  - `drawHint(抽签提示, text, optional, any)`
  - `fortuneText(签文, text, required, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `fortuneBox(完整抽签盒, asset, optional, any)`
  - `fortuneBoxBack(签盒后槽, asset, optional, any)`
  - `fortuneBoxFront(签盒前挡, asset, optional, any)`
  - `fortuneBoxLid(签盒口沿, asset, optional, any)`
  - `fortuneStick(木签, asset, optional, any)`
- 装饰槽：无。

## polaroid - 拍立得页

- 页面角色：让一张关键照片成为记忆锚点。
- 适合用于：照片、毕业瞬间、背面留言。
- 选择条件：一张有力量的照片、合照、瞬间或场景值得被单独框住。
- 避免用于：没有照片，或很多素材需要同等权重。
- 交互：点击。难度：2。
- 内容槽：
  - `photoAsset(拍立得照片, asset, required, any)`
  - `photoCaption(照片短句, text, required, any)`
  - `dateLabel(日期标签, text, optional, any)`
  - `backNote(背面隐藏话, text, optional, any)`
  - `shutterHint(快门提示, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
- 装饰槽：无。

## retro-gachapon - 复古扭蛋机

- 页面角色：把一句短祝愿或秘密小纸条变成扭蛋惊喜。
- 适合用于：随机惊喜、短祝福、小纸条、轻松仪式。
- 选择条件：生日祝愿、鼓励、私人暗号或轻盈的章节转场，适合以胶囊惊喜出现。
- 避免用于：页面需要长文、真实材料审阅、照片展示或连续叙事。
- 交互：拖拽。难度：2。
- 内容槽：
  - `machineLabel(机器标签, text, optional, any)`
  - `pullHint(拉杆提示, text, optional, any)`
  - `capsuleText(胶囊纸条, text, required, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `machineBody(扭蛋机机身, asset, optional, any)`
  - `glassDome(玻璃球仓, asset, optional, any)`
  - `lever(拉杆, asset, optional, any)`
  - `capsule(胶囊, asset, optional, any)`
  - `tray(出货托盘, asset, optional, any)`
- 装饰槽：无。

## scratch-card - 刮刮卡

- 页面角色：把一句短消息、日期或奖品文案藏在可刮开的涂层下。
- 适合用于：隐藏短句、日期、奖品文案、即时揭晓。
- 选择条件：短奖励、日期、私人暗号或愿望券需要通过拖拽被发现。
- 避免用于：页面需要长文、照片、多段记忆素材，或随机多选结果。
- 交互：拖拽。难度：2。
- 内容槽：
  - `scratchTitle(刮卡标题, text, optional, any)`
  - `scratchHint(刮开提示, text, optional, any)`
  - `hiddenText(隐藏短句, text, required, any)`
  - `dateLabel(日期标签, text, optional, any)`
  - `prizeText(奖品文案, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `coatingTexture(刮开涂层, asset, optional, any)`
- 装饰槽：无。

## lucky-wheel - 幸运转盘

- 页面角色：把多个短选项变成一次带权重感的旋转，最后用纸条揭示结果。
- 适合用于：随机感、短选项、奖励、选择。
- 选择条件：3 到 8 个短选项、每日奖励、私人暗号或小型纪念任务需要一点玩心和悬念。
- 避免用于：页面需要长文、真实记忆素材，或单条手动揭示的消息。
- 交互：拖拽。难度：2。
- 内容槽：
  - `wheelTitle(转盘标题, text, optional, any)`
  - `spinHint(转动提示, text, optional, any)`
  - `wheelOptions(转盘选项, text, required, any)`
  - `resultText(中奖纸条, text, required, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `wheelTexture(转盘纸面, asset, optional, any)`
- 装饰槽：无。

## like-button - 点赞机关页

- 页面角色：通过可爱的点击点赞，让一个小瞬间被主动肯定。
- 适合用于：鼓励、加油、轻松夸赞、俏皮安慰。
- 选择条件：一句夸奖、支持信息、表演、考试、共同创作或日常小胜利，需要一个可见的点赞回应。
- 避免用于：页面需要长文、多段记忆素材、连续叙事或随机结果。
- 交互：点击。难度：1。
- 内容槽：
  - `likeTitle(点赞标题, text, optional, any)`
  - `likePrompt(点赞前短句, text, optional, any)`
  - `likeResponse(点赞回应, text, required, any)`
  - `likeHint(点赞提示, text, optional, any)`
- 外观槽：无。
- 装饰槽：无。

## calendar-tear - 日历撕页

- 页面角色：让某个具体日期被保存，并在撕开后显露。
- 适合用于：纪念日、日期、短隐藏留言、一张可选照片揭示。
- 选择条件：单个日期承载情绪重点，例如 5.20、生日、毕业日或初见日。
- 避免用于：没有有意义的日期、文本很长，或页面需要很多素材。
- 交互：拖拽。难度：2。
- 内容槽：
  - `dateLabel(日历日期, text, required, any)`
  - `revealText(隐藏留言, text, required, any)`
  - `revealPhoto(隐藏照片, asset, optional, any)`
  - `tearHint(撕页提示, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `calendarPaper(日历纸面, asset, optional, any)`
  - `bindingStrip(顶部装订条, asset, optional, any)`
- 装饰槽：无。

## love-letter-mailbox - 信箱情书

- 页面角色：把一封短信藏进复古信箱。
- 适合用于：短情书、温柔告白、纪念日、暖意揭示。
- 选择条件：2 到 4 行文字适合被设计成一封私密投递来的信。
- 避免用于：页面需要照片、票据记忆、随机多封信，或正式长信。
- 交互：点击。难度：2。
- 内容槽：
  - `mailboxLabel(信箱标签, text, optional, any)`
  - `openHint(开信提示, text, optional, any)`
  - `letterTitle(信纸标题, text, optional, any)`
  - `letterBody(情书正文, text, required, any)`
  - `signature(落款, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `mailboxBody(信箱主体, asset, optional, any)`
  - `mailboxDoor(信箱门板, asset, optional, any)`
  - `mailboxFlag(信箱小旗, asset, optional, any)`
  - `envelopeBack(信封后片, asset, optional, any)`
  - `envelopeFlap(信封封口, asset, optional, any)`
  - `envelopeFront(信封前片, asset, optional, any)`
  - `letterPaper(展开信纸, asset, optional, any)`
- 装饰槽：无。

## wish-bottle - 许愿瓶

- 页面角色：从玻璃瓶中释放一个柔软愿望。
- 适合用于：愿望、祝福、梦幻揭示、一张可藏进纸卷的可选照片。
- 选择条件：一个短愿望、承诺、祝福或秘密适合以飘出并展开的方式出现。
- 避免用于：页面需要正式长信、时间线或很多照片。
- 交互：拖拽。难度：2。
- 内容槽：
  - `wishText(愿望文字, text, required, any)`
  - `wishPhoto(愿望照片, asset, optional, any)`
  - `bottleLabel(瓶身标签, text, optional, any)`
  - `openHint(开瓶提示, text, optional, any)`
  - `signature(纸卷落款, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `bottleBack(玻璃瓶后层, asset, optional, any)`
  - `bottleFront(玻璃瓶前层, asset, optional, any)`
  - `cork(瓶塞, asset, optional, any)`
  - `scrollPaper(纸卷纹理, asset, optional, any)`
- 装饰槽：无。

## open-window - 开窗页

- 页面角色：把想看见的风景藏在窗后。
- 适合用于：隐藏风景、想念、毕业分别、看见某个人。
- 选择条件：揭示内容是一处景、一个地点、一张照片，或窗户意象很强的图片。
- 避免用于：揭示主要是文字秘密；这种情况使用 `light-reveal` 或 `flip`。
- 交互：点击。难度：2。
- 内容槽：
  - `windowImage(展开后图片, asset, required, any)`
  - `windowTitle(窗上标题, text, optional, any)`
  - `leftDoorText(左窗扇文字, text, optional, any)`
  - `rightDoorText(右窗扇文字, text, optional, any)`
  - `insideNote(窗内短句, text, optional, any)`
  - `openHint(开窗提示, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `windowFrame(窗框, asset, optional, any)`
  - `windowLeftDoor(左窗扇, asset, optional, any)`
  - `windowRightDoor(右窗扇, asset, optional, any)`
- 装饰槽：
  - `noteStrip(底部纸条, asset, optional, any)`

## light-reveal - 光照揭示页

- 页面角色：在普通表面之下揭示隐藏心意。
- 适合用于：隐藏短句、日常时刻、慢慢发现。
- 选择条件：一个秘密、迟到的告白、小小心意或隐藏情绪，适合通过移动光源被找到。
- 避免用于：文字很长，或存在多条消息。
- 交互：拖拽。难度：2。
- 内容槽：
  - `backgroundAsset(背景素材, asset, required, any)`
  - `darkLayerText(明面短句, text, required, any)`
  - `revealText(光照显露文字, text, required, any)`
  - `revealHint(交互提示, text, optional, any)`
- 外观槽：无。这里的 `backgroundAsset` 是故事内容，不是外观。
- 装饰槽：无。

## film-projector - 老式放映机

- 页面角色：像老电影场景一样投映一张照片和几句短字幕。
- 适合用于：照片加隐藏短句、氛围、电影感记忆、安静告白。
- 选择条件：一张情绪强的照片，适合配合 2 到 5 句字幕式短句被揭示。
- 避免用于：页面需要长信或一组多照片序列；这种情况使用 `envelope`、`accordion` 或 `stop-motion-fireworks`。
- 交互：点击。难度：3。
- 内容槽：
  - `projectedPhoto(幕布照片, asset, required, any)`
  - `filmLines(胶片短句, text, required, any)`；用换行分隔投影字幕帧。
  - `playHint(播放提示, text, optional, any)`
- 外观槽：无。放映机、光束、幕布、尘埃和胶片颗粒由渲染器绘制。
- 装饰槽：无。

## piano - 钢琴机关页

- 页面角色：把共同旋律或音乐线索变成可弹奏的瞬间。
- 适合用于：音乐、童年旋律、漂浮音符、可点击演奏。
- 选择条件：用户提供了歌曲、旋律、音乐课、演唱会、应援歌或已知曲目。
- 避免用于：没有音乐线索；不要把共享歌曲编造成事实。
- 交互：点击。难度：2。
- 设置：
  - `mechanism.settings.songId`：取值为 `birthday`、`bumblebee`、`canon-in-d`、`farewell`、`greensleeves`、`ode-to-joy`、`twinkle`、`two-tigers` 之一。
- 内容槽：
  - `songTitle(曲名, text, optional, any)`
  - `captionText(旋律短句, text, optional, any)`
  - `playHint(播放提示, text, optional, any)`
- 外观槽：无。
- 装饰槽：无。

## emotion-static - 情绪静态页

- 页面角色：一页安静停顿，给情绪留出呼吸。
- 适合用于：短句、情绪、留白、日记感。
- 选择条件：某一章节需要视觉停顿、情绪余味、纯文字结尾，或前后页机关较密需要换气。
- 避免用于：存在明确的交互揭示、集合或序列，且互动会让记忆更好被看见；不要把它当缺素材占位。
- 交互：无。难度：1。
- 设置：
  - `mechanism.settings.emotionStaticVariant`：取值为 `apple-frame`、`bandaged-heart`、`hourglass-flower`、`star-cat-cheer`、`blue-night-wave`、`butterfly-heart`、`seaside-shell`、`mountain-lake-dawn`、`river-valley-trail`、`seasonal-meal-grid`、`kitchen-supper-window`、`wind-flower-moon`、`snow-moon-letter` 之一。
- 内容槽：
  - `headline(醒目短句, text, optional, any)`
  - `body(情绪正文, text, optional, any)`
  - `tinyNote(角落小字, text, optional, any)`
- 外观槽：无。
- 装饰槽：无。

## stop-motion-fireworks - 定格烟花总结页

- 页面角色：作为完成仪式，庆祝并回看前面的内容。
- 适合用于：阶段总结、机关回顾、完成仪式。
- 选择条件：结尾或章节收束可以复用一组已有意义的项目，并把它们变成庆祝。
- 避免用于：前段的普通内容页，或没有任何可总结项目。
- 交互：拖拽。难度：3。
- 内容槽：
  - `summaryItems(烟花总结素材, assetGroup, required, any, 1-6)`
  - `summaryIntro(总结引言, text, optional, any)`
  - `freezeNote(定格短句, text, optional, any)`
  - `launchHint(点燃提示, text, optional, any)`
  - `finalSealText(完成章文字, text, optional, any)`
- 外观槽：
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `fuseStrip(引线, asset, optional, any)`
  - `filmTimeline(底部胶片, asset, optional, any)`
- 装饰槽：
  - `finalSeal(完成章, asset, optional, any)`
