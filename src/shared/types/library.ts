import type { Asset } from "./asset";

export type LibraryAssetCategory =
  | "sticker"
  | "background"
  | "texture"
  | "border"
  | "mechanism"
  | "other";

export type GeneratedLibraryAsset = {
  id: string;
  title: string;
  description?: string;
  prompt: string;
  tags: string[];
  category: LibraryAssetCategory;
  path: string;
  mimeType: string;
  sizeBytes?: number;
  url?: string;
  sourceConversationId?: string;
  sourceMessageId?: string;
  linkedProjectIds?: string[];
  createdAt: string;
  updatedAt: string;
};

export type LibraryFile = {
  schemaVersion: 1;
  assets: GeneratedLibraryAsset[];
  updatedAt: string;
};

export type AddLibraryAssetToProjectResult = {
  asset: Asset;
  libraryAsset: GeneratedLibraryAsset;
};

export type NepalLibraryApi = {
  listAssets(): Promise<GeneratedLibraryAsset[]>;
  addAssetToProject(
    projectId: string,
    assetId: string
  ): Promise<AddLibraryAssetToProjectResult>;
};
