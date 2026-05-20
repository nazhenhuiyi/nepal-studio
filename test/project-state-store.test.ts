import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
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

  it("ignores malformed persisted state", async () => {
    const dataDirectory = await mkdtemp(
      path.join(os.tmpdir(), "nepal-project-state-")
    );

    await writeFile(path.join(dataDirectory, "state.json"), "{not-json", "utf8");

    await expect(loadLastProject(dataDirectory)).resolves.toBeNull();
  });

  it("filters invalid persisted workspace entries", async () => {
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

    await rememberLastProject(dataDirectory, projectId);

    const persistedState = JSON.parse(
      await readFile(path.join(dataDirectory, "state.json"), "utf8")
    );

    expect(persistedState.projects).toEqual({
      [projectId]: { currentTab: "Assets", pageId: "page-2" },
    });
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
