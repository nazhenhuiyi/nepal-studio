import {
  lstat,
  mkdtemp,
  readFile,
  readlink,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ensureProjectScaffold,
  getNepalStudioSkillsDirectory,
} from "../src/main/project/project-paths";
import {
  loadLastProject,
  loadProjectWorkspaceState,
  rememberLastProject,
  rememberProjectWorkspaceState,
} from "../src/main/project/project-state-store";

describe("project state store", () => {
  it("remembers the last project with normalized workspace state", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();

    await rememberLastProject(dataDirectory, projectId);
    await rememberProjectWorkspaceState(dataDirectory, projectId, {
      currentTab: "Arrangement",
      pageId: "  page-1  ",
    });

    await expect(
      loadProjectWorkspaceState(dataDirectory, projectId)
    ).resolves.toEqual({
      currentTab: "Arrangement",
      pageId: "page-1",
    });
    await expect(loadLastProject(dataDirectory)).resolves.toMatchObject({
      id: projectId,
      name: "Project State Test",
      rootPath: projectDirectory,
      workspaceState: {
        currentTab: "Arrangement",
        pageId: "page-1",
      },
    });
  });

  it("rejects invalid workspace state before writing", async () => {
    const { dataDirectory, projectId } = await createProjectFixture();

    await expect(
      rememberProjectWorkspaceState(dataDirectory, projectId, {
        currentTab: "Unknown",
      } as never)
    ).rejects.toThrow("Workspace state is invalid");
  });

  it("uses the project folder name when the document title is blank", async () => {
    const { dataDirectory, projectDirectory, projectId } =
      await createProjectFixture();
    const projectJsonPath = path.join(projectDirectory, "project.json");
    const document = JSON.parse(await readFile(projectJsonPath, "utf8")) as {
      project: { title: { value: string } };
    };

    document.project.title.value = "";
    await writeFile(projectJsonPath, `${JSON.stringify(document, null, 2)}\n`);
    await rememberLastProject(dataDirectory, projectId);

    await expect(loadLastProject(dataDirectory)).resolves.toMatchObject({
      id: projectId,
      name: projectId,
      rootPath: projectDirectory,
    });
  });

  it("links project-local Codex skills into the scaffold", async () => {
    const { dataDirectory, projectDirectory } = await createProjectFixture();
    const skillsLinkPath = path.join(projectDirectory, ".codex", "skills");
    const dataSkillsLinkPath = path.join(dataDirectory, ".codex", "skills");
    const stat = await lstat(skillsLinkPath);
    const target = await readlink(skillsLinkPath);
    const dataStat = await lstat(dataSkillsLinkPath);
    const dataTarget = await readlink(dataSkillsLinkPath);

    expect(stat.isSymbolicLink()).toBe(true);
    expect(path.resolve(path.dirname(skillsLinkPath), target)).toBe(
      dataSkillsLinkPath
    );
    expect(dataStat.isSymbolicLink()).toBe(true);
    expect(path.resolve(path.dirname(dataSkillsLinkPath), dataTarget)).toBe(
      getNepalStudioSkillsDirectory()
    );
  });

  it("rejects malformed persisted state", async () => {
    const dataDirectory = await mkdtemp(
      path.join(os.tmpdir(), "nepal-project-state-")
    );

    await writeFile(path.join(dataDirectory, "state.json"), "{not-json", "utf8");

    await expect(loadLastProject(dataDirectory)).rejects.toThrow();
  });

  it("rejects invalid persisted workspace entries", async () => {
    const { dataDirectory, projectId } = await createProjectFixture();

    await writeFile(
      path.join(dataDirectory, "state.json"),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          lastProjectId: projectId,
          projects: {
            [projectId]: { currentTab: "Assets", pageId: "page-2" },
            "../bad": { currentTab: "Memory" },
            stale: { currentTab: "Unknown" },
          },
          updatedAt: "2026-05-17T00:00:00.000Z",
        },
        null,
        2
      )}\n`,
      "utf8"
    );

    await expect(rememberLastProject(dataDirectory, projectId)).rejects.toThrow(
      "Project workspace state id is invalid"
    );
  });
});

async function createProjectFixture() {
  const dataDirectory = await mkdtemp(
    path.join(os.tmpdir(), "nepal-project-state-")
  );
  const projectId = "project-state-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Project State Test", projectId);

  return { dataDirectory, projectDirectory, projectId };
}
