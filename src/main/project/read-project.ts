import { readFile } from "node:fs/promises";
import path from "node:path";
import { assertProjectId } from "@shared/data/project-id";
import type { NepalProjectDocument } from "@shared/types";
import { assertProjectDocumentSchema } from "@shared/validation/project-schema";
import { getProjectDirectory } from "./project-paths";

export async function readProject(
  dataDirectory: string,
  projectId: unknown
): Promise<NepalProjectDocument> {
  assertProjectId(projectId);
  const projectDirectory = getProjectDirectory(dataDirectory, projectId);
  const projectJsonPath = path.join(projectDirectory, "project.json");
  const document = JSON.parse(await readFile(projectJsonPath, "utf8")) as unknown;

  assertProjectDocumentSchema(document);

  return document;
}
