import { projectAssetImageSource } from "@/lib/project-asset-source";
import type {
  Asset,
  AssetCapability,
  AssetRef,
  PageDecorationKind,
} from "@shared/types";

export type ProjectDecorationAsset = {
  assetRef: Extract<AssetRef, { source: "project" }>;
  defaultHeight: number;
  defaultWidth: number;
  id: string;
  kind: Exclude<PageDecorationKind, "tape">;
  projectAssetId: string;
  source: string;
  title: string;
};

const stickerCapabilities = new Set<AssetCapability>([
  "magnet-card",
  "paper-cut-silhouette",
  "paper-doll",
  "portrait-character",
  "transparent-cutout",
]);

export function projectDecorationAssetsByKind(
  assets: Asset[],
  projectRootPath?: string
): Record<PageDecorationKind, ProjectDecorationAsset[]> {
  const assetsByKind: Record<PageDecorationKind, ProjectDecorationAsset[]> = {
    postmark: [],
    "postage-stamp": [],
    sticker: [],
    tape: [],
  };

  for (const asset of assets) {
    if (asset.origin !== "ai") {
      continue;
    }

    const source = projectAssetImageSource(asset, projectRootPath);

    if (!source) {
      continue;
    }

    for (const kind of projectDecorationKindsForAsset(asset)) {
      assetsByKind[kind].push(toProjectDecorationAsset(asset, kind, source));
    }
  }

  return assetsByKind;
}

export function projectDecorationKindsForAsset(
  asset: Asset
): Array<Exclude<PageDecorationKind, "tape">> {
  const capabilities = assetDecorationCapabilities(asset);

  if (capabilities.has("stamp")) {
    return stampDecorationKinds(asset);
  }

  if ([...capabilities].some((capability) => stickerCapabilities.has(capability))) {
    return ["sticker"];
  }

  return [];
}

function toProjectDecorationAsset(
  asset: Asset,
  kind: Exclude<PageDecorationKind, "tape">,
  source: string
): ProjectDecorationAsset {
  const size = defaultProjectDecorationSize(kind, asset);

  return {
    assetRef: {
      source: "project",
      assetId: asset.id,
    },
    defaultHeight: size.height,
    defaultWidth: size.width,
    id: `project-${kind}-${asset.id}`,
    kind,
    projectAssetId: asset.id,
    source,
    title: fieldText(asset.title) || fieldText(asset.description) || "生成装饰",
  };
}

function assetDecorationCapabilities(asset: Asset) {
  const capabilities = new Set<AssetCapability>(asset.capabilities ?? []);

  if (asset.derivation?.outputCapability) {
    capabilities.add(asset.derivation.outputCapability);
  }

  return capabilities;
}

function stampDecorationKinds(
  asset: Asset
): Array<Exclude<PageDecorationKind, "tape">> {
  const text = [
    fieldText(asset.title),
    fieldText(asset.description),
    ...(asset.tags?.value ?? []),
  ]
    .join(" ")
    .toLowerCase();
  const mentionsPostmark =
    /邮戳|纪念戳|印戳|戳印|postmark|post mark|cancell(?:ation|ed)? stamp/u.test(
      text
    );
  const mentionsPostageStamp = /邮票|postage|perforat/u.test(text);

  if (mentionsPostmark && !mentionsPostageStamp) {
    return ["postmark"];
  }

  if (mentionsPostageStamp && !mentionsPostmark) {
    return ["postage-stamp"];
  }

  return ["postage-stamp", "postmark"];
}

function defaultProjectDecorationSize(
  kind: Exclude<PageDecorationKind, "tape">,
  asset: Asset
) {
  if (kind === "postmark") {
    return { height: 128, width: 128 };
  }

  if (kind === "postage-stamp") {
    return { height: 144, width: 116 };
  }

  if (assetDecorationCapabilities(asset).has("magnet-card")) {
    return { height: 174, width: 142 };
  }

  return { height: 132, width: 132 };
}

function fieldText(field?: { value: string }) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}
