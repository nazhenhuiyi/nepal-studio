import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { readProjectDocumentId } from "@shared/data/project-document";
import { assertProjectId } from "@shared/data/project-id";
import { isRecord } from "@shared/data/record";
import type { NepalProjectDocument, ProjectValidation } from "@shared/types";
import { validateProjectDocument } from "@shared/validation/project-document";
import { assertProjectDocumentSchema } from "@shared/validation/project-schema";
import { getProjectDirectory, PROJECT_DOCUMENT_FILE_NAME } from "./project-paths";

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
  const document = JSON.parse(
    await readFile(getProjectDocumentPath(dataDirectory, projectId), "utf8")
  ) as unknown;

  assertProjectDocumentSchema(document);

  return document;
}

export async function writeProjectDocument(
  dataDirectory: string,
  projectId: unknown,
  document: unknown
): Promise<ProjectDocumentWriteResult> {
  assertProjectId(projectId);
  const normalizedDocument = normalizeProjectDocumentForWrite(
    document,
    projectId
  );
  const validation = validateProjectDocument(projectId, normalizedDocument);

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
  document: unknown,
  projectId: string
): NepalProjectDocument {
  if (!isRecord(document)) {
    throw new TypeError("Project document is invalid.");
  }

  const documentProjectId = readProjectDocumentId(document);

  if (documentProjectId && documentProjectId !== projectId) {
    throw new Error("Project document id does not match the target project.");
  }

  const normalizedDocument = {
    ...document,
    updatedAt: document.updatedAt || new Date().toISOString(),
  };

  assertProjectDocumentSchema(normalizedDocument);

  return normalizedDocument;
}
