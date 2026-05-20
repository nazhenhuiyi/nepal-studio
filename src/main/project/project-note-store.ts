import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { assertProjectNotePath } from "@shared/data/project-notes";
import { assertProjectId } from "@shared/data/project-id";
import { getProjectDirectory } from "./project-paths";

const PROJECT_NOTES_DIRECTORY_NAME = "notes";

export function getProjectNoteFilePath(
  dataDirectory: string,
  projectId: unknown,
  notePath: unknown
) {
  assertProjectId(projectId);
  assertProjectNotePath(notePath);

  return path.join(
    getProjectDirectory(dataDirectory, projectId),
    PROJECT_NOTES_DIRECTORY_NAME,
    notePath
  );
}

export async function readProjectNote(
  dataDirectory: string,
  projectId: unknown,
  notePath: unknown
) {
  return readFile(
    getProjectNoteFilePath(dataDirectory, projectId, notePath),
    "utf8"
  ).catch((error: unknown) => {
    if (isNodeError(error) && error.code === "ENOENT") {
      return "";
    }

    throw error;
  });
}

export async function writeProjectNote(
  dataDirectory: string,
  projectId: unknown,
  notePath: unknown,
  content: unknown
) {
  if (typeof content !== "string") {
    throw new TypeError("Note content is invalid.");
  }

  const filePath = getProjectNoteFilePath(dataDirectory, projectId, notePath);

  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content, "utf8");
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
