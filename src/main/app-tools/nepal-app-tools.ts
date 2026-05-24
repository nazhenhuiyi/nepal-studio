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
import type {
  Asset,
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
    assets: document.assets.map(summarizeAsset),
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

function summarizeAsset(asset: Asset) {
  return {
    id: asset.id,
    type: asset.type,
    title: fieldText(asset.title),
    description: fieldText(asset.description),
    tags: asset.tags.value,
    suggestedUses: asset.suggestedUses.value,
    filePath: asset.file?.path,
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

function resolveProjectId(context: NepalAppToolsContext, requestedProjectId: unknown) {
  if (requestedProjectId === undefined || requestedProjectId === null || requestedProjectId === "") {
    return context.projectId;
  }

  if (requestedProjectId !== context.projectId) {
    throw new Error("Nepal app tool projectId does not match the active project.");
  }

  return context.projectId;
}
