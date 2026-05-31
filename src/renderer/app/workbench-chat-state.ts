import type {
  ChatImageAttachment,
  ConversationSummary,
  RunProgressEvent,
} from "@shared/types/chat";

export function createDraftConversationId() {
  const randomPart = Math.random().toString(36).slice(2, 10);

  return `draft-${Date.now().toString(36)}-${randomPart}`;
}

export function filterVisibleConversations(
  conversations: ConversationSummary[]
) {
  return conversations.filter((conversation) => conversation.status !== "empty");
}

export function stripAttachmentPreviewUrls(
  attachments: ChatImageAttachment[]
) {
  return attachments.map(
    ({ id, type, mode, assetId, name, mimeType, size, path, exif }) => ({
      id,
      type,
      ...(mode ? { mode } : {}),
      ...(assetId ? { assetId } : {}),
      name,
      mimeType,
      size,
      path,
      ...(exif ? { exif } : {}),
    })
  );
}

export function mergeProgressEvent(
  events: RunProgressEvent[],
  nextEvent: RunProgressEvent
) {
  const existingIndex = events.findIndex((event) => event.id === nextEvent.id);

  if (existingIndex === -1) {
    return [...events, nextEvent];
  }

  return events.map((event, index) =>
    index === existingIndex ? nextEvent : event
  );
}

export function formatError(error: unknown, fallback: string) {
  if (!(error instanceof Error) || !error.message.trim()) {
    return fallback;
  }

  return error.message
    .trim()
    .replace(/^Error invoking remote method ['"][^'"]+['"]:\s*Error:\s*/u, "");
}
