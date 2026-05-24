type ChatComposerKeyEvent = {
  altKey?: boolean;
  canSend: boolean;
  ctrlKey?: boolean;
  isComposing?: boolean;
  key: string;
  keyCode?: number;
  metaKey?: boolean;
  shiftKey?: boolean;
};

export function shouldSendChatComposerKey(event: ChatComposerKeyEvent) {
  if (
    event.key !== "Enter" ||
    event.isComposing ||
    event.keyCode === 229 ||
    !event.canSend
  ) {
    return false;
  }

  if (event.metaKey || event.ctrlKey) {
    return true;
  }

  return !event.shiftKey && !event.altKey;
}
