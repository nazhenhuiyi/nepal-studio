import {
  access,
  readdir,
  readFile,
  rm,
  rmdir,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { normalizeRelativePath } from "../common/normalization";
import { unlinkLibraryAssetFromProject } from "../library/nepal-library";
import {
  readProjectDocument,
  writeProjectDocument,
} from "./project-document-store";
import {
  assertInsideDirectory,
  assertProjectId,
  getProjectDirectory,
} from "./project-paths";
import type {
  Asset,
  DeleteProjectAssetResult,
  NepalProjectDocument,
  Page,
  SlotValue,
} from "@shared/types";

type StripSlotResult = {
  changed: boolean;
  removed: number;
  value?: SlotValue;
};

type StripSourceIdsResult = {
  changed: boolean;
  removed: number;
  value: unknown;
};

type StripSourceIdsEntryResult = StripSourceIdsResult & {
  omit?: boolean;
};

export async function deleteProjectAsset(
  dataDirectory: string,
  projectId: unknown,
  assetId: unknown
): Promise<DeleteProjectAssetResult> {
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedAssetId = normalizeProjectAssetId(assetId);
  const projectDirectory = getProjectDirectory(dataDirectory, normalizedProjectId);
  const document = await readProjectDocument(dataDirectory, normalizedProjectId);
  const asset = document.assets.find(
    (candidate) => candidate.id === normalizedAssetId
  );

  if (!asset) {
    throw new Error("找不到这个素材。");
  }

  const now = new Date().toISOString();
  const warnings: string[] = [];
  const fileTarget = resolveOwnedAssetFileTarget(projectDirectory, asset);

  if (fileTarget.warning) {
    warnings.push(fileTarget.warning);
  }

  const strippedReferences = stripProjectAssetReferences(
    document,
    normalizedAssetId,
    now
  );
  const strippedSourceIds = stripSourceIdsDeep(
    strippedReferences.document,
    normalizedAssetId
  );
  const nextDocument = {
    ...(strippedSourceIds.value as NepalProjectDocument),
    updatedAt: now,
  };
  const writeResult = await writeProjectDocument(
    dataDirectory,
    normalizedProjectId,
    nextDocument
  );
  const updatedNotePaths = await cleanProjectNoteReferences(projectDirectory, {
    assetId: normalizedAssetId,
    filePaths: [asset.file?.path, fileTarget.relativePath],
  });
  const deletedFilePaths = await deleteOwnedAssetFile(fileTarget, warnings);
  const unlinkedLibraryAsset = await unlinkImportedLibraryAsset({
    assetId: normalizedAssetId,
    dataDirectory,
    projectId: normalizedProjectId,
    warnings,
  });

  return {
    document: writeResult.document,
    validation: writeResult.validation,
    deletedFilePaths,
    updatedNotePaths,
    warnings,
    stats: {
      removedAssets: strippedReferences.removedAsset ? 1 : 0,
      removedPageReferences: strippedReferences.removedPageReferences,
      removedSourceIds: strippedSourceIds.removed,
      unlinkedLibraryAsset,
    },
  };
}

function stripProjectAssetReferences(
  document: NepalProjectDocument,
  assetId: string,
  updatedAt: string
) {
  let removedPageReferences = 0;

  return {
    document: {
      ...document,
      assets: document.assets.filter((asset) => asset.id !== assetId),
      pages: document.pages.map((page) => {
        const result = stripPageAssetReferences(page, assetId, updatedAt);

        removedPageReferences += result.removed;
        return result.page;
      }),
      updatedAt,
    },
    removedAsset: document.assets.some((asset) => asset.id === assetId),
    removedPageReferences,
  };
}

function stripPageAssetReferences(page: Page, assetId: string, updatedAt: string) {
  let removed = 0;
  let changed = false;
  const nextContent: Record<string, SlotValue> = {};

  for (const [slotId, slotValue] of Object.entries(page.mechanism.content)) {
    const result = stripSlotAssetReference(slotValue, assetId);

    removed += result.removed;
    changed ||= result.changed;

    if (result.value) {
      nextContent[slotId] = result.value;
    }
  }

  const nextOverrides: NonNullable<Page["mechanism"]["skin"]["overrides"]> = {};

  for (const [slotId, slotValue] of Object.entries(
    page.mechanism.skin.overrides ?? {}
  )) {
    const result = stripSlotAssetReference(slotValue, assetId);

    removed += result.removed;
    changed ||= result.changed;

    if (result.value?.type === "asset") {
      nextOverrides[slotId] = result.value;
    }
  }

  const nextDecorations = (page.layout?.decorations ?? []).filter(
    (decoration) =>
      decoration.assetRef?.source !== "project" ||
      decoration.assetRef.assetId !== assetId
  );
  const removedDecorations =
    (page.layout?.decorations ?? []).length - nextDecorations.length;

  removed += removedDecorations;
  changed ||= removedDecorations > 0;

  const hadOverrides = Boolean(page.mechanism.skin.overrides);
  const hasOverrides = Object.keys(nextOverrides).length > 0;

  if (!changed && hadOverrides === hasOverrides) {
    return { page, removed };
  }

  const nextLayout = compactPageLayout({
    ...page.layout,
    ...(page.layout?.decorations || removedDecorations > 0
      ? { decorations: nextDecorations }
      : {}),
  });

  return {
    page: {
      ...page,
      ...(nextLayout ? { layout: nextLayout } : { layout: undefined }),
      mechanism: {
        ...page.mechanism,
        content: nextContent,
        skin: {
          id: page.mechanism.skin.id,
          ...(hasOverrides ? { overrides: nextOverrides } : {}),
        },
      },
      updatedAt,
    },
    removed,
  };
}

function compactPageLayout(layout: Page["layout"]): Page["layout"] {
  if (
    !layout?.paperPresetId &&
    !layout?.textNodes?.length &&
    !layout?.decorations?.length
  ) {
    return undefined;
  }

  return {
    ...layout,
    decorations: layout.decorations?.length ? layout.decorations : undefined,
    textNodes: layout.textNodes?.length ? layout.textNodes : undefined,
  };
}

function stripSlotAssetReference(
  slotValue: SlotValue,
  assetId: string
): StripSlotResult {
  if (slotValue.type === "asset") {
    if (
      slotValue.asset.ref.source === "project" &&
      slotValue.asset.ref.assetId === assetId
    ) {
      return {
        changed: true,
        removed: 1,
      };
    }

    return {
      changed: false,
      removed: 0,
      value: slotValue,
    };
  }

  if (slotValue.type === "assetGroup") {
    const nextAssets = slotValue.assets.filter(
      (assetUse) =>
        assetUse.ref.source !== "project" || assetUse.ref.assetId !== assetId
    );
    const removed = slotValue.assets.length - nextAssets.length;

    if (removed === 0) {
      return {
        changed: false,
        removed: 0,
        value: slotValue,
      };
    }

    return {
      changed: true,
      removed,
      ...(nextAssets.length > 0
        ? {
            value: {
              ...slotValue,
              assets: nextAssets,
            },
          }
        : {}),
    };
  }

  return {
    changed: false,
    removed: 0,
    value: slotValue,
  };
}

function stripSourceIdsDeep(
  value: NepalProjectDocument,
  assetId: string
): StripSourceIdsResult {
  return stripSourceIdsEntry(value, assetId);
}

function stripSourceIdsEntry(
  value: unknown,
  assetId: string,
  key?: string
): StripSourceIdsEntryResult {
  if (Array.isArray(value)) {
    if (key === "sourceIds") {
      const nextValue = value.filter((entry) => entry !== assetId);
      const removed = value.length - nextValue.length;

      return {
        changed: removed > 0,
        omit: nextValue.length === 0,
        removed,
        value: nextValue,
      };
    }

    let changed = false;
    let removed = 0;
    const nextValue = value.map((entry) => {
      const result = stripSourceIdsEntry(entry, assetId);

      changed ||= result.changed;
      removed += result.removed;
      return result.value;
    });

    return {
      changed,
      removed,
      value: changed ? nextValue : value,
    };
  }

  if (!isRecord(value)) {
    return {
      changed: false,
      removed: 0,
      value,
    };
  }

  let changed = false;
  let removed = 0;
  const nextValue: Record<string, unknown> = {};

  for (const [entryKey, entryValue] of Object.entries(value)) {
    const result = stripSourceIdsEntry(entryValue, assetId, entryKey);

    removed += result.removed;

    if (result.omit) {
      changed = true;
      continue;
    }

    changed ||= result.changed;
    nextValue[entryKey] = result.value;
  }

  return {
    changed,
    removed,
    value: changed ? nextValue : value,
  };
}

async function cleanProjectNoteReferences(
  projectDirectory: string,
  {
    assetId,
    filePaths,
  }: {
    assetId: string;
    filePaths: Array<string | undefined>;
  }
) {
  const filePathTokens = Array.from(
    new Set(filePaths.map((token) => token?.trim()).filter(Boolean))
  ) as string[];
  const updatedNotePaths: string[] = [];
  const notesDirectory = path.join(projectDirectory, "notes");
  const noteFiles = await readdir(notesDirectory, { withFileTypes: true }).catch(
    (error: unknown) => {
      if (isNodeError(error) && error.code === "ENOENT") {
        return [];
      }

      throw error;
    }
  );

  for (const notePath of noteFiles
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort()) {
    const absolutePath = path.join(notesDirectory, notePath);

    assertInsideDirectory(absolutePath, projectDirectory);

    const content = await readFile(absolutePath, "utf8").catch((error: unknown) => {
      if (isNodeError(error) && error.code === "ENOENT") {
        return null;
      }

      throw error;
    });

    if (content === null) {
      continue;
    }

    const nextContent = content
      .split("\n")
      .filter(
        (line) =>
          !lineReferencesAssetId(line, assetId) &&
          !filePathTokens.some((token) => line.includes(token))
      )
      .join("\n");

    if (nextContent !== content) {
      await writeFile(absolutePath, nextContent, "utf8");
      updatedNotePaths.push(path.posix.join("notes", notePath));
    }
  }

  return updatedNotePaths;
}

function lineReferencesAssetId(line: string, assetId: string) {
  return new RegExp(
    `(^|[^a-zA-Z0-9_-])${escapeRegExp(assetId)}([^a-zA-Z0-9_-]|$)`,
    "u"
  ).test(line);
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function resolveOwnedAssetFileTarget(projectDirectory: string, asset: Asset) {
  const normalizedPath = normalizeRelativePath(asset.file?.path ?? "");

  if (!asset.file?.path) {
    return {};
  }

  if (
    !normalizedPath ||
    (!normalizedPath.startsWith("assets/original/") &&
      !normalizedPath.startsWith("assets/generated/"))
  ) {
    return {
      warning: `已跳过不受控的素材文件路径：${asset.file.path}`,
    };
  }

  const absolutePath = path.join(projectDirectory, ...normalizedPath.split("/"));
  const rootDirectory = normalizedPath.startsWith("assets/original/")
    ? path.join(projectDirectory, "assets", "original")
    : path.join(projectDirectory, "assets", "generated");

  assertInsideDirectory(absolutePath, projectDirectory);
  assertInsideDirectory(rootDirectory, projectDirectory);

  return {
    absolutePath,
    relativePath: normalizedPath,
    rootDirectory,
  };
}

async function deleteOwnedAssetFile(
  target: ReturnType<typeof resolveOwnedAssetFileTarget>,
  warnings: string[]
) {
  if (!target.absolutePath || !target.relativePath || !target.rootDirectory) {
    return [];
  }

  const exists = await access(target.absolutePath).then(
    () => true,
    (error: unknown) => {
      if (isNodeError(error) && error.code === "ENOENT") {
        return false;
      }

      throw error;
    }
  );

  if (!exists) {
    warnings.push(`素材文件已不存在：${target.relativePath}`);
    return [];
  }

  await rm(target.absolutePath, { force: true });
  await removeEmptyParentDirectories(
    path.dirname(target.absolutePath),
    target.rootDirectory
  );

  return [target.relativePath];
}

async function removeEmptyParentDirectories(directory: string, stopDirectory: string) {
  let currentDirectory = path.resolve(directory);
  const resolvedStopDirectory = path.resolve(stopDirectory);

  while (currentDirectory !== resolvedStopDirectory) {
    assertInsideDirectory(currentDirectory, resolvedStopDirectory);

    try {
      await rmdir(currentDirectory);
    } catch (error) {
      if (
        isNodeError(error) &&
        (error.code === "ENOENT" ||
          error.code === "ENOTEMPTY" ||
          error.code === "EEXIST")
      ) {
        return;
      }

      throw error;
    }

    currentDirectory = path.dirname(currentDirectory);
  }
}

async function unlinkImportedLibraryAsset({
  assetId,
  dataDirectory,
  projectId,
  warnings,
}: {
  assetId: string;
  dataDirectory: string;
  projectId: string;
  warnings: string[];
}) {
  if (!assetId.startsWith("library-")) {
    return false;
  }

  try {
    return await unlinkLibraryAssetFromProject(
      dataDirectory,
      projectId,
      assetId.slice("library-".length)
    );
  } catch (error) {
    warnings.push(`全局素材库关联未能解除：${formatError(error)}`);
    return false;
  }
}

function normalizeProjectId(value: unknown) {
  if (typeof value !== "string") {
    throw new TypeError("Project id is invalid.");
  }

  assertProjectId(value);
  return value;
}

function normalizeProjectAssetId(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,180}$/u.test(value)) {
    throw new TypeError("Project asset id is invalid.");
  }

  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function formatError(error: unknown) {
  return error instanceof Error && error.message.trim()
    ? error.message.trim()
    : "未知错误";
}
