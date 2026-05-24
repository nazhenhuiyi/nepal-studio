export type LocalAssetVariant = "sdr";

export function localAssetUrl(
  filePath: string,
  options: { variant?: LocalAssetVariant; version?: string } = {}
) {
  const params = new URLSearchParams({ path: filePath });

  if (options.variant) {
    params.set("variant", options.variant);
  }

  if (options.version) {
    params.set("v", options.version);
  }

  return `nepal-local://asset?${params.toString()}`;
}

export function fileUrlPath(filePath: string) {
  try {
    return decodeURIComponent(new URL(filePath).pathname);
  } catch {
    return filePath;
  }
}
