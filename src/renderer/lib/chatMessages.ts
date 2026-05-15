import type { ChatMessage } from "@shared/types/chat";

export function ensureSentMessage(
  messages: ChatMessage[],
  sentMessage: ChatMessage
) {
  const hasSentMessage = messages.some(
    (message) =>
      message.role === "user" &&
      message.conversationId === sentMessage.conversationId &&
      message.content.trim() === sentMessage.content.trim()
  );

  return hasSentMessage ? messages : [sentMessage, ...messages];
}
