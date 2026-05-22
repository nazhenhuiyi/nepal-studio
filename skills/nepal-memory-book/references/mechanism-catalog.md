# Mechanism Catalog

Use this catalog when choosing a page mechanism or filling `mechanism.content`
and `mechanism.skin`.

The source of truth in the app is `src/shared/mechanisms/templates.ts`; this
catalog is the skill-facing summary and must stay aligned with that file.

Slot notation: `slotId(label, type, required, provenance[, count])`.
Content slots are written to `mechanism.content`. Skin and decoration slots are
written to `mechanism.skin.overrides`; never put skin or decoration assets in
`mechanism.content`. Content asset refs must use `source: "project"`; builtin
refs are only for default skins or explicit visual overrides.

## cover - 封面页

- Page role: entrance and promise for the whole book.
- Best for: opening, recipient, overall tone.
- Choose when: first page or section opener needs a title, cover image, and one tone-setting line.
- Avoid when: the page needs many assets, long memory text, or an ending summary.
- Interaction: click. Difficulty: 1.
- Content slots:
  - `coverImage(封面图, asset, required, any)`
  - `bookTitle(书名, text, required, any)`
  - `subtitle(副标题, text, optional, any)`
  - `openingHint(进入提示, text, optional, any)`
- Skin slots: none.
- Decoration slots: none.

## flip - 翻翻页

- Page role: a small front/back reveal, often a playful surface and a more sincere back.
- Best for: chat screenshots, hidden words, contrast.
- Choose when: one short joke, photo-front/back note, or before/after comparison needs a quick reveal.
- Avoid when: content needs continuous expansion, grouped assets, or a full letter.
- Interaction: click. Difficulty: 1.
- Content slots:
  - `frontContent(正面内容, text, required, any)`
  - `backContent(背面内容, text, required, any)`
  - `flipHint(翻开提示, text, optional, any)`
- Skin slots: none.
- Decoration slots: none.

## envelope - 信封页

- Page role: a slower and more formal private letter.
- Best for: long letters, blessings, formal expression.
- Choose when: the user has source wording for a complete letter, thanks, apology, graduation note, or birthday wish.
- Avoid when: there is no user source text or explicit confirmation for the letter body.
- Interaction: click. Difficulty: 2.
- Content slots:
  - `envelopeLabel(信封标签, text, required, any)`
  - `letterTitle(信件标题, text, required, any)`
  - `letterBody(信件正文, text, required, user)`
- Skin slots: none.
- Decoration slots:
  - `sealDecoration(封口装饰, asset, optional, any)`

## pocket - 口袋页

- Page role: collect loose evidence into a small paper pocket.
- Best for: photo groups, tickets, screenshots, fragmented memories.
- Choose when: 2-5 assets share a theme but do not require strict sequence.
- Avoid when: the assets form a clear ordered journey; use `accordion` instead.
- Interaction: click. Difficulty: 2.
- Content slots:
  - `pocketItems(口袋素材, assetGroup, optional, any, 1-5)`
  - `pocketLabel(口袋标签, text, optional, any)`
  - `cardNote(抽出卡片文字, text, optional, any)`
  - `pocketHint(抽卡提示, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `pocketBack(口袋后片, asset, optional, any)`
  - `pocketFront(口袋前片, asset, optional, any)`
- Decoration slots:
  - `cardFrame(卡片框, asset, optional, any)`

## accordion - 风琴展开页

- Page role: unfold a continuous experience across several panels.
- Best for: continuous memory, trip fragments, relationship timeline, photo groups.
- Choose when: 3-5 assets have order, stages, route movement, or relationship progression.
- Avoid when: assets are just a loose collection with no sequence clues.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `accordionItems(风琴素材组, assetGroup, optional, any, 2-5)`
  - `foldCaptions(每折短句, text, optional, any)`
  - `closingNote(最后一折隐藏话, text, optional, any)`
  - `pullHint(展开提示, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
- Decoration slots: none.

## pull-tab - 礼盒抽拉页

- Page role: a surprise revealed by pulling a hidden card.
- Best for: surprise, hidden character, gift.
- Choose when: birthdays, gifts, support, cute character reveals, or a playful surprise moment matters.
- Avoid when: the page needs serious long text, a timeline, or close inspection of a real photo.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `pullHint(抽拉提示, text, optional, any)`
  - `pullCard(隐藏卡片, asset, optional, any)`
  - `pullCardText(卡片竖排文字, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `giftPocket(礼盒口袋, asset, optional, any)`
  - `guideStrip(顶部盒盖, asset, optional, any)`
- Decoration slots:
  - `ribbonBow(蓝色蝴蝶结, asset, optional, any)`

## fortune-draw - 抽签页

- Page role: turn a short wish into a ritual draw.
- Best for: lucky slips, blessings, ritual feeling.
- Choose when: the page needs a short blessing, encouragement, birthday wish, or stage-opening charm.
- Avoid when: the page narrates real events or contains multiple assets; the fortune text must stay short.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `drawHint(抽签提示, text, optional, any)`
  - `fortuneText(签文, text, required, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `fortuneBox(完整抽签盒, asset, optional, any)`
  - `fortuneBoxBack(签盒后槽, asset, optional, any)`
  - `fortuneBoxFront(签盒前挡, asset, optional, any)`
  - `fortuneBoxLid(签盒口沿, asset, optional, any)`
  - `fortuneStick(木签, asset, optional, any)`
- Decoration slots: none.

## polaroid - 拍立得页

- Page role: make one key photo the memory anchor.
- Best for: photos, graduation moments, back notes.
- Choose when: one strong photo, group photo, moment, or scene deserves a focused frame.
- Avoid when: there is no photo or many assets need equal weight.
- Interaction: click. Difficulty: 2.
- Content slots:
  - `photoAsset(拍立得照片, asset, required, any)`
  - `photoCaption(照片短句, text, required, any)`
  - `dateLabel(日期标签, text, optional, any)`
  - `backNote(背面隐藏话, text, optional, any)`
  - `shutterHint(快门提示, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
- Decoration slots: none.

## retro-gachapon - 复古扭蛋机

- Page role: turn one short wish or secret note into a capsule toy surprise.
- Best for: random surprises, short blessings, small notes, playful rituals.
- Choose when: a birthday wish, encouragement, private code word, or light section transition should arrive as a capsule surprise.
- Avoid when: the page needs long text, real material review, photo display, or continuous narrative.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `machineLabel(机器标签, text, optional, any)`
  - `pullHint(拉杆提示, text, optional, any)`
  - `capsuleText(胶囊纸条, text, required, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `machineBody(扭蛋机机身, asset, optional, any)`
  - `glassDome(玻璃球仓, asset, optional, any)`
  - `lever(拉杆, asset, optional, any)`
  - `capsule(胶囊, asset, optional, any)`
  - `tray(出货托盘, asset, optional, any)`
- Decoration slots: none.

## scratch-card - 刮刮卡

- Page role: hide one short message, date, or prize copy under a scratch-off coating.
- Best for: hidden phrases, dates, prize copy, instant reveals.
- Choose when: a short reward, date, private code, or wish coupon should be discovered by dragging.
- Avoid when: the page needs long text, photos, multiple memory assets, or a random multi-option result.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `scratchTitle(刮卡标题, text, optional, any)`
  - `scratchHint(刮开提示, text, optional, any)`
  - `hiddenText(隐藏短句, text, required, any)`
  - `dateLabel(日期标签, text, optional, any)`
  - `prizeText(奖品文案, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `coatingTexture(刮开涂层, asset, optional, any)`
- Decoration slots: none.

## lucky-wheel - 幸运转盘

- Page role: turn several short options into a weighted spin, then reveal the final result as a paper slip.
- Best for: random feeling, short options, rewards, choices.
- Choose when: 3-8 short options, a daily reward, private code, or small anniversary task needs playful suspense.
- Avoid when: the page needs long text, real memory assets, or a single manually uncovered message.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `wheelTitle(转盘标题, text, optional, any)`
  - `spinHint(转动提示, text, optional, any)`
  - `wheelOptions(转盘选项, text, required, any)`
  - `resultText(中奖纸条, text, required, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `wheelTexture(转盘纸面, asset, optional, any)`
- Decoration slots: none.

## like-button - 点赞机关页

- Page role: make one small moment feel actively affirmed through a cute click-to-like interaction.
- Best for: encouragement, cheering, light praise, playful reassurance.
- Choose when: a compliment, support message, performance, exam, shared creation, or tiny everyday win should receive a visible thumbs-up.
- Avoid when: the page needs long text, multiple memory assets, continuous narrative, or a random result.
- Interaction: click. Difficulty: 1.
- Content slots:
  - `likeTitle(点赞标题, text, optional, any)`
  - `likePrompt(点赞前短句, text, optional, any)`
  - `likeResponse(点赞回应, text, required, any)`
  - `likeHint(点赞提示, text, optional, any)`
- Skin slots: none.
- Decoration slots: none.

## calendar-tear - 日历撕页

- Page role: make one specific day feel saved and uncovered.
- Best for: anniversaries, dates, short hidden notes, one optional photo reveal.
- Choose when: a single date such as 5.20, a birthday, graduation day, or first-meeting day carries the emotional point.
- Avoid when: there is no meaningful date, the text is long, or the page needs many assets.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `dateLabel(日历日期, text, required, any)`
  - `revealText(隐藏留言, text, required, any)`
  - `revealPhoto(隐藏照片, asset, optional, any)`
  - `tearHint(撕页提示, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `calendarPaper(日历纸面, asset, optional, any)`
  - `bindingStrip(顶部装订条, asset, optional, any)`
- Decoration slots: none.

## love-letter-mailbox - 信箱情书

- Page role: hide a short love letter in a vintage mailbox.
- Best for: short love letters, gentle confessions, anniversaries, warm reveals.
- Choose when: 2-4 lines should feel delivered as a private letter.
- Avoid when: the page needs photos, ticket memories, random multiple letters, or a long formal letter.
- Interaction: click. Difficulty: 2.
- Content slots:
  - `mailboxLabel(信箱标签, text, optional, any)`
  - `openHint(开信提示, text, optional, any)`
  - `letterTitle(信纸标题, text, optional, any)`
  - `letterBody(情书正文, text, required, any)`
  - `signature(落款, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `mailboxBody(信箱主体, asset, optional, any)`
  - `mailboxDoor(信箱门板, asset, optional, any)`
  - `mailboxFlag(信箱小旗, asset, optional, any)`
  - `envelopeBack(信封后片, asset, optional, any)`
  - `envelopeFlap(信封封口, asset, optional, any)`
  - `envelopeFront(信封前片, asset, optional, any)`
  - `letterPaper(展开信纸, asset, optional, any)`
- Decoration slots: none.

## wish-bottle - 许愿瓶

- Page role: release a soft wish from a glass bottle.
- Best for: wishes, blessings, dreamy reveals, one optional photo tucked into the scroll.
- Choose when: one short wish, promise, blessing, or secret should feel like it floats out and opens.
- Avoid when: the page needs a formal long letter, a timeline, or many photos.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `wishText(愿望文字, text, required, any)`
  - `wishPhoto(愿望照片, asset, optional, any)`
  - `bottleLabel(瓶身标签, text, optional, any)`
  - `openHint(开瓶提示, text, optional, any)`
  - `signature(纸卷落款, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `bottleBack(玻璃瓶后层, asset, optional, any)`
  - `bottleFront(玻璃瓶前层, asset, optional, any)`
  - `cork(瓶塞, asset, optional, any)`
  - `scrollPaper(纸卷纹理, asset, optional, any)`
- Decoration slots: none.

## open-window - 开窗页

- Page role: hide a desired view behind a window.
- Best for: hidden scenery, longing, graduation separation, seeing someone.
- Choose when: the reveal is a view, place, photo, or window-like image.
- Avoid when: the reveal is mainly a text secret; use `light-reveal` or `flip`.
- Interaction: click. Difficulty: 2.
- Content slots:
  - `windowImage(展开后图片, asset, required, any)`
  - `windowTitle(窗上标题, text, optional, any)`
  - `leftDoorText(左窗扇文字, text, optional, any)`
  - `rightDoorText(右窗扇文字, text, optional, any)`
  - `insideNote(窗内短句, text, optional, any)`
  - `openHint(开窗提示, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `windowFrame(窗框, asset, optional, any)`
  - `windowLeftDoor(左窗扇, asset, optional, any)`
  - `windowRightDoor(右窗扇, asset, optional, any)`
- Decoration slots:
  - `noteStrip(底部纸条, asset, optional, any)`

## light-reveal - 光照揭示页

- Page role: reveal hidden feeling under an ordinary surface.
- Best for: hidden short phrases, ordinary days, slow discovery.
- Choose when: a secret, late confession, small intention, or hidden emotion should be found by moving light.
- Avoid when: the text is long or there are multiple messages.
- Interaction: drag. Difficulty: 2.
- Content slots:
  - `backgroundAsset(背景素材, asset, required, any)`
  - `darkLayerText(明面短句, text, required, any)`
  - `revealText(光照显露文字, text, required, any)`
  - `revealHint(交互提示, text, optional, any)`
- Skin slots: none. `backgroundAsset` here is story content, not skin.
- Decoration slots: none.

## film-projector - 老式放映机

- Page role: project one photo and a few short lines like an old film scene.
- Best for: photo plus hidden phrases, atmosphere, cinematic memory, quiet confession.
- Choose when: one emotionally strong photo should be revealed with 2-5 subtitle-like short lines.
- Avoid when: there is a long letter or a sequence of many photos; use `envelope`, `accordion`, or `stop-motion-fireworks`.
- Interaction: click. Difficulty: 3.
- Content slots:
  - `projectedPhoto(幕布照片, asset, required, any)`
  - `filmLines(胶片短句, text, required, any)`; use line breaks to separate projected subtitle frames.
  - `playHint(播放提示, text, optional, any)`
- Skin slots: none. The projector, beam, screen, dust, and film grain are drawn by the renderer.
- Decoration slots: none.

## piano - 钢琴机关页

- Page role: turn a shared melody or music clue into a playable moment.
- Best for: music, childhood melody, floating notes, playable interaction.
- Choose when: the user provided a song, melody, music class, concert, support song, or known tune.
- Avoid when: there is no music clue; do not invent a shared song as fact.
- Interaction: click. Difficulty: 2.
- Settings:
  - `mechanism.settings.songId`: one of `birthday`, `bumblebee`, `canon-in-d`, `farewell`, `greensleeves`, `ode-to-joy`, `twinkle`, `two-tigers`.
- Content slots:
  - `songTitle(曲名, text, optional, any)`
  - `captionText(旋律短句, text, optional, any)`
  - `playHint(播放提示, text, optional, any)`
- Skin slots: none.
- Decoration slots: none.

## emotion-static - 情绪静态页

- Page role: a quiet pause or emotional breathing page.
- Best for: short phrases, emotion, blank space, journaling.
- Choose when: a section needs a visual pause, emotional aftertaste, or text-only ending.
- Avoid when: there is a clear interactive reveal, collection, or sequence that should use another mechanism.
- Interaction: none. Difficulty: 1.
- Settings:
  - `mechanism.settings.emotionStaticVariant`: one of `apple-frame`, `bandaged-heart`, `hourglass-flower`, `star-cat-cheer`, `blue-night-wave`, `butterfly-heart`, `seaside-shell`, `mountain-lake-dawn`, `river-valley-trail`, `seasonal-meal-grid`, `kitchen-supper-window`, `wind-flower-moon`, `snow-moon-letter`.
- Content slots:
  - `headline(醒目短句, text, optional, any)`
  - `body(情绪正文, text, optional, any)`
  - `tinyNote(角落小字, text, optional, any)`
- Skin slots: none.
- Decoration slots: none.

## stop-motion-fireworks - 定格烟花总结页

- Page role: a completion ritual that celebrates and reviews what came before.
- Best for: stage summary, mechanism recap, completion ceremony.
- Choose when: an ending or section close can reuse a group of already meaningful items as celebration.
- Avoid when: it is an early ordinary content page or there are no summary items.
- Interaction: drag. Difficulty: 3.
- Content slots:
  - `summaryItems(烟花总结素材, assetGroup, required, any, 1-6)`
  - `summaryIntro(总结引言, text, optional, any)`
  - `freezeNote(定格短句, text, optional, any)`
  - `launchHint(点燃提示, text, optional, any)`
  - `finalSealText(完成章文字, text, optional, any)`
- Skin slots:
  - `backgroundAsset(纸页背景, asset, optional, any)`
  - `fuseStrip(引线, asset, optional, any)`
  - `filmTimeline(底部胶片, asset, optional, any)`
- Decoration slots:
  - `finalSeal(完成章, asset, optional, any)`
