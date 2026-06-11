import { describe, expect, it } from "vitest";
import {
  normalizeChatImageAttachments,
  resolveChatAttachmentPath,
} from "@main/chat/chat-attachment-store";
import { PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT } from "@shared/types";

describe("chat attachment metadata", () => {
  it("normalizes saved image attachment metadata for run payloads", () => {
    expect(
      normalizeChatImageAttachments([
        {
          id: "image-1",
          type: "image",
          name: "test.png",
          mimeType: "image/png",
          size: 12.7,
          path: "assets/references/chat/upload/test.png",
          url: "data:image/png;base64,abc",
        },
      ])
    ).toEqual([
      {
        id: "image-1",
        type: "image",
        mode: "reference",
        name: "test.png",
        mimeType: "image/png",
        size: 13,
        path: "assets/references/chat/upload/test.png",
        url: "data:image/png;base64,abc",
      },
    ]);
  });

  it("enforces the per-turn project image attachment limit", () => {
    expect(normalizeChatImageAttachments(projectAssetAttachments())).toHaveLength(
      PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT
    );
    expect(() =>
      normalizeChatImageAttachments([
        ...projectAssetAttachments(),
        projectAssetAttachment(PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT + 1),
      ])
    ).toThrow(`每轮最多上传 ${PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  });

  it("rejects unsafe or legacy image attachment metadata", () => {
    expect(() =>
      normalizeChatImageAttachments([
        {
          type: "image",
          mimeType: "image/png",
          size: 1,
          path: "../outside.png",
        },
      ])
    ).toThrow("Chat image attachment is invalid");
    expect(() =>
      normalizeChatImageAttachments([
        {
          id: "legacy",
          type: "image",
          name: "legacy.png",
          mimeType: "image/png",
          size: 1,
          path: "assets/chat-inputs/upload/legacy.png",
        },
      ])
    ).toThrow("Chat image attachment is invalid");
    expect(() =>
      resolveChatAttachmentPath("/tmp/nepal-project", {
        id: "bad",
        type: "image",
        name: "bad.png",
        mimeType: "image/png",
        size: 1,
        path: "assets/generated/bad.png",
      })
    ).toThrow("Chat image attachment path is invalid");
  });
});

function projectAssetAttachments() {
  return Array.from({ length: PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT }, (_, index) =>
    projectAssetAttachment(index + 1)
  );
}

function projectAssetAttachment(index: number) {
  return {
    id: `image-${index}`,
    type: "image",
    mode: "project-asset",
    assetId: `asset_upload_20260524000000_abc_${index}`,
    name: `photo-${index}.png`,
    mimeType: "image/png",
    size: 4,
    path: `assets/original/upload/photo-${index}.png`,
  };
}
