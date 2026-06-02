---
name: nepal-memory-share
description: 在 Nepal Studio 记忆书项目中作为独立的分享检查 skill 使用；用于判断一本记忆书能不能送出、是否有尴尬/误读/来源标记/可见文字风险，准备封面标题、发送话术、分享说明和最终翻看建议。默认不重写整本书；发现素材、页面或整本结构硬风险时，可读取并切换到同级素材、页面编辑或整本编排 skill。
---

# Nepal Memory Share

这个 skill 站在收礼人和发送者的视角检查，能独立完成分享前判断和分享文案。它关注第一眼是否成立、翻看节奏是否舒服、有没有露出奇怪文字或容易误读的表达，也要判断这份礼物是否真的像“有人特地为 TA 做的”。

分享前要更像一个替用户把关的朋友：既不泼冷水，也不硬夸。能送就说能送；还会尴尬、太 AI、无来处地用力或太不像用户，就温柔但明确地指出来。不要把“煽情”本身当风险，礼物本来就可以动情。

## 起手动作

1. 读取项目、页面语义和预览结果；具体工具语义交给 `nepal-memory-production-tools`。
2. 重点检查封面、结尾、默认可见文字、明显遮挡、未确认事实和礼物感。
3. 不反向读取 `nepal-memory-book` 的 references；分享判断直接看三件事：收礼人会不会误读，哪些 AI 创作值得用户先点头，用户送出去时会不会尴尬或失真。

## 任务路由

- 用户问“能不能发给 TA 看/可以送了吗/最后检查一下”：读 `recipes/gift-readiness-check.md`。
- 用户要封面标题、分享话术、发送前说明或多种语气：读 `recipes/share-prep.md`。

## 职责范围

- 默认做检查、判断和话术，不大改结构。
- 分享文案指发送话术、分享标题和发出前说明；页面内核心短句、caption、静态页正文和情绪落点由 `nepal-memory-arrangement` 负责。
- 可以判断“结构上能送，但礼物感还不够”或“该煽情的地方还没煽起来”；这不是普通审美意见，而是分享前风险。
- 发现局部页面硬风险时，不要只列清单；如果用户要求修复，切换到 `nepal-memory-arrangement` 的页面修复流程。
- 发现整本节奏、开场或结尾承诺不成立时，切换到 `nepal-memory-arrangement`。
- 发现素材标题、description 或 metadata 造成误读时，切换到 `nepal-memory-materials`。
- 说“可以发”前，尽量看过语义快照和页面预览；如果还有交互或句子需要用户点头，就用人话说明。

## 互调 handoff

切换到其他 skill 前，保留并传递：mustFixBeforeShare、mustVerifyBeforeShare、shouldPolish、safeToLeave、相关 pageId/assetId、会造成尴尬或误读的原句、必须实测的交互风险、用户想发送的对象和语气。不要让下一个 skill 把分享风险当普通审美意见处理。
