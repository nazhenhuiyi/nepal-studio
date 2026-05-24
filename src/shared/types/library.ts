import type {
  ChatImageAttachment,
  ChatMessage,
  ConversationSummary,
  RunProgressEvent,
  SaveChatImageAttachmentPayload,
  SaveChatImageAttachmentsResult,
} from "./chat";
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

export type LibraryConversationDetail = {
  conversation: ConversationSummary;
  messages: ChatMessage[];
};

export type LibraryRunTurnPayload = {
  conversationId: string;
  userRequest: string;
  attachments?: ChatImageAttachment[];
};

export type LibraryRunTurnResult = {
  conversation: ConversationSummary;
  conversations: ConversationSummary[];
  messages: ChatMessage[];
  turnId: string;
  reply: string;
  assets: GeneratedLibraryAsset[];
  createdAssets: GeneratedLibraryAsset[];
};

export type AddLibraryAssetToProjectResult = {
  asset: Asset;
  libraryAsset: GeneratedLibraryAsset;
};

export type NepalLibraryApi = {
  saveImageAttachments(
    files: SaveChatImageAttachmentPayload[]
  ): Promise<SaveChatImageAttachmentsResult>;
  listAssets(): Promise<GeneratedLibraryAsset[]>;
  listConversations(): Promise<ConversationSummary[]>;
  loadConversation(conversationId: string): Promise<LibraryConversationDetail>;
  runTurn(
    payload: LibraryRunTurnPayload,
    onProgress?: (event: RunProgressEvent) => void
  ): Promise<LibraryRunTurnResult>;
  addAssetToProject(
    projectId: string,
    assetId: string
  ): Promise<AddLibraryAssetToProjectResult>;
};
