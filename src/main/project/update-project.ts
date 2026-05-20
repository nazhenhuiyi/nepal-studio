import type { NepalProjectDocument, ProjectValidation } from "@shared/types";
import { readProject } from "./read-project";
import { writeProject } from "./write-project";

export type ProjectDocumentUpdateResult = {
  document: NepalProjectDocument;
  validation: ProjectValidation;
};

export async function updateProjectDocument(
  dataDirectory: string,
  projectId: unknown,
  updater: (document: NepalProjectDocument) => NepalProjectDocument
): Promise<ProjectDocumentUpdateResult> {
  const document = await readProject(dataDirectory, projectId);
  const nextDocument = updater(document);
  const validation = await writeProject(dataDirectory, projectId, nextDocument);

  return {
    document: nextDocument,
    validation,
  };
}
