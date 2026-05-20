import type { NepalProjectDocument, ProjectValidation } from "@shared/types";
import {
  readProjectDocument,
  writeProjectDocument,
} from "./project-document-store";

export type ProjectDocumentUpdateResult = {
  document: NepalProjectDocument;
  validation: ProjectValidation;
};

export async function updateProjectDocument(
  dataDirectory: string,
  projectId: unknown,
  updater: (document: NepalProjectDocument) => NepalProjectDocument
): Promise<ProjectDocumentUpdateResult> {
  const document = await readProjectDocument(dataDirectory, projectId);
  const nextDocument = updater(document);
  const result = await writeProjectDocument(
    dataDirectory,
    projectId,
    nextDocument
  );

  return {
    document: result.document,
    validation: result.validation,
  };
}
