import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { app } from "electron";
import {
  createInitialProjectDocument,
  DEFAULT_PROJECT_NAME,
  readProjectDocumentTitle,
} from "@shared/data/project-document";
import {
  assertProjectId,
} from "@shared/data/project-id";
import { PROJECT_NOTE_TEMPLATES } from "@shared/data/project-notes";
import type { ProjectHandle } from "@shared/types";

export const PROJECT_DOCUMENT_FILE_NAME = "project.json";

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

export { assertProjectId, createProjectIdSeed } from "@shared/data/project-id";

export async function ensureProjectScaffold(
  projectDirectory: string,
  projectName = DEFAULT_PROJECT_NAME,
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
    path.join(projectDirectory, PROJECT_DOCUMENT_FILE_NAME),
    `${JSON.stringify(createInitialProjectDocument(projectId, projectName, now), null, 2)}\n`
  );

  await Promise.all(
    PROJECT_NOTE_TEMPLATES.map(({ path: notePath, content }) =>
      ensureFile(path.join(projectDirectory, "notes", notePath), content)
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

async function readProjectName(projectDirectory: string, fallbackId: string) {
  const projectJsonPath = path.join(projectDirectory, PROJECT_DOCUMENT_FILE_NAME);
  const content = await readFile(projectJsonPath, "utf8").catch(() => "");

  if (content.trim()) {
    try {
      const title = readProjectDocumentTitle(JSON.parse(content) as unknown);

      if (title) {
        return title;
      }
    } catch {
      // Fall through to a readable name from the folder id.
    }
  }

  return fallbackId.replace(/[-_]+/g, " ").trim() || DEFAULT_PROJECT_NAME;
}

export function createProjectIdSuffix() {
  return randomUUID().slice(0, 8);
}
