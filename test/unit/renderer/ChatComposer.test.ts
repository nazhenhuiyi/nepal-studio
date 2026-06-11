import { describe, expect, it } from "vitest";
import { shouldSendChatComposerKey } from "@/components/chat/chat-composer-keys";

describe("shouldSendChatComposerKey", () => {
  it("sends on Enter when the composer can send", () => {
    expect(
      shouldSendChatComposerKey({
        canSend: true,
        key: "Enter",
      })
    ).toBe(true);
  });

  it("keeps Shift+Enter for new lines", () => {
    expect(
      shouldSendChatComposerKey({
        canSend: true,
        key: "Enter",
        shiftKey: true,
      })
    ).toBe(false);
  });

  it("keeps command and control Enter as send shortcuts", () => {
    expect(
      shouldSendChatComposerKey({
        canSend: true,
        key: "Enter",
        metaKey: true,
        shiftKey: true,
      })
    ).toBe(true);
    expect(
      shouldSendChatComposerKey({
        canSend: true,
        ctrlKey: true,
        key: "Enter",
      })
    ).toBe(true);
  });

  it("does not send while an IME composition is active", () => {
    expect(
      shouldSendChatComposerKey({
        canSend: true,
        isComposing: true,
        key: "Enter",
      })
    ).toBe(false);
  });

  it("does not send the IME process key", () => {
    expect(
      shouldSendChatComposerKey({
        canSend: true,
        key: "Enter",
        keyCode: 229,
      })
    ).toBe(false);
  });

  it("does not send when the composer cannot send", () => {
    expect(
      shouldSendChatComposerKey({
        canSend: false,
        key: "Enter",
      })
    ).toBe(false);
  });
});
