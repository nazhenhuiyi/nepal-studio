import type { NepalProjectDocument } from "@shared/types";
import { readProjectDocument } from "./project-document-store";

export async function readProject(
  dataDirectory: string,
  projectId: unknown
): Promise<NepalProjectDocument> {
  return readProjectDocument(dataDirectory, projectId);
}
