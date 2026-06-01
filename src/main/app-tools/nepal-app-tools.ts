import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  normalizeProjectDocumentForWrite,
  readProjectDocument,
  writeProjectDocument,
} from "../project/project-document-store";
import {
  prepareProjectAssetVariantRecipe,
  registerProjectAssetVariantFromFile,
} from "../project/project-asset-variants";
import {
  prepareProjectAssetGeneration,
  registerGeneratedProjectAssetsFromFiles,
} from "../project/project-asset-generation";
import { collectReviewWarnings } from "./review-warnings";
import {
  assertInsideDirectory,
  getProjectDirectory,
  readProjectName,
} from "../project/project-paths";
import { PROJECT_NOTE_PATHS, type ProjectNotePath } from "@shared/data/project-notes";
import { emotionStaticVariants } from "@shared/mechanisms/emotion-static";
import { collectPageAssetRefs } from "@shared/mechanisms/asset-slots";
import { mechanismTemplates } from "@shared/mechanisms/templates";
import {
  ASSET_USES,
  PAGE_DECORATION_KINDS,
  PAGE_TEXT_EMPHASIS_TREATMENTS,
  PAGE_TEXT_EXPRESSION_PRESETS,
} from "@shared/types";
import {
  buildPagesSemanticContentSnapshot,
  semanticFieldAuditRows,
} from "@shared/semantic-content-snapshot";
import type {
  Asset,
  AssetSuggestedUse,
  Field,
  MechanismSlot,
  MechanismTemplate,
  MechanismTemplateId,
  Page,
  PageDecoration,
  PageDecorationKind,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextExpression,
  PageTextLayoutNode,
  PageTextStyle,
  ProjectValidation,
} from "@shared/types";
import { validateProjectDocument } from "@shared/validation/project-document";
import {
  validateProjectDocumentSchema,
  type ProjectSchemaIssue,
} from "@shared/validation/project-schema";

export type ReviewPageRenderResult = {
  imagePath: string;
  interactionState?: ReviewPageInteractionState;
  pageId: string;
  pageTitle: string;
  size: {
    height: number;
    width: number;
  };
  thumbnailPath?: string;
  visibleText: string[];
  warnings: string[];
};

export type ReviewPageInteractionState = "activated" | "default";

export type NepalAppToolsRenderPages = (input: {
  dataDirectory: string;
  includeThumbnail?: boolean;
  interactionState?: ReviewPageInteractionState;
  pageIds?: string[];
  projectDirectory: string;
  projectId: string;
  turnId?: string;
}) => Promise<ReviewPageRenderResult[]>;

export type NepalAppToolsContext = {
  dataDirectory: string;
  defaultPageId?: string;
  projectId: string;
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
    case "getMechanismCatalog":
      return getMechanismCatalog(normalizeArgs(args));
    case "getPagesSemanticSnapshot":
      return getPagesSemanticSnapshot(context, normalizeArgs(args));
    case "getPageLayoutSnapshot":
      return getPageLayoutSnapshot(context, normalizeArgs(args));
    case "applyProjectNotes":
      return applyProjectNotes(context, normalizeArgs(args));
    case "applyPageDraft":
      return applyPageDraft(context, normalizeArgs(args));
    case "applyPageLayoutPatch":
      return applyPageLayoutPatch(context, normalizeArgs(args));
    case "applyAssetMetadata":
      return applyAssetMetadata(context, normalizeArgs(args));
    case "prepareAssetGeneration":
      return prepareAssetGeneration(context, normalizeArgs(args));
    case "registerGeneratedAssets":
      return registerGeneratedAssets(context, normalizeArgs(args));
    case "renderPagesForReview":
      return renderPagesForReview(context, normalizeArgs(args));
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
  const projectName = await readProjectName(
    getProjectDirectory(context.dataDirectory, projectId)
  );
  const validation = validateProjectDocument(projectId, document);
  const assetIds = normalizeAssetIds(args.assetIds);
  const includeAssetMetadata = args.includeAssetMetadata === true;
  const notePaths = normalizeNotePaths(args.includeNotes);
  const selectedPageId =
    typeof args.pageId === "string" && args.pageId.trim()
      ? args.pageId.trim()
      : context.defaultPageId;

  return {
    project: {
      id: projectId,
      title: projectName,
    },
    selectedPageId,
    assets: document.assets
      .filter((asset) => !assetIds || assetIds.has(asset.id))
      .map((asset) => summarizeAsset(asset, { includeAssetMetadata })),
    pages: document.pages
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((page) => summarizePage(page, validation)),
    ...(notePaths.length > 0
      ? { notes: await readProjectNotes(context, projectId, notePaths) }
      : {}),
    validation,
  };
}

export function getMechanismCatalog(args: Record<string, unknown> = {}) {
  const templateIds = normalizeMechanismTemplateIds(args.templateIds);
  const templates = mechanismTemplates.filter(
    (template) => !templateIds || templateIds.has(template.id)
  );

  if (templateIds) {
    const foundIds = new Set(templates.map((template) => template.id));
    const missingIds = Array.from(templateIds).filter(
      (templateId) => !foundIds.has(templateId)
    );

    if (missingIds.length > 0) {
      throw new Error(`Unknown mechanism template id: ${missingIds.join(", ")}`);
    }
  }

  return {
    templates: templates.map(summarizeMechanismTemplate),
  };
}

export async function getPagesSemanticSnapshot(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const document = await readProjectDocument(context.dataDirectory, projectId);
  const draftPages = normalizeDraftPages(args.draftPages);
  const pageIds = normalizePageIds(args.pageIds);
  const documentToValidate = draftPages
    ? {
        ...document,
        pages: prepareDraftPages(draftPages, document.pages),
      }
    : document;
  const schemaValidation = validateProjectDocumentSchema(documentToValidate);

  if (!schemaValidation.ok) {
    return {
      pages: [],
      validation: {
        canPreview: false,
        globalWarnings: ["schema.draft.invalid"],
        pageResults: [],
        schemaIssues: schemaValidation.issues,
        schemaValid: false,
        summary: summarizeInvalidSchema(schemaValidation.issues),
      },
      ...(args.includeFieldAudit === true
        ? { fieldAudit: semanticFieldAuditRows }
        : {}),
    };
  }

  const normalizedDocument = normalizeProjectDocumentForWrite(documentToValidate);
  const validation = validateProjectDocument(projectId, normalizedDocument);
  const validationByPageId = new Map(
    validation.pageResults.map((result) => [result.pageId, result])
  );
  const pages = sortPagesByOrder(normalizedDocument.pages).filter(
    (page) => !pageIds || pageIds.includes(page.id)
  );

  return {
    pages: buildPagesSemanticContentSnapshot(pages, document.assets).map(
      (snapshot) => ({
        ...snapshot,
        validation: validationByPageId.get(snapshot.pageId),
      })
    ),
    validation: {
      canPreview: validation.canPreview,
      globalWarnings: validation.globalWarnings,
      pageResults: validation.pageResults,
      schemaIssues: [],
      schemaValid: true,
      summary: summarizeValidation(validation),
    },
    ...(args.includeFieldAudit === true
      ? { fieldAudit: semanticFieldAuditRows }
      : {}),
  };
}

export async function getPageLayoutSnapshot(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const document = await readProjectDocument(context.dataDirectory, projectId);
  const pageIds = normalizePageIds(args.pageIds);
  const templateIds = normalizeMechanismTemplateIds(args.templateIds);

  if (templateIds) {
    assertKnownMechanismTemplateIds(templateIds);
  }

  const pages = sortPagesByOrder(document.pages).filter(
    (page) =>
      (!pageIds || pageIds.includes(page.id)) &&
      (!templateIds || templateIds.has(page.mechanism.templateId))
  );

  return {
    pages: pages.map((page) => ({
      id: page.id,
      order: page.order,
      title: fieldText(page.title),
      templateId: page.mechanism.templateId,
      settings: page.mechanism.settings ?? {},
      contentText: summarizeMechanismContentText(page),
      layout: {
        textNodes: page.layout?.textNodes ?? [],
      },
    })),
  };
}

export async function applyProjectNotes(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const noteUpdates = normalizeProjectNoteUpdates(args.notes);

  if (noteUpdates.length === 0) {
    throw new TypeError("applyProjectNotes requires at least one note update.");
  }

  for (const update of noteUpdates) {
    await writeProjectNoteMarkdown(context, projectId, update.path, update.content);
  }

  const document = await readProjectDocument(context.dataDirectory, projectId);
  const validation = validateProjectDocument(projectId, document);

  return {
    updatedNotes: await readProjectNotes(
      context,
      projectId,
      noteUpdates.map((update) => update.path)
    ),
    validation: {
      globalWarnings: validation.globalWarnings,
      summary: summarizeValidation(validation),
    },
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
  const preparedPages = sortPagesByOrder(
    prepareDraftPages(pages, currentDocument.pages)
  );
  const nextDocument = normalizeProjectDocumentForWrite(
    {
      ...currentDocument,
      pages: preparedPages,
      updatedAt: new Date().toISOString(),
    }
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

export async function applyPageLayoutPatch(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const patches = normalizePageLayoutPatches(args.patches);
  const currentDocument = await readProjectDocument(context.dataDirectory, projectId);
  const pageById = new Map(currentDocument.pages.map((page) => [page.id, page]));
  const assetById = new Map(
    currentDocument.assets.map((asset) => [asset.id, asset])
  );
  const missingPageIds = patches
    .map((patch) => patch.pageId)
    .filter((pageId) => !pageById.has(pageId));

  if (missingPageIds.length > 0) {
    throw new Error(`Unknown page id: ${missingPageIds.join(", ")}`);
  }

  const missingReplacementAssetIds = patches
    .flatMap((patch) => patch.decorationReplacements ?? [])
    .map((replacement) => replacement.toAssetId)
    .filter((assetId) => !assetById.has(assetId));

  if (missingReplacementAssetIds.length > 0) {
    throw new Error(
      `Unknown replacement asset id: ${uniqueStrings(missingReplacementAssetIds).join(
        ", "
      )}`
    );
  }

  const patchByPageId = new Map(patches.map((patch) => [patch.pageId, patch]));
  const now = new Date().toISOString();
  const replacedDecorations: Array<{
    decorationId: string;
    fromAssetId?: string;
    pageId: string;
    toAssetId: string;
  }> = [];
  const candidateDocument = {
    ...currentDocument,
    pages: currentDocument.pages.map((page) => {
      const patch = patchByPageId.get(page.id);

      if (!patch) {
        return page;
      }

      const nextLayout = {
        ...(page.layout ?? {}),
      };

      if (patch.textNodes) {
        nextLayout.textNodes = mergePageTextLayoutNodes(
          page.layout?.textNodes ?? [],
          patch.textNodes
        );
      }

      if (patch.decorationReplacements) {
        const replacementResult = replacePageDecorationAssetRefs(
          page.layout?.decorations ?? [],
          patch.decorationReplacements,
          assetById,
          now
        );

        nextLayout.decorations = replacementResult.decorations;
        replacedDecorations.push(
          ...replacementResult.replacements.map((replacement) => ({
            ...replacement,
            pageId: page.id,
          }))
        );
      }

      return {
        ...page,
        layout: nextLayout,
        updatedAt: now,
      };
    }),
    updatedAt: now,
  };
  const schemaValidation = validateProjectDocumentSchema(candidateDocument);

  if (!schemaValidation.ok) {
    throw new TypeError(
      `Page layout patch is not structurally valid: ${schemaValidation.message}`
    );
  }

  const nextDocument = normalizeProjectDocumentForWrite(candidateDocument);

  const result = await writeProjectDocument(
    context.dataDirectory,
    projectId,
    nextDocument
  );

  return {
    patchedPageIds: patches.map((patch) => patch.pageId),
    replacedDecorationCount: replacedDecorations.length,
    replacements: replacedDecorations,
    document: {
      updatedAt: result.document.updatedAt,
    },
    validation: {
      globalWarnings: result.validation.globalWarnings,
      summary: summarizeValidation(result.validation),
    },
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
    }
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

export async function prepareAssetGeneration(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const recipeId = normalizeGenerationString(args.recipeId);

  if (recipeId) {
    const sourceAssetIds = normalizeGenerationSourceAssetIds(args.sourceAssetIds);

    if (sourceAssetIds.length !== 1) {
      throw new TypeError(
        "prepareAssetGeneration with recipeId requires exactly one sourceAssetIds entry."
      );
    }

    const result = await prepareProjectAssetVariantRecipe(
      context.dataDirectory,
      projectId,
      {
        recipeId,
        sourceAssetId: sourceAssetIds[0],
        target: args.target,
      }
    );

    return {
      generation: {
        output: {
          mimeTypes: ["image/png"],
          transparentBackground: result.recipe.transparentBackground,
        },
        outputCapability: result.recipe.outputCapability,
        recipeId: result.recipe.id,
      },
      sourceAssets: [result.sourceAsset],
      ...(result.target ? { target: result.target } : {}),
    };
  }

  return prepareProjectAssetGeneration(context.dataDirectory, projectId, args);
}

export async function registerGeneratedAssets(
  context: NepalAppToolsContext,
  args: Record<string, unknown> = {}
) {
  const projectId = resolveProjectId(context, args.projectId);
  const recipeId = normalizeGenerationString(args.recipeId);

  if (recipeId) {
    const generatedFilePaths = normalizeGenerationGeneratedFilePaths(
      args.generatedFilePaths
    );
    const sourceAssetIds = normalizeGenerationSourceAssetIds(args.sourceAssetIds);

    if (sourceAssetIds.length !== 1) {
      throw new TypeError(
        "registerGeneratedAssets with recipeId requires exactly one sourceAssetIds entry."
      );
    }

    if (generatedFilePaths.length !== 1) {
      throw new TypeError(
        "registerGeneratedAssets with recipeId requires exactly one generatedFilePaths entry."
      );
    }

    const result = await registerProjectAssetVariantFromFile(
      context.dataDirectory,
      projectId,
      {
        decorationTarget: args.decorationTarget,
        generatedFilePath: generatedFilePaths[0],
        model: args.model,
        recipeId,
        sourceAssetId: sourceAssetIds[0],
        target: args.target,
      }
    );

    return {
      assets: [summarizeAsset(result.asset, { includeAssetMetadata: true })],
      copiedTo: [result.copiedTo],
      validation: {
        globalWarnings: result.validation.globalWarnings,
        summary: summarizeValidation(result.validation),
      },
    };
  }

  const result = await registerGeneratedProjectAssetsFromFiles(
    context.dataDirectory,
    projectId,
    args
  );

  return {
    assets: result.assets.map((asset) =>
      summarizeAsset(asset, { includeAssetMetadata: true })
    ),
    copiedTo: result.copiedTo,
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

  const renderedPages = await context.renderPagesForReview({
    dataDirectory: context.dataDirectory,
    includeThumbnail: args.includeThumbnail === true,
    interactionState: normalizeReviewInteractionState(args.interactionState),
    pageIds,
    projectDirectory,
    projectId,
    turnId: context.turnId,
  });
  const document = await readProjectDocument(context.dataDirectory, projectId);
  const validation = validateProjectDocument(projectId, document);
  const pageById = new Map(document.pages.map((page) => [page.id, page]));
  const validationByPageId = new Map(
    validation.pageResults.map((result) => [result.pageId, result])
  );

  return {
    pages: renderedPages.map((renderedPage) => {
      const page = pageById.get(renderedPage.pageId);
      const pageValidation = validationByPageId.get(renderedPage.pageId);

      return {
        ...renderedPage,
        warnings: uniqueStrings([
          ...renderedPage.warnings,
          ...(pageValidation?.semanticWarnings ?? []),
          ...(page
            ? collectReviewWarnings(page, {
                interactionState: renderedPage.interactionState,
              })
            : []),
        ]),
      };
    }),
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

function summarizeMechanismContentText(page: Page) {
  return Object.fromEntries(
    Object.entries(page.mechanism.content).flatMap(([slotId, slot]) =>
      slot.type === "text"
        ? [
            [
              slotId,
              {
                origin: slot.field.origin,
                confirmedByUser: slot.field.confirmedByUser,
                value: fieldText(slot.field),
              },
            ],
          ]
        : []
    )
  );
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

function summarizeInvalidSchema(schemaIssues: ProjectSchemaIssue[]) {
  return {
    canPreview: false,
    globalWarningCount: 1,
    missingAssetCount: 0,
    missingSlotCount: 0,
    schemaIssueCount: schemaIssues.length,
    semanticWarningCount: schemaIssues.length,
  };
}

function uniqueStrings(values: string[]) {
  return Array.from(new Set(values));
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
  await writeProjectNoteMarkdown(context, projectId, "asset-index.md", content);
}

async function writeProjectNoteMarkdown(
  context: NepalAppToolsContext,
  projectId: string,
  notePath: ProjectNotePath,
  content: string
) {
  const projectDirectory = getProjectDirectory(context.dataDirectory, projectId);
  const targetPath = path.join(projectDirectory, "notes", notePath);

  assertInsideDirectory(targetPath, projectDirectory);
  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, content, "utf8");
}

async function readProjectNotes(
  context: NepalAppToolsContext,
  projectId: string,
  notePaths: ProjectNotePath[]
) {
  const projectDirectory = getProjectDirectory(context.dataDirectory, projectId);

  return Promise.all(
    notePaths.map(async (notePath) => {
      const targetPath = path.join(projectDirectory, "notes", notePath);

      assertInsideDirectory(targetPath, projectDirectory);

      try {
        return {
          path: notePath,
          content: await readFile(targetPath, "utf8"),
        };
      } catch (error) {
        if (isNodeError(error) && error.code === "ENOENT") {
          return {
            path: notePath,
            content: "",
            missing: true,
          };
        }

        throw error;
      }
    })
  );
}

function summarizeMechanismTemplate(template: MechanismTemplate) {
  return {
    id: template.id,
    name: template.name,
    description: template.description,
    bestFor: template.bestFor,
    interactionMode: template.interactionMode,
    animationPattern: template.animationPattern,
    difficulty: template.difficulty,
    contentSlots: template.contentSlots.map(summarizeMechanismSlot),
    skinSlots: template.skinSlots.map(summarizeMechanismSlot),
    decorationSlots: template.decorationSlots.map(summarizeMechanismSlot),
    skins: template.skins.map((skin) => ({
      id: skin.id,
      name: skin.name,
      ...(skin.preview ? { preview: skin.preview } : {}),
    })),
    ...(template.id === "emotion-static"
      ? {
          settings: {
            emotionStaticVariant: emotionStaticVariants.map((variant) => ({
              id: variant.id,
              label: variant.label,
              description: variant.description,
            })),
            textExpression: {
              presets: PAGE_TEXT_EXPRESSION_PRESETS,
              emphasisTreatments: PAGE_TEXT_EMPHASIS_TREATMENTS,
            },
          },
        }
      : {}),
  };
}

function summarizeMechanismSlot(slot: MechanismSlot) {
  return {
    id: slot.id,
    label: slot.label,
    role: slot.role,
    type: slot.type,
    required: slot.required,
    purpose: slot.purpose,
    ...("acceptedAssetTypes" in slot && slot.acceptedAssetTypes?.length
      ? { acceptedAssetTypes: slot.acceptedAssetTypes }
      : {}),
    ...(slot.type === "assetGroup" && slot.minItems !== undefined
      ? { minItems: slot.minItems }
      : {}),
    ...(slot.type === "assetGroup" && slot.maxItems !== undefined
      ? { maxItems: slot.maxItems }
      : {}),
  };
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function prepareDraftPages(pages: Page[], existingPages: Page[] = []) {
  const existingPageById = new Map(existingPages.map((page) => [page.id, page]));
  const now = new Date().toISOString();

  return pages.map((page) => {
    if (!page || typeof page !== "object" || Array.isArray(page)) {
      return page;
    }

    const existingPage =
      typeof page.id === "string" ? existingPageById.get(page.id) : undefined;

    return {
      ...page,
      createdAt:
        typeof page.createdAt === "string" && page.createdAt.trim()
          ? page.createdAt
          : (existingPage?.createdAt ?? now),
      updatedAt:
        typeof page.updatedAt === "string" && page.updatedAt.trim()
          ? page.updatedAt
          : now,
    };
  }) as Page[];
}

function sortPagesByOrder(pages: Page[]) {
  return pages.slice().sort((left, right) => {
    const orderDelta = safeOrder(left.order) - safeOrder(right.order);

    return orderDelta || String(left.id).localeCompare(String(right.id));
  });
}

function safeOrder(order: unknown) {
  return typeof order === "number" && Number.isFinite(order)
    ? order
    : Number.MAX_SAFE_INTEGER;
}

function normalizeArgs(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function findDuplicateStrings(values: string[]) {
  const seen = new Set<string>();
  const duplicates = new Set<string>();

  for (const value of values) {
    if (seen.has(value)) {
      duplicates.add(value);
    } else {
      seen.add(value);
    }
  }

  return Array.from(duplicates);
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

function normalizeReviewInteractionState(
  value: unknown
): ReviewPageInteractionState {
  return value === "activated" ? "activated" : "default";
}

const notePathSet = new Set<string>(PROJECT_NOTE_PATHS);

function normalizeNotePaths(value: unknown): ProjectNotePath[] {
  if (value === undefined || value === null || value === false) {
    return [];
  }

  if (value === true) {
    return [...PROJECT_NOTE_PATHS];
  }

  if (!Array.isArray(value)) {
    throw new TypeError("includeNotes must be a boolean or note path array.");
  }

  const notePaths = value.map((entry, index) => {
    if (typeof entry !== "string" || !notePathSet.has(entry)) {
      throw new TypeError(`includeNotes[${index}] is not a supported note path.`);
    }

    return entry as ProjectNotePath;
  });

  return Array.from(new Set(notePaths));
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

type ProjectNoteUpdate = {
  path: ProjectNotePath;
  content: string;
};

type PageLayoutPatch = {
  decorationReplacements?: PageDecorationAssetReplacement[];
  pageId: string;
  textNodes?: PageTextLayoutNodePatch[];
};

type PageTextLayoutNodePatch = {
  id: string;
  binding?: PageTextBinding;
  placement?: Partial<PageLayoutPlacement>;
  style?: PageTextStyle;
  expression?: PageTextExpression;
};

type PageDecorationAssetReplacement = {
  decorationId?: string;
  fromAssetId?: string;
  kind?: PageDecorationKind;
  title?: string;
  toAssetId: string;
};

const pageLayoutPatchKeys = new Set([
  "decorationReplacements",
  "pageId",
  "textNodes",
]);
const pageTextLayoutNodeKeys = new Set([
  "id",
  "binding",
  "placement",
  "style",
  "expression",
]);
const pageDecorationReplacementKeys = new Set([
  "decorationId",
  "fromAssetId",
  "kind",
  "title",
  "toAssetId",
]);
const pageDecorationKindSet = new Set<string>(PAGE_DECORATION_KINDS);

function normalizePageLayoutPatches(value: unknown): PageLayoutPatch[] {
  if (!Array.isArray(value)) {
    throw new TypeError("patches must be an array.");
  }

  const patches = value.map((entry, index) => normalizePageLayoutPatch(entry, index));
  const seenPageIds = new Set<string>();
  const duplicatePageIds = new Set<string>();

  for (const patch of patches) {
    if (seenPageIds.has(patch.pageId)) {
      duplicatePageIds.add(patch.pageId);
    } else {
      seenPageIds.add(patch.pageId);
    }
  }

  if (duplicatePageIds.size > 0) {
    throw new TypeError(
      `patches contains duplicate page ids: ${Array.from(duplicatePageIds).join(", ")}`
    );
  }

  if (patches.length === 0) {
    throw new TypeError("applyPageLayoutPatch requires at least one patch.");
  }

  return patches;
}

function normalizePageDecorationAssetReplacements(
  value: unknown
): PageDecorationAssetReplacement[] {
  if (!Array.isArray(value)) {
    throw new TypeError("replacements must be an array.");
  }

  if (value.length === 0) {
    throw new TypeError(
      "decorationReplacements must contain at least one replacement."
    );
  }

  const replacements = value.map((entry, index) =>
    normalizePageDecorationAssetReplacement(entry, index)
  );
  const duplicateDecorationIds = findDuplicateStrings(
    replacements
      .map((replacement) => replacement.decorationId)
      .filter((id): id is string => Boolean(id))
  );
  const duplicateFromAssetIds = findDuplicateStrings(
    replacements
      .filter((replacement) => !replacement.decorationId)
      .map((replacement) => replacement.fromAssetId)
      .filter((id): id is string => Boolean(id))
  );

  if (duplicateDecorationIds.length > 0) {
    throw new TypeError(
      `replacements contains duplicate decoration ids: ${duplicateDecorationIds.join(
        ", "
      )}`
    );
  }

  if (duplicateFromAssetIds.length > 0) {
    throw new TypeError(
      `replacements contains duplicate source asset ids: ${duplicateFromAssetIds.join(
        ", "
      )}`
    );
  }

  return replacements;
}

function normalizePageDecorationAssetReplacement(
  value: unknown,
  index: number
): PageDecorationAssetReplacement {
  if (!isRecord(value)) {
    throw new TypeError(`replacements[${index}] must be an object.`);
  }

  const unknownKeys = Object.keys(value).filter(
    (key) => !pageDecorationReplacementKeys.has(key)
  );

  if (unknownKeys.length > 0) {
    throw new TypeError(
      `replacements[${index}] contains unsupported fields: ${unknownKeys.join(
        ", "
      )}`
    );
  }

  const decorationId =
    typeof value.decorationId === "string" ? value.decorationId.trim() : "";
  const fromAssetId =
    typeof value.fromAssetId === "string" ? value.fromAssetId.trim() : "";
  const toAssetId =
    typeof value.toAssetId === "string" ? value.toAssetId.trim() : "";

  if (!decorationId && !fromAssetId) {
    throw new TypeError(
      `replacements[${index}] requires decorationId or fromAssetId.`
    );
  }

  if (!toAssetId) {
    throw new TypeError(`replacements[${index}].toAssetId is required.`);
  }

  if (
    value.kind !== undefined &&
    (typeof value.kind !== "string" || !pageDecorationKindSet.has(value.kind))
  ) {
    throw new TypeError(`replacements[${index}].kind is invalid.`);
  }

  if (value.title !== undefined && typeof value.title !== "string") {
    throw new TypeError(`replacements[${index}].title must be a string.`);
  }

  return {
    ...(decorationId ? { decorationId } : {}),
    ...(fromAssetId ? { fromAssetId } : {}),
    ...(value.kind ? { kind: value.kind as PageDecorationKind } : {}),
    ...(value.title !== undefined ? { title: value.title.trim() } : {}),
    toAssetId,
  };
}

function resolveDecorationForReplacement(
  decorations: PageDecoration[],
  replacement: PageDecorationAssetReplacement
) {
  if (replacement.decorationId) {
    const decoration = decorations.find(
      (candidate) => candidate.id === replacement.decorationId
    );

    if (!decoration) {
      throw new Error(`Decoration not found: ${replacement.decorationId}`);
    }

    return decoration;
  }

  const matches = decorations.filter(
    (decoration) =>
      (decoration.assetRef?.source === "project" &&
        decoration.assetRef.assetId === replacement.fromAssetId) ||
      decoration.variantId === replacement.fromAssetId
  );

  if (matches.length === 0) {
    throw new Error(`No page decoration is bound to asset: ${replacement.fromAssetId}`);
  }

  if (matches.length > 1) {
    throw new Error(
      `Multiple page decorations are bound to asset ${replacement.fromAssetId}; use decorationId.`
    );
  }

  return matches[0]!;
}

function replacePageDecorationAssetRefs(
  currentDecorations: PageDecoration[],
  replacements: PageDecorationAssetReplacement[],
  assetById: Map<string, Asset>,
  now: string
) {
  if (currentDecorations.length === 0) {
    throw new Error("Page has no decorations.");
  }

  const decorationReplacements = replacements.map((replacement) => {
    const decoration = resolveDecorationForReplacement(
      currentDecorations,
      replacement
    );

    if (
      replacement.fromAssetId &&
      decoration.assetRef?.source === "project" &&
      decoration.assetRef.assetId !== replacement.fromAssetId
    ) {
      throw new Error(
        `Decoration ${decoration.id} is not bound to asset ${replacement.fromAssetId}.`
      );
    }

    return {
      decoration,
      replacement,
    };
  });
  const duplicateDecorationIds = findDuplicateStrings(
    decorationReplacements.map(({ decoration }) => decoration.id)
  );

  if (duplicateDecorationIds.length > 0) {
    throw new TypeError(
      `decorationReplacements target the same decoration more than once: ${duplicateDecorationIds.join(
        ", "
      )}`
    );
  }

  const replacementByDecorationId = new Map(
    decorationReplacements.map(({ decoration, replacement }) => [
      decoration.id,
      replacement,
    ])
  );

  return {
    decorations: currentDecorations.map((decoration) => {
      const replacement = replacementByDecorationId.get(decoration.id);

      if (!replacement) {
        return decoration;
      }

      const replacementAsset = assetById.get(replacement.toAssetId);

      return {
        ...decoration,
        assetRef: {
          source: "project" as const,
          assetId: replacement.toAssetId,
        },
        kind: replacement.kind ?? decoration.kind,
        title:
          replacement.title ??
          (fieldText(replacementAsset?.title) || decoration.title),
        updatedAt: now,
        variantId: replacement.toAssetId,
      };
    }),
    replacements: decorationReplacements.map(({ decoration, replacement }) => ({
      decorationId: decoration.id,
      fromAssetId:
        decoration.assetRef?.source === "project"
          ? decoration.assetRef.assetId
          : undefined,
      toAssetId: replacement.toAssetId,
    })),
  };
}

function normalizePageLayoutPatch(value: unknown, index: number): PageLayoutPatch {
  if (!isRecord(value)) {
    throw new TypeError(`patches[${index}] must be an object.`);
  }

  const unknownKeys = Object.keys(value).filter(
    (key) => !pageLayoutPatchKeys.has(key)
  );

  if (unknownKeys.length > 0) {
    throw new TypeError(
      `patches[${index}] contains unsupported fields: ${unknownKeys.join(", ")}`
    );
  }

  const pageId = typeof value.pageId === "string" ? value.pageId.trim() : "";

  if (!pageId) {
    throw new TypeError(`patches[${index}].pageId is required.`);
  }

  const textNodes =
    value.textNodes === undefined
      ? undefined
      : normalizePagePatchTextNodes(value.textNodes, index);
  const decorationReplacements =
    value.decorationReplacements === undefined
      ? undefined
      : normalizePageDecorationAssetReplacements(value.decorationReplacements);

  if (!textNodes && !decorationReplacements) {
    throw new TypeError(
      `patches[${index}] requires textNodes or decorationReplacements.`
    );
  }

  const seenTextNodeIds = new Set<string>();
  const duplicateTextNodeIds = new Set<string>();
  const seenBindings = new Set<string>();
  const duplicateBindings = new Set<string>();

  for (const node of textNodes ?? []) {
    if (seenTextNodeIds.has(node.id)) {
      duplicateTextNodeIds.add(node.id);
    } else {
      seenTextNodeIds.add(node.id);
    }

    if (!node.binding) {
      continue;
    }

    const key = textBindingKey(node.binding);

    if (seenBindings.has(key)) {
      duplicateBindings.add(key);
    } else {
      seenBindings.add(key);
    }
  }

  if (duplicateTextNodeIds.size > 0) {
    throw new TypeError(
      `patches[${index}].textNodes contains duplicate ids: ${Array.from(
        duplicateTextNodeIds
      ).join(", ")}`
    );
  }

  if (duplicateBindings.size > 0) {
    throw new TypeError(
      `patches[${index}].textNodes contains duplicate bindings: ${Array.from(
        duplicateBindings
      ).join(", ")}`
    );
  }

  return {
    ...(decorationReplacements ? { decorationReplacements } : {}),
    pageId,
    ...(textNodes ? { textNodes } : {}),
  };
}

function normalizePagePatchTextNodes(value: unknown, patchIndex: number) {
  if (!Array.isArray(value)) {
    throw new TypeError(`patches[${patchIndex}].textNodes must be an array.`);
  }

  if (value.length === 0) {
    throw new TypeError(`patches[${patchIndex}].textNodes must not be empty.`);
  }

  return value.map((node, nodeIndex) =>
    normalizePageTextLayoutNode(
      node,
      `patches[${patchIndex}].textNodes[${nodeIndex}]`
    )
  );
}

function normalizePageTextLayoutNode(
  value: unknown,
  path: string
): PageTextLayoutNodePatch {
  if (!isRecord(value)) {
    throw new TypeError(`${path} must be an object.`);
  }

  const unknownKeys = Object.keys(value).filter(
    (key) => !pageTextLayoutNodeKeys.has(key)
  );

  if (unknownKeys.length > 0) {
    throw new TypeError(
      `${path} contains unsupported fields: ${unknownKeys.join(", ")}`
    );
  }

  if (typeof value.id !== "string" || !value.id.trim()) {
    throw new TypeError(`${path}.id is required.`);
  }

  const binding =
    value.binding === undefined
      ? undefined
      : normalizePageTextBinding(value.binding, `${path}.binding`);

  return {
    ...(value as PageTextLayoutNodePatch),
    ...(binding ? { binding } : {}),
  };
}

function normalizePageTextBinding(value: unknown, path: string): PageTextBinding {
  if (!isRecord(value)) {
    throw new TypeError(`${path} must be an object.`);
  }

  if (value.type === "pageField") {
    if (value.field !== "title" && value.field !== "story") {
      throw new TypeError(`${path}.field is invalid.`);
    }

    return {
      type: "pageField",
      field: value.field,
    };
  }

  if (value.type === "mechanismSlot") {
    if (typeof value.slotId !== "string" || !value.slotId.trim()) {
      throw new TypeError(`${path}.slotId is required.`);
    }

    return {
      type: "mechanismSlot",
      slotId: value.slotId.trim(),
    };
  }

  throw new TypeError(`${path}.type is invalid.`);
}

function mergePageTextLayoutNodes(
  currentNodes: PageTextLayoutNode[],
  patchNodes: PageTextLayoutNodePatch[]
) {
  const currentByBinding = new Map(
    currentNodes.map((node) => [textBindingKey(node.binding), node])
  );
  const currentById = new Map(currentNodes.map((node) => [node.id, node]));
  const patchEntries = patchNodes.map((patch) => {
    const currentNode = patch.binding
      ? currentByBinding.get(textBindingKey(patch.binding))
      : currentById.get(patch.id);
    const binding = currentNode?.binding ?? patch.binding;

    if (!binding) {
      throw new TypeError(
        `Text layout patch "${patch.id}" must include binding when adding a new text node.`
      );
    }

    return {
      key: textBindingKey(binding),
      node: patch,
    };
  });
  const duplicatePatchTargets = findDuplicateStrings(
    patchEntries.map((entry) => entry.key)
  );

  if (duplicatePatchTargets.length > 0) {
    throw new TypeError(
      `textNodes contains duplicate patch targets: ${duplicatePatchTargets.join(", ")}`
    );
  }

  const patchByBinding = new Map(
    patchEntries.map((entry) => [entry.key, entry.node])
  );
  const replacedBindings = new Set<string>();
  const nextNodes: PageTextLayoutNode[] = [];

  for (const node of currentNodes) {
    const key = textBindingKey(node.binding);
    const patch = patchByBinding.get(key);

    if (!patch) {
      nextNodes.push(node);
      continue;
    }

    if (!replacedBindings.has(key)) {
      nextNodes.push(mergePageTextLayoutNode(node, patch));
      replacedBindings.add(key);
    }
  }

  return [
    ...nextNodes,
    ...Array.from(patchByBinding.entries())
      .filter(([key]) => !replacedBindings.has(key))
      .map(([, node]) => materializeNewTextLayoutNode(node)),
  ];
}

function materializeNewTextLayoutNode(
  node: PageTextLayoutNodePatch
): PageTextLayoutNode {
  if (!node.binding) {
    throw new TypeError(
      `Text layout patch "${node.id}" must include binding when adding a new text node.`
    );
  }

  if (!isCompletePageLayoutPlacement(node.placement)) {
    throw new TypeError(
      `Text layout patch "${node.id}" must include complete placement when adding a new text node.`
    );
  }

  return {
    id: node.id,
    binding: node.binding,
    placement: node.placement,
    ...(node.style ? { style: node.style } : {}),
    ...(node.expression ? { expression: node.expression } : {}),
  };
}

function mergePageTextLayoutNode(
  currentNode: PageTextLayoutNode,
  patchNode: PageTextLayoutNodePatch
): PageTextLayoutNode {
  const nextNode: PageTextLayoutNode = {
    ...currentNode,
    ...patchNode,
    id: currentNode.id,
    binding: patchNode.binding ?? currentNode.binding,
    expression:
      patchNode.expression === undefined
        ? currentNode.expression
        : patchNode.expression,
    placement:
      patchNode.placement === undefined
        ? currentNode.placement
        : {
            ...currentNode.placement,
            ...patchNode.placement,
          },
  };

  if (patchNode.style === undefined) {
    if (currentNode.style === undefined) {
      delete nextNode.style;
    } else {
      nextNode.style = currentNode.style;
    }

    return nextNode;
  }

  const mergedStyle = {
    ...(currentNode.style ?? {}),
    ...patchNode.style,
  };

  if (Object.keys(mergedStyle).length > 0) {
    nextNode.style = mergedStyle;
  } else {
    delete nextNode.style;
  }

  return nextNode;
}

function textBindingKey(binding: PageTextBinding) {
  return binding.type === "pageField"
    ? `pageField:${binding.field}`
    : `mechanismSlot:${binding.slotId}`;
}

function isCompletePageLayoutPlacement(
  value: Partial<PageLayoutPlacement> | undefined
): value is PageLayoutPlacement {
  return (
    isRecord(value) &&
    typeof value.x === "number" &&
    typeof value.y === "number" &&
    typeof value.width === "number" &&
    typeof value.height === "number" &&
    typeof value.rotation === "number" &&
    Number.isInteger(value.zIndex)
  );
}

function normalizeProjectNoteUpdates(value: unknown): ProjectNoteUpdate[] {
  if (!Array.isArray(value)) {
    throw new TypeError("notes must be an array.");
  }

  const updates = value.map((entry, index) => normalizeProjectNoteUpdate(entry, index));
  const seenPaths = new Set<string>();
  const duplicatePaths = new Set<string>();

  for (const update of updates) {
    if (seenPaths.has(update.path)) {
      duplicatePaths.add(update.path);
    } else {
      seenPaths.add(update.path);
    }
  }

  if (duplicatePaths.size > 0) {
    throw new TypeError(
      `notes contains duplicate paths: ${Array.from(duplicatePaths).join(", ")}`
    );
  }

  return updates;
}

function normalizeProjectNoteUpdate(value: unknown, index: number): ProjectNoteUpdate {
  if (!isRecord(value)) {
    throw new TypeError(`notes[${index}] must be an object.`);
  }

  const unknownKeys = Object.keys(value).filter(
    (key) => key !== "path" && key !== "content"
  );

  if (unknownKeys.length > 0) {
    throw new TypeError(
      `notes[${index}] contains unsupported fields: ${unknownKeys.join(", ")}`
    );
  }

  if (typeof value.path !== "string" || !notePathSet.has(value.path)) {
    throw new TypeError(`notes[${index}].path is not a supported note path.`);
  }

  if (typeof value.content !== "string") {
    throw new TypeError(`notes[${index}].content must be a string.`);
  }

  if (!value.content.trim()) {
    throw new TypeError(`notes[${index}].content must not be blank.`);
  }

  return {
    path: value.path as ProjectNotePath,
    content: value.content,
  };
}

function normalizeMechanismTemplateIds(value: unknown) {
  if (value === undefined || value === null) {
    return null;
  }

  if (!Array.isArray(value)) {
    throw new TypeError("templateIds must be an array.");
  }

  return new Set(
    value
      .filter((templateId): templateId is string =>
        typeof templateId === "string" && templateId.trim().length > 0
      )
      .map((templateId) => templateId.trim() as MechanismTemplateId)
  );
}

function assertKnownMechanismTemplateIds(templateIds: Set<MechanismTemplateId>) {
  const supportedIds = new Set(mechanismTemplates.map((template) => template.id));
  const missingIds = Array.from(templateIds).filter(
    (templateId) => !supportedIds.has(templateId)
  );

  if (missingIds.length > 0) {
    throw new Error(`Unknown mechanism template id: ${missingIds.join(", ")}`);
  }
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

function normalizeGenerationSourceAssetIds(value: unknown) {
  if (value === undefined || value === null) {
    return [];
  }

  if (!Array.isArray(value)) {
    throw new TypeError("sourceAssetIds must be an array.");
  }

  return value
    .filter((assetId): assetId is string =>
      typeof assetId === "string" && assetId.trim().length > 0
    )
    .map((assetId) => assetId.trim().slice(0, 180));
}

function normalizeGenerationGeneratedFilePaths(value: unknown) {
  if (!Array.isArray(value)) {
    throw new TypeError("generatedFilePaths must be an array.");
  }

  return value
    .filter((filePath): filePath is string =>
      typeof filePath === "string" && filePath.trim().length > 0
    )
    .map((filePath) => filePath.trim().slice(0, 2_000));
}

function normalizeGenerationString(value: unknown, maxLength = 240) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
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
