import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createExpectedGeneratedLibraryImagePath,
  generateLibraryImageWithCodex,
  readVerifiedGeneratedLibraryImage,
  type LibraryCodexJsonTurnRunner,
} from "../src/main/library/library-codex-image-generation";
import { resolveLibraryReferenceAttachmentPath } from "../src/main/library/library-reference-images";
import type { RunCodexJsonTurnInput } from "../src/main/codex/codex-runner";
import type { ChatImageAttachment } from "../src/shared/types";

const pngContent = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=",
  "base64"
);
const truncatedPngHeader = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
]);

describe("library Codex image generation boundary", () => {
  it("runs the Codex image turn with prompt, local image, thread options, and output verification", async () => {
    const libraryDirectory = await createTempLibraryDirectory();
    const attachment = {
      id: "reference-good",
      type: "image",
      name: "paper.png",
      mimeType: "image/png",
      size: 1,
      path: "assets/references/upload/paper.png",
    } satisfies ChatImageAttachment;
    const seenInputs: unknown[] = [];
    const fakeRunner: LibraryCodexJsonTurnRunner = async (input) => {
      seenInputs.push(input);

      const instruction = codexInputText(input.input);
      const generatedFilePath =
        /"generatedFilePath": "([^"]+)"/u.exec(instruction)?.[1];

      expect(generatedFilePath).toMatch(/^tmp\/imagegen\/1-纸纹边框-/u);
      expect(instruction).toContain("Decorative paper border");
      expect(instruction).toContain("source=assets/references/upload/paper.png");
      await writeLibraryFile(libraryDirectory, generatedFilePath ?? "", pngContent);

      return {
        changedFiles: [generatedFilePath ?? ""],
        sessionPath: "/tmp/codex-session.jsonl",
        threadId: "thread-image-test",
        usage: null,
        value: input.parseResponse(
          JSON.stringify({
            generatedFilePath,
            mimeType: "image/png",
          })
        ),
      };
    };

    const result = await generateLibraryImageWithCodex({
      assetCount: 2,
      assetIndex: 0,
      attachments: [attachment],
      codexJsonTurnRunner: fakeRunner,
      libraryDirectory,
      plannedAsset: {
        category: "border",
        description: "纸纹边框",
        prompt: "Decorative paper border",
        tags: ["纸纹", "边框"],
        title: "纸纹边框",
      },
      resumeThreadId: "thread-planner-test",
      userRequest: "生成纸纹边框",
    });
    const turnInput = seenInputs[0] as RunCodexJsonTurnInput<unknown>;

    expect(seenInputs).toHaveLength(1);
    expect(turnInput.collectChangedFiles).toBe(true);
    expect(turnInput.resumeThreadId).toBe("thread-planner-test");
    expect(turnInput.threadOptions).toMatchObject({
      sandboxMode: "workspace-write",
    });
    expect(turnInput.workingDirectory).toBe(libraryDirectory);
    expect(codexInputLocalImagePaths(turnInput.input)).toEqual([
      path.join(libraryDirectory, "assets", "references", "upload", "paper.png"),
    ]);
    expect(result).toMatchObject({
      changedFiles: [result.generatedFilePath],
      generatedFilePath: expect.stringMatching(/^tmp\/imagegen\//u),
      mimeType: "image/png",
      sessionPath: "/tmp/codex-session.jsonl",
      threadId: "thread-image-test",
    });
    expect(result.content.equals(pngContent)).toBe(true);
  });

  it("creates per-turn output paths under tmp/imagegen", () => {
    const first = createExpectedGeneratedLibraryImagePath(0, "温柔 星星");
    const second = createExpectedGeneratedLibraryImagePath(0, "温柔 星星");

    expect(first).toMatch(
      /^tmp\/imagegen\/1-温柔-星星-imagegen-\d{14}-[a-f0-9]{8}\.png$/u
    );
    expect(second).not.toBe(first);
  });

  it("reads the exact expected generated image and verifies its image signature", async () => {
    const libraryDirectory = await createTempLibraryDirectory();
    const expectedOutputPath = "tmp/imagegen/1-star.png";

    await writeLibraryFile(libraryDirectory, expectedOutputPath, pngContent);

    const result = await readVerifiedGeneratedLibraryImage({
      expectedOutputPath,
      generatedFilePath: expectedOutputPath,
      libraryDirectory,
      mimeType: "image/png",
    });

    expect(result.generatedFilePath).toBe(expectedOutputPath);
    expect(result.mimeType).toBe("image/png");
    expect(result.content.equals(pngContent)).toBe(true);
  });

  it("rejects a Codex result that points at a different tmp image", async () => {
    const libraryDirectory = await createTempLibraryDirectory();

    await writeLibraryFile(libraryDirectory, "tmp/imagegen/1-star.png", pngContent);
    await writeLibraryFile(libraryDirectory, "tmp/imagegen/old-star.png", pngContent);

    await expect(
      readVerifiedGeneratedLibraryImage({
        expectedOutputPath: "tmp/imagegen/1-star.png",
        generatedFilePath: "tmp/imagegen/old-star.png",
        libraryDirectory,
        mimeType: "image/png",
      })
    ).rejects.toThrow("本轮指定输出");
  });

  it("rejects a Codex result when the expected image was not written", async () => {
    const libraryDirectory = await createTempLibraryDirectory();

    await expect(
      readVerifiedGeneratedLibraryImage({
        expectedOutputPath: "tmp/imagegen/1-star.png",
        generatedFilePath: "tmp/imagegen/1-star.png",
        libraryDirectory,
        mimeType: "image/png",
      })
    ).rejects.toThrow("没有写入本轮指定素材图片");
  });

  it("rejects a generated image whose signature does not match the declared mime type", async () => {
    const libraryDirectory = await createTempLibraryDirectory();
    const expectedOutputPath = "tmp/imagegen/1-star.png";

    await writeLibraryFile(libraryDirectory, expectedOutputPath, pngContent);

    await expect(
      readVerifiedGeneratedLibraryImage({
        expectedOutputPath,
        generatedFilePath: expectedOutputPath,
        libraryDirectory,
        mimeType: "image/jpeg",
      })
    ).rejects.toThrow("mimeType 不一致");
  });

  it("rejects a truncated image header without a complete image structure", async () => {
    const libraryDirectory = await createTempLibraryDirectory();
    const expectedOutputPath = "tmp/imagegen/1-star.png";

    await writeLibraryFile(
      libraryDirectory,
      expectedOutputPath,
      truncatedPngHeader
    );

    await expect(
      readVerifiedGeneratedLibraryImage({
        expectedOutputPath,
        generatedFilePath: expectedOutputPath,
        libraryDirectory,
        mimeType: "image/png",
      })
    ).rejects.toThrow("不是可识别的 PNG");
  });

  it("resolves only supported reference image attachments inside the library", async () => {
    const libraryDirectory = await createTempLibraryDirectory();
    const goodAttachment = {
      id: "reference-good",
      type: "image",
      name: "paper.png",
      mimeType: "image/png",
      size: 1,
      path: "assets/references/upload/paper.png",
    } satisfies ChatImageAttachment;
    const badAttachment = {
      ...goodAttachment,
      mimeType: "image/gif",
      path: "assets/references/upload/paper.gif",
    };

    expect(resolveLibraryReferenceAttachmentPath(libraryDirectory, goodAttachment)).toBe(
      path.join(libraryDirectory, "assets", "references", "upload", "paper.png")
    );
    expect(() =>
      resolveLibraryReferenceAttachmentPath(libraryDirectory, badAttachment)
    ).toThrow("Library reference image path is invalid.");
  });
});

async function createTempLibraryDirectory() {
  return mkdtemp(path.join(os.tmpdir(), "nepal-library-imagegen-test-"));
}

function codexInputText(input: RunCodexJsonTurnInput<unknown>["input"]) {
  if (typeof input === "string") {
    return input;
  }

  const item = (input as Array<{ type?: string; text?: string }>).find(
    (candidate) => candidate.type === "text"
  );

  return item?.text ?? "";
}

function codexInputLocalImagePaths(
  input: RunCodexJsonTurnInput<unknown>["input"]
) {
  if (!Array.isArray(input)) {
    return [];
  }

  return (input as Array<{ type?: string; path?: string }>)
    .filter((item) => item.type === "local_image")
    .map((item) => item.path);
}

async function writeLibraryFile(
  libraryDirectory: string,
  relativePath: string,
  content: Buffer
) {
  const filePath = path.join(libraryDirectory, ...relativePath.split("/"));

  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, content);
}
