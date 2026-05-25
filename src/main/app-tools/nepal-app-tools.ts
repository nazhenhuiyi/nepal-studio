import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  normalizeProjectDocumentForWrite,
  readProjectDocument,
  writeProjectDocument,
} from "../project/project-document-store";
import {
  assertInsideDirectory,
  getProjectDirectory,
} from "../project/project-paths";
import { collectPageAssetRefs } from "@shared/mechanisms/asset-slots";
import { ASSET_USES } from "@shared/types";
import type {
  Asset,
  AssetSuggestedUse,
  Field,
  Page,
  ProjectValidation,
} from "@shared/types";
import { validateProjectDocument } from "@shared/validation/project-document";

export type ReviewPageRenderResult = {
  imagePath: string;
  pageId: string;
  pageTitle: string;
  size: {
    height: number;
    width: number;
  };
  visibleText: string[];
  warnings: string[];
};

export type NepalAppToolsRenderPages = (input: {
  dataDirectory: string;
  pageIds?: string[];
  projectDirectory: string;
  projectId: string;
  turnId?: string;
}) => Promise<ReviewPageRenderResult[]>;

export type NepalAppToolsReadVisibleText = (input: {
  dataDirectory: string;
  pageId: string;
  projectDirectory: string;
  projectId: string;
}) => Promise<{
  pageId: string;
  visibleText: string[];
}>;

export type NepalAppToolsContext = {
  dataDirectory: string;
  defaultPageId?: string;
  projectId: string;
  readVisibleTextForReview?: NepalAppToolsReadVisibleText;
  renderPagesForReview?: NepalAppToolsRenderPages;
  turnId?: string;
};

export async function callNepalAppTool(
  toolName: string,
  args: unknown,
  context: NepalAppToolsContext
) {
  switch (toolName) {
    case "getProjectSnapshot":
      return getProjectSnapshot(context, normalizeArgs(args));
    case "validateBookSemantic":
      return validateBookSemantic(context, normalizeArgs(args));
    case "applyPageDraft":
      return applyPageDraft(context, normalizeArgs(args));
    case "applyAssetMetadata":
      return applyAssetMetadata(context, normalizeArgs(args));
    case "renderPagesForReview":
      return renderPagesForReview(context, normalizeArgs(args));
    case "getSelectedPageVisibleText":
      return getSelectedPageVisibleText(context, normalizeArgs(args));
    default:
      throw new Error(`Unknown Nepal app tool: ${toolName}`);
  }
}

export async function getProjectSnapshot(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const document = await readProjectDocument(context.dataDirectory, projectId);
  const validation = validateProjectDocument(projectId, document);
  const assetIds = normalizeAssetIds(args.assetIds);
  const includeAssetMetadata = args.includeAssetMetadata === true;
  const selectedPageId =
    typeof args.pageId === "string" && args.pageId.trim()
      ? args.pageId.trim()
      : context.defaultPageId;

  return {
    project: {
      id: projectId,
      title: fieldText(document.project?.title),
      targetPageCount: document.project?.targetPageCount ?? 0,
      relationship: fieldText(document.project?.relationship),
      creatorGoal: fieldText(document.project?.creatorGoal),
      styleIntent: fieldText(document.project?.styleIntent),
    },
    selectedPageId,
    assets: document.assets
      .filter((asset) => !assetIds || assetIds.has(asset.id))
      .map((asset) => summarizeAsset(asset, { includeAssetMetadata })),
    pages: document.pages
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((page) => summarizePage(page, validation)),
    validation,
  };
}

export async function validateBookSemantic(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const document = await readProjectDocument(context.dataDirectory, projectId);
  const draftPages = normalizeDraftPages(args.draftPages);
  const documentToValidate = draftPages
    ? normalizeProjectDocumentForWrite(
        {
          ...document,
          pages: draftPages,
        },
        projectId
      )
    : document;
  const validation = validateProjectDocument(projectId, documentToValidate);

  return {
    canPreview: validation.canPreview,
    globalWarnings: validation.globalWarnings,
    pageResults: validation.pageResults,
    summary: summarizeValidation(validation),
  };
}

export async function applyPageDraft(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const pages = normalizeDraftPages(args.pages);

  if (!pages) {
    throw new TypeError("applyPageDraft requires a pages array.");
  }

  const currentDocument = await readProjectDocument(context.dataDirectory, projectId);
  const nextDocument = normalizeProjectDocumentForWrite(
    {
      ...currentDocument,
      pages,
      updatedAt: new Date().toISOString(),
    },
    projectId
  );
  const validation = validateProjectDocument(projectId, nextDocument);

  assertPageDraftCanBeApplied(validation);

  const result = await writeProjectDocument(
    context.dataDirectory,
    projectId,
    nextDocument
  );
  const arrangementMarkdown =
    typeof args.arrangementMarkdown === "string"
      ? args.arrangementMarkdown
      : "";

  if (arrangementMarkdown.trim()) {
    await writeArrangementMarkdown(context, projectId, arrangementMarkdown);
  }

  return {
    appliedPageCount: result.document.pages.length,
    document: {
      updatedAt: result.document.updatedAt,
    },
    validation: result.validation,
    summary: summarizeValidation(result.validation),
  };
}

export async function applyAssetMetadata(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const assetUpdates = normalizeAssetMetadataUpdates(args.assetUpdates);

  if (assetUpdates.length === 0) {
    throw new TypeError("applyAssetMetadata requires at least one asset update.");
  }

  const currentDocument = await readProjectDocument(
    context.dataDirectory,
    projectId
  );
  const assetById = new Map(
    currentDocument.assets.map((asset) => [asset.id, asset])
  );
  const missingAssetIds = assetUpdates
    .map((update) => update.id)
    .filter((assetId) => !assetById.has(assetId));

  if (missingAssetIds.length > 0) {
    throw new Error(`Unknown asset id: ${missingAssetIds.join(", ")}`);
  }

  const updateById = new Map(assetUpdates.map((update) => [update.id, update]));
  const now = new Date().toISOString();
  const nextDocument = normalizeProjectDocumentForWrite(
    {
      ...currentDocument,
      assets: currentDocument.assets.map((asset) => {
        const update = updateById.get(asset.id);

        if (!update) {
          return asset;
        }

        return {
          ...asset,
          ...fieldUpdateValues(update),
          updatedAt: now,
        };
      }),
      updatedAt: now,
    },
    projectId
  );
  const result = await writeProjectDocument(
    context.dataDirectory,
    projectId,
    nextDocument
  );

  if (
    typeof args.assetIndexMarkdown === "string" &&
    args.assetIndexMarkdown.trim()
  ) {
    await writeAssetIndexMarkdown(context, projectId, args.assetIndexMarkdown);
  }

  return {
    appliedAssetCount: assetUpdates.length,
    assets: result.document.assets
      .filter((asset) => updateById.has(asset.id))
      .map((asset) => summarizeAsset(asset, { includeAssetMetadata: true })),
    validation: {
      globalWarnings: result.validation.globalWarnings,
      summary: summarizeValidation(result.validation),
    },
  };
}

export async function renderPagesForReview(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const projectDirectory = getProjectDirectory(context.dataDirectory, projectId);
  const pageIds = normalizePageIds(args.pageIds);

  if (!context.renderPagesForReview) {
    throw new Error("Page review renderer is not available.");
  }

  return {
    pages: await context.renderPagesForReview({
      dataDirectory: context.dataDirectory,
      pageIds,
      projectDirectory,
      projectId,
      turnId: context.turnId,
    }),
  };
}

export async function getSelectedPageVisibleText(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const pageId =
    typeof args.pageId === "string" && args.pageId.trim()
      ? args.pageId.trim()
      : context.defaultPageId;

  if (!pageId) {
    throw new Error("No selected page is available.");
  }

  if (context.readVisibleTextForReview) {
    const projectDirectory = getProjectDirectory(context.dataDirectory, projectId);
    const result = await context.readVisibleTextForReview({
      dataDirectory: context.dataDirectory,
      pageId,
      projectDirectory,
      projectId,
    });

    return {
      pageId: result.pageId,
      visibleText: result.visibleText,
      source: "electron-renderer",
    };
  }

  const document = await readProjectDocument(context.dataDirectory, projectId);
  const page = document.pages.find((candidate) => candidate.id === pageId);

  if (!page) {
    throw new Error(`Page not found: ${pageId}`);
  }

  return {
    pageId,
    visibleText: collectStructuredVisibleText(page),
    source: "project-document",
  };
}

function summarizeAsset(
  asset: Asset,
  options: { includeAssetMetadata?: boolean } = {}
) {
  const base = {
    id: asset.id,
    type: asset.type,
    title: fieldText(asset.title),
    description: fieldText(asset.description),
    tags: asset.tags.value,
    suggestedUses: asset.suggestedUses.value,
    filePath: asset.file?.path,
  };

  if (!options.includeAssetMetadata) {
    return base;
  }

  return {
    ...base,
    createdAt: asset.createdAt,
    fields: {
      dateHint: summarizeField(asset.dateHint),
      description: summarizeField(asset.description),
      people: summarizeField(asset.people),
      suggestedUses: summarizeField(asset.suggestedUses),
      tags: summarizeField(asset.tags),
      title: summarizeField(asset.title),
    },
    file: asset.file,
    origin: asset.origin,
    updatedAt: asset.updatedAt,
  };
}

function summarizePage(page: Page, validation: ProjectValidation) {
  const pageValidation = validation.pageResults.find(
    (result) => result.pageId === page.id
  );

  return {
    id: page.id,
    order: page.order,
    title: fieldText(page.title),
    templateId: page.mechanism.templateId,
    assetIds: collectPageAssetRefs(page)
      .filter((ref) => ref.source === "project")
      .map((ref) => ref.assetId),
    validation: pageValidation,
  };
}

function summarizeValidation(validation: ProjectValidation) {
  return {
    canPreview: validation.canPreview,
    globalWarningCount: validation.globalWarnings.length,
    missingAssetCount: validation.pageResults.reduce(
      (count, result) => count + result.missingAssets.length,
      0
    ),
    missingSlotCount: validation.pageResults.reduce(
      (count, result) => count + result.missingSlots.length,
      0
    ),
    semanticWarningCount: validation.pageResults.reduce(
      (count, result) => count + result.semanticWarnings.length,
      validation.globalWarnings.length
    ),
  };
}

function assertPageDraftCanBeApplied(validation: ProjectValidation) {
  const blockingIssues = validation.pageResults.flatMap((result) => [
    ...result.missingAssets.map((issue) => `${result.pageId}:${issue}`),
    ...result.missingSlots.map((issue) => `${result.pageId}:${issue}`),
  ]);

  if (blockingIssues.length > 0) {
    throw new Error(`Page draft is not structurally valid: ${blockingIssues.join(", ")}`);
  }
}

async function writeArrangementMarkdown(
  context: NepalAppToolsContext,
  projectId: string,
  content: string
) {
  const projectDirectory = getProjectDirectory(context.dataDirectory, projectId);
  const targetPath = path.join(projectDirectory, "notes", "arrangement.md");

  assertInsideDirectory(targetPath, projectDirectory);
  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, content, "utf8");
}

async function writeAssetIndexMarkdown(
  context: NepalAppToolsContext,
  projectId: string,
  content: string
) {
  const projectDirectory = getProjectDirectory(context.dataDirectory, projectId);
  const targetPath = path.join(projectDirectory, "notes", "asset-index.md");

  assertInsideDirectory(targetPath, projectDirectory);
  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, content, "utf8");
}

function collectStructuredVisibleText(page: Page) {
  return [
    fieldText(page.title),
    fieldText(page.story),
    ...Object.values(page.mechanism.content).flatMap((slot) =>
      slot.type === "text" ? [fieldText(slot.field)] : []
    ),
  ].filter(Boolean);
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function normalizeArgs(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function normalizeDraftPages(value: unknown): Page[] | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (!Array.isArray(value)) {
    throw new TypeError("Draft pages must be an array.");
  }

  return value as Page[];
}

function normalizePageIds(value: unknown) {
  if (value === undefined || value === null) {
    return undefined;
  }

  if (!Array.isArray(value)) {
    throw new TypeError("pageIds must be an array.");
  }

  return value.filter((pageId): pageId is string =>
    typeof pageId === "string" && pageId.trim().length > 0
  );
}

type AssetMetadataUpdate = {
  id: string;
  title?: Field<string>;
  description?: Field<string>;
  dateHint?: Field<string>;
  people?: Field<string[]>;
  tags?: Field<string[]>;
  suggestedUses?: Field<AssetSuggestedUse[]>;
};

const assetMetadataUpdateKeys = new Set([
  "dateHint",
  "description",
  "id",
  "people",
  "suggestedUses",
  "tags",
  "title",
]);
const assetUseSet = new Set<string>(ASSET_USES);

function normalizeAssetMetadataUpdates(value: unknown): AssetMetadataUpdate[] {
  if (!Array.isArray(value)) {
    throw new TypeError("assetUpdates must be an array.");
  }

  const updates = value.map((entry, index) =>
    normalizeAssetMetadataUpdate(entry, index)
  );
  const seenIds = new Set<string>();
  const duplicateIds = new Set<string>();

  for (const update of updates) {
    if (seenIds.has(update.id)) {
      duplicateIds.add(update.id);
    } else {
      seenIds.add(update.id);
    }
  }

  if (duplicateIds.size > 0) {
    throw new TypeError(
      `assetUpdates contains duplicate asset ids: ${Array.from(duplicateIds).join(", ")}`
    );
  }

  return updates;
}

function normalizeAssetMetadataUpdate(
  value: unknown,
  index: number
): AssetMetadataUpdate {
  if (!isRecord(value)) {
    throw new TypeError(`assetUpdates[${index}] must be an object.`);
  }

  const unknownKeys = Object.keys(value).filter(
    (key) => !assetMetadataUpdateKeys.has(key)
  );

  if (unknownKeys.length > 0) {
    throw new TypeError(
      `assetUpdates[${index}] contains unsupported fields: ${unknownKeys.join(", ")}`
    );
  }

  const id = typeof value.id === "string" ? value.id.trim() : "";

  if (!id) {
    throw new TypeError(`assetUpdates[${index}].id is required.`);
  }

  const update: AssetMetadataUpdate = { id };

  if (value.title !== undefined) {
    update.title = normalizeStringField(value.title, `assetUpdates[${index}].title`);
  }

  if (value.description !== undefined) {
    update.description = normalizeStringField(
      value.description,
      `assetUpdates[${index}].description`
    );
  }

  if (value.dateHint !== undefined) {
    update.dateHint = normalizeStringField(
      value.dateHint,
      `assetUpdates[${index}].dateHint`
    );
  }

  if (value.people !== undefined) {
    update.people = normalizeStringArrayField(
      value.people,
      `assetUpdates[${index}].people`
    );
  }

  if (value.tags !== undefined) {
    update.tags = normalizeStringArrayField(
      value.tags,
      `assetUpdates[${index}].tags`
    );
  }

  if (value.suggestedUses !== undefined) {
    update.suggestedUses = normalizeSuggestedUsesField(
      value.suggestedUses,
      `assetUpdates[${index}].suggestedUses`
    );
  }

  if (Object.keys(update).length === 1) {
    throw new TypeError(`assetUpdates[${index}] does not contain metadata fields.`);
  }

  return update;
}

function fieldUpdateValues(update: AssetMetadataUpdate) {
  const values: Partial<Asset> = {};

  if (update.title !== undefined) {
    values.title = update.title;
  }

  if (update.description !== undefined) {
    values.description = update.description;
  }

  if (update.dateHint !== undefined) {
    values.dateHint = update.dateHint;
  }

  if (update.people !== undefined) {
    values.people = update.people;
  }

  if (update.tags !== undefined) {
    values.tags = update.tags;
  }

  if (update.suggestedUses !== undefined) {
    values.suggestedUses = update.suggestedUses;
  }

  return values;
}

function normalizeStringField(value: unknown, path: string): Field<string> {
  return normalizeField(value, path, (fieldValue) => {
    if (typeof fieldValue !== "string") {
      throw new TypeError(`${path}.value must be a string.`);
    }

    return fieldValue;
  });
}

function normalizeStringArrayField(value: unknown, path: string): Field<string[]> {
  return normalizeField(value, path, (fieldValue) => {
    if (
      !Array.isArray(fieldValue) ||
      !fieldValue.every((item) => typeof item === "string")
    ) {
      throw new TypeError(`${path}.value must be a string array.`);
    }

    return fieldValue;
  });
}

function normalizeSuggestedUsesField(
  value: unknown,
  path: string
): Field<AssetSuggestedUse[]> {
  return normalizeField(value, path, (fieldValue) => {
    if (
      !Array.isArray(fieldValue) ||
      !fieldValue.every(
        (item): item is AssetSuggestedUse =>
          typeof item === "string" && assetUseSet.has(item)
      )
    ) {
      throw new TypeError(`${path}.value contains unsupported asset uses.`);
    }

    return fieldValue;
  });
}

function normalizeField<T>(
  value: unknown,
  path: string,
  normalizeValue: (fieldValue: unknown) => T
): Field<T> {
  if (!isRecord(value)) {
    throw new TypeError(`${path} must be a field object.`);
  }

  const origin = value.origin;
  const confirmedByUser = value.confirmedByUser;
  const sourceIds = value.sourceIds;

  if (origin !== "user" && origin !== "ai" && origin !== "metadata") {
    throw new TypeError(`${path}.origin is invalid.`);
  }

  if (typeof confirmedByUser !== "boolean") {
    throw new TypeError(`${path}.confirmedByUser must be a boolean.`);
  }

  if (
    sourceIds !== undefined &&
    (!Array.isArray(sourceIds) ||
      !sourceIds.every((sourceId) => typeof sourceId === "string"))
  ) {
    throw new TypeError(`${path}.sourceIds must be a string array.`);
  }

  return {
    value: normalizeValue(value.value),
    origin,
    confirmedByUser,
    ...(sourceIds ? { sourceIds } : {}),
  };
}

function summarizeField<T>(field?: Field<T>) {
  if (!field) {
    return undefined;
  }

  return {
    value: field.value,
    origin: field.origin,
    confirmedByUser: field.confirmedByUser,
    ...(field.sourceIds ? { sourceIds: field.sourceIds } : {}),
  };
}

function normalizeAssetIds(value: unknown) {
  if (value === undefined || value === null) {
    return null;
  }

  if (!Array.isArray(value)) {
    throw new TypeError("assetIds must be an array.");
  }

  return new Set(
    value
      .filter((assetId): assetId is string =>
        typeof assetId === "string" && assetId.trim().length > 0
      )
      .map((assetId) => assetId.trim())
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function resolveProjectId(context: NepalAppToolsContext, requestedProjectId: unknown) {
  if (requestedProjectId === undefined || requestedProjectId === null || requestedProjectId === "") {
    return context.projectId;
  }

  if (requestedProjectId !== context.projectId) {
    throw new Error("Nepal app tool projectId does not match the active project.");
  }

  return context.projectId;
}
