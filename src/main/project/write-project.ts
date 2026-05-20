import type { ProjectValidation } from "@shared/types";
import { writeProjectDocument } from "./project-document-store";

export async function writeProject(
  dataDirectory: string,
  projectId: unknown,
  document: unknown
): Promise<ProjectValidation> {
  const result = await writeProjectDocument(dataDirectory, projectId, document);

  return result.validation;
}
