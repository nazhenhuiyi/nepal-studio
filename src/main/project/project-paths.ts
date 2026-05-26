import { randomUUID } from "node:crypto";
import {
  access,
  lstat,
  mkdir,
  readFile,
  readlink,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { app } from "electron";
import {
  createInitialProjectDocument,
  DEFAULT_PROJECT_NAME,
  normalizeProjectName,
} from "@shared/data/project-document";
import { isRecord } from "@shared/data/record";
import {
  assertProjectId,
} from "@shared/data/project-id";
import { PROJECT_NOTE_TEMPLATES } from "@shared/data/project-notes";
import type { ProjectHandle } from "@shared/types";

export const PROJECT_DOCUMENT_FILE_NAME = "project.json";
export const PROJECT_METADATA_FILE_NAME = "metadata.json";
export const PROJECT_CODEX_DIRECTORY_NAME = ".codex";
export const PROJECT_CODEX_SKILLS_LINK_NAME = "skills";

type ProjectMetadata = {
  schemaVersion: 1;
  name: string;
  createdAt: string;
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

export function getProjectDirectory(dataDirectory: string, projectId: string) {
  assertProjectId(projectId);
  return path.join(getProjectsDirectory(dataDirectory), projectId);
}

export function getNepalStudioSkillsDirectory() {
  return getNepalStudioSkillsDirectoryCandidates()[0];
}

export async function findNepalStudioSkillsDirectory() {
  for (const skillsDirectory of getNepalStudioSkillsDirectoryCandidates()) {
    if (await pathExists(skillsDirectory)) {
      return skillsDirectory;
    }
  }

  return null;
}

function getNepalStudioSkillsDirectoryCandidates() {
  const overrideDirectory = process.env.NEPAL_STUDIO_SKILLS_DIR?.trim();

  if (overrideDirectory) {
    if (!path.isAbsolute(overrideDirectory)) {
      throw new Error("NEPAL_STUDIO_SKILLS_DIR must be an absolute path.");
    }

    return [overrideDirectory];
  }

  const appPath = getElectronAppPath();
  const resourcesPath = getProcessResourcesPath();

  return uniquePaths(
    [
      path.resolve(process.cwd(), "skills"),
      appPath ? path.join(appPath, "skills") : null,
      resourcesPath ? path.join(resourcesPath, "skills") : null,
    ].filter((candidate): candidate is string => Boolean(candidate))
  );
}

function getElectronAppPath() {
  try {
    return typeof app.getAppPath === "function" ? app.getAppPath() : null;
  } catch {
    return null;
  }
}

function getProcessResourcesPath() {
  return (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath;
}

function uniquePaths(paths: string[]) {
  return Array.from(new Set(paths.map((entry) => path.resolve(entry))));
}

export { assertProjectId, createProjectIdSeed } from "@shared/data/project-id";

export async function ensureProjectScaffold(
  projectDirectory: string,
  projectName = DEFAULT_PROJECT_NAME
) {
  const now = new Date().toISOString();

  await Promise.all([
    mkdir(path.join(projectDirectory, "assets", "original"), { recursive: true }),
    mkdir(path.join(projectDirectory, "notes"), { recursive: true }),
  ]);

  await ensureFile(
    path.join(projectDirectory, PROJECT_DOCUMENT_FILE_NAME),
    `${JSON.stringify(createInitialProjectDocument(now), null, 2)}\n`
  );

  await ensureProjectMetadata(projectDirectory, projectName, now);

  await Promise.all(
    PROJECT_NOTE_TEMPLATES.map(({ path: notePath, content }) =>
      ensureFile(path.join(projectDirectory, "notes", notePath), content)
    )
  );

  await ensureProjectCodexSkillLink(projectDirectory);
}

export async function ensureProjectCodexSkillLink(projectDirectory: string) {
  const skillsDirectory = await findNepalStudioSkillsDirectory();

  if (!skillsDirectory) {
    return;
  }

  const codexDirectory = path.join(projectDirectory, PROJECT_CODEX_DIRECTORY_NAME);
  const skillsLinkPath = path.join(codexDirectory, PROJECT_CODEX_SKILLS_LINK_NAME);
  const dataDirectory = inferDataDirectoryFromProjectDirectory(projectDirectory);
  const dataSkillsLinkPath = dataDirectory
    ? path.join(
        dataDirectory,
        PROJECT_CODEX_DIRECTORY_NAME,
        PROJECT_CODEX_SKILLS_LINK_NAME
      )
    : null;
  const projectSkillsTarget =
    dataSkillsLinkPath &&
    (await ensureDirectorySymlink(dataSkillsLinkPath, skillsDirectory))
      ? dataSkillsLinkPath
      : skillsDirectory;

  await ensureDirectorySymlink(skillsLinkPath, projectSkillsTarget);
}

export async function ensureProjectMetadata(
  projectDirectory: string,
  projectName: string,
  now = new Date().toISOString()
) {
  await ensureFile(
    path.join(projectDirectory, PROJECT_METADATA_FILE_NAME),
    `${JSON.stringify(createProjectMetadata(projectName, now), null, 2)}\n`
  );
}

async function ensureDirectorySymlink(linkPath: string, targetDirectory: string) {
  await mkdir(path.dirname(linkPath), { recursive: true });

  try {
    const existing = await lstat(linkPath);

    if (!existing.isSymbolicLink()) {
      return false;
    }

    const currentTarget = await readlink(linkPath);
    const currentResolvedTarget = path.resolve(path.dirname(linkPath), currentTarget);

    if (currentResolvedTarget === path.resolve(targetDirectory)) {
      return true;
    }

    await rm(linkPath);
  } catch (error) {
    if (!isNodeError(error) || error.code !== "ENOENT") {
      throw error;
    }
  }

  await symlink(targetDirectory, linkPath, "dir");
  return true;
}

function inferDataDirectoryFromProjectDirectory(projectDirectory: string) {
  const projectsDirectory = path.dirname(projectDirectory);

  return path.basename(projectsDirectory) === "projects"
    ? path.dirname(projectsDirectory)
    : null;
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
    name: await readProjectName(resolvedProjectDirectory),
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

  try {
    await access(filePath);
  } catch (error) {
    if (!isNodeError(error) || error.code !== "ENOENT") {
      throw error;
    }

    await writeFile(filePath, content, "utf8");
  }
}

async function pathExists(filePath: string) {
  return access(filePath).then(
    () => true,
    () => false
  );
}

export async function readProjectName(projectDirectory: string) {
  const metadataPath = path.join(projectDirectory, PROJECT_METADATA_FILE_NAME);
  const metadataName = await readProjectMetadataName(metadataPath);

  if (metadataName) {
    return metadataName;
  }

  const legacyTitle = await readLegacyProjectTitle(projectDirectory);

  if (legacyTitle) {
    const now = new Date().toISOString();

    await ensureFile(
      metadataPath,
      `${JSON.stringify(createProjectMetadata(legacyTitle, now), null, 2)}\n`
    );

    return legacyTitle;
  }

  return path.basename(projectDirectory) || DEFAULT_PROJECT_NAME;
}

export function createProjectIdSuffix() {
  return randomUUID().slice(0, 8);
}

function createProjectMetadata(name: string, now: string): ProjectMetadata {
  return {
    schemaVersion: 1,
    name: normalizeProjectName(name),
    createdAt: now,
    updatedAt: now,
  };
}

async function readProjectMetadataName(metadataPath: string) {
  try {
    const content = await readFile(metadataPath, "utf8");
    const metadata = JSON.parse(content) as unknown;

    if (!isRecord(metadata) || metadata.schemaVersion !== 1) {
      throw new TypeError("Project metadata file is invalid.");
    }

    return readString(metadata.name) || DEFAULT_PROJECT_NAME;
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

async function readLegacyProjectTitle(projectDirectory: string) {
  try {
    const projectJsonPath = path.join(projectDirectory, PROJECT_DOCUMENT_FILE_NAME);
    const document = JSON.parse(await readFile(projectJsonPath, "utf8")) as unknown;

    if (!isRecord(document) || !isRecord(document.project)) {
      return null;
    }

    return readFieldString(document.project.title);
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return null;
    }

    throw error;
  }
}

function readFieldString(field: unknown) {
  if (!isRecord(field)) {
    return null;
  }

  return readString(field.value);
}

function readString(value: unknown) {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : null;
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
