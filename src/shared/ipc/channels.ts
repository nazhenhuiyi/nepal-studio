export const projectIpcChannels = {
  loadLastProject: "project:load-last",
  createProject: "project:create",
  openProject: "project:open",
  rememberWorkspaceState: "project:workspace-state:remember",
  readProject: "project:read",
  writeProject: "project:write",
  importAssets: "project:assets:import",
  readNote: "project:note:read",
  writeNote: "project:note:write",
} as const;

export const chatIpcChannels = {
  bootstrapWorkspace: "chat:bootstrap-workspace",
  listConversations: "chat:list-conversations",
  startConversation: "chat:start-conversation",
  loadConversation: "chat:load-conversation",
  openConversationCodexJsonl: "chat:open-conversation-codex-jsonl",
  saveImageAttachments: "chat:save-image-attachments",
  runTurn: "chat:run-turn",
  runTurnProgress: "chat:run-turn-progress",
  restoreRun: "chat:restore-run",
} as const;

export const libraryIpcChannels = {
  saveImageAttachments: "library:image-attachments:save",
  listAssets: "library:assets:list",
  listConversations: "library:conversations:list",
  loadConversation: "library:conversation:load",
  runTurn: "library:turn:run",
  runTurnProgress: "library:turn:progress",
  addAssetToProject: "library:asset:add-to-project",
} as const;
