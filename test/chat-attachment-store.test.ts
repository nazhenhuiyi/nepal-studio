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
  it("saves supported images as chat references by default", async () => {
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
      mode: "reference",
      name: "image.png",
      mimeType: "image/png",
      size: 4,
    });
    expect(attachment?.assetId).toBeUndefined();
    expect(attachment?.path).toMatch(
      /^assets\/references\/chat\/upload-\d{14}-[a-zA-Z0-9_-]{8}\//
    );
    expect(result.assets).toEqual([]);
    await expect(
      readFile(resolveChatAttachmentPath(projectDirectory, attachment!), "base64")
    ).resolves.toBe(Buffer.from([1, 2, 3, 4]).toString("base64"));
  });

  it("saves explicit project asset images under original assets", async () => {
    const { projectDirectory } = await createProjectFixture();
    const result = await saveChatImageAttachmentsToProject(
      projectDirectory,
      [
        {
          name: "../毕业 照片.png",
          mimeType: "image/png",
          size: 4,
          content: new Uint8Array([1, 2, 3, 4]).buffer,
        },
      ],
      "project-asset"
    );
    const [attachment] = result.attachments;

    expect(attachment).toMatchObject({
      type: "image",
      assetId: result.assets[0]?.id,
      mode: "project-asset",
      name: "image.png",
      mimeType: "image/png",
      size: 4,
    });
    expect(attachment?.path).toMatch(
      /^assets\/original\/upload-\d{14}-[a-zA-Z0-9_-]{8}\//
    );
    expect(result.assets[0]).toMatchObject({
      id: expect.stringMatching(/^asset_upload_\d{14}_[a-zA-Z0-9_]+_1$/),
      type: "photo",
      origin: "user",
      title: {
        value: "毕业 照片",
        origin: "ai",
        confirmedByUser: false,
      },
      file: {
        path: attachment?.path,
        mimeType: "image/png",
        sizeBytes: 4,
      },
    });
    await expect(
      readFile(resolveChatAttachmentPath(projectDirectory, attachment!), "base64")
    ).resolves.toBe(Buffer.from([1, 2, 3, 4]).toString("base64"));
  });

  it("extracts unconfirmed EXIF hints from supported image containers", async () => {
    const { projectDirectory } = await createProjectFixture();
    const fixtures = [
      {
        content: createJpegWithExif(),
        mimeType: "image/jpeg",
        name: "trip-photo.jpg",
      },
      {
        content: createPngWithExif(),
        mimeType: "image/png",
        name: "trip-photo.png",
      },
      {
        content: createWebPWithExif(),
        mimeType: "image/webp",
        name: "trip-photo.webp",
      },
    ];
    const result = await saveChatImageAttachmentsToProject(
      projectDirectory,
      fixtures.map((fixture) => ({
        name: fixture.name,
        mimeType: fixture.mimeType,
        size: fixture.content.byteLength,
        content: bufferToArrayBuffer(fixture.content),
      })),
      "project-asset"
    );

    for (const [index, asset] of result.assets.entries()) {
      const exif = asset.file?.exif;

      expect(asset.file).toMatchObject({
        width: 640,
        height: 480,
        exif: {
          capturedAt: "2025-04-03T15:42:10+09:00",
          cameraMake: "Apple",
          cameraModel: "iPhone",
          orientation: 1,
          gps: {
            latitude: expect.closeTo(35.01424, 5),
            longitude: expect.closeTo(135.74827, 5),
            altitudeMeters: 12.5,
          },
        },
      });
      expect(result.attachments[index]?.exif).toEqual(exif);
    }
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

  it("allows project chat batches up to the project attachment limit", async () => {
    const { projectDirectory } = await createProjectFixture();
    const files = Array.from({ length: PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT }, (_, index) => ({
      name: `photo-${index + 1}.png`,
      mimeType: "image/png",
      size: 4,
      content: new Uint8Array([index, 2, 3, 4]).buffer,
    }));

    await expect(
      saveChatImageAttachmentsToProject(projectDirectory, files, "project-asset")
    ).resolves.toMatchObject({
      attachments: expect.arrayContaining([
        expect.objectContaining({
          assetId: expect.stringMatching(/^asset_upload_/),
          name: "photo-1.png",
          path: expect.stringMatching(/^assets\/original\//),
        }),
      ]),
      assets: expect.arrayContaining([
        expect.objectContaining({
          file: expect.objectContaining({
            path: expect.stringMatching(/^assets\/original\//),
          }),
        }),
      ]),
    });
    expect(normalizeChatImageAttachments(files.map((file, index) => ({
      id: `image-${index + 1}`,
      type: "image",
      mode: "project-asset",
      assetId: `asset_upload_20260524000000_abc_${index + 1}`,
      name: file.name,
      mimeType: file.mimeType,
      size: file.size,
      path: `assets/original/upload/photo-${index + 1}.png`,
    })))).toHaveLength(PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT);
    expect(() =>
      normalizeChatImageAttachments([
        ...files.map((file, index) => ({
          id: `image-${index + 1}`,
          type: "image",
          mode: "project-asset",
          assetId: `asset_upload_20260524000000_abc_${index + 1}`,
          name: file.name,
          mimeType: file.mimeType,
          size: file.size,
          path: `assets/original/upload/photo-${index + 1}.png`,
        })),
        {
          id: "image-over-limit",
          type: "image",
          mode: "project-asset",
          assetId: "asset_upload_20260524000000_abc_over",
          name: "over-limit.png",
          mimeType: "image/png",
          size: 4,
          path: "assets/original/upload/over-limit.png",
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
        path: "assets/generated/bad.png",
      })
    ).toThrow("Chat image attachment path is invalid");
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

function createJpegWithExif() {
  const exifPayload = Buffer.concat([
    Buffer.from("Exif\0\0", "binary"),
    createLittleEndianExifTiff(),
  ]);
  const app1 = Buffer.alloc(4 + exifPayload.length);
  const sof0 = Buffer.from([
    0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xe0, 0x02, 0x80, 0x03, 0x01, 0x11,
    0x00, 0x02, 0x11, 0x00, 0x03, 0x11, 0x00,
  ]);

  app1[0] = 0xff;
  app1[1] = 0xe1;
  app1.writeUInt16BE(exifPayload.length + 2, 2);
  exifPayload.copy(app1, 4);

  return Buffer.concat([Buffer.from([0xff, 0xd8]), app1, sof0, Buffer.from([0xff, 0xd9])]);
}

function createPngWithExif() {
  const signature = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const ihdr = Buffer.alloc(13);

  ihdr.writeUInt32BE(640, 0);
  ihdr.writeUInt32BE(480, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;

  return Buffer.concat([
    signature,
    createPngChunk("IHDR", ihdr),
    createPngChunk("eXIf", createLittleEndianExifTiff()),
    createPngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function createPngChunk(type: string, data: Buffer) {
  const chunk = Buffer.alloc(12 + data.byteLength);

  chunk.writeUInt32BE(data.byteLength, 0);
  chunk.write(type, 4, "ascii");
  data.copy(chunk, 8);

  return chunk;
}

function createWebPWithExif() {
  const vp8x = Buffer.alloc(10);

  vp8x[0] = 0x08;
  writeUInt24LE(vp8x, 4, 639);
  writeUInt24LE(vp8x, 7, 479);

  const body = Buffer.concat([
    createWebPChunk("VP8X", vp8x),
    createWebPChunk("EXIF", createLittleEndianExifTiff()),
  ]);
  const header = Buffer.alloc(12);

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(body.byteLength + 4, 4);
  header.write("WEBP", 8, "ascii");

  return Buffer.concat([header, body]);
}

function createWebPChunk(type: string, data: Buffer) {
  const padding = data.byteLength % 2;
  const chunk = Buffer.alloc(8 + data.byteLength + padding);

  chunk.write(type, 0, "ascii");
  chunk.writeUInt32LE(data.byteLength, 4);
  data.copy(chunk, 8);

  return chunk;
}

function writeUInt24LE(content: Buffer, offset: number, value: number) {
  content[offset] = value & 0xff;
  content[offset + 1] = (value >> 8) & 0xff;
  content[offset + 2] = (value >> 16) & 0xff;
}

function bufferToArrayBuffer(content: Buffer) {
  return content.buffer.slice(
    content.byteOffset,
    content.byteOffset + content.byteLength
  );
}

function createLittleEndianExifTiff() {
  const tiff = Buffer.alloc(512);
  const dataOffset = { value: 360 };

  tiff.write("II", 0, "ascii");
  tiff.writeUInt16LE(42, 2);
  tiff.writeUInt32LE(8, 4);

  writeIfd(tiff, dataOffset, 8, [
    asciiEntry(0x010f, "Apple"),
    asciiEntry(0x0110, "iPhone"),
    shortEntry(0x0112, 1),
    longEntry(0x8769, 180),
    longEntry(0x8825, 260),
  ]);
  writeIfd(tiff, dataOffset, 180, [
    asciiEntry(0x9003, "2025:04:03 15:42:10"),
    asciiEntry(0x9011, "+09:00"),
  ]);
  writeIfd(tiff, dataOffset, 260, [
    asciiEntry(0x0001, "N"),
    rationalEntry(0x0002, [[35, 1], [0, 1], [51264, 1000]]),
    asciiEntry(0x0003, "E"),
    rationalEntry(0x0004, [[135, 1], [44, 1], [53772, 1000]]),
    byteEntry(0x0005, 0),
    rationalEntry(0x0006, [[25, 2]]),
  ]);

  return tiff.subarray(0, dataOffset.value);
}

type TestExifEntry =
  | { tag: number; type: 1 | 3 | 4; count: 1; value: number }
  | { tag: number; type: 2; count: number; value: Buffer }
  | { tag: number; type: 5; count: number; value: [number, number][] };

function writeIfd(
  tiff: Buffer,
  dataOffset: { value: number },
  offset: number,
  entries: TestExifEntry[]
) {
  tiff.writeUInt16LE(entries.length, offset);

  entries.forEach((entry, index) =>
    writeExifEntry(tiff, dataOffset, offset + 2 + index * 12, entry)
  );
  tiff.writeUInt32LE(0, offset + 2 + entries.length * 12);
}

function writeExifEntry(
  tiff: Buffer,
  dataOffset: { value: number },
  offset: number,
  entry: TestExifEntry
) {
  tiff.writeUInt16LE(entry.tag, offset);
  tiff.writeUInt16LE(entry.type, offset + 2);
  tiff.writeUInt32LE(entry.count, offset + 4);

  if (entry.type === 1) {
    tiff[offset + 8] = entry.value;
    return;
  }

  if (entry.type === 3) {
    tiff.writeUInt16LE(entry.value, offset + 8);
    return;
  }

  if (entry.type === 4) {
    tiff.writeUInt32LE(entry.value, offset + 8);
    return;
  }

  if (entry.type === 2 && entry.value.byteLength <= 4) {
    entry.value.copy(tiff, offset + 8);
    return;
  }

  const valueOffset = dataOffset.value;

  tiff.writeUInt32LE(valueOffset, offset + 8);

  if (entry.type === 2) {
    entry.value.copy(tiff, valueOffset);
    dataOffset.value += entry.value.byteLength;
    return;
  }

  const rationals = entry.value as [number, number][];

  rationals.forEach(([numerator, denominator], index) => {
    const rationalOffset = valueOffset + index * 8;

    tiff.writeUInt32LE(numerator, rationalOffset);
    tiff.writeUInt32LE(denominator, rationalOffset + 4);
  });
  dataOffset.value += rationals.length * 8;
}

function asciiEntry(tag: number, value: string): TestExifEntry {
  const bytes = Buffer.from(`${value}\0`, "ascii");

  return { tag, type: 2, count: bytes.byteLength, value: bytes };
}

function byteEntry(tag: number, value: number): TestExifEntry {
  return { tag, type: 1, count: 1, value };
}

function shortEntry(tag: number, value: number): TestExifEntry {
  return { tag, type: 3, count: 1, value };
}

function longEntry(tag: number, value: number): TestExifEntry {
  return { tag, type: 4, count: 1, value };
}

function rationalEntry(tag: number, value: [number, number][]): TestExifEntry {
  return { tag, type: 5, count: value.length, value };
}
