import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertProjectId } from "@shared/data/project-id";
import { isRecord } from "@shared/data/record";
import {
  type NepalProjectDocument,
  type ProjectValidation,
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

  return normalizedDocument;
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
