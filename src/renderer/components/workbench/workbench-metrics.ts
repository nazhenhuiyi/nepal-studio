import type {
  Asset,
  AssetType,
  AssetSuggestedUse,
  BookTone,
  CurrentProjectContext,
  Field,
  MechanismTemplateId,
  NepalProjectDocument,
  PageStatus,
  ProjectValidation,
} from "@shared/types";

export type ReadinessItemId =
  | "recipient_relationship"
  | "creator_motivation"
  | "real_assets"
  | "memory_evidence"
  | "ending_direction"
  | "visual_tone"
  | "page_draft";

export type ReadinessItem = {
  detail: string;
  id: ReadinessItemId;
  label: string;
  prompt: string;
  ready: boolean;
};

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
  flip: "翻翻页",
  envelope: "信封页",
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
  "emotion-static": "情绪静态",
  "stop-motion-fireworks": "逐帧烟花",
  ending: "结尾",
  decoration: "装饰",
};

export const pageStatusLabels: Record<PageStatus, string> = {
  draft: "草稿",
  "missing-assets": "缺素材",
  "needs-confirmation": "待确认",
  "preview-ready": "可预览",
};

export const toneLabels: Record<BookTone, string> = {
  quiet: "安静",
  warm: "温暖",
  playful: "轻快",
  ritual: "仪式感",
  private: "私密",
};

const memoryAssetTypes = new Set<AssetType>([
  "photo",
  "chat",
  "ticket",
  "text",
  "place",
  "voice-note",
]);

const endingSuggestedUses = new Set<AssetSuggestedUse>([
  "ending",
  "stop-motion-fireworks",
]);

const endingTemplateIds = new Set<MechanismTemplateId>([
  "stop-motion-fireworks",
]);

export function getReadinessItems(
  projectDocument: NepalProjectDocument | null,
  projectContext: CurrentProjectContext | null
): ReadinessItem[] {
  const project = projectDocument?.project;
  const assets = projectDocument?.assets ?? [];
  const pages = projectDocument?.pages ?? [];
  const recipient = fieldText(project?.recipient);
  const relationship = fieldText(project?.relationship);
  const occasion = fieldText(project?.occasion);
  const creatorGoal = fieldText(project?.creatorGoal);
  const styleIntent = fieldText(project?.styleIntent);
  const memoryCount = getMemoryEvidenceAssets(assets).length;
  const endingCount = countEndingSources(projectDocument);
  const title =
    fieldText(project?.title) || projectContext?.projectTitle || "这本记忆书";

  return [
    {
      id: "recipient_relationship",
      label: "对象和关系",
      detail:
        recipient && relationship
          ? `${recipient} · ${relationship}`
          : "还不知道这本书具体写给谁，以及你们之间是什么关系。",
      prompt: "可以直接说：这本书做给谁？你们是什么关系？",
      ready: Boolean(recipient && relationship),
    },
    {
      id: "creator_motivation",
      label: "制作动机",
      detail: occasion || creatorGoal || "还缺现在为什么要做这本书。",
      prompt: "补一句：为什么是现在想做这本书？",
      ready: Boolean(occasion || creatorGoal),
    },
    {
      id: "real_assets",
      label: "真实素材",
      detail: `${assets.length}/5 条素材，可包含照片、聊天、票据、地点或文字。`,
      prompt: "先给 3-5 个素材，哪怕不完整也可以。",
      ready: assets.length >= 5,
    },
    {
      id: "memory_evidence",
      label: "记忆片段",
      detail: `${memoryCount}/3 条可引用的真实记忆线索。`,
      prompt: "补一段小事：当时发生了什么、谁在场、为什么你记得？",
      ready: memoryCount >= 3,
    },
    {
      id: "ending_direction",
      label: "结尾方向",
      detail:
        endingCount > 0
          ? `${endingCount} 条结尾或祝福线索。`
          : `${title} 还缺最后停留的情绪。`,
      prompt: "如果最后一页只能留一句话，你希望是什么？",
      ready: endingCount > 0,
    },
    {
      id: "visual_tone",
      label: "视觉语气",
      detail:
        styleIntent || "还缺整体风格，比如校园、夏天、安静、热闹、仪式感。",
      prompt: "描述一下你希望它看起来像什么，不用专业词。",
      ready: Boolean(styleIntent),
    },
    {
      id: "page_draft",
      label: "页面草稿",
      detail: pages.length > 0 ? `${pages.length} 页已经生成配方。` : "还没有把素材编成页面。",
      prompt: "前面的信息足够后，就可以让 Codex 生成 6-8 页编排。",
      ready: pages.length > 0,
    },
  ];
}

export function getTargetPageCount(projectDocument: NepalProjectDocument | null) {
  return projectDocument?.project?.targetPageCount || 6;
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

  if (projectDocument.project) {
    countField(projectDocument.project.recipient);
    countField(projectDocument.project.occasion);
    countField(projectDocument.project.relationship);
    countField(projectDocument.project.creatorGoal);
    countField(projectDocument.project.styleIntent);
  }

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

function countEndingSources(projectDocument: NepalProjectDocument | null) {
  if (!projectDocument) {
    return 0;
  }

  const assetSources = projectDocument.assets.filter((asset) =>
    arrayFieldValues(asset.suggestedUses).some((use) =>
      endingSuggestedUses.has(use)
    )
  ).length;
  const pageSources = projectDocument.pages.filter((page) =>
    endingTemplateIds.has(page.mechanism.templateId)
  ).length;

  return assetSources + pageSources;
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
