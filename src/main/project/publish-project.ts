import { createHash } from "node:crypto";
import {
  access,
  copyFile,
  cp,
  mkdir,
  realpath,
  readdir,
  readFile,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { PUBLISHED_BOOK_PAYLOAD_ELEMENT_ID } from "@shared/data/published-book";
import type {
  Asset,
  NepalProjectDocument,
  PublishedBookPayload,
  PublishProjectInput,
  PublishProjectResult,
} from "@shared/types";
import { assertProjectDocumentSchema } from "@shared/validation/project-schema";
import { normalizeRelativePath } from "../common/normalization";

type PublishProjectPackageOptions = {
  input: PublishProjectInput;
  outputPath: string;
  projectDirectory: string;
  rendererDistPath: string;
  now?: Date;
};

type LocalAssetResolution =
  | {
      kind: "local";
      absolutePath: string;
      displayPath: string;
    }
  | {
      kind: "external";
    }
  | {
      kind: "omit";
      warning: string;
    };

export async function publishProjectPackage({
  input,
  outputPath,
  projectDirectory,
  rendererDistPath,
  now = new Date(),
}: PublishProjectPackageOptions): Promise<PublishProjectResult> {
  assertProjectDocumentSchema(input.document);

  const resolvedOutputPath = path.resolve(outputPath);
  const resolvedProjectDirectory = path.resolve(projectDirectory);
  const resolvedRendererDistPath = path.resolve(rendererDistPath);
  const warnings: string[] = [];

  await ensureEmptyOutputDirectory(resolvedOutputPath);
  await copyRendererBundle(resolvedRendererDistPath, resolvedOutputPath);

  const exportedDocument = await rewriteDocumentAssetsForPublish({
    document: input.document,
    outputPath: resolvedOutputPath,
    projectDirectory: resolvedProjectDirectory,
    warnings,
  });
  const payload: PublishedBookPayload = {
    schemaVersion: 1,
    document: exportedDocument,
    exportedAt: now.toISOString(),
    projectTitle: normalizePublishTitle(input.projectTitle),
  };
  const rendererIndexHtml = await readRendererIndexHtml(resolvedRendererDistPath);
  const indexPath = path.join(resolvedOutputPath, "index.html");

  await writeFile(
    indexPath,
    createPublishedIndexHtml(rendererIndexHtml, payload),
    "utf8"
  );

  return {
    outputPath: resolvedOutputPath,
    indexPath,
    warnings,
  };
}

export function createPublishedIndexHtml(
  rendererIndexHtml: string,
  payload: PublishedBookPayload
) {
  const payloadScript = [
    `<script id="${PUBLISHED_BOOK_PAYLOAD_ELEMENT_ID}" type="application/json">`,
    escapeJsonForHtmlScript(JSON.stringify(payload)),
    "</script>",
  ].join("");
  const titledHtml = rewriteRendererHtmlForFileOpen(
    rendererIndexHtml
  ).replace(
    /<title>.*?<\/title>/iu,
    `<title>${escapeHtml(payload.projectTitle)}</title>`
  );

  if (titledHtml.includes("</head>")) {
    return titledHtml.replace("</head>", `    ${payloadScript}\n  </head>`);
  }

  return `${payloadScript}\n${titledHtml}`;
}

export function rewriteRendererHtmlForFileOpen(html: string) {
  return html.replace(/\s+crossorigin(?:=(["']).*?\1)?/giu, "").replace(
    /<script\b([^>]*)\btype=(["'])module\2([^>]*)><\/script>/giu,
    (_match, before: string, _quote: string, after: string) => {
      const attributes = `${before} ${after}`
        .replace(/\s+/gu, " ")
        .trim();

      return `<script defer ${attributes}></script>`;
    }
  );
}

export function escapeJsonForHtmlScript(value: string) {
  return value
    .replace(/</gu, "\\u003c")
    .replace(/>/gu, "\\u003e")
    .replace(/&/gu, "\\u0026")
    .replace(/\u2028/gu, "\\u2028")
    .replace(/\u2029/gu, "\\u2029");
}

export function createPublishFolderName(projectTitle: string) {
  const safeTitle = projectTitle
    .trim()
    .split("")
    .map((character) =>
      (character.codePointAt(0) ?? 0) <= 0x1f ? "-" : character
    )
    .join("")
    .replace(/[<>:"/\\|?*]+/gu, "-")
    .replace(/\s+/gu, " ")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 80)
    .trim();

  return `${safeTitle || "memory-book"}-published`;
}

async function ensureEmptyOutputDirectory(outputPath: string) {
  const outputStats = await stat(outputPath).catch((error: unknown) => {
    if (isNodeError(error) && error.code === "ENOENT") {
      return null;
    }

    throw error;
  });

  if (!outputStats) {
    await mkdir(outputPath, { recursive: true });
    return;
  }

  if (!outputStats.isDirectory()) {
    throw new Error("发布目标必须是文件夹。");
  }

  const entries = await readdir(outputPath);

  if (entries.length > 0) {
    throw new Error("发布目标文件夹必须为空。");
  }
}

async function copyRendererBundle(
  rendererDistPath: string,
  outputPath: string
) {
  await readRendererIndexHtml(rendererDistPath);

  const entries = await readdir(rendererDistPath, { withFileTypes: true });

  await Promise.all(
    entries
      .filter((entry) => entry.name !== "index.html")
      .map((entry) =>
        cp(
          path.join(rendererDistPath, entry.name),
          path.join(outputPath, entry.name),
          {
            recursive: true,
            force: false,
            errorOnExist: true,
          }
        )
      )
  );

  await rewritePublishedCssTextureUrls(outputPath);
  await rewritePublishedJsImportMetaUrls(outputPath, outputPath);
}

async function readRendererIndexHtml(rendererDistPath: string) {
  try {
    return await readFile(path.join(rendererDistPath, "index.html"), "utf8");
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      throw new Error("找不到已构建的 renderer，请先运行 pnpm build。");
    }

    throw error;
  }
}

async function rewritePublishedCssTextureUrls(directory: string) {
  const entries = await readdir(directory, { withFileTypes: true });

  await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);

      if (entry.isDirectory()) {
        await rewritePublishedCssTextureUrls(entryPath);
        return;
      }

      if (!entry.isFile() || !entry.name.endsWith(".css")) {
        return;
      }

      const content = await readFile(entryPath, "utf8");
      const nextContent = content.replace(
        /url\((["']?)\/textures\//gu,
        "url($1../textures/"
      );

      if (nextContent !== content) {
        await writeFile(entryPath, nextContent, "utf8");
      }
    })
  );
}

async function rewritePublishedJsImportMetaUrls(
  rootDirectory: string,
  directory: string
) {
  const entries = await readdir(directory, { withFileTypes: true });

  await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);

      if (entry.isDirectory()) {
        await rewritePublishedJsImportMetaUrls(rootDirectory, entryPath);
        return;
      }

      if (!entry.isFile() || !entry.name.endsWith(".js")) {
        return;
      }

      const content = await readFile(entryPath, "utf8");

      if (!content.includes("import.meta.url")) {
        return;
      }

      const relativeScriptPath = path
        .relative(rootDirectory, entryPath)
        .split(path.sep)
        .join("/");
      const scriptUrlExpression = `new URL(${JSON.stringify(
        `./${relativeScriptPath}`
      )}, document.baseURI).href`;
      const nextContent = content.replace(
        /\bimport\.meta\.url\b/gu,
        scriptUrlExpression
      );

      await writeFile(entryPath, nextContent, "utf8");
    })
  );
}

async function rewriteDocumentAssetsForPublish({
  document,
  outputPath,
  projectDirectory,
  warnings,
}: {
  document: NepalProjectDocument;
  outputPath: string;
  projectDirectory: string;
  warnings: string[];
}): Promise<NepalProjectDocument> {
  const exportedDocument = cloneProjectDocument(document);
  const projectAssetsPath = path.join(outputPath, "project-assets");
  const assets: Asset[] = [];

  for (const asset of exportedDocument.assets) {
    assets.push(
      await rewriteAssetForPublish({
        asset,
        projectAssetsPath,
        projectDirectory,
        warnings,
      })
    );
  }

  return {
    ...exportedDocument,
    assets,
  };
}

async function rewriteAssetForPublish({
  asset,
  projectAssetsPath,
  projectDirectory,
  warnings,
}: {
  asset: Asset;
  projectAssetsPath: string;
  projectDirectory: string;
  warnings: string[];
}): Promise<Asset> {
  if (!asset.file?.path.trim()) {
    return asset;
  }

  const resolution = resolveAssetFileForPublish(projectDirectory, asset);

  if (resolution.kind === "external") {
    return asset;
  }

  if (resolution.kind === "omit") {
    warnings.push(resolution.warning);
    return omitAssetFile(asset);
  }

  const sourceExists = await access(resolution.absolutePath).then(
    () => true,
    (error: unknown) => {
      if (isNodeError(error) && error.code === "ENOENT") {
        return false;
      }

      throw error;
    }
  );

  if (!sourceExists) {
    warnings.push(`素材文件不存在，已跳过：${asset.id} (${resolution.displayPath})`);
    return omitAssetFile(asset);
  }

  const [realSourcePath, realProjectDirectory] = await Promise.all([
    realpath(resolution.absolutePath),
    realpath(projectDirectory),
  ]);

  try {
    assertInsideDirectory(realSourcePath, realProjectDirectory);
  } catch {
    warnings.push(`已跳过项目外部素材：${asset.id}`);
    return omitAssetFile(asset);
  }

  const sourceStats = await stat(realSourcePath);

  if (!sourceStats.isFile()) {
    warnings.push(`素材不是文件，已跳过：${asset.id} (${resolution.displayPath})`);
    return omitAssetFile(asset);
  }

  await mkdir(projectAssetsPath, { recursive: true });

  const relativeTargetPath = path.posix.join(
    "project-assets",
    publishedAssetFileName(asset, resolution.displayPath)
  );
  const absoluteTargetPath = path.join(
    projectAssetsPath,
    path.basename(relativeTargetPath)
  );

  await copyFile(realSourcePath, absoluteTargetPath);

  return {
    ...asset,
    file: {
      ...asset.file,
      path: relativeTargetPath,
    },
  };
}

function resolveAssetFileForPublish(
  projectDirectory: string,
  asset: Asset
): LocalAssetResolution {
  const rawPath = asset.file?.path.trim() ?? "";

  if (/^(data:|https?:)/iu.test(rawPath)) {
    return { kind: "external" };
  }

  if (rawPath.startsWith("nepal-local:")) {
    return resolveNepalLocalAssetPath(projectDirectory, asset.id, rawPath);
  }

  if (rawPath.startsWith("file:")) {
    return resolveAbsoluteAssetPath(
      projectDirectory,
      asset.id,
      fileUrlPath(rawPath)
    );
  }

  if (path.isAbsolute(rawPath)) {
    return resolveAbsoluteAssetPath(projectDirectory, asset.id, rawPath);
  }

  const relativePath = normalizeRelativePath(rawPath);

  if (!relativePath) {
    return {
      kind: "omit",
      warning: `素材路径无效，已跳过：${asset.id}`,
    };
  }

  const absolutePath = path.join(projectDirectory, ...relativePath.split("/"));

  try {
    assertInsideDirectory(absolutePath, projectDirectory);
  } catch {
    return {
      kind: "omit",
      warning: `已跳过项目外部素材：${asset.id}`,
    };
  }

  return {
    kind: "local",
    absolutePath,
    displayPath: relativePath,
  };
}

function resolveNepalLocalAssetPath(
  projectDirectory: string,
  assetId: string,
  rawPath: string
): LocalAssetResolution {
  try {
    const localPath = new URL(rawPath).searchParams.get("path");

    if (!localPath) {
      return {
        kind: "omit",
        warning: `素材路径无效，已跳过：${assetId}`,
      };
    }

    return path.isAbsolute(localPath)
      ? resolveAbsoluteAssetPath(projectDirectory, assetId, localPath)
      : resolveAssetFileForPublish(projectDirectory, {
          id: assetId,
          file: { path: localPath, mimeType: "application/octet-stream" },
        } as Asset);
  } catch {
    return {
      kind: "omit",
      warning: `素材路径无效，已跳过：${assetId}`,
    };
  }
}

function resolveAbsoluteAssetPath(
  projectDirectory: string,
  assetId: string,
  rawPath: string
): LocalAssetResolution {
  const absolutePath = path.resolve(rawPath);

  try {
    assertInsideDirectory(absolutePath, projectDirectory);
  } catch {
    return {
      kind: "omit",
      warning: `已跳过项目外部素材：${assetId}`,
    };
  }

  return {
    kind: "local",
    absolutePath,
    displayPath: path
      .relative(projectDirectory, absolutePath)
      .split(path.sep)
      .join("/"),
  };
}

function publishedAssetFileName(asset: Asset, displayPath: string) {
  const extension =
    path.extname(displayPath).toLowerCase() ||
    extensionForMimeType(asset.file?.mimeType ?? "");
  const safeId = sanitizeAsciiFileStem(asset.id) || "asset";
  const digest = createHash("sha256")
    .update(asset.id)
    .update("\0")
    .update(displayPath)
    .digest("hex")
    .slice(0, 8);

  return `${safeId}-${digest}${extension}`;
}

function omitAssetFile(asset: Asset): Asset {
  const assetWithoutFile = { ...asset };

  delete assetWithoutFile.file;
  return assetWithoutFile;
}

function cloneProjectDocument(document: NepalProjectDocument) {
  return JSON.parse(JSON.stringify(document)) as NepalProjectDocument;
}

function normalizePublishTitle(value: string) {
  return value.trim() || "未命名记忆书";
}

function escapeHtml(value: string) {
  return value
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");
}

function fileUrlPath(filePath: string) {
  try {
    return decodeURIComponent(new URL(filePath).pathname);
  } catch {
    return filePath;
  }
}

function sanitizeAsciiFileStem(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9_-]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 64);
}

function extensionForMimeType(mimeType: string) {
  switch (mimeType.toLowerCase()) {
    case "image/png":
      return ".png";
    case "image/jpeg":
      return ".jpg";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    default:
      return "";
  }
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}

function assertInsideDirectory(filePath: string, directory: string) {
  const resolvedFilePath = path.resolve(filePath);
  const resolvedDirectory = path.resolve(directory);
  const relativePath = path.relative(resolvedDirectory, resolvedFilePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new Error("Path is outside the allowed directory.");
  }
}
