import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { NepalProjectDocument, ProjectValidation } from "@shared/types";
import { getProjectDirectory } from "./project-paths";

export async function writeProject(
  dataDirectory: string,
  projectId: unknown,
  document: unknown
): Promise<ProjectValidation> {
  if (typeof projectId !== "string") {
    throw new TypeError("Project id is invalid.");
  }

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
  if (!isProjectDocument(document)) {
    throw new TypeError("Project document is invalid.");
  }

  if (document.project?.id && document.project.id !== projectId) {
    throw new Error("Project document id does not match the target project.");
  }

  return {
    ...document,
    updatedAt: document.updatedAt || new Date().toISOString(),
  };
}

function isProjectDocument(document: unknown): document is NepalProjectDocument {
  return (
    typeof document === "object" &&
    document !== null &&
    (document as { schemaVersion?: unknown }).schemaVersion === 1 &&
    Array.isArray((document as { assets?: unknown }).assets) &&
    Array.isArray((document as { pages?: unknown }).pages) &&
    typeof (document as { createdAt?: unknown }).createdAt === "string" &&
    typeof (document as { updatedAt?: unknown }).updatedAt === "string"
  );
}

function validateProjectDocument(
  projectId: string,
  document: NepalProjectDocument
): ProjectValidation {
  return {
    projectId,
    canPreview: document.pages.length > 0,
    pageResults: document.pages.map((page) => ({
      pageId: page.id,
      canPreview: page.status === "preview-ready",
      missingSlots: [],
      missingAssets: [],
      unconfirmedFields: [],
      truthWarnings: [],
    })),
    globalWarnings: [],
  };
}
