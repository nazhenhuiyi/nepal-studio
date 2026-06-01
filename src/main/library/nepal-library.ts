import { mkdir } from "node:fs/promises";
import type { AddLibraryAssetToProjectResult } from "@shared/types";
import {
  ensureLibraryFile,
  getGeneratedAssetsDirectory,
  getLibraryDirectory,
  readLibraryFile,
  withLibraryAssetUrls,
} from "./library-store";
import {
  addLibraryAssetToProjectDocument,
  normalizeLibraryProjectLinkInput,
  unlinkLibraryAssetFromProjectDocument,
} from "./library-project-link";

export async function ensureLibraryScaffold(dataDirectory: string) {
  const libraryDirectory = getLibraryDirectory(dataDirectory);

  await mkdir(getGeneratedAssetsDirectory(libraryDirectory), { recursive: true });
  await ensureLibraryFile(libraryDirectory);

  return libraryDirectory;
}

export async function listLibraryAssets(dataDirectory: string) {
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
  const libraryFile = await readLibraryFile(libraryDirectory);

  return withLibraryAssetUrls(libraryDirectory, libraryFile.assets);
}

export async function addLibraryAssetToProject(
  dataDirectory: string,
  projectId: unknown,
  assetId: unknown
): Promise<AddLibraryAssetToProjectResult> {
  const normalizedInput = normalizeLibraryProjectLinkInput({ assetId, projectId });
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);

  return addLibraryAssetToProjectDocument({
    assetId: normalizedInput.assetId,
    dataDirectory,
    libraryDirectory,
    projectId: normalizedInput.projectId,
  });
}

export async function unlinkLibraryAssetFromProject(
  dataDirectory: string,
  projectId: unknown,
  assetId: unknown
) {
  const normalizedInput = normalizeLibraryProjectLinkInput({ assetId, projectId });
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);

  return unlinkLibraryAssetFromProjectDocument({
    assetId: normalizedInput.assetId,
    libraryDirectory,
    projectId: normalizedInput.projectId,
  });
}
