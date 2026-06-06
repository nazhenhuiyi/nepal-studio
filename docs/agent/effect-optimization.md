# Agent 效果优化方法论草稿

## 背景判断

我们正在进入一个和 AI 或 agent 一起交付产品的阶段。传统软件产品通常追求确定性：同样的输入、同样的代码路径，应该得到同样且准确的输出。工程优化的核心是把需求翻译成稳定逻辑，再通过测试保证行为不回退。

Agent 产品不同。LLM 本身是概率性的、黑盒的，应用方很少能直接修改模型内部机制，只能通过 system instruction、prompt、上下文组织、工具环境、执行流程和评估反馈来影响最终效果。

这意味着软件工程师的工作方式需要发生变化：不只是实现功能，还要像研究员一样设计实验、建立评估集、控制变量、观察结果、持续调优，让一个不确定系统在具体产品目标上逐步收敛。

## 核心观点

Agent 效果优化不是一次性写出“正确逻辑”，而是构建一个可重复的实验系统。

传统软件更接近：

```text
需求 -> 代码 -> 测试 -> 预期输出
```

Agent 产品更接近：

```text
目标 -> 指令/上下文/工具/流程 -> 多次生成 -> 评估 -> 调参 -> 再评估
```

真正的产品资产也不只是 prompt 本身，而是：

- 高质量的 eval 数据集。
- 清晰的评估维度。
- 可复现的实验记录。
- 经过验证的 agent 配置。
- 用户偏好和人工评审结果。
- 失败案例库和回归测试集。

更进一步看，agent 研发的优化对象不只是 prompt，而是一整个运行系统：

- Context engineering：agent 能看到什么、不能看到什么、历史如何压缩、事实来源如何标注。
- Tool/interface design：工具如何命名、参数如何结构化、返回结果如何让 agent 准确理解。
- Orchestration/runtime：哪些流程由代码确定，哪些判断交给模型，什么时候暂停、重试或请求人工确认。
- Trajectory eval：不只评价最终产物，还要评价 agent 的每一步观察、决策、工具调用和修正。
- Failure diagnosis：把失败定位到具体步骤和失败类型，而不是笼统说“模型不行”。
- Data flywheel：把生产中的失败、用户偏好和人工评审反哺回 eval dataset。

Prompt 仍然重要，但它只是 agent 系统里的一个配置项。真正的效果提升，通常来自 prompt、上下文、工具、流程、评估和产品交互一起优化。

## 以记忆书为例

如果我们想优化“帮助用户制作记忆书”的效果，可以用同一个主题创建多组实验。比如同样是一份“给朋友的生日记忆书”素材包，我们让 agent 在不同配置下生成 10 本书草稿。

每本书可以拥有不同的 agent 可控设置：

- system instruction：agent 是采访记者、文学编辑、手账导演，还是事实校验员。
- prompt template：先问问题、先列大纲、先整理时间线，还是直接生成页配方。
- context strategy：给 agent 原始素材、摘要素材、时间线、人物关系，或按章节分批给。
- planning strategy：先产出记忆地图，再生成页序；或先确定情绪主线，再安排机关。
- tool environment：是否允许调用素材识别、图片分析、页面预览、事实检查等工具。
- output constraints：章节数量、每页字段、文案长度、叙事视角、是否允许 AI 建议缺口。
- review loop：是否引入另一个 agent 做事实边界检查、重复度检查、情感一致性检查。

然后对这些产物进行 benchmark，比较哪些配置更接近 Nepal Studio 想要的记忆书质量。

## 业界技术博客的提示

### 1. Agent 系统要先区分 workflow 和 agent

[Anthropic 的 Building Effective Agents](https://www.anthropic.com/research/building-effective-agents) 强调，很多可靠系统并不需要一开始就做完全自主 agent，而是先用更可控的 workflow。常见模式包括 prompt chaining、routing、parallelization、orchestrator-workers、evaluator-optimizer，以及更开放的 autonomous agent。

这对 Nepal Studio 的启发是：不要把“生成一本记忆书”交给一个完全自由行动的 agent。更好的第一版可能是 workflow + 局部 agent 能力：

```text
素材读取 -> 记忆地图 -> 页序规划 -> 页面配方 -> 真实性检查 -> 用户确认
```

其中每一步有明确输入输出。只有当流程中出现开放性判断，比如“这组素材适合什么机关”或“这本书的情绪主线是什么”，才让模型做较自由的推理。

### 2. 不要轻易上多 agent

[Cognition 的 Don't Build Multi-Agents](https://cognition.ai/blog/dont-build-multi-agents) 提醒了一个很实际的问题：多个 agent 之间交接时，往往只传递结论，丢掉了隐藏在过程里的判断、取舍和失败信号。对于长任务，这会造成 context loss、责任不清和决策冲突。

对记忆书创作来说，多 agent 不是天然更好。因为一本书需要强叙事一致性、统一口吻和稳定事实边界。比较合理的划分是：

- 主 director agent：维护全书叙事、页序、风格和素材边界。
- 辅助检查 agent：做事实一致性、缺口识别、重复度、机关可制作性检查。
- 并行探索 agent：只在需要多个创意方案时使用，比如为同一页提出 3 种机关方案。

核心创作链路应该尽量保留完整 trace，避免多个 agent 各自做不可见决策。

### 3. 可靠 agent 更像小型、可恢复的软件流程

[HumanLayer 的 12-Factor Agents](https://www.humanlayer.dev/blog/12-factor-agents) 把生产 agent 讲得很工程化：小而聚焦的 agent、明确的状态、可暂停恢复、关键动作人工确认。它的价值不在某一条规则，而在提醒我们 agent 不是一次性 prompt，而是一个可运行、可中断、可审计的流程。

对 Nepal Studio 来说，agent 不应该一次性把整本书“写完并宣布完成”。更好的状态模型是：

```text
drafting -> needs_user_confirmation -> revised -> ready_for_preview
```

高风险内容，比如私人事实补全、逝者纪念文案、亲密关系描述，都应该进入用户确认状态，而不是直接写入最终书稿。

### 4. 已知流程应该尽量 deterministic

[Microsoft Conductor](https://opensource.microsoft.com/blog/2026/05/14/conductor-deterministic-orchestration-for-multi-agent-ai-workflows/) 的方向很值得注意：多 agent workflow 可以用 YAML 定义，让路由和步骤确定化。这里的关键不是 YAML，而是一个判断：当业务流程已知时，不要让 LLM 动态决定所有路由。

这对我们的启发是，记忆书的生产流程可以由代码固定，模型负责每个步骤里的开放性判断。

```text
代码负责：步骤顺序、schema 校验、素材 ID 校验、状态流转、权限边界。
模型负责：主题提炼、叙事组织、文案改写、机关匹配、缺口说明。
```

### 5. Guardrails 和人类确认是系统设计的一部分

[OpenAI 的 Practical Guide to Building Agents](https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/) 把 tools、guardrails、handoffs、human-in-the-loop 当成 agent 的核心构件，而不是上线后的补丁。

对 Nepal Studio 来说，guardrail 不只是安全过滤，还包括产品信任边界：

- 禁止把未确认推测写成事实。
- 私人事实必须绑定素材来源或用户确认。
- 缺少证据时输出“缺口”，而不是补剧情。
- 用户要求“帮我编一点”时，agent 只能生成可选创意，不应伪装成真实记忆。

## 代表性论文线索

### 1. ReAct：把推理和行动交替记录下来

[ReAct](https://arxiv.org/abs/2210.03629) 的关键不只是“让模型会用工具”，而是让 reasoning、action、observation 交替出现。这样 agent 的过程更可解释，也更容易定位错误。

对 Nepal Studio 来说，trace 可以抽象成：

```text
Observation：读到哪些素材和用户目标
Reasoning summary：当前如何理解关系、情绪和时间线
Action：生成记忆地图 / 绑定素材 / 选择机关 / 请求确认
Observation：工具返回结果或用户反馈
```

最终 eval 不只评书稿，也评这些步骤是否合理。

### 2. Reflexion / Self-Refine：反馈循环有用，但需要外部信号

[Reflexion](https://arxiv.org/abs/2303.11366) 和 [Self-Refine](https://arxiv.org/abs/2303.17651) 都说明，模型可以通过反馈和修正提升 test-time 表现。但这里最重要的前提是：反馈要有质量。没有外部规则、环境结果、人类评审或用户反馈的自我反思，容易变成模型自己说服自己。

因此我们可以让 agent 自检，但自检必须基于外部可见信号：

- 是否引用了真实素材 ID。
- 页面配方是否符合 schema。
- 是否存在未确认私人事实。
- 用户是否接受这段文案。
- 预览页面是否能渲染。

### 3. Voyager：长期能力来自 skill library 和环境反馈

[Voyager](https://arxiv.org/abs/2305.16291) 的启发是，agent 可以通过环境反馈、自验证和可复用 skill library 积累能力。它不是每次从零开始，而是把成功经验沉淀成可检索、可组合的技能。

对 Nepal Studio 来说，可以沉淀的不是“万能 prompt”，而是：

- 某类纪念书的优秀章节结构。
- 某类素材到互动机关的映射经验。
- 某类情绪场景的文案边界。
- 常见失败模式的修正策略。
- 已验证的页面配方模板。

### 4. SWE-agent：工具界面设计会改变 agent 能力上限

[SWE-agent](https://arxiv.org/abs/2405.15793) 提出 agent-computer interface 的概念：agent 面对的工具界面本身，会显著影响它完成任务的能力。

对 Nepal Studio 来说，这意味着不要只暴露一个大而模糊的 `generateBook()`，而是设计 agent 友好的工具接口：

- `listAssets()`：列出素材及来源。
- `createMemoryMap()`：生成结构化记忆地图。
- `bindAssetToPage(pageId, assetId, reason)`：把素材绑定到页面，并记录理由。
- `proposeMechanism(pageId, constraints)`：给页面选择互动机关。
- `checkTruthfulness(bookDraft)`：检查未确认私人事实。
- `requestUserConfirmation(claims)`：把需要确认的事实交给用户。

工具不是后端 API 的简单暴露，而是 agent 的工作界面。

### 5. Agent benchmark：真实环境比单轮问答重要

[AgentBench](https://arxiv.org/abs/2308.03688)、[WebArena](https://arxiv.org/abs/2307.13854)、[OSWorld](https://arxiv.org/abs/2404.07972)、[tau-bench](https://arxiv.org/abs/2406.12045) 这类 benchmark 的共同方向是：agent 必须在交互环境里被评估，而不是只看单次回答。

这对我们的启发是，记忆书 eval 也要尽量模拟真实产品环境：

- 用户逐步补充素材。
- agent 需要调用工具读取和绑定素材。
- 页面预览可能暴露结构问题。
- 用户会拒绝、修改或确认某些内容。
- 最终成功不是“文案好看”，而是书稿进入可继续制作状态。

### 6. 失败诊断正在从 final score 走向 trajectory diagnosis

[Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657) 把多 agent 失败归为 specification/system design、inter-agent misalignment、verification/termination 等大类。[AgentRx](https://arxiv.org/abs/2602.02475) 更进一步，试图从失败轨迹中定位关键失败步骤。[Agent-as-a-Judge](https://arxiv.org/abs/2410.10934) 则说明，复杂 agent 评估可能需要另一个能看环境、看工具、看轨迹的 agent，而不是只看最终答案的 LLM judge。

对 Nepal Studio 来说，失败记录应该长这样：

```text
失败产物：第 4 页写了一个用户没有提供过的海边旅行记忆。
关键失败步骤：agent 在整理时间线时，把照片背景里的海报误读成旅行地点。
失败类别：素材误读 + 未确认事实写入正文。
修复方向：地点类私人事实必须来自用户文本、照片元数据或用户确认，不能从视觉推测直接落正文。
```

## 评估维度

不要只问“好不好”，而要拆成可观察、可打分、可比较的维度。

对记忆书来说，第一批维度可以包括：

- 真实性：是否严格基于用户提供或确认的素材，是否避免编造私人经历。
- 个性化程度：是否能体现具体人物、关系、地点、时间和共同经历。
- 情感准确性：是否贴近素材里的真实情绪，而不是套用通用煽情语气。
- 叙事连贯性：整本书是否有自然的页序、节奏和主题线。
- 页面可制作性：每一页是否能落成明确的页面配方，而不是抽象描述。
- 互动机关匹配度：翻翻页、信封、抽拉、风琴页等机关是否和内容相互支持。
- 素材使用效率：是否合理使用照片、聊天截图、票据、文字等真实素材。
- 缺口识别能力：是否能指出还缺哪些照片、文字、确认或故事片段。
- 语言质感：是否有温度、有私人感，但不过度文学化或模板化。
- 用户可控性：用户是否容易理解、修改和继续打磨这本书。

其中，“真实性”和“缺口识别能力”应该是高优先级指标，因为它们直接关系到 Nepal Studio 的产品信任。

## Agent 研发视角下的评估对象

最终书稿只是评估对象之一。更完整的 agent eval 应该同时看五层。

### 1. 输入理解

- 是否正确识别用户目标、收礼对象、关系、场景和约束。
- 是否区分真实素材、用户偏好、AI 推测和待确认信息。
- 是否主动发现缺少的关键素材。

### 2. 上下文使用

- 是否引用了正确素材。
- 是否遗漏了重要素材。
- 是否把低置信度推测当作事实。
- 是否在长上下文中保持人物、时间线和口吻一致。

### 3. 工具调用

- 是否在需要读取素材时调用素材工具，而不是凭记忆猜。
- 是否给工具传入正确参数。
- 是否正确理解工具返回结果。
- 是否在工具失败时重试、降级或请求用户帮助。

### 4. 过程决策

- 是否先规划再生成。
- 是否在事实不明时暂停确认。
- 是否把开放性创意和私人事实分开处理。
- 是否在生成后自检真实性、结构和页面可制作性。

### 5. 最终产物

- 是否形成一本有页序、有页面配方、有素材绑定、有机关建议的记忆书草稿。
- 是否可被用户继续编辑。
- 是否保持私人感，而不是模板化。
- 是否进入正确产品状态，比如 `needs_user_confirmation` 或 `ready_for_preview`。

## 实验流程

### 1. 建立固定测试集

先准备一批典型记忆书主题，每个主题都有固定输入素材，方便比较不同 agent 配置。

候选主题：

- 父母金婚纪念书。
- 孩子成长记录。
- 逝去亲人的纪念书。
- 情侣周年书。
- 朋友生日礼物书。
- 老照片家族回忆录。
- 旅行纪念书。
- 偶像或同担纪念书。

每个测试样本至少包含：

- 用户目标：这本书送给谁，为什么做。
- 原始素材：照片说明、聊天片段、票据、地点、时间、短文。
- 隐私和事实边界：哪些内容可以使用，哪些内容不可推测。
- 期望风格：朴素、温柔、幽默、克制、仪式感等。

### 2. 设计 agent 配置版本

每一轮实验只改少量变量，避免结果变化太多而无法归因。

示例版本：

- A：采访记者型，优先提问和补齐真实素材。
- B：文学编辑型，优先提升章节表达和叙事节奏。
- C：手账导演型，优先把素材转成页面配方和互动机关。
- D：事实保守型，优先标注来源、风险和缺口。
- E：情绪主线型，优先提炼整本书的情绪曲线。

### 3. 批量生成产物

对同一测试样本运行多组配置，产出结构化结果，例如：

- 记忆地图。
- 全书章节结构。
- 页面配方列表。
- 每页文案草稿。
- 互动机关建议。
- 素材绑定和缺口列表。

产物应该尽量结构化，方便后续自动评分、人工评审和回归比较。

### 4. 保存完整轨迹

每次运行不仅保存最终输出，还要保存完整 trajectory：

- 输入素材快照。
- system instruction 和 prompt template 版本。
- agent 每一步的计划摘要。
- 工具调用名称、参数和返回结果。
- 中间产物。
- 自检结果。
- 用户确认或拒绝记录。
- 最终状态。

这让我们可以区分两类问题：

- 产物不好，但过程合理：可能是 rubric 或文案策略需要优化。
- 产物不好，过程也偏了：需要修工具、上下文、流程或 guardrail。

### 5. 混合评估

单靠人工评审太慢，单靠 LLM judge 又容易有偏。比较稳妥的方式是组合评估。

- 自动规则检查：检查是否缺字段、是否引用不存在的素材、是否输出超长。
- LLM judge：按 rubric 给初步评分和原因。
- 人工 blind pairwise ranking：让评审者在不知道配置的情况下比较两个版本。
- 用户反馈：真实用户选择更想继续编辑、送人或收藏的版本。
- 回归测试：新配置不能牺牲真实性、可编辑性和缺口识别能力。

### 6. 记录实验日志

每一次实验都应该能复现。日志至少记录：

- 模型版本。
- system instruction。
- prompt template。
- 输入上下文。
- temperature 等生成参数。
- 工具调用轨迹。
- 产物版本。
- 自动评分。
- LLM judge 评语。
- 人工评审结果。
- 失败点和下一轮假设。

没有实验日志，agent 调优很容易退化成凭感觉改 prompt。

### 7. 做失败归因

每个失败样本至少标注三件事：

- 失败现象：用户看到的问题是什么。
- 关键失败步骤：trace 中哪一步开始偏离。
- 失败类别：是输入理解、上下文选择、工具调用、流程决策、输出格式，还是产品边界问题。

示例失败分类：

- `fabricated_memory`：编造私人记忆。
- `unconfirmed_claim`：把未确认事实写成正文。
- `asset_misread`：误读照片、票据或聊天截图。
- `weak_personalization`：产物过于模板化。
- `mechanism_mismatch`：互动机关和内容不匹配。
- `schema_break`：页面配方结构不符合产品 schema。
- `premature_completion`：缺少关键素材却宣布完成。
- `style_drift`：口吻偏离用户期望或前后不一致。

### 8. 迭代收敛

每一轮迭代都应该形成一个明确假设：

```text
如果我们让 agent 先生成记忆地图，再生成页面配方，
那么最终书稿的叙事连贯性和素材使用效率会提升。
```

然后通过固定测试集验证它，而不是凭单个样例判断。

## 需要警惕的问题

- 随机性：同一配置多跑几次也可能有差异，需要用重复运行观察稳定性。
- 评估偏差：LLM judge 可能偏好华丽语言，而真实用户可能更重视私人感和准确性。
- 过拟合：某个 prompt 可能只在少数样本上表现好，换主题就退化。
- 虚假完整性：agent 可能为了让书看起来完整而编造不存在的细节。
- 用户偏好差异：有人喜欢克制，有人喜欢热烈，不能只优化成单一风格。
- 隐私和情感风险：私人记忆、逝者纪念、亲密关系内容需要更保守的事实边界。
- 多 agent 幻觉叠加：多个 agent 串联时，每次交接都可能放大前一步的小错误。
- 轨迹不可观察：如果只保存最终产物，后续很难知道错误来自素材、工具、prompt 还是流程。
- 过度自主：让模型决定所有流程会降低可复现性，也会增加产品状态不可控的问题。

## Nepal Studio 可以沉淀的内部资产

- Agent Spec：每类 agent 的角色、边界、工具权限和输出格式。
- Eval Dataset：覆盖典型记忆书场景的固定测试集。
- Rubric：用于评价记忆书质量的维度和评分标准。
- Experiment Log：每次实验的配置、产物、评分和结论。
- Golden Examples：表现特别好的书稿、页面配方和交互设计。
- Failure Library：常见失败案例，如编造事实、过度煽情、机关不匹配。
- Regression Suite：每次改 prompt、模型或流程后必须重新跑的样本。
- Trace Store：保存每次 agent 运行的工具调用、状态变化和中间产物。
- Tool Contract：每个 agent 工具的输入、输出、失败方式和可用边界。
- Skill Library：经过验证的页面结构、机关选择策略、文案边界和修正方法。

## 一个最小起步方案

第一阶段不需要搭一个很大的 eval 平台，可以从轻量流程开始。

1. 准备 5 个典型记忆书测试样本。
2. 为每个样本定义 8 到 10 个评估维度。
3. 设计 3 到 5 个 agent 配置版本。
4. 为每次运行保存完整 trace，而不是只保存最终书稿。
5. 每个样本每个配置生成 2 次，观察稳定性。
6. 用规则检查 schema、素材 ID、未确认事实和缺口标注。
7. 用 LLM judge 初筛叙事、情绪、机关匹配和页面可制作性。
8. 做少量人工 pairwise ranking，校准 LLM judge。
9. 对失败样本标注关键失败步骤和失败类别。
10. 把失败模式转化成下一轮 prompt、上下文、工具或流程改动。

这套流程的目标不是一次找到完美解，而是让 agent 效果优化从“凭感觉”变成“可实验、可比较、可回归”的产品工程能力。

## 可参考资料

工程博客和实践文档：

- [Anthropic: Building Effective Agents](https://www.anthropic.com/research/building-effective-agents)
- [OpenAI: A Practical Guide to Building AI Agents](https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents/)
- [Cognition: Don't Build Multi-Agents](https://cognition.ai/blog/dont-build-multi-agents)
- [HumanLayer: 12-Factor Agents](https://www.humanlayer.dev/blog/12-factor-agents)
- [Microsoft: Conductor, deterministic orchestration for multi-agent AI workflows](https://opensource.microsoft.com/blog/2026/05/14/conductor-deterministic-orchestration-for-multi-agent-ai-workflows/)

代表性论文：

- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629)
- [Reflexion: Language Agents with Verbal Reinforcement Learning](https://arxiv.org/abs/2303.11366)
- [Self-Refine: Iterative Refinement with Self-Feedback](https://arxiv.org/abs/2303.17651)
- [Voyager: An Open-Ended Embodied Agent with Large Language Models](https://arxiv.org/abs/2305.16291)
- [SWE-agent: Agent-Computer Interfaces Enable Automated Software Engineering](https://arxiv.org/abs/2405.15793)
- [AgentBench: Evaluating LLMs as Agents](https://arxiv.org/abs/2308.03688)
- [WebArena: A Realistic Web Environment for Building Autonomous Agents](https://arxiv.org/abs/2307.13854)
- [OSWorld: Benchmarking Multimodal Agents for Open-Ended Tasks in Real Computer Environments](https://arxiv.org/abs/2404.07972)
- [tau-bench: A Benchmark for Tool-Agent-User Interaction in Real-World Domains](https://arxiv.org/abs/2406.12045)
- [Why Do Multi-Agent LLM Systems Fail?](https://arxiv.org/abs/2503.13657)
- [Agent-as-a-Judge: Evaluate Agents with Agents](https://arxiv.org/abs/2410.10934)
- [AgentRx: Diagnosing AI Agent Failures from Execution Trajectories](https://arxiv.org/abs/2602.02475)
