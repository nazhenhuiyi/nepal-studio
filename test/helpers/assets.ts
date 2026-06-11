import type { SaveChatImageAttachmentPayload } from "@shared/types/chat";

export const tinyTransparentPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAYAAABWKLW/AAAAGklEQVR4nGNgYGBg+M/A0MAAA/8ZGP4zoAMAWF4DfifO8ZMAAAAASUVORK5CYII=",
  "base64"
);

export const tinyOpaquePng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAMAAAADCAYAAABWKLW/AAAAFUlEQVR4nGP89e3dfwYoYGJAAigcAI2bA+PGOLtyAAAAAElFTkSuQmCC",
  "base64"
);

export function bufferToArrayBuffer(content: Buffer): ArrayBuffer {
  return content.buffer.slice(
    content.byteOffset,
    content.byteOffset + content.byteLength
  ) as ArrayBuffer;
}

export function createImageAttachmentPayload({
  content = tinyOpaquePng,
  mimeType = "image/png",
  name = "image.png",
}: {
  content?: Buffer;
  mimeType?: string;
  name?: string;
} = {}): SaveChatImageAttachmentPayload {
  return {
    content: bufferToArrayBuffer(content),
    mimeType,
    name,
    size: content.byteLength,
  };
}
