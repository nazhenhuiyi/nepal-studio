import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  normalizeChatImageAttachments,
  resolveChatAttachmentPath,
  saveChatImageAttachmentsToProject,
} from "../src/main/chat/chat-attachment-store";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import { PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT } from "../src/shared/types";

describe("chat attachment store", () => {
  it("saves supported images under project chat inputs", async () => {
    const { projectDirectory } = await createProjectFixture();
    const result = await saveChatImageAttachmentsToProject(projectDirectory, [
      {
        name: "../毕业 照片.png",
        mimeType: "image/png",
        size: 4,
        content: new Uint8Array([1, 2, 3, 4]).buffer,
      },
    ]);
    const [attachment] = result.attachments;

    expect(attachment).toMatchObject({
      type: "image",
      name: "image.png",
      mimeType: "image/png",
      size: 4,
    });
    expect(attachment?.path).toMatch(
      /^assets\/chat-inputs\/upload-\d{14}-[a-zA-Z0-9_-]{8}\//
    );
    await expect(
      readFile(resolveChatAttachmentPath(projectDirectory, attachment!), "base64")
    ).resolves.toBe(Buffer.from([1, 2, 3, 4]).toString("base64"));
  });

  it("normalizes saved attachment metadata for run payloads", () => {
    expect(
      normalizeChatImageAttachments([
        {
          id: "image-1",
          type: "image",
          name: "test.png",
          mimeType: "image/png",
          size: 12.7,
          path: "assets/chat-inputs/upload/test.png",
          url: "data:image/png;base64,abc",
        },
      ])
    ).toEqual([
      {
        id: "image-1",
        type: "image",
        name: "test.png",
        mimeType: "image/png",
        size: 13,
        path: "assets/chat-inputs/upload/test.png",
        url: "data:image/png;base64,abc",
      },
    ]);
  });

  it("allows project chat batches up to the project attachment limit", async () => {
    const { projectDirectory } = await createProjectFixture();
    const files = Array.from({ length: PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT }, (_, index) => ({
      name: `photo-${index + 1}.png`,
      mimeType: "image/png",
      size: 4,
      content: new Uint8Array([index, 2, 3, 4]).buffer,
    }));

    await expect(
      saveChatImageAttachmentsToProject(projectDirectory, files)
    ).resolves.toMatchObject({
      attachments: expect.arrayContaining([
        expect.objectContaining({ name: "photo-1.png" }),
      ]),
    });
    expect(normalizeChatImageAttachments(files.map((file, index) => ({
      id: `image-${index + 1}`,
      type: "image",
      name: file.name,
      mimeType: file.mimeType,
      size: file.size,
      path: `assets/chat-inputs/upload/photo-${index + 1}.png`,
    })))).toHaveLength(PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT);
    expect(() =>
      normalizeChatImageAttachments([
        ...files.map((file, index) => ({
          id: `image-${index + 1}`,
          type: "image",
          name: file.name,
          mimeType: file.mimeType,
          size: file.size,
          path: `assets/chat-inputs/upload/photo-${index + 1}.png`,
        })),
        {
          id: "image-over-limit",
          type: "image",
          name: "over-limit.png",
          mimeType: "image/png",
          size: 4,
          path: "assets/chat-inputs/upload/over-limit.png",
        },
      ])
    ).toThrow(`每轮最多上传 ${PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  });

  it("rejects invalid attachment metadata, unsupported writes, and unsafe runtime paths", async () => {
    const { projectDirectory } = await createProjectFixture();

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
    await expect(
      saveChatImageAttachmentsToProject(projectDirectory, [
        {
          name: "note.txt",
          mimeType: "text/plain",
          size: 4,
          content: new Uint8Array([1, 2, 3, 4]).buffer,
        },
      ])
    ).rejects.toThrow("Only png, jpg, webp, and gif images can be attached");
    expect(() =>
      resolveChatAttachmentPath(projectDirectory, {
        id: "bad",
        type: "image",
        name: "bad.png",
        mimeType: "image/png",
        size: 1,
        path: "assets/original/bad.png",
      })
    ).toThrow("Chat image attachment path is invalid");
  });
});

async function createProjectFixture() {
  const dataDirectory = await mkdtemp(
    path.join(os.tmpdir(), "nepal-chat-attachment-")
  );
  const projectId = "chat-attachment-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Chat Attachment Test", projectId);

  return { projectDirectory };
}
