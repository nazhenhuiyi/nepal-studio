import type { Asset, AssetFile } from "@shared/types";

const localFileProtocol = "nepal-local";

export function projectAssetImageSource(
  asset?: Asset,
  projectRootPath?: string
) {
  if (!asset?.file?.mimeType.startsWith("image/")) {
    return "";
  }

  return projectAssetFileSource(asset.file, projectRootPath);
}

export function resolveProjectAssetSources(
  assets: Asset[],
  projectRootPath?: string
): Asset[] {
  if (!projectRootPath) {
    return assets;
  }

  return assets.map((asset) => {
    if (!asset.file) {
      return asset;
    }

    const source = projectAssetFileSource(asset.file, projectRootPath);

    if (!source || source === asset.file.path) {
      return asset;
    }

    return {
      ...asset,
      file: {
        ...asset.file,
        path: source,
      },
    };
  });
}

function projectAssetFileSource(file: AssetFile, projectRootPath?: string) {
  const path = file.path.trim();

  if (!path) {
    return "";
  }

  if (/^(data:|https?:|nepal-local:)/u.test(path)) {
    return path;
  }

  if (path.startsWith("file:")) {
    return localFileSource(fileUrlPath(path));
  }

  if (path.startsWith("/")) {
    return localFileSource(path);
  }

  if (!projectRootPath) {
    return path;
  }

  return localFileSource(
    `${projectRootPath.replace(/\/+$/u, "")}/${path.replace(/^\/+/u, "")}`
  );
}

function localFileSource(path: string) {
  return `${localFileProtocol}://asset?path=${encodeURIComponent(path)}`;
}

function fileUrlPath(path: string) {
  try {
    return decodeURIComponent(new URL(path).pathname);
  } catch {
    return path;
  }
}
