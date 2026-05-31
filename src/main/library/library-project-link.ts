import {
  copyFile,
  mkdir,
  stat,
} from "node:fs/promises";
import path from "node:path";
import type { AddLibraryAssetToProjectResult, Asset } from "@shared/types";
import {
  assertInsideDirectory,
  assertProjectId,
  getProjectDirectory,
} from "../project/project-paths";
import { readProjectDocument } from "../project/project-document-store";
import { updateProjectDocument } from "../project/update-project";
import {
  extensionForMimeType,
  linkLibraryAssetToProject,
  readLibraryFile,
  resolveLibraryAssetPath,
  unlinkLibraryAssetProject,
  withLibraryAssetUrl,
} from "./library-store";

export async function addLibraryAssetToProjectDocument({
  assetId,
  dataDirectory,
  libraryDirectory,
  projectId,
}: {
  dataDirectory: string;
  libraryDirectory: string;
  projectId: unknown;
  assetId: unknown;
}): Promise<AddLibraryAssetToProjectResult> {
  const { assetId: normalizedAssetId, projectId: normalizedProjectId } =
    normalizeLibraryProjectLinkInput({ assetId, projectId });
  const projectDirectory = getProjectDirectory(dataDirectory, normalizedProjectId);
  const libraryFile = await readLibraryFile(libraryDirectory);
  const libraryAsset = libraryFile.assets.find(
    (asset) => asset.id === normalizedAssetId
  );

  if (!libraryAsset) {
    throw new Error("找不到这个素材。");
  }

  const sourcePath = resolveLibraryAssetPath(libraryDirectory, libraryAsset.path);
  const extension = extensionForMimeType(libraryAsset.mimeType);

  if (!extension) {
    throw new Error("这个素材格式暂时不能加入项目。");
  }

  const projectAssetId = `library-${libraryAsset.id}`;
  const relativeTargetPath = path.posix.join(
    "assets",
    "generated",
    `${projectAssetId}${extension}`
  );
  const targetPath = path.join(projectDirectory, ...relativeTargetPath.split("/"));

  assertInsideDirectory(targetPath, projectDirectory);
  const document = await readProjectDocument(dataDirectory, normalizedProjectId);
  const existingAsset = document.assets.find(
    (asset) => asset.id === projectAssetId
  );

  if (existingAsset) {
    const updatedLibraryAsset = await linkLibraryAssetToProject(
      libraryDirectory,
      libraryAsset.id,
      normalizedProjectId
    );

    return {
      asset: existingAsset,
      libraryAsset: withLibraryAssetUrl(libraryDirectory, updatedLibraryAsset),
    };
  }

  await mkdir(path.dirname(targetPath), { recursive: true });
  await copyFile(sourcePath, targetPath);
  const now = new Date().toISOString();
  const fileStats = await stat(targetPath);
  const asset: Asset = {
    id: projectAssetId,
    type: "decoration",
    origin: "ai",
    title: field(libraryAsset.title, "ai", true, [libraryAsset.id]),
    ...(libraryAsset.description
      ? {
          description: field(libraryAsset.description, "ai", true, [
            libraryAsset.id,
          ]),
        }
      : {}),
    file: {
      path: relativeTargetPath,
      mimeType: libraryAsset.mimeType,
      sizeBytes: fileStats.size,
    },
    people: field<string[]>([], "ai", true, [libraryAsset.id]),
    tags: field(libraryAsset.tags, "ai", true, [libraryAsset.id]),
    suggestedUses: field(["decoration"], "ai", true, [libraryAsset.id]),
    createdAt: now,
    updatedAt: now,
  };

  await updateProjectDocument(dataDirectory, normalizedProjectId, (currentDocument) => ({
    ...currentDocument,
    assets: currentDocument.assets.some((currentAsset) => currentAsset.id === asset.id)
      ? currentDocument.assets
      : [...currentDocument.assets, asset],
    updatedAt: now,
  }));
  const updatedLibraryAsset = await linkLibraryAssetToProject(
    libraryDirectory,
    libraryAsset.id,
    normalizedProjectId
  );

  return {
    asset,
    libraryAsset: withLibraryAssetUrl(libraryDirectory, updatedLibraryAsset),
  };
}

export async function unlinkLibraryAssetFromProjectDocument({
  assetId,
  libraryDirectory,
  projectId,
}: {
  libraryDirectory: string;
  projectId: unknown;
  assetId: unknown;
}) {
  const { assetId: normalizedAssetId, projectId: normalizedProjectId } =
    normalizeLibraryProjectLinkInput({ assetId, projectId });

  return unlinkLibraryAssetProject(
    libraryDirectory,
    normalizedAssetId,
    normalizedProjectId
  );
}

export function normalizeLibraryProjectLinkInput({
  assetId,
  projectId,
}: {
  projectId: unknown;
  assetId: unknown;
}) {
  return {
    projectId: normalizeProjectId(projectId),
    assetId: normalizeLibraryAssetId(assetId),
  };
}

function field<T>(
  value: T,
  origin: "ai" | "user",
  confirmedByUser: boolean,
  sourceIds?: string[]
) {
  return {
    value,
    origin,
    confirmedByUser,
    ...(sourceIds?.length ? { sourceIds } : {}),
  };
}

function normalizeProjectId(value: unknown) {
  if (typeof value !== "string") {
    throw new TypeError("Project id is invalid.");
  }

  assertProjectId(value);
  return value;
}

function normalizeLibraryAssetId(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,180}$/.test(value)) {
    throw new TypeError("Library asset id is invalid.");
  }

  return value;
}
