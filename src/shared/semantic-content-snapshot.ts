import { assetUsesForSlotValue } from "./mechanisms/asset-slots";
import { getMechanismTemplate } from "./mechanisms/templates";
import type {
  Asset,
  AssetUse,
  Field,
  MechanismTemplateId,
  Origin,
  Page,
} from "./types";

type FieldSnapshot<T> = {
  confirmedByUser: boolean;
  origin: Origin;
  sourceIds?: string[];
  sourcePath: string;
  value: T;
};

export type SemanticContentAsset = {
  id: string;
  missing?: true;
  source: "project" | "builtin";
  summary?: string | null;
  tags?: string[];
  title: string | null;
  type?: Asset["type"];
};

export type SemanticContentWarningSeverity =
  | "blocker"
  | "warning"
  | "note"
  | "positive";

export type SemanticWarning = {
  assetId?: string;
  code: string;
  severity: SemanticContentWarningSeverity;
  target?: string;
  text: string;
};

export type SemanticTemplateContent = {
  [key: string]: unknown;
  kind: string;
};

export type PageSemanticContentSnapshot = {
  content: SemanticTemplateContent;
  order: number;
  page: {
    chapter: string;
    story: string;
    title: string;
  };
  pageId: string;
  template: {
    id: MechanismTemplateId;
    meaning: string;
    name: string;
  };
  warnings: SemanticWarning[];
};

export type SemanticFieldAuditRow = {
  action: "reuse" | "clarify" | "rename later" | "snapshot-only mapping";
  actualMeaning: string;
  currentName: string;
  currentPath: string;
  semanticQuality: "good" | "medium" | "risky";
  snapshotName: string;
};

export const semanticFieldAuditRows: SemanticFieldAuditRow[] = [
  {
    action: "reuse",
    actualMeaning: "Page-level title shown and used as a review handle.",
    currentName: "title",
    currentPath: "page.title",
    semanticQuality: "good",
    snapshotName: "page.title",
  },
  {
    action: "reuse",
    actualMeaning: "Narrative fact or AI-organized story for this page.",
    currentName: "story",
    currentPath: "page.story",
    semanticQuality: "good",
    snapshotName: "page.story",
  },
  {
    action: "reuse",
    actualMeaning: "Pacing or chapter label, not necessarily user-confirmed memory.",
    currentName: "chapter",
    currentPath: "page.chapter",
    semanticQuality: "medium",
    snapshotName: "page.chapter",
  },
  {
    action: "reuse",
    actualMeaning: "Mechanism contract selected for the page.",
    currentName: "templateId",
    currentPath: "page.mechanism.templateId",
    semanticQuality: "good",
    snapshotName: "template.id",
  },
  {
    action: "snapshot-only mapping",
    actualMeaning: "Template content slots; meaning comes from the slot contract.",
    currentName: "content",
    currentPath: "page.mechanism.content",
    semanticQuality: "medium",
    snapshotName: "content",
  },
  {
    action: "reuse",
    actualMeaning: "Pocket cover label.",
    currentName: "pocketLabel",
    currentPath: "page.mechanism.content.pocketLabel",
    semanticQuality: "good",
    snapshotName: "content.pocketLabel",
  },
  {
    action: "clarify",
    actualMeaning: "Ordered card notes for pocket items; each line maps to one pocket card.",
    currentName: "cardNotes",
    currentPath: "page.mechanism.content.cardNotes",
    semanticQuality: "medium",
    snapshotName: "content.pocketItems[].cardNote",
  },
  {
    action: "reuse",
    actualMeaning: "Visual fact description of an uploaded asset, not page copy.",
    currentName: "description",
    currentPath: "assets[].description",
    semanticQuality: "good",
    snapshotName: "content.<slotId>.summary",
  },
  {
    action: "clarify",
    actualMeaning: "Suggested asset use, not a mechanism template selection.",
    currentName: "suggestedUses",
    currentPath: "assets[].suggestedUses",
    semanticQuality: "risky",
    snapshotName: "fieldAudit only",
  },
  {
    action: "snapshot-only mapping",
    actualMeaning: "Validation path that needs a human-readable content role.",
    currentName: "slot.<id>",
    currentPath: "validation.pageResults[].semanticWarnings",
    semanticQuality: "medium",
    snapshotName: "warnings[].target",
  },
];

type SnapshotContext = {
  assetById: Map<string, Asset>;
  page: Page;
};

type TextSnapshotWithRole = FieldSnapshot<string> & {
  role: string;
  target: string;
};

type ProjectAssetFact = {
  assetDescription: string | null;
  assetId: string;
};

type InternalSemanticWarning = SemanticWarning & {
  sourcePath?: string;
};

type OrderedCollectionItem = {
  asset?: SemanticContentAsset;
  fields: Record<string, string | undefined>;
  order: number;
};

const genericCopyPhrases = [
  "beautiful memory",
  "dont fade",
  "good times",
  "memory",
  "moment",
  "special",
  "together",
  "值得被记住",
  "美好",
  "难忘",
  "回忆",
  "瞬间",
  "时光",
  "温柔",
  "珍藏",
  "这一刻",
  "先别褪色",
];

const styleChoicePatterns = [
  /CLEAR!/i,
  /\bpose\b/i,
  /连击/u,
  /收藏袋/u,
  /打卡/u,
  /今日份/u,
  /小宇宙/u,
];

export function buildPagesSemanticContentSnapshot(
  pages: Page[],
  assets: Asset[]
) {
  return pages
    .slice()
    .sort((left, right) => left.order - right.order)
    .map((page) => buildPageSemanticContentSnapshot(page, assets));
}

export function buildPageSemanticContentSnapshot(page: Page, assets: Asset[]) {
  const context: SnapshotContext = {
    assetById: new Map(assets.map((asset) => [asset.id, asset])),
    page,
  };
  const template = getMechanismTemplate(page.mechanism.templateId);
  const textFields = collectTextSnapshots(context);
  const content = buildTemplateContent(context);
  const assetFacts = collectProjectAssetFacts(context);
  const warningDetails = collectSemanticContentWarnings(
    context,
    textFields,
    assetFacts
  );

  return {
    content,
    order: page.order,
    page: {
      chapter: fieldText(page.chapter),
      story: fieldText(page.story),
      title: fieldText(page.title),
    },
    pageId: page.id,
    template: {
      id: page.mechanism.templateId,
      meaning: template?.description ?? "",
      name: template?.name ?? page.mechanism.templateId,
    },
    warnings: warningDetails.map(publicWarning),
  } satisfies PageSemanticContentSnapshot;
}

function buildTemplateContent(context: SnapshotContext): SemanticTemplateContent {
  switch (context.page.mechanism.templateId) {
    case "accordion": {
      const items = assetCollection(context, "accordionItems");

      return compactRecord({
        accordionItems: items.map((item) =>
          compactRecord({
            asset: item.asset,
            foldCaption: item.fields.foldCaption,
            order: item.order,
          })
        ),
        closingNote: textSlot(context, "closingNote"),
        kind: "accordion",
        pullHint: textSlot(context, "pullHint"),
      });
    }
    case "pocket": {
      return compactRecord({
        kind: "pocket",
        pocketHint: textSlot(context, "pocketHint"),
        pocketItems: assetCollection(context, "pocketItems").map((item) =>
          compactRecord({
            asset: item.asset,
            cardNote: item.fields.cardNote,
            order: item.order,
          })
        ),
        pocketLabel: textSlot(context, "pocketLabel"),
      });
    }
    default:
      return compactRecord({
        kind: context.page.mechanism.templateId,
        variantId: context.page.mechanism.variantId,
        ...slotContent(context),
      });
  }
}

function slotContent(context: SnapshotContext) {
  const template = getMechanismTemplate(context.page.mechanism.templateId);
  const fields: Record<string, unknown> = {};

  for (const slot of template?.contentSlots ?? []) {
    if (slot.type === "text") {
      fields[slot.id] = textSlot(context, slot.id);
      continue;
    }

    if (slot.type === "asset") {
      fields[slot.id] = assetSlot(context, slot.id);
      continue;
    }

    if (slot.type === "assetCollection") {
      fields[slot.id] = assetCollection(context, slot.id).map((item) =>
        compactRecord({
          asset: item.asset,
          fields: compactRecord(item.fields),
          order: item.order,
        })
      );
      continue;
    }
  }

  return compactRecord(fields);
}

function collectTextSnapshots(context: SnapshotContext): TextSnapshotWithRole[] {
  const page = context.page;
  const pageFields: TextSnapshotWithRole[] = [
    {
      ...fieldSnapshot(page.title, "page.title"),
      role: "pageTitle",
      target: "页面标题",
    },
    {
      ...fieldSnapshot(page.chapter, "page.chapter"),
      role: "chapter",
      target: "章节",
    },
    {
      ...fieldSnapshot(page.story, "page.story"),
      role: "story",
      target: "页面故事",
    },
  ];
  const template = getMechanismTemplate(page.mechanism.templateId);
  const slotFields =
    template?.contentSlots.flatMap((slot): TextSnapshotWithRole[] => {
      if (slot.type !== "text") {
        if (slot.type !== "assetCollection") {
          return [];
        }

        const value = page.mechanism.content[slot.id];

        if (value?.type !== "assetCollection") {
          return [];
        }

        return value.items.flatMap((item, itemIndex): TextSnapshotWithRole[] =>
          Object.entries(item.fields ?? {}).map(([fieldId, field]) => {
            const fieldDefinition = slot.itemFields?.find(
              (candidate) => candidate.id === fieldId
            );

            return {
              ...fieldSnapshot(
                field,
                `mechanism.content.${slot.id}.items.${itemIndex}.fields.${fieldId}`
              ),
              role: `${slot.id}.${fieldId}`,
              target: fieldDefinition?.label ?? `${slot.label} ${fieldId}`,
            };
          })
        );
      }

      const value = page.mechanism.content[slot.id];
      return value?.type === "text"
        ? [
            {
              ...fieldSnapshot(value.field, `mechanism.content.${slot.id}.field`),
              role: slot.id,
              target: slot.label,
            },
          ]
        : [];
    }) ?? [];
  const unknownSlotFields = Object.entries(page.mechanism.content).flatMap(
    ([slotId, value]): TextSnapshotWithRole[] => {
      if (template?.contentSlots.some((slot) => slot.id === slotId)) {
        return [];
      }

      if (value.type === "text") {
        return [
          {
            ...fieldSnapshot(value.field, `mechanism.content.${slotId}.field`),
            role: slotId,
            target: `内容槽位 ${slotId}`,
          },
        ];
      }

      if (value.type === "assetCollection") {
        return value.items.flatMap((item, itemIndex): TextSnapshotWithRole[] =>
          Object.entries(item.fields ?? {}).map(([fieldId, field]) => ({
            ...fieldSnapshot(
              field,
              `mechanism.content.${slotId}.items.${itemIndex}.fields.${fieldId}`
            ),
            role: `${slotId}.${fieldId}`,
            target: `内容槽位 ${slotId} ${fieldId}`,
          }))
        );
      }

      return [];
    }
  );

  return [...pageFields, ...slotFields, ...unknownSlotFields].filter((field) =>
    field.value.trim()
  );
}

function collectSemanticContentWarnings(
  context: SnapshotContext,
  textFields: TextSnapshotWithRole[],
  assetFacts: ProjectAssetFact[]
) {
  const warnings: InternalSemanticWarning[] = [];
  const anchorTerms = collectAnchorTerms(context, assetFacts);
  const anchoredTextFields = textFields.filter((field) =>
    hasMemoryAnchor(field.value, anchorTerms)
  );

  for (const field of textFields) {
    const normalized = normalizeText(field.value);

    if (
      genericCopyPhrases.some((phrase) =>
        normalized.includes(normalizeText(phrase))
      ) &&
      !hasMemoryAnchor(field.value, anchorTerms)
    ) {
      pushWarning(warnings, {
        code: `copy.genericPhrase:${context.page.id},${field.role}`,
        severity: "warning",
        sourcePath: field.sourcePath,
        target: field.target,
        text: "这句文案偏通用，缺少具体的人、地点、日期或素材事实。",
      });
    }

    if (
      (field.origin === "ai" || !field.confirmedByUser) &&
      styleChoicePatterns.some((pattern) => pattern.test(field.value))
    ) {
      pushWarning(warnings, {
        code: `copy.unconfirmedStyleChoice:${context.page.id},${field.role}`,
        severity: "note",
        sourcePath: field.sourcePath,
        target: field.target,
        text: `“${truncateText(field.value, 36)}” 是 AI 风格化表达，建议让用户确认。`,
      });
    }
  }

  for (const asset of assetFacts) {
    const normalizedDescription = normalizeText(asset.assetDescription);

    if (normalizedDescription.length < 24) {
      continue;
    }

    for (const field of textFields) {
      const normalizedField = normalizeText(field.value);

      if (
        normalizedField.length >= 24 &&
        (normalizedField.includes(normalizedDescription) ||
          normalizedDescription.includes(normalizedField))
      ) {
        pushWarning(warnings, {
          assetId: asset.assetId,
          code: `copy.assetDescriptionParaphrase:${context.page.id},${asset.assetId}`,
          severity: "blocker",
          sourcePath: field.sourcePath,
          target: field.target,
          text: "页面文案疑似直接复用素材描述，容易把图片说明当成记忆故事。",
        });
      }
    }
  }

  const blockedAnchorSourcePaths = new Set(
    warnings
      .filter((warning) =>
        warning.code.startsWith("copy.assetDescriptionParaphrase:")
      )
      .map((warning) => warning.sourcePath)
      .filter((sourcePath): sourcePath is string => Boolean(sourcePath))
  );
  const usableAnchorFields = anchoredTextFields.filter(
    (field) => !blockedAnchorSourcePaths.has(field.sourcePath)
  );

  if (textFields.length > 0 && usableAnchorFields.length === 0) {
    pushWarning(warnings, {
      code: `copy.missingMemoryAnchor:${context.page.id}`,
      severity: "warning",
      text: "页面文案没有明显具体记忆锚点。",
    });
  }

  usableAnchorFields.slice(0, 3).forEach((field) => {
    pushWarning(warnings, {
      code: `copy.goodMemoryAnchor:${context.page.id},${field.role}`,
      severity: "positive",
      sourcePath: field.sourcePath,
      target: field.target,
      text: "页面文案包含具体记忆锚点。",
    });
  });

  return warnings;
}

function collectAnchorTerms(context: SnapshotContext, assetFacts: ProjectAssetFact[]) {
  const terms: string[] = [];

  for (const fact of assetFacts) {
    const asset = context.assetById.get(fact.assetId);

    if (!asset) {
      continue;
    }

    addTerms(terms, fieldText(asset.title));
    addTerms(terms, fieldText(asset.dateHint));
    asset.people.value.forEach((person) => addTerms(terms, person));
    asset.tags.value.forEach((tag) => addTerms(terms, tag));
  }

  return uniqueStrings(terms);
}

function addTerms(terms: string[], value: string) {
  if (!value.trim()) {
    return;
  }

  const chunks = value
    .split(/[，。！？、,.!?/|:：\s()[\]{}"'“”‘’]+/u)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  for (const chunk of chunks) {
    if (chunk.length >= 2 && !genericCopyPhrases.includes(chunk)) {
      terms.push(chunk);
    }
  }
}

function hasMemoryAnchor(value: string, anchorTerms: string[]) {
  if (/\d/.test(value)) {
    return true;
  }

  const normalized = normalizeText(value);
  return anchorTerms.some((term) => {
    const normalizedTerm = normalizeText(term);
    return normalizedTerm.length >= 2 && normalized.includes(normalizedTerm);
  });
}

function collectProjectAssetFacts(context: SnapshotContext) {
  const facts: ProjectAssetFact[] = [];

  for (const slotValue of Object.values(context.page.mechanism.content)) {
    assetUsesForSlotValue(slotValue).forEach((assetUse) => {
      if (assetUse.ref.source !== "project") {
        return;
      }

      const asset = context.assetById.get(assetUse.ref.assetId);
      if (!asset) {
        facts.push({
          assetDescription: null,
          assetId: assetUse.ref.assetId,
        });
        return;
      }

      facts.push({
        assetDescription: asset.description ? fieldText(asset.description) : null,
        assetId: asset.id,
      });
    });
  }

  return facts;
}

function textSlot(context: SnapshotContext, slotId: string) {
  const value = context.page.mechanism.content[slotId];

  if (value?.type !== "text") {
    return undefined;
  }

  const text = fieldText(value.field);
  return text || undefined;
}

function assetSlot(context: SnapshotContext, slotId: string) {
  const value = context.page.mechanism.content[slotId];

  if (value?.type !== "asset") {
    return undefined;
  }

  return assetSnapshot(context, value.asset);
}

function assetCollection(
  context: SnapshotContext,
  slotId: string
): OrderedCollectionItem[] {
  const value = context.page.mechanism.content[slotId];

  if (value?.type !== "assetCollection") {
    return [] satisfies OrderedCollectionItem[];
  }

  return value.items.map((item, index) => ({
    ...(item.asset ? { asset: assetSnapshot(context, item.asset) } : {}),
    fields: Object.fromEntries(
      Object.entries(item.fields ?? {}).map(([fieldId, field]) => [
        fieldId,
        fieldText(field) || undefined,
      ])
    ),
    order: index,
  }));
}

function assetSnapshot(
  context: SnapshotContext,
  assetUse: AssetUse
): SemanticContentAsset {
  if (assetUse.ref.source === "builtin") {
    return {
      id: assetUse.ref.id,
      source: "builtin",
      title: assetUse.ref.id,
    };
  }

  const asset = context.assetById.get(assetUse.ref.assetId);

  if (!asset) {
    return {
      id: assetUse.ref.assetId,
      missing: true,
      source: "project",
      title: null,
    };
  }

  const tags = asset.tags.value.filter(Boolean);
  return compactRecord({
    id: asset.id,
    source: "project",
    summary: asset.description ? fieldText(asset.description) || null : null,
    tags: tags.length > 0 ? tags : undefined,
    title: fieldText(asset.title) || null,
    type: asset.type,
  });
}

function fieldSnapshot<T>(field: Field<T>, sourcePath: string): FieldSnapshot<T> {
  return {
    confirmedByUser: field.confirmedByUser,
    origin: field.origin,
    ...(field.sourceIds ? { sourceIds: [...field.sourceIds] } : {}),
    sourcePath,
    value: field.value,
  };
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function compactRecord<T extends Record<string, unknown>>(record: T) {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => {
      if (value === null || value === undefined) {
        return false;
      }

      if (
        typeof value === "object" &&
        !Array.isArray(value) &&
        Object.keys(value).length === 0
      ) {
        return false;
      }

      return true;
    })
  ) as T;
}

function pushWarning(
  warnings: InternalSemanticWarning[],
  warning: InternalSemanticWarning
) {
  if (!warnings.some((candidate) => candidate.code === warning.code)) {
    warnings.push(warning);
  }
}

function publicWarning(warning: InternalSemanticWarning): SemanticWarning {
  return {
    ...(warning.assetId ? { assetId: warning.assetId } : {}),
    code: warning.code,
    severity: warning.severity,
    ...(warning.target ? { target: warning.target } : {}),
    text: warning.text,
  };
}

function truncateText(value: string, maxLength: number) {
  const text = value.trim();
  return text.length <= maxLength ? text : `${text.slice(0, maxLength - 1)}…`;
}

function normalizeText(value: unknown) {
  return String(value ?? "")
    .replace(/\s+/gu, "")
    .toLowerCase();
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}
