import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertProjectId, isProjectId } from "@shared/data/project-id";
import { isRecord } from "@shared/data/record";
import { normalizeProjectWorkspaceState } from "@shared/data/workspace-state";
import type { ProjectHandle, ProjectWorkspaceState } from "@shared/types";
import { getProjectDirectory, readProjectHandle } from "./project-paths";

const STATE_FILE_NAME = "state.json";

type NepalStudioState = {
  schemaVersion: 1;
  lastProjectId?: string;
  projects?: Record<string, ProjectWorkspaceState>;
  updatedAt: string;
};

export async function rememberLastProject(
  dataDirectory: string,
  projectId: string
) {
  assertProjectId(projectId);
  const state = await readStateFile(dataDirectory);

  await writeStateFile(dataDirectory, {
    ...state,
    lastProjectId: projectId,
    updatedAt: new Date().toISOString(),
  });
}

export async function rememberProjectWorkspaceState(
  dataDirectory: string,
  projectId: string,
  workspaceState: ProjectWorkspaceState
) {
  assertProjectId(projectId);
  const normalizedWorkspaceState =
    normalizeProjectWorkspaceState(workspaceState);

  if (!normalizedWorkspaceState) {
    throw new TypeError("Workspace state is invalid.");
  }

  const state = await readStateFile(dataDirectory);

  await writeStateFile(dataDirectory, {
    ...state,
    projects: {
      ...(state.projects ?? {}),
      [projectId]: normalizedWorkspaceState,
    },
    updatedAt: new Date().toISOString(),
  });
}

export async function loadProjectWorkspaceState(
  dataDirectory: string,
  projectId: string
) {
  assertProjectId(projectId);
  const state = await readStateFile(dataDirectory);

  return state.projects?.[projectId] ?? null;
}

export async function loadLastProject(
  dataDirectory: string
): Promise<ProjectHandle | null> {
  const state = await readStateFile(dataDirectory);

  if (!state.lastProjectId) {
    return null;
  }

  const projectDirectory = getProjectDirectory(dataDirectory, state.lastProjectId);

  if (!(await pathExists(projectDirectory))) {
    return null;
  }

  const project = await readProjectHandle(dataDirectory, projectDirectory);
  const workspaceState = state.projects?.[project.id];

  return workspaceState ? { ...project, workspaceState } : project;
}

function getStateFilePath(dataDirectory: string) {
  return path.join(dataDirectory, STATE_FILE_NAME);
}

async function readStateFile(dataDirectory: string): Promise<NepalStudioState> {
  const content = await readStateFileContent(dataDirectory);

  if (!content.trim()) {
    return {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
    };
  }

  const parsed = JSON.parse(content) as unknown;

  if (!isRecord(parsed) || typeof parsed.updatedAt !== "string") {
    throw new TypeError("Project state file is invalid.");
  }

  if (
    typeof parsed.lastProjectId !== "undefined" &&
    !isProjectId(parsed.lastProjectId)
  ) {
    throw new TypeError("Project state file has an invalid last project id.");
  }

  const projects = parseProjectWorkspaceStates(parsed.projects);

  return {
    schemaVersion: 1,
    ...(parsed.lastProjectId ? { lastProjectId: parsed.lastProjectId } : {}),
    ...(Object.keys(projects).length > 0 ? { projects } : {}),
    updatedAt: parsed.updatedAt,
  };
}

async function readStateFileContent(dataDirectory: string) {
  try {
    return await readFile(getStateFilePath(dataDirectory), "utf8");
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return "";
    }

    throw error;
  }
}

async function writeStateFile(
  dataDirectory: string,
  state: NepalStudioState
) {
  await mkdir(dataDirectory, { recursive: true });
  await writeFile(
    getStateFilePath(dataDirectory),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        ...(state.lastProjectId ? { lastProjectId: state.lastProjectId } : {}),
        ...(state.projects && Object.keys(state.projects).length > 0
          ? { projects: state.projects }
          : {}),
        updatedAt: state.updatedAt,
      } satisfies NepalStudioState,
      null,
      2
    )}\n`,
    "utf8"
  );
}

async function pathExists(filePath: string) {
  try {
    await access(filePath);
    return true;
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return false;
    }

    throw error;
  }
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function parseProjectWorkspaceStates(value: unknown) {
  if (typeof value === "undefined") {
    return {};
  }

  if (!isRecord(value)) {
    throw new TypeError("Project workspace states are invalid.");
  }

  return Object.fromEntries(
    Object.entries(value).map(([projectId, workspaceState]) => {
      if (!isProjectId(projectId)) {
        throw new TypeError("Project workspace state id is invalid.");
      }

      const normalizedWorkspaceState =
        normalizeProjectWorkspaceState(workspaceState);

      if (!normalizedWorkspaceState) {
        throw new TypeError("Project workspace state is invalid.");
      }

      return [projectId, normalizedWorkspaceState];
    })
  );
}
