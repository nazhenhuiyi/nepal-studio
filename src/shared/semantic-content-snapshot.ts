import { assetUsesForSlotValue } from "./mechanisms/asset-slots";
import { getMechanismTemplate } from "./mechanisms/templates";
import type {
  Asset,
  AssetUse,
  Field,
  MechanismTemplateId,
  Origin,
  Page,
  SlotValue,
} from "./types";

export type SemanticFieldSnapshot<T> = {
  confirmedByUser: boolean;
  origin: Origin;
  sourceIds?: string[];
  sourcePath: string;
  value: T;
};

export type SemanticAssetSnapshot = {
  assetDescription: string | null;
  assetDescriptionField?: SemanticFieldSnapshot<string>;
  assetId: string;
  assetTags: string[];
  assetTitle: string | null;
  assetTitleField?: SemanticFieldSnapshot<string>;
  filePath?: string;
  order?: number;
  origin?: Asset["origin"];
  role: string;
  sourcePath: string;
  suggestedUses: Asset["suggestedUses"]["value"];
  type?: Asset["type"];
};

export type SemanticBuiltinAssetSnapshot = {
  builtinId: string;
  order?: number;
  role: string;
  source: "builtin";
  sourcePath: string;
};

export type SemanticAssetContent =
  | SemanticAssetSnapshot
  | SemanticBuiltinAssetSnapshot;

export type SemanticContentWarningSeverity =
  | "blocker"
  | "warning"
  | "note"
  | "positive";

export type SemanticContentWarning = {
  assetId?: string;
  code: string;
  message: string;
  pageId: string;
  severity: SemanticContentWarningSeverity;
  sourcePath?: string;
};

export type PageSemanticContentSnapshot = {
  assetRefs: string[];
  chapter: SemanticFieldSnapshot<string>;
  content: Record<string, unknown>;
  pageId: string;
  pageTitle: SemanticFieldSnapshot<string>;
  order: number;
  story: SemanticFieldSnapshot<string>;
  templateId: MechanismTemplateId;
  truth: {
    aiCopyNeedingConfirmation: Array<SemanticFieldSnapshot<string>>;
    assetFactsUsed: Array<{
      assetDescription: string | null;
      assetId: string;
      assetTitle: string | null;
    }>;
    confirmedFactsUsed: string[];
    forbiddenInferenceRisks: string[];
  };
  warningDetails: SemanticContentWarning[];
  warnings: string[];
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
    snapshotName: "pageTitle",
  },
  {
    action: "reuse",
    actualMeaning: "Narrative fact or AI-organized story for this page.",
    currentName: "story",
    currentPath: "page.story",
    semanticQuality: "good",
    snapshotName: "story",
  },
  {
    action: "reuse",
    actualMeaning: "Pacing or chapter label, not necessarily user-confirmed memory.",
    currentName: "chapter",
    currentPath: "page.chapter",
    semanticQuality: "medium",
    snapshotName: "chapter",
  },
  {
    action: "reuse",
    actualMeaning: "Mechanism contract selected for the page.",
    currentName: "templateId",
    currentPath: "page.mechanism.templateId",
    semanticQuality: "good",
    snapshotName: "templateId",
  },
  {
    action: "snapshot-only mapping",
    actualMeaning: "Template content slots; meaning comes from the slot contract.",
    currentName: "content",
    currentPath: "page.mechanism.content",
    semanticQuality: "medium",
    snapshotName: "content.<semanticSlotName>",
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
    actualMeaning: "Shared note shown on extracted pocket cards.",
    currentName: "cardNote",
    currentPath: "page.mechanism.content.cardNote",
    semanticQuality: "medium",
    snapshotName: "content.pocketCardSharedNote",
  },
  {
    action: "reuse",
    actualMeaning: "Visual fact description of an uploaded asset, not page copy.",
    currentName: "description",
    currentPath: "assets[].description",
    semanticQuality: "good",
    snapshotName: "assetDescription",
  },
  {
    action: "clarify",
    actualMeaning: "Suggested asset use, not a mechanism template selection.",
    currentName: "suggestedUses",
    currentPath: "assets[].suggestedUses",
    semanticQuality: "risky",
    snapshotName: "assetSuggestedUses",
  },
  {
    action: "snapshot-only mapping",
    actualMeaning: "Validation path that needs a human-readable content role.",
    currentName: "slot.<id>",
    currentPath: "validation.pageResults[].semanticWarnings",
    semanticQuality: "medium",
    snapshotName: "warningDetails[].sourcePath",
  },
];

type SnapshotContext = {
  assetById: Map<string, Asset>;
  page: Page;
};

type TextSnapshotWithRole = SemanticFieldSnapshot<string> & {
  role: string;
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
  const textFields = collectTextSnapshots(context);
  const content = buildTemplateContent(context);
  const assetRefs = collectProjectAssetSnapshots(context).map(
    (asset) => asset.assetId
  );
  const warningDetails = collectSemanticContentWarnings(
    context,
    textFields,
    assetRefs
  );

  return {
    assetRefs,
    chapter: fieldSnapshot(page.chapter, "page.chapter"),
    content,
    pageId: page.id,
    pageTitle: fieldSnapshot(page.title, "page.title"),
    order: page.order,
    story: fieldSnapshot(page.story, "page.story"),
    templateId: page.mechanism.templateId,
    truth: {
      aiCopyNeedingConfirmation: textFields
        .filter((field) => field.origin === "ai" || !field.confirmedByUser)
        .map((field) => ({
          confirmedByUser: field.confirmedByUser,
          origin: field.origin,
          ...(field.sourceIds ? { sourceIds: field.sourceIds } : {}),
          sourcePath: field.sourcePath,
          value: field.value,
        })),
      assetFactsUsed: collectProjectAssetSnapshots(context).map((asset) => ({
        assetDescription: asset.assetDescription,
        assetId: asset.assetId,
        assetTitle: asset.assetTitle,
      })),
      confirmedFactsUsed: uniqueStrings(
        textFields
          .filter(
            (field) =>
              field.confirmedByUser && field.origin !== "ai" && field.value.trim()
          )
          .map((field) => field.value.trim())
      ),
      forbiddenInferenceRisks: warningDetails
        .filter((warning) => warning.severity === "blocker")
        .map((warning) => warning.code),
    },
    warningDetails,
    warnings: warningDetails.map((warning) => warning.code),
  } satisfies PageSemanticContentSnapshot;
}

function buildTemplateContent(context: SnapshotContext): Record<string, unknown> {
  switch (context.page.mechanism.templateId) {
    case "cover":
      return compactRecord({
        bookTitle: textSlot(context, "bookTitle"),
        coverImage: assetSlot(context, "coverImage", "coverImage"),
        openingHint: textSlot(context, "openingHint"),
        subtitle: textSlot(context, "subtitle"),
      });
    case "polaroid":
      return compactRecord({
        backNote: textSlot(context, "backNote"),
        dateLabel: textSlot(context, "dateLabel"),
        photo: assetSlot(context, "photoAsset", "photo"),
        photoCaption: textSlot(context, "photoCaption"),
        shutterHint: textSlot(context, "shutterHint"),
      });
    case "accordion": {
      const foldCaptions = lineSnapshots(textSlot(context, "foldCaptions"));
      const items = assetGroup(context, "accordionItems", "fold");

      return compactRecord({
        closingNote: textSlot(context, "closingNote"),
        foldCaptions,
        folds: items.map((asset, index) => ({
          ...asset,
          foldCaption: foldCaptions[index] ?? null,
        })),
        pullHint: textSlot(context, "pullHint"),
      });
    }
    case "pocket": {
      const sharedNote = textSlot(context, "cardNote");

      return compactRecord({
        cards: assetGroup(context, "pocketItems", "card").map((asset) => ({
          ...asset,
          sharedNote,
        })),
        pocketCardSharedNote: sharedNote,
        pocketHint: textSlot(context, "pocketHint"),
        pocketLabel: textSlot(context, "pocketLabel"),
      });
    }
    case "film-projector":
      return compactRecord({
        filmLines: lineSnapshots(textSlot(context, "filmLines")),
        playHint: textSlot(context, "playHint"),
        projectedPhoto: assetSlot(context, "projectedPhoto", "projectedPhoto"),
      });
    case "stop-motion-fireworks":
      return compactRecord({
        finalSealText: textSlot(context, "finalSealText"),
        freezeNote: textSlot(context, "freezeNote"),
        launchHint: textSlot(context, "launchHint"),
        summaryIntro: textSlot(context, "summaryIntro"),
        summaryItems: assetGroup(context, "summaryItems", "summaryItem"),
      });
    default:
      return {
        slots: genericSlotSnapshots(context),
      };
  }
}

function genericSlotSnapshots(context: SnapshotContext) {
  const template = getMechanismTemplate(context.page.mechanism.templateId);
  const slots = template?.contentSlots ?? [];

  return slots.map((slot) => {
    const value = context.page.mechanism.content[slot.id];
    const sourcePath = `mechanism.content.${slot.id}`;

    if (slot.type === "text") {
      return {
        id: slot.id,
        label: slot.label,
        purpose: slot.purpose,
        type: slot.type,
        value: textSlot(context, slot.id),
      };
    }

    if (slot.type === "asset") {
      return {
        id: slot.id,
        label: slot.label,
        purpose: slot.purpose,
        type: slot.type,
        value: assetSlot(context, slot.id, slot.id),
      };
    }

    return {
      id: slot.id,
      label: slot.label,
      purpose: slot.purpose,
      type: slot.type,
      value:
        value?.type === "assetGroup"
          ? assetGroup(context, slot.id, slot.id)
          : [],
      sourcePath,
    };
  });
}

function collectTextSnapshots(context: SnapshotContext): TextSnapshotWithRole[] {
  const page = context.page;
  const pageFields: TextSnapshotWithRole[] = [
    { ...fieldSnapshot(page.title, "page.title"), role: "pageTitle" },
    { ...fieldSnapshot(page.chapter, "page.chapter"), role: "chapter" },
    { ...fieldSnapshot(page.story, "page.story"), role: "story" },
  ];
  const template = getMechanismTemplate(page.mechanism.templateId);
  const slotFields =
    template?.contentSlots.flatMap((slot): TextSnapshotWithRole[] => {
      if (slot.type !== "text") {
        return [];
      }

      const snapshot = textSlot(context, slot.id);
      return snapshot ? [{ ...snapshot, role: slot.id }] : [];
    }) ?? [];
  const unknownSlotFields = Object.entries(page.mechanism.content).flatMap(
    ([slotId, value]): TextSnapshotWithRole[] => {
      if (template?.contentSlots.some((slot) => slot.id === slotId)) {
        return [];
      }

      return value.type === "text"
        ? [
            {
              ...fieldSnapshot(
                value.field,
                `mechanism.content.${slotId}.field`
              ),
              role: slotId,
            },
          ]
        : [];
    }
  );

  return [...pageFields, ...slotFields, ...unknownSlotFields].filter((field) =>
    field.value.trim()
  );
}

function collectSemanticContentWarnings(
  context: SnapshotContext,
  textFields: TextSnapshotWithRole[],
  assetRefs: string[]
) {
  const warnings: SemanticContentWarning[] = [];
  const anchorTerms = collectAnchorTerms(context, assetRefs);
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
        code: `copy.genericPhrase:${context.page.id},${field.sourcePath}`,
        message: "Copy reads as generic memory-book language without a concrete anchor.",
        pageId: context.page.id,
        severity: "warning",
        sourcePath: field.sourcePath,
      });
    }

    if (
      (field.origin === "ai" || !field.confirmedByUser) &&
      styleChoicePatterns.some((pattern) => pattern.test(field.value))
    ) {
      pushWarning(warnings, {
        code: `copy.unconfirmedStyleChoice:${context.page.id},${field.sourcePath}`,
        message: "Stylized AI wording should be confirmed by the user.",
        pageId: context.page.id,
        severity: "note",
        sourcePath: field.sourcePath,
      });
    }
  }

  for (const asset of collectProjectAssetSnapshots(context)) {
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
          message: "Page copy appears to reuse the asset description as memory copy.",
          pageId: context.page.id,
          severity: "blocker",
          sourcePath: field.sourcePath,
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
      message: "No page text appears to name a specific person, place, date, or asset fact.",
      pageId: context.page.id,
      severity: "warning",
    });
  }

  usableAnchorFields.slice(0, 3).forEach((field) => {
    pushWarning(warnings, {
      code: `copy.goodMemoryAnchor:${context.page.id},${field.sourcePath}`,
      message: "Copy contains a concrete memory anchor.",
      pageId: context.page.id,
      severity: "positive",
      sourcePath: field.sourcePath,
    });
  });

  return warnings;
}

function collectAnchorTerms(context: SnapshotContext, assetRefs: string[]) {
  const terms: string[] = [];

  for (const assetId of assetRefs) {
    const asset = context.assetById.get(assetId);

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

function collectProjectAssetSnapshots(context: SnapshotContext) {
  const snapshots: SemanticAssetSnapshot[] = [];

  for (const [slotId, slotValue] of Object.entries(context.page.mechanism.content)) {
    assetUsesForSlotValue(slotValue).forEach((assetUse, index) => {
      const snapshot = assetSnapshot(
        context,
        assetUse,
        `mechanism.content.${slotId}.${slotAssetPathSegment(slotValue, index)}`,
        slotId,
        index
      );

      if (snapshot && "assetId" in snapshot) {
        snapshots.push(snapshot);
      }
    });
  }

  return snapshots;
}

function textSlot(context: SnapshotContext, slotId: string) {
  const value = context.page.mechanism.content[slotId];

  return value?.type === "text"
    ? fieldSnapshot(value.field, `mechanism.content.${slotId}.field`)
    : null;
}

function assetSlot(context: SnapshotContext, slotId: string, role: string) {
  const value = context.page.mechanism.content[slotId];

  if (value?.type !== "asset") {
    return null;
  }

  return assetSnapshot(
    context,
    value.asset,
    `mechanism.content.${slotId}.asset`,
    role
  );
}

function assetGroup(context: SnapshotContext, slotId: string, role: string) {
  const value = context.page.mechanism.content[slotId];

  if (value?.type !== "assetGroup") {
    return [];
  }

  return value.assets.map((assetUse, index) =>
    assetSnapshot(
      context,
      assetUse,
      `mechanism.content.${slotId}.assets[${index}]`,
      role,
      index
    )
  );
}

function assetSnapshot(
  context: SnapshotContext,
  assetUse: AssetUse,
  sourcePath: string,
  role: string,
  order?: number
): SemanticAssetContent | null {
  if (assetUse.ref.source === "builtin") {
    return {
      builtinId: assetUse.ref.id,
      order,
      role,
      source: "builtin",
      sourcePath,
    };
  }

  const asset = context.assetById.get(assetUse.ref.assetId);

  if (!asset) {
    return {
      assetDescription: null,
      assetId: assetUse.ref.assetId,
      assetTags: [],
      assetTitle: null,
      order,
      role,
      sourcePath,
      suggestedUses: [],
    };
  }

  const title = fieldSnapshot(asset.title, `assets.${asset.id}.title`);
  const description = asset.description
    ? fieldSnapshot(asset.description, `assets.${asset.id}.description`)
    : undefined;

  return {
    assetDescription: description?.value ?? null,
    ...(description ? { assetDescriptionField: description } : {}),
    assetId: asset.id,
    assetTags: asset.tags.value,
    assetTitle: title.value,
    assetTitleField: title,
    filePath: asset.file?.path,
    order,
    origin: asset.origin,
    role,
    sourcePath,
    suggestedUses: asset.suggestedUses.value,
    type: asset.type,
  };
}

function lineSnapshots(snapshot: SemanticFieldSnapshot<string> | null) {
  if (!snapshot) {
    return [];
  }

  return snapshot.value
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((value, index) => ({
      ...snapshot,
      sourcePath: `${snapshot.sourcePath}.lines[${index}]`,
      value,
    }));
}

function genericCopy<T>(value: T): T {
  return value;
}

function fieldSnapshot<T>(
  field: Field<T>,
  sourcePath: string
): SemanticFieldSnapshot<T> {
  return {
    confirmedByUser: field.confirmedByUser,
    origin: field.origin,
    ...(field.sourceIds ? { sourceIds: [...field.sourceIds] } : {}),
    sourcePath,
    value: genericCopy(field.value),
  };
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function slotAssetPathSegment(slotValue: SlotValue, index: number) {
  return slotValue.type === "assetGroup" ? `assets[${index}]` : "asset";
}

function compactRecord(record: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => {
      if (value === null || value === undefined) {
        return false;
      }

      return !Array.isArray(value) || value.length > 0;
    })
  );
}

function pushWarning(
  warnings: SemanticContentWarning[],
  warning: SemanticContentWarning
) {
  if (!warnings.some((candidate) => candidate.code === warning.code)) {
    warnings.push(warning);
  }
}

function normalizeText(value: unknown) {
  return String(value ?? "")
    .replace(/\s+/gu, "")
    .toLowerCase();
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}
