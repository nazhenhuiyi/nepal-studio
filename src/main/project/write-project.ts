import { writeFile } from "node:fs/promises";
import path from "node:path";
import { readProjectDocumentId } from "@shared/data/project-document";
import { assertProjectId } from "@shared/data/project-id";
import { isRecord } from "@shared/data/record";
import type { NepalProjectDocument, ProjectValidation } from "@shared/types";
import { validateProjectDocument } from "@shared/validation/project-document";
import { assertProjectDocumentSchema } from "@shared/validation/project-schema";
import { getProjectDirectory } from "./project-paths";

export async function writeProject(
  dataDirectory: string,
  projectId: unknown,
  document: unknown
): Promise<ProjectValidation> {
  assertProjectId(projectId);
  const normalizedDocument = normalizeProjectDocument(document, projectId);
  const projectDirectory = getProjectDirectory(dataDirectory, projectId);
  const projectJsonPath = path.join(projectDirectory, "project.json");

  await writeFile(
    projectJsonPath,
    `${JSON.stringify(normalizedDocument, null, 2)}\n`,
    "utf8"
  );

  return validateProjectDocument(projectId, normalizedDocument);
}

function normalizeProjectDocument(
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
