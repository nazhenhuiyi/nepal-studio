import type { Asset, AssetFileExif } from "./asset";

export const WORKSPACE_TABS = ["Assets", "Memory", "Arrangement"] as const;
export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];
export const DEFAULT_WORKSPACE_TAB: WorkspaceTab = "Assets";

export const PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT = 40;
export const LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT = 4;
export const CHAT_IMAGE_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
export const CHAT_IMAGE_ATTACHMENT_MIME_TYPES = [
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type ChatImageAttachmentMode = "reference" | "project-asset";

export type ChatImageAttachment = {
  id: string;
  type: "image";
  mode?: ChatImageAttachmentMode;
  assetId?: string;
  name: string;
  mimeType: string;
  size: number;
  path: string;
  exif?: AssetFileExif;
  url?: string;
};

export type ContextChipType =
  | "intent"
  | "scope"
  | "file"
  | "constraint"
  | "boundary"
  | "reference"
  | "selection";

export type ContextChipSummary = {
  id: string;
  type: ContextChipType;
  label: string;
  value?: string;
  sourcePath?: string;
  removable: boolean;
};

export type ConversationContext = {
  tab?: WorkspaceTab;
  pageId?: string;
  selectionPaths?: string[];
  chips?: ContextChipSummary[];
};

export type ConversationSummary = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  status: "empty" | "active" | "completed" | "archived";
  codexThreadId?: string;
  codexSessionPath?: string;
  lastUserRequest?: string;
  context?: ConversationContext;
};

export type ConversationsFile = {
  schemaVersion: 1;
  conversations: ConversationSummary[];
};

export type CurrentProjectContext = {
  projectId: string;
  projectTitle: string;
  projectPath: string;
  currentTab: WorkspaceTab;
  pageId?: string;
  selectionPaths: string[];
};

export type ChangedFileSummary = {
  path: string;
  kind: "add" | "delete" | "update";
  source: "codex_event" | "filesystem_diff" | "both";
};

export type ChatMessageRole = "user" | "assistant";

export type ChatMessageContextTag = {
  type: "environment_context";
  label: string;
  content: string;
};

export type ChatMessage = {
  id: string;
  role: ChatMessageRole;
  content: string;
  createdAt: string;
  conversationId: string;
  attachments?: ChatImageAttachment[];
  contextTags?: ChatMessageContextTag[];
  turnId?: string;
  changedFiles?: ChangedFileSummary[];
};

export type RunProgressEvent = {
  id: string;
  kind:
    | "thread"
    | "turn"
    | "reasoning"
    | "command"
    | "tool"
    | "file"
    | "message"
    | "error";
  status: "in_progress" | "completed" | "failed";
  title: string;
  detail?: string;
  createdAt: string;
  projectDataChanged?: boolean;
};

export type RunTurnPayload = {
  projectId: string;
  conversationId: string;
  userRequest: string;
  context: CurrentProjectContext;
  chips: ContextChipSummary[];
  attachments?: ChatImageAttachment[];
};

export type ConversationDetail = {
  conversation: ConversationSummary;
  messages: ChatMessage[];
};

export type RunTurnResult = {
  conversation: ConversationSummary;
  conversations: ConversationSummary[];
  messages: ChatMessage[];
  turnId: string;
  reply: string;
  changedFiles: ChangedFileSummary[];
};

export type SaveChatImageAttachmentPayload = {
  name: string;
  mimeType: string;
  size: number;
  content: ArrayBuffer;
};

export type SaveChatImageAttachmentsResult = {
  attachments: ChatImageAttachment[];
  assets: Asset[];
};

export type NepalChatApi = {
  listConversations(projectId: string): Promise<ConversationSummary[]>;
  loadConversation(
    projectId: string,
    conversationId: string
  ): Promise<ConversationDetail>;
  openConversationCodexJsonl(
    projectId: string,
    conversationId: string
  ): Promise<string>;
  saveImageAttachments(
    projectId: string,
    files: SaveChatImageAttachmentPayload[],
    mode?: ChatImageAttachmentMode
  ): Promise<SaveChatImageAttachmentsResult>;
  runTurn(
    payload: RunTurnPayload,
    onProgress?: (event: RunProgressEvent) => void
  ): Promise<RunTurnResult>;
};
