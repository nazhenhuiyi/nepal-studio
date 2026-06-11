import path from "node:path";
import { ensureProjectScaffold } from "@main/project/project-paths";
import { createTempDirectory } from "./temp";

export type ProjectFixture = {
  dataDirectory: string;
  projectDirectory: string;
  projectId: string;
};

export type ProjectFixtureOptions = {
  prefix?: string;
  projectId?: string;
  projectName?: string;
};

export async function createProjectFixture({
  prefix = "nepal-project-test-",
  projectId = "project-test",
  projectName = "Project Test",
}: ProjectFixtureOptions = {}): Promise<ProjectFixture> {
  const dataDirectory = await createTempDirectory(prefix);
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, projectName);

  return { dataDirectory, projectDirectory, projectId };
}
