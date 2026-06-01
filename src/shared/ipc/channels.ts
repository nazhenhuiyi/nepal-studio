export const projectIpcChannels = {
  loadLastProject: "project:load-last",
  createProject: "project:create",
  openProject: "project:open",
  rememberWorkspaceState: "project:workspace-state:remember",
  readProject: "project:read",
  readProjectNotes: "project:notes:read",
  writeProject: "project:write",
  deleteProjectAsset: "project:asset:delete",
  publishProject: "project:publish",
} as const;

export const chatIpcChannels = {
  listConversations: "chat:list-conversations",
  loadConversation: "chat:load-conversation",
  openConversationCodexJsonl: "chat:open-conversation-codex-jsonl",
  saveImageAttachments: "chat:save-image-attachments",
  runTurn: "chat:run-turn",
  runTurnProgress: "chat:run-turn-progress",
} as const;

export const libraryIpcChannels = {
  listAssets: "library:assets:list",
  addAssetToProject: "library:asset:add-to-project",
} as const;
