import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertProjectId } from "@shared/data/project-id";
import { isRecord } from "@shared/data/record";
import {
  normalizeStampComposition,
  stampSeedFromString,
} from "@shared/postage-stamp-composition";
import {
  type Asset,
  type Field,
  type NepalProjectDocument,
  type ProjectValidation,
  type StampComposition,
} from "@shared/types";
import { validateProjectDocument } from "@shared/validation/project-document";
import { assertProjectDocumentSchema } from "@shared/validation/project-schema";
import {
  ensureProjectMetadata,
  getProjectDirectory,
  PROJECT_DOCUMENT_FILE_NAME,
} from "./project-paths";

export type ProjectDocumentWriteResult = {
  document: NepalProjectDocument;
  validation: ProjectValidation;
};

export function getProjectDocumentPath(
  dataDirectory: string,
  projectId: unknown
) {
  assertProjectId(projectId);

  return path.join(
    getProjectDirectory(dataDirectory, projectId),
    PROJECT_DOCUMENT_FILE_NAME
  );
}

export async function readProjectDocument(
  dataDirectory: string,
  projectId: unknown
): Promise<NepalProjectDocument> {
  const documentPath = getProjectDocumentPath(dataDirectory, projectId);
  const document = JSON.parse(
    await readFile(documentPath, "utf8")
  ) as unknown;
  const legacyProjectTitle = readLegacyProjectTitle(document);
  const normalizedDocument = normalizeProjectDocumentForSchema(document);

  assertProjectDocumentSchema(normalizedDocument);

  if (legacyProjectTitle) {
    await ensureProjectMetadata(path.dirname(documentPath), legacyProjectTitle);
  }

  if (normalizedDocument !== document) {
    await writeFile(
      documentPath,
      `${JSON.stringify(normalizedDocument, null, 2)}\n`,
      "utf8"
    );
  }

  return normalizedDocument;
}

export async function writeProjectDocument(
  dataDirectory: string,
  projectId: unknown,
  document: unknown
): Promise<ProjectDocumentWriteResult> {
  assertProjectId(projectId);
  const legacyProjectTitle = readLegacyProjectTitle(document);
  const normalizedDocument = normalizeProjectDocumentForWrite(document);
  const validation = validateProjectDocument(projectId, normalizedDocument);

  if (legacyProjectTitle) {
    await ensureProjectMetadata(
      getProjectDirectory(dataDirectory, projectId),
      legacyProjectTitle
    );
  }

  await writeFile(
    getProjectDocumentPath(dataDirectory, projectId),
    `${JSON.stringify(normalizedDocument, null, 2)}\n`,
    "utf8"
  );

  return {
    document: normalizedDocument,
    validation,
  };
}

export function normalizeProjectDocumentForWrite(
  document: unknown
): NepalProjectDocument {
  if (!isRecord(document)) {
    throw new TypeError("Project document is invalid.");
  }

  const normalizedDocument = {
    ...document,
    updatedAt: document.updatedAt || new Date().toISOString(),
  };
  const schemaDocument = normalizeProjectDocumentForSchema(normalizedDocument);

  assertProjectDocumentSchema(schemaDocument);

  return schemaDocument;
}

function normalizeProjectDocumentForSchema(document: unknown) {
  if (!isRecord(document)) {
    return document;
  }

  let normalizedDocument: Record<string, unknown> = document;

  if (Object.prototype.hasOwnProperty.call(document, "project")) {
    normalizedDocument = { ...document };
    delete normalizedDocument.project;
  }

  return normalizePostageStampDecorations(normalizedDocument);
}

function normalizePostageStampDecorations(document: Record<string, unknown>) {
  if (!Array.isArray(document.pages)) {
    return document;
  }

  let didChange = false;
  const originalAssets = Array.isArray(document.assets) ? document.assets : [];
  let nextAssets = originalAssets;
  const assetById = new Map<string, Asset>();

  for (const asset of originalAssets) {
    if (isAssetRecord(asset)) {
      assetById.set(asset.id, asset as Asset);
    }
  }

  const nextPages = document.pages.map((page, pageIndex) => {
    if (!isRecord(page) || !isRecord(page.layout)) {
      return page;
    }

    const decorations = page.layout.decorations;

    if (!Array.isArray(decorations)) {
      return page;
    }

    let didChangePage = false;
    const nextDecorations = decorations.map((decoration, decorationIndex) => {
      if (!isRecord(decoration) || decoration.kind !== "postage-stamp") {
        return decoration;
      }

      const currentAssetRef = isProjectAssetRef(decoration.assetRef)
        ? decoration.assetRef
        : null;
      const resolvedAsset = currentAssetRef
        ? assetById.get(currentAssetRef.assetId)
        : undefined;
      const contentAsset =
        resolvedAsset ??
        (currentAssetRef
          ? undefined
          : ensureStampPlaceholderAsset({
              assetById,
              assets: nextAssets,
              decoration,
              document,
              pageIndex,
              decorationIndex,
              onAssetsChange: (assets) => {
                nextAssets = assets;
                didChange = true;
              },
            }));
      const nextAssetRef =
        currentAssetRef ??
        (contentAsset
          ? {
              source: "project" as const,
              assetId: contentAsset.id,
            }
          : undefined);
      const nextComposition = normalizeStampComposition(
        decoration.stampComposition,
        contentAsset
      );

      if (
        nextAssetRef &&
        decoration.decorationAssetId === nextComposition.templateId &&
        isSameProjectAssetRef(decoration.assetRef, nextAssetRef) &&
        isSameStampComposition(decoration.stampComposition, nextComposition)
      ) {
        return decoration;
      }

      didChange = true;
      didChangePage = true;

      return {
        ...decoration,
        assetRef: nextAssetRef,
        decorationAssetId: nextComposition.templateId,
        stampComposition: nextComposition,
      };
    });

    if (!didChangePage) {
      return page;
    }

    return {
      ...page,
      layout: {
        ...page.layout,
        decorations: nextDecorations,
      },
    };
  });

  if (!didChange) {
    return document;
  }

  return {
    ...document,
    assets: nextAssets,
    pages: nextPages,
  };
}

function ensureStampPlaceholderAsset({
  assetById,
  assets,
  decoration,
  decorationIndex,
  document,
  onAssetsChange,
  pageIndex,
}: {
  assetById: Map<string, Asset>;
  assets: unknown[];
  decoration: Record<string, unknown>;
  decorationIndex: number;
  document: Record<string, unknown>;
  onAssetsChange: (assets: unknown[]) => void;
  pageIndex: number;
}) {
  const idBase = `asset-postage-stamp-placeholder-${safeIdSegment(
    stringValue(decoration.id) || `${pageIndex}-${decorationIndex}`
  )}`;
  const assetId = uniqueAssetId(idBase, assetById);
  const now =
    stringValue(decoration.updatedAt) ??
    stringValue(document.updatedAt) ??
    new Date().toISOString();
  const title =
    typeof decoration.title === "string" && decoration.title.trim()
      ? decoration.title.trim()
      : "旧内置邮票内容";
  const asset: Asset = {
    capabilities: ["stamp"],
    createdAt: now,
    description: metadataField("由旧版内置邮票迁移出的组合邮票占位内容。"),
    id: assetId,
    origin: "metadata",
    people: metadataField([]),
    suggestedUses: metadataField(["decoration"]),
    tags: metadataField(["邮票", "占位内容"]),
    title: metadataField(title),
    type: "decoration",
    updatedAt: now,
  };

  assetById.set(asset.id, asset);
  onAssetsChange([...assets, asset]);

  return asset;
}

function metadataField<T>(value: T): Field<T> {
  return {
    confirmedByUser: true,
    origin: "metadata",
    value,
  };
}

function isAssetRecord(value: unknown): value is { id: string } {
  return isRecord(value) && typeof value.id === "string" && value.id.trim() !== "";
}

function isProjectAssetRef(value: unknown): value is {
  assetId: string;
  source: "project";
} {
  return (
    isRecord(value) &&
    value.source === "project" &&
    typeof value.assetId === "string" &&
    value.assetId.trim() !== ""
  );
}

function isSameProjectAssetRef(
  current: unknown,
  next: { assetId: string; source: "project" }
) {
  return (
    isRecord(current) &&
    current.source === next.source &&
    current.assetId === next.assetId
  );
}

function isSameStampComposition(
  current: unknown,
  next: StampComposition
) {
  if (!isRecord(current)) {
    return false;
  }

  return (
    current.templateId === next.templateId &&
    current.imageFit === next.imageFit &&
    current.backgroundColor === next.backgroundColor &&
    current.seed === next.seed &&
    isRecord(current.imagePosition) &&
    current.imagePosition.x === next.imagePosition?.x &&
    current.imagePosition.y === next.imagePosition?.y
  );
}

function uniqueAssetId(idBase: string, assetById: Map<string, Asset>) {
  if (!assetById.has(idBase)) {
    return idBase;
  }

  let suffix = 2;

  while (assetById.has(`${idBase}-${suffix}`)) {
    suffix += 1;
  }

  return `${idBase}-${suffix}`;
}

function safeIdSegment(value: string) {
  const normalized = value
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || stampSeedFromString(value).toString(36);
}

function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readLegacyProjectTitle(document: unknown) {
  if (!isRecord(document) || !isRecord(document.project)) {
    return null;
  }

  const title = document.project.title;

  if (!isRecord(title) || typeof title.value !== "string") {
    return null;
  }

  const value = title.value.trim();

  return value || null;
}
