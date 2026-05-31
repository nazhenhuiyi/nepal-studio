import type {
  Asset,
  AssetCapability,
  AssetType,
  AssetSuggestedUse,
  CurrentProjectContext,
  Field,
  NepalProjectDocument,
  PageStatus,
  ProjectNotes,
  ProjectValidation,
} from "@shared/types";

export type ReadinessItemId =
  | "recipient_relationship"
  | "creator_motivation"
  | "real_assets"
  | "memory_evidence"
  | "page_clues"
  | "visual_tone"
  | "page_draft";

export type ReadinessItem = {
  detail: string;
  id: ReadinessItemId;
  label: string;
  prompt: string;
  ready: boolean;
};

export type BriefSignals = {
  boundaries: string;
  memorySummary: string;
  motivation: string;
  openQuestions: string;
  pageIdeas: string;
  recipientAndRelationship: string;
  userOriginalLines: string;
  voiceAndTone: string;
};

export type BriefSignalOptions = {
  maxLength?: number | null;
};

const defaultBriefSignalMaxLength = 96;

export const assetTypeLabels: Record<AssetType, string> = {
  photo: "照片",
  chat: "聊天",
  ticket: "票据",
  text: "文字",
  place: "地点",
  "voice-note": "语音",
  decoration: "装饰",
  other: "其他",
};

export const assetUseLabels: Record<AssetSuggestedUse, string> = {
  cover: "封面",
  pocket: "口袋",
  accordion: "风琴页",
  "pull-tab": "抽拉页",
  "fortune-draw": "抽签页",
  polaroid: "拍立得",
  "retro-gachapon": "复古扭蛋机",
  "scratch-card": "刮刮卡",
  "lucky-wheel": "幸运转盘",
  "like-button": "点赞机关页",
  "calendar-tear": "日历撕页",
  "love-letter-mailbox": "信箱情书",
  "wish-bottle": "许愿瓶",
  "open-window": "开窗页",
  "light-reveal": "光照揭示",
  "film-projector": "老式放映机",
  piano: "钢琴页",
  "starry-tunnel": "星空隧道书",
  "emotion-static": "情绪静态",
  "stop-motion-fireworks": "逐帧烟花",
  "birthday-cake": "生日蛋糕页",
  ending: "结尾",
  decoration: "装饰",
};

export const assetCapabilityLabels: Record<AssetCapability, string> = {
  "background-scene": "背景",
  "comic-panel": "漫画",
  "label-card": "标签卡",
  "magnet-card": "冰箱贴",
  "mechanism-skin": "机关皮肤",
  "original-photo": "原图",
  "paper-cut-silhouette": "剪纸",
  "paper-doll": "纸偶",
  "photo-card": "照片卡",
  "portrait-character": "角色",
  stamp: "邮票/邮戳",
  "transparent-cutout": "透明贴纸",
};

export const pageStatusLabels: Record<PageStatus, string> = {
  draft: "草稿",
  "missing-assets": "缺素材",
  "needs-confirmation": "待确认",
  "preview-ready": "可预览",
};

const memoryAssetTypes = new Set<AssetType>([
  "photo",
  "chat",
  "ticket",
  "text",
  "place",
  "voice-note",
]);

export function getReadinessItems(
  projectDocument: NepalProjectDocument | null,
  projectContext: CurrentProjectContext | null,
  projectNotes: ProjectNotes = {}
): ReadinessItem[] {
  const assets = projectDocument?.assets ?? [];
  const pages = projectDocument?.pages ?? [];
  const briefSignals = deriveBriefSignals(projectNotes);
  const fullBriefSignals = deriveBriefSignals(projectNotes, { maxLength: null });
  const userAssetCount = assets.filter((asset) => asset.origin === "user").length;
  const memoryCount = getMemoryEvidenceAssets(assets).length;
  const memoryNoteCount = countMeaningfulNoteLines(
    fullBriefSignals.memorySummary
  );
  const title = projectContext?.projectTitle || "这本记忆书";

  return [
    {
      id: "recipient_relationship",
      label: "对象和关系",
      detail:
        briefSignals.recipientAndRelationship ||
        "brief.md 里还没有写清这本书具体送给谁。",
      prompt: "可以直接说：这本书做给谁？你们是什么关系？",
      ready: hasMeaningfulNoteText(briefSignals.recipientAndRelationship),
    },
    {
      id: "creator_motivation",
      label: "制作动机",
      detail:
        briefSignals.motivation || "brief.md 里还缺为什么想做这本书。",
      prompt: "补一句：为什么是现在想做这本书？",
      ready: hasMeaningfulNoteText(briefSignals.motivation),
    },
    {
      id: "real_assets",
      label: "真实素材",
      detail: `${userAssetCount}/5 条真实素材，可包含照片、聊天、票据、地点或文字。`,
      prompt: "先给 3-5 个素材，哪怕不完整也可以。",
      ready: userAssetCount >= 5,
    },
    {
      id: "memory_evidence",
      label: "记忆片段",
      detail: briefSignals.memorySummary
        ? briefSignals.memorySummary
        : `${Math.max(memoryCount, memoryNoteCount)}/3 条可引用的真实记忆线索。`,
      prompt: "补一段小事：当时发生了什么、谁在场、为什么你记得？",
      ready: memoryCount >= 3 || memoryNoteCount >= 3,
    },
    {
      id: "page_clues",
      label: "页面线索",
      detail:
        briefSignals.pageIdeas || `${title} 还缺哪些内容可以直接进入页面。`,
      prompt: "补一句：哪些记忆、句子或素材最适合进页面？",
      ready: hasMeaningfulNoteText(briefSignals.pageIdeas),
    },
    {
      id: "visual_tone",
      label: "视觉语气",
      detail:
        briefSignals.voiceAndTone ||
        "brief.md 里还缺它应该怎么说、看起来是什么感觉。",
      prompt: "描述一下你希望它看起来像什么，不用专业词。",
      ready: hasMeaningfulNoteText(briefSignals.voiceAndTone),
    },
    {
      id: "page_draft",
      label: "页面草稿",
      detail: pages.length > 0 ? `${pages.length} 页已经生成配方。` : "还没有把素材编成页面。",
      prompt: "信息够用后，可以请 Codex 先排一版页面草稿。",
      ready: pages.length > 0,
    },
  ];
}

export function deriveBriefSignals(
  projectNotes: ProjectNotes,
  options: BriefSignalOptions = {}
): BriefSignals {
  const briefMarkdown = projectNotes["brief.md"] ?? "";
  const maxLength =
    options.maxLength === undefined
      ? defaultBriefSignalMaxLength
      : options.maxLength;
  const sections = parseBriefSections(briefMarkdown);
  const fallbackSections = parseLooseNoteSections(projectNotes);
  const signalText = (
    sectionName: BriefSectionName,
    signalName: BriefSignalName
  ) =>
    briefSectionText(sections, sectionName, maxLength) ||
    fallbackBriefSignalText(
      fallbackSections,
      projectNotes,
      signalName,
      maxLength
    );

  return {
    boundaries: signalText("不能乱写", "boundaries"),
    memorySummary: signalText("真实记忆", "memorySummary"),
    motivation: signalText("为什么想送", "motivation"),
    openQuestions: signalText("仍待确认", "openQuestions"),
    pageIdeas: signalText("可用于页面", "pageIdeas"),
    recipientAndRelationship: signalText(
      "送给谁",
      "recipientAndRelationship"
    ),
    userOriginalLines: signalText("用户原话", "userOriginalLines"),
    voiceAndTone: signalText("怎么说", "voiceAndTone"),
  };
}

export function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

export function arrayFieldValues<T extends string>(field?: Field<T[]>) {
  if (!Array.isArray(field?.value)) {
    return [];
  }

  return field.value.filter((value) => value.trim().length > 0);
}

export function findAsset(assets: Asset[], assetId: string) {
  return assets.find((asset) => asset.id === assetId);
}

export function getMemoryEvidenceAssets(assets: Asset[]) {
  return assets.filter(
    (asset) =>
      asset.origin === "user" &&
      memoryAssetTypes.has(asset.type) &&
      (fieldText(asset.title) ||
        fieldText(asset.description) ||
        fieldText(asset.text) ||
        arrayFieldValues(asset.tags).length > 0)
  );
}

export function getGeneratedVisualAssets(assets: Asset[]) {
  return assets.filter(
    (asset) =>
      asset.origin === "ai" &&
      Boolean(asset.file?.path) &&
      isPreviewableImageMimeType(asset.file?.mimeType)
  );
}

function isPreviewableImageMimeType(mimeType?: string) {
  if (!mimeType) {
    return false;
  }

  return (
    mimeType === "image/svg+xml" ||
    mimeType === "image/png" ||
    mimeType === "image/jpeg" ||
    mimeType === "image/webp"
  );
}

export function countReviewFields(
  projectDocument: NepalProjectDocument | null,
  validation: ProjectValidation | null
) {
  if (!projectDocument) {
    return 0;
  }

  let count = 0;
  const countField = (field?: Field<unknown>) => {
    if (field?.origin === "ai" && !field.confirmedByUser) {
      count += 1;
    }
  };

  projectDocument.assets.forEach((asset) => {
    countField(asset.title);
    countField(asset.description);
    countField(asset.text);
    countField(asset.dateHint);
  });

  count +=
    validation?.pageResults.reduce(
      (total, result) => total + result.unconfirmedFields.length,
      0
    ) ?? 0;

  return count;
}

export function countValidationItems(
  validation: ProjectValidation | null,
  key: "missingAssets" | "missingSlots"
) {
  if (!validation) {
    return 0;
  }

  return validation.pageResults.reduce(
    (count, result) => count + result[key].length,
    0
  );
}

export function getTopTags(assets: Asset[]) {
  const counts = new Map<string, number>();

  assets.forEach((asset) => {
    arrayFieldValues(asset.tags).forEach((tag) => {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    });
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag]) => tag);
}

export function getAssetUseCounts(assets: Asset[]) {
  return getCountsByKey(assets.flatMap((asset) => arrayFieldValues(asset.suggestedUses)));
}

export function getAssetTypeCounts(assets: Asset[]) {
  return getCountsByKey(assets.map((asset) => asset.type));
}

function countMeaningfulNoteLines(markdown = "") {
  return meaningfulNoteLines(markdown).length;
}

function meaningfulNoteLines(markdown = "") {
  return markdown
    .split(/\r?\n/u)
    .map((line) => (/^#+\s+/u.test(line.trim()) ? "" : cleanNoteText(line)))
    .filter((line) => hasMeaningfulNoteText(line));
}

const briefSectionNames = [
  "送给谁",
  "为什么想送",
  "真实记忆",
  "用户原话",
  "可用于页面",
  "怎么说",
  "不能乱写",
  "仍待确认",
] as const;

type BriefSectionName = (typeof briefSectionNames)[number];

type BriefSignalName = keyof BriefSignals;

type LooseNoteSection = {
  content: string;
  heading: string;
  path: string;
};

const notePathPriority = [
  "brief.md",
  "arrangement.md",
  "asset-index.md",
  "plan.md",
] as const;

const fallbackBriefSignalHeadings: Record<BriefSignalName, readonly string[]> = {
  boundaries: [
    "不能乱写",
    "Truth Boundary",
    "事实边界",
    "真实性边界",
    "边界",
  ],
  memorySummary: [
    "真实记忆",
    "Confirmed Facts",
    "Memory Evidence",
  ],
  motivation: [
    "为什么想送",
    "这本书为什么值得送",
    "Gift Book Direction",
    "Current Creative Direction",
    "创作方向",
  ],
  openQuestions: ["仍待确认", "待确认", "Open Questions", "待确认问题"],
  pageIdeas: [
    "可用于页面",
    "翻阅节奏",
    "本轮调整",
    "Current Creative Direction",
    "页面编排",
    "Page Ideas",
  ],
  recipientAndRelationship: [
    "送给谁",
    "Confirmed Facts",
    "Memory Context",
  ],
  userOriginalLines: ["用户原话"],
  voiceAndTone: [
    "怎么说",
    "Current Creative Direction",
    "本轮调整",
    "视觉语气",
    "Visual Tone",
  ],
};

const fallbackBriefSignalLinePatterns: Record<
  BriefSignalName,
  readonly RegExp[]
> = {
  boundaries: [
    /不能|不替|少编|低事实风险|未确认|不是真实|AI\s*视觉道具|避免/u,
  ],
  memorySummary: [/真实记忆|记忆片段|已确认|第一次|当时|那天|一起/u],
  motivation: [/为什么值得送|为什么想送|希望|表达|心意|礼物视角/u],
  openQuestions: [/待确认|未确认|建议/u],
  pageIdeas: [/封面|双页|页面|页|翻阅|机关|节奏|收尾|结尾/u],
  recipientAndRelationship: [/送给|做给|收礼|对象|关系|生日是/u],
  userOriginalLines: [/用户原话|原话/u],
  voiceAndTone: [/语气|视觉|风格|日系|动漫|生日感|可爱|温柔|祝福/u],
};

function parseBriefSections(markdown: string) {
  const sections = new Map<BriefSectionName, string[]>();
  let current: { content: string[]; heading: string } | null = null;

  const flushCurrent = () => {
    if (!current) {
      return;
    }

    const sectionName = briefSectionNames.find(
      (name) => name === current?.heading
    );

    if (!sectionName) {
      return;
    }

    sections.set(sectionName, [
      ...(sections.get(sectionName) ?? []),
      current.content.join("\n"),
    ]);
  };

  for (const line of markdown.split(/\r?\n/u)) {
    const headingMatch = /^##\s+(.+?)\s*$/u.exec(line);

    if (headingMatch) {
      flushCurrent();

      current = { content: [], heading: headingMatch[1].trim() };
      continue;
    }

    if (current) {
      current.content.push(line);
    }
  }

  flushCurrent();

  return sections;
}

function parseLooseNoteSections(projectNotes: ProjectNotes) {
  const sections: LooseNoteSection[] = [];

  notePathPriority.forEach((path) => {
    const markdown = projectNotes[path];

    if (!markdown) {
      return;
    }

    let current: LooseNoteSection | null = null;

    const flushCurrent = () => {
      if (!current) {
        return;
      }

      sections.push(current);
    };

    markdown.split(/\r?\n/u).forEach((line) => {
      const headingMatch = /^#{1,3}\s+(.+?)\s*$/u.exec(line);

      if (headingMatch) {
        flushCurrent();
        current = {
          content: "",
          heading: headingMatch[1].trim(),
          path,
        };
        return;
      }

      if (current) {
        current.content = `${current.content}\n${line}`;
      }
    });

    flushCurrent();
  });

  return sections;
}

function briefSectionText(
  sections: Map<BriefSectionName, string[]>,
  sectionName: BriefSectionName,
  maxLength: number | null = defaultBriefSignalMaxLength
) {
  return noteExcerpt((sections.get(sectionName) ?? []).join("\n"), maxLength);
}

function fallbackBriefSignalText(
  sections: LooseNoteSection[],
  projectNotes: ProjectNotes,
  signalName: BriefSignalName,
  maxLength: number | null = defaultBriefSignalMaxLength
) {
  const lineText = fallbackBriefSignalLineText(projectNotes, signalName, maxLength);
  const sectionText = noteExcerpt(
    sections
      .filter((section) =>
        matchesBriefSignalHeading(section.heading, signalName)
      )
      .map((section) => section.content)
      .join("\n"),
    maxLength
  );

  if (signalName === "userOriginalLines") {
    return lineText || sectionText;
  }

  return sectionText || lineText;
}

function fallbackBriefSignalLineText(
  projectNotes: ProjectNotes,
  signalName: BriefSignalName,
  maxLength: number | null = defaultBriefSignalMaxLength
) {
  const patterns = fallbackBriefSignalLinePatterns[signalName];
  const matchingLines = notePathPriority.flatMap((path) =>
    meaningfulNoteLines(projectNotes[path] ?? "").filter((line) =>
      patterns.some((pattern) => pattern.test(line))
    )
  );

  return noteExcerpt(matchingLines.join("\n"), maxLength);
}

function matchesBriefSignalHeading(
  heading: string,
  signalName: BriefSignalName
) {
  const normalizedHeading = normalizeBriefHeading(heading);

  return fallbackBriefSignalHeadings[signalName].some((alias) => {
    const normalizedAlias = normalizeBriefHeading(alias);

    return (
      normalizedHeading === normalizedAlias ||
      normalizedHeading.includes(normalizedAlias) ||
      normalizedAlias.includes(normalizedHeading)
    );
  });
}

function normalizeBriefHeading(value: string) {
  return cleanNoteText(value)
    .toLocaleLowerCase()
    .replace(/[：:]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function noteExcerpt(
  value: string,
  maxLength: number | null = defaultBriefSignalMaxLength
) {
  const lines = meaningfulNoteLines(value);
  const text =
    (maxLength === null ? lines.join("\n") : lines.join(" ")) ||
    cleanNoteText(value);

  if (!hasMeaningfulNoteText(text)) {
    return "";
  }

  if (maxLength === null) {
    return text;
  }

  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
}

function hasMeaningfulNoteText(value = "") {
  const text = cleanNoteText(value);

  return Boolean(text) && !/^(未确认|待确认|暂无|无|none|null)$/iu.test(text);
}

function cleanNoteText(value = "") {
  return value
    .replace(/```[\s\S]*?```/gu, " ")
    .replace(/<!--[\s\S]*?-->/gu, " ")
    .replace(/^#+\s+/gmu, "")
    .replace(/^[\s>*+-]+/gmu, "")
    .replace(/[`*_~[\]()]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

function getCountsByKey<T extends string>(values: T[]) {
  const counts = new Map<T, number>();

  values.forEach((value) => {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));
}
