import { projectAssetImageSource } from "@/lib/project-asset-source";
import {
  createDefaultStampComposition,
  defaultStampSizeForAsset,
} from "@shared/postage-stamp-composition";
import type {
  Asset,
  AssetCapability,
  AssetRef,
  PageDecorationKind,
  StampComposition,
} from "@shared/types";

export type ProjectDecorationAsset = {
  assetRef: Extract<AssetRef, { source: "project" }>;
  defaultHeight: number;
  defaultWidth: number;
  id: string;
  kind: Exclude<PageDecorationKind, "tape">;
  projectAssetId: string;
  source: string;
  stampComposition?: StampComposition;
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
  if (!isImageAsset(asset)) {
    return [];
  }

  const capabilities = assetDecorationCapabilities(asset);

  if (capabilities.has("stamp")) {
    return includePostageStamp(stampDecorationKinds(asset));
  }

  const kinds: Array<Exclude<PageDecorationKind, "tape">> = [];

  if (
    asset.origin === "ai" &&
    [...capabilities].some((capability) => stickerCapabilities.has(capability))
  ) {
    kinds.push("sticker");
  }

  kinds.push("postage-stamp");

  return kinds;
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
    ...(kind === "postage-stamp"
      ? { stampComposition: createDefaultStampComposition(asset) }
      : {}),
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

function isImageAsset(asset: Asset) {
  return asset.file?.mimeType.startsWith("image/") === true;
}

function includePostageStamp(
  kinds: Array<Exclude<PageDecorationKind, "tape">>
) {
  if (kinds.includes("postage-stamp")) {
    return kinds;
  }

  return [...kinds, "postage-stamp"] satisfies Array<
    Exclude<PageDecorationKind, "tape">
  >;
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
    return defaultStampSizeForAsset(asset);
  }

  if (assetDecorationCapabilities(asset).has("magnet-card")) {
    return { height: 174, width: 142 };
  }

  return { height: 132, width: 132 };
}

function fieldText(field?: { value: string }) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}
