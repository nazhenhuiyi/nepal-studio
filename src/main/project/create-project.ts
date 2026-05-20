import { access } from "node:fs/promises";
import { normalizeCreateProjectInput } from "@shared/data/project-document";
import { createProjectIdSeed } from "@shared/data/project-id";
import type { ProjectHandle } from "@shared/types";
import {
  createProjectIdSuffix,
  ensureProjectScaffold,
  ensureProjectsDirectory,
  getProjectDirectory,
  readProjectHandle,
} from "./project-paths";

export async function createProject(
  dataDirectory: string,
  input: unknown
): Promise<ProjectHandle> {
  const normalizedInput = normalizeCreateProjectInput(input);
  const projectId = await createAvailableProjectId(
    dataDirectory,
    normalizedInput.name
  );
  const projectDirectory = getProjectDirectory(dataDirectory, projectId);

  await ensureProjectScaffold(
    projectDirectory,
    normalizedInput.name,
    projectId
  );

  return readProjectHandle(dataDirectory, projectDirectory);
}

async function createAvailableProjectId(dataDirectory: string, name: string) {
  await ensureProjectsDirectory(dataDirectory);
  const seed = createProjectIdSeed(name);

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate =
      attempt === 0
        ? seed
        : `${seed}-${attempt + 1}-${createProjectIdSuffix()}`;
    const projectDirectory = getProjectDirectory(dataDirectory, candidate);

    if (!(await pathExists(projectDirectory))) {
      return candidate;
    }
  }

  return `${seed}-${createProjectIdSuffix()}`;
}

async function pathExists(filePath: string) {
  return access(filePath).then(
    () => true,
    () => false
  );
}
