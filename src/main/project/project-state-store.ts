import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertProjectId, isProjectId } from "@shared/data/project-id";
import { isRecord } from "@shared/data/record";
import {
  normalizeProjectWorkspaceState,
  normalizeProjectWorkspaceStates,
} from "@shared/data/workspace-state";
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
  const content = await readFile(getStateFilePath(dataDirectory), "utf8").catch(
    () => ""
  );

  if (!content.trim()) {
    return {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
    };
  }

  try {
    const parsed = JSON.parse(content) as unknown;

    if (!isRecord(parsed)) {
      return {
        schemaVersion: 1,
        updatedAt: new Date().toISOString(),
      };
    }

    const lastProjectId = isProjectId(parsed.lastProjectId)
      ? parsed.lastProjectId
      : undefined;
    const projects = normalizeProjectWorkspaceStates(parsed.projects);

    return {
      schemaVersion: 1,
      ...(lastProjectId ? { lastProjectId } : {}),
      ...(Object.keys(projects).length > 0 ? { projects } : {}),
      updatedAt:
        typeof parsed.updatedAt === "string"
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
    };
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
  return access(filePath).then(
    () => true,
    () => false
  );
}
