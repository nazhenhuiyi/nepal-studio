import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { app } from "electron";
import type {
  BookTone,
  Field,
  NepalProjectDocument,
  ProjectHandle,
  ProjectWorkspaceState,
  WorkspaceTab,
} from "@shared/types";

const FALLBACK_PROJECT_NAME = "未命名记忆书";
const STATE_FILE_NAME = "state.json";
const WORKSPACE_TABS: WorkspaceTab[] = ["Memory", "Assets", "Arrangement"];
const NOTE_FILES = [
  ["brief.md", "# Memory Context\n\n"],
  ["memories.md", "# Memory Notes\n\n"],
  ["asset-index.md", "# Asset Index\n\n"],
  ["arrangement.md", "# Arrangement\n\n"],
] as const;

type NepalStudioState = {
  schemaVersion: 1;
  lastProjectId?: string;
  projects?: Record<string, ProjectWorkspaceState>;
  updatedAt: string;
};

export function getNepalDataDirectory() {
  const overrideDirectory = process.env.NEPAL_STUDIO_DATA_DIR?.trim();

  if (overrideDirectory) {
    if (!path.isAbsolute(overrideDirectory)) {
      throw new Error("NEPAL_STUDIO_DATA_DIR must be an absolute path.");
    }

    return overrideDirectory;
  }

  return path.join(app.getPath("home"), ".nepal-studio");
}

export function getProjectsDirectory(dataDirectory = getNepalDataDirectory()) {
  return path.join(dataDirectory, "projects");
}

export async function ensureProjectsDirectory(dataDirectory: string) {
  const projectsDirectory = getProjectsDirectory(dataDirectory);

  await mkdir(projectsDirectory, { recursive: true });

  return projectsDirectory;
}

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

export function getProjectDirectory(dataDirectory: string, projectId: string) {
  assertProjectId(projectId);
  return path.join(getProjectsDirectory(dataDirectory), projectId);
}

function getStateFilePath(dataDirectory: string) {
  return path.join(dataDirectory, STATE_FILE_NAME);
}

export function assertProjectId(value: string) {
  if (!/^[a-zA-Z0-9_-]{1,120}$/.test(value)) {
    throw new TypeError("Project id is invalid.");
  }
}

export function createProjectIdSeed(name: string) {
  const normalizedName = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);

  return normalizedName || `project-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
}

export async function ensureProjectScaffold(
  projectDirectory: string,
  projectName = FALLBACK_PROJECT_NAME,
  projectId = path.basename(projectDirectory)
) {
  const now = new Date().toISOString();

  await Promise.all([
    mkdir(path.join(projectDirectory, "assets", "original"), { recursive: true }),
    mkdir(path.join(projectDirectory, "assets", "chat-inputs"), {
      recursive: true,
    }),
    mkdir(path.join(projectDirectory, "notes"), { recursive: true }),
    mkdir(path.join(projectDirectory, "runs", "messages"), { recursive: true }),
  ]);

  await ensureFile(
    path.join(projectDirectory, "project.json"),
    `${JSON.stringify(createInitialProjectDocument(projectId, projectName, now), null, 2)}\n`
  );

  await Promise.all(
    NOTE_FILES.map(([fileName, content]) =>
      ensureFile(path.join(projectDirectory, "notes", fileName), content)
    )
  );
}

export async function readProjectHandle(
  dataDirectory: string,
  projectDirectory: string
): Promise<ProjectHandle> {
  const projectsDirectory = getProjectsDirectory(dataDirectory);
  const resolvedProjectDirectory = path.resolve(projectDirectory);

  assertInsideDirectory(resolvedProjectDirectory, projectsDirectory);

  if (resolvedProjectDirectory === path.resolve(projectsDirectory)) {
    throw new Error("请选择 projects 目录下的某个记忆书项目文件夹。");
  }

  const id = path.basename(resolvedProjectDirectory);
  assertProjectId(id);

  return {
    id,
    name: await readProjectName(resolvedProjectDirectory, id),
    rootPath: resolvedProjectDirectory,
  };
}

export function assertInsideDirectory(filePath: string, directory: string) {
  const resolvedFilePath = path.resolve(filePath);
  const resolvedDirectory = path.resolve(directory);
  const relativePath = path.relative(resolvedDirectory, resolvedFilePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new Error("Path is outside the allowed directory.");
  }
}

async function ensureFile(filePath: string, content: string) {
  await mkdir(path.dirname(filePath), { recursive: true });
  if (!existsSync(filePath)) {
    await writeFile(filePath, content, "utf8");
  }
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
    const parsed = JSON.parse(content) as Partial<NepalStudioState>;
    const lastProjectId =
      typeof parsed.lastProjectId === "string" &&
      /^[a-zA-Z0-9_-]{1,120}$/.test(parsed.lastProjectId)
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

function normalizeProjectWorkspaceStates(value: unknown) {
  if (!isRecord(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([projectId]) => /^[a-zA-Z0-9_-]{1,120}$/.test(projectId))
      .map(([projectId, workspaceState]) => [
        projectId,
        normalizeProjectWorkspaceState(workspaceState),
      ])
      .filter(
        (entry): entry is [string, ProjectWorkspaceState] => entry[1] !== null
      )
  );
}

function normalizeProjectWorkspaceState(
  value: unknown
): ProjectWorkspaceState | null {
  if (!isRecord(value)) {
    return null;
  }

  const currentTab = normalizeWorkspaceTab(value.currentTab);

  if (!currentTab) {
    return null;
  }

  const pageId =
    typeof value.pageId === "string" ? value.pageId.trim().slice(0, 120) : "";

  return {
    currentTab,
    ...(pageId ? { pageId } : {}),
  };
}

function normalizeWorkspaceTab(value: unknown): WorkspaceTab | null {
  return typeof value === "string" &&
    WORKSPACE_TABS.includes(value as WorkspaceTab)
    ? (value as WorkspaceTab)
    : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function pathExists(filePath: string) {
  return access(filePath).then(
    () => true,
    () => false
  );
}

async function readProjectName(projectDirectory: string, fallbackId: string) {
  const projectJsonPath = path.join(projectDirectory, "project.json");
  const content = await readFile(projectJsonPath, "utf8").catch(() => "");

  if (content.trim()) {
    try {
      const parsed = JSON.parse(content) as {
        project?: { title?: { value?: unknown } };
      };
      const title = parsed.project?.title?.value;

      if (typeof title === "string" && title.trim()) {
        return title.trim().slice(0, 160);
      }
    } catch {
      // Fall through to a readable name from the folder id.
    }
  }

  return fallbackId.replace(/[-_]+/g, " ").trim() || FALLBACK_PROJECT_NAME;
}

function createInitialProjectDocument(
  projectId: string,
  projectName: string,
  now: string
): NepalProjectDocument {
  return {
    schemaVersion: 1,
    project: {
      id: projectId,
      title: field(projectName),
      recipient: field(""),
      occasion: field(""),
      relationship: field(""),
      tone: field<BookTone>("warm"),
      targetPageCount: 0,
      creatorGoal: field(""),
      styleIntent: field(""),
    },
    theme: {
      paperPresetId: "warm",
    },
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function field<T>(value: T): Field<T> {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}

export function createProjectIdSuffix() {
  return randomUUID().slice(0, 8);
}
