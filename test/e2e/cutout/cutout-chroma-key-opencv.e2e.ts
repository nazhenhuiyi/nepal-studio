import { access, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";
import { deflateSync } from "node:zlib";
import { beforeAll, describe, expect, it } from "vitest";
import { assertPngHasUsableTransparency } from "../../../src/main/project/png-alpha";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testDirectory, "../../..");
const cutoutArtifactsDirectory =
  process.env.NEPAL_CUTOUT_E2E_OUTPUT_DIR?.trim() ||
  path.join(repoRoot, "test-output/cutout-e2e");
const scriptPath = path.join(
  repoRoot,
  "skills/nepal-memory-asset-variants/scripts/cutout-chroma-key-opencv.py"
);
const probe = resolveCutoutPython();
const realCutoutFixtures = [
  {
    expectedCount: 1,
    input: "assets/mechanisms/polaroid/source/camera-chroma.png",
    prefix: "camera",
  },
  {
    expectedCount: 1,
    input: "assets/mechanisms/pocket/source/memory-card-chroma.png",
    prefix: "memory-card",
  },
  {
    expectedCount: 3,
    input: "assets/mechanisms/accordion/source/tape-pieces-chroma.png",
    prefix: "tape",
  },
] as const;

describe("cutout chroma-key OpenCV helper e2e", () => {
  if (!probe.python) {
    it(probe.reason, () => {
      throw new Error(probe.reason);
    });
    return;
  }

  beforeAll(async () => {
    await rm(cutoutArtifactsDirectory, { force: true, recursive: true });
    await mkdir(cutoutArtifactsDirectory, { recursive: true });
  });

  it(
    "splits a chroma-key sheet into alpha PNGs with clean edge metrics",
    async () => {
      const fixture = await createArtifactDirectory("synthetic-sheet");
      const inputPath = path.join(fixture, "source-sheet.png");
      const outputDirectory = path.join(fixture, "outputs");

      await writeFile(inputPath, createChromaKeySheetPng());

      const result = await runCutout([
        "--input",
        inputPath,
        "--out-dir",
        outputDirectory,
        "--prefix",
        "fixture",
        "--expected-count",
        "2",
        "--force",
      ]);

      expect(result.code).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.stdout).toContain("Detected units: 2");
      expect(result.stdout).toContain("Key color: #00ff00");

      const files = (await readdir(outputDirectory)).sort();

      expect(files).toEqual(["fixture-01.png", "fixture-02.png"]);

      for (const file of files) {
        const outputPath = path.join(outputDirectory, file);

        await expect(access(outputPath)).resolves.toBeUndefined();
        await expect(
          assertPngHasUsableTransparency(outputPath, file)
        ).resolves.toBeUndefined();
      }

      const outputLines = result.stdout
        .split(/\r?\n/u)
        .filter((line) => line.includes("fixture-"));

      expect(outputLines).toHaveLength(2);
      for (const line of outputLines) {
        expect(line).toContain("near_key_nontransparent=0");
        expect(line).toContain("transparent_rgb_residue=0");
        expect(line).toContain("edge_key_tint=0");
        expect(line).toContain("touched_edge=false");
      }
    },
    120_000
  );

  it(
    "processes representative project chroma-key source assets",
    async () => {
      for (const fixture of realCutoutFixtures) {
        const artifactDirectory = await createArtifactDirectory(
          `project-${fixture.prefix}`
        );
        const outputDirectory = path.join(artifactDirectory, "outputs");
        const result = await runCutout([
          "--input",
          path.join(repoRoot, fixture.input),
          "--out-dir",
          outputDirectory,
          "--prefix",
          fixture.prefix,
          "--expected-count",
          String(fixture.expectedCount),
          "--force",
        ]);

        expect(result.code).toBe(0);
        expect(result.stderr).toBe("");
        expect(result.stdout).toContain(
          `Detected units: ${fixture.expectedCount}`
        );

        const files = (await readdir(outputDirectory)).sort();

        expect(files).toEqual(
          Array.from({ length: fixture.expectedCount }, (_value, index) => {
            return `${fixture.prefix}-${String(index + 1).padStart(2, "0")}.png`;
          })
        );

        await expectCleanCutoutOutputs(outputDirectory, files, result.stdout);
      }
    },
    180_000
  );

  it("rejects foreground units touching the source image edge", async () => {
    const fixture = await createArtifactDirectory("touching-edge");
    const inputPath = path.join(fixture, "touching-edge.png");
    const outputDirectory = path.join(fixture, "outputs");

    await writeFile(inputPath, createChromaKeySheetPng({ touchingEdge: true }));

    const result = await runCutout([
      "--input",
      inputPath,
      "--out-dir",
      outputDirectory,
      "--prefix",
      "fixture",
      "--expected-count",
      "1",
      "--force",
    ]);

    expect(result.code).toBe(1);
    expect(result.stderr).toContain(
      "Detected a foreground unit touching the image edge"
    );
    await expect(readdir(outputDirectory)).rejects.toThrow();
  });
});

async function expectCleanCutoutOutputs(
  outputDirectory: string,
  files: string[],
  stdout: string
) {
  for (const file of files) {
    const outputPath = path.join(outputDirectory, file);

    await expect(access(outputPath)).resolves.toBeUndefined();
    await expect(
      assertPngHasUsableTransparency(outputPath, file)
    ).resolves.toBeUndefined();
  }

  const outputLines = stdout
    .split(/\r?\n/u)
    .filter((line) => files.some((file) => line.includes(file)));

  expect(outputLines).toHaveLength(files.length);
  for (const line of outputLines) {
    expect(line).toContain("near_key_nontransparent=0");
    expect(line).toContain("transparent_rgb_residue=0");
    expect(line).toContain("edge_key_tint=0");
    expect(line).toContain("touched_edge=false");
  }
}

function resolveCutoutPython() {
  const explicitPython = process.env.NEPAL_CUTOUT_PYTHON?.trim();

  if (explicitPython) {
    return canImportCutoutDependencies(explicitPython)
      ? { python: explicitPython, reason: "" }
      : {
          python: null,
          reason:
            "NEPAL_CUTOUT_PYTHON is set, but that Python cannot import cv2, numpy, and pymatting.",
        };
  }

  for (const candidate of [
    path.join(repoRoot, ".venv-cutout/bin/python"),
    "python3.11",
    "python3",
    "python",
  ]) {
    if (canImportCutoutDependencies(candidate)) {
      return { python: candidate, reason: "" };
    }
  }

  return {
    python: null,
    reason:
      "requires a Python environment with cv2, numpy, and pymatting; run `pnpm setup:cutout` or set NEPAL_CUTOUT_PYTHON to that interpreter",
  };
}

function canImportCutoutDependencies(command: string) {
  const result = spawnSync(command, ["-c", "import cv2, numpy, pymatting"], {
    encoding: "utf8",
    timeout: 15_000,
  });

  return !result.error && result.status === 0;
}

async function createArtifactDirectory(name: string) {
  const directory = path.join(cutoutArtifactsDirectory, name);

  await rm(directory, { force: true, recursive: true });
  await mkdir(directory, { recursive: true });

  return directory;
}

async function runCutout(args: string[]) {
  return new Promise<{ code: number | null; stderr: string; stdout: string }>(
    (resolve, reject) => {
      const child = spawn(probe.python!, [scriptPath, ...args], {
        cwd: repoRoot,
        env: {
          ...process.env,
          PYTHONUNBUFFERED: "1",
        },
      });
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("cutout helper timed out after 120s"));
      }, 120_000);
      let stdout = "";
      let stderr = "";

      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        stdout += chunk;
      });
      child.stderr.on("data", (chunk: string) => {
        stderr += chunk;
      });
      child.on("error", (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        resolve({ code, stderr, stdout });
      });
    }
  );
}

function createChromaKeySheetPng(options: { touchingEdge?: boolean } = {}) {
  const width = 192;
  const height = 128;
  const pixels = new Uint8Array(width * height * 4);

  fillRect(pixels, width, 0, 0, width, height, [0, 255, 0, 255]);

  if (options.touchingEdge) {
    fillRect(pixels, width, 0, 34, 52, 56, [232, 78, 74, 255]);
  } else {
    fillRect(pixels, width, 34, 34, 52, 56, [232, 78, 74, 255]);
    fillRect(pixels, width, 54, 54, 12, 12, [0, 255, 0, 255]);
    fillRect(pixels, width, 116, 30, 50, 62, [60, 120, 220, 255]);
  }

  return encodeRgbaPng(width, height, pixels);
}

function fillRect(
  pixels: Uint8Array,
  imageWidth: number,
  x: number,
  y: number,
  width: number,
  height: number,
  color: [number, number, number, number]
) {
  for (let row = y; row < y + height; row += 1) {
    for (let column = x; column < x + width; column += 1) {
      const offset = (row * imageWidth + column) * 4;

      pixels[offset] = color[0];
      pixels[offset + 1] = color[1];
      pixels[offset + 2] = color[2];
      pixels[offset + 3] = color[3];
    }
  }
}

function encodeRgbaPng(width: number, height: number, pixels: Uint8Array) {
  const rowBytes = width * 4;
  const raw = Buffer.alloc((rowBytes + 1) * height);

  for (let y = 0; y < height; y += 1) {
    const sourceStart = y * rowBytes;
    const targetStart = y * (rowBytes + 1);

    raw[targetStart] = 0;
    Buffer.from(pixels.buffer, pixels.byteOffset + sourceStart, rowBytes).copy(
      raw,
      targetStart + 1
    );
  }

  const header = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const ihdr = Buffer.alloc(13);

  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    header,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function pngChunk(type: string, data: Buffer) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  const crc = Buffer.alloc(4);

  length.writeUInt32BE(data.length, 0);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);

  return Buffer.concat([length, typeBuffer, data, crc]);
}

const crcTable = new Uint32Array(256).map((_value, index) => {
  let current = index;

  for (let bit = 0; bit < 8; bit += 1) {
    current =
      current & 1 ? 0xedb88320 ^ (current >>> 1) : current >>> 1;
  }

  return current >>> 0;
});

function crc32(buffer: Buffer) {
  let crc = 0xffffffff;

  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  }

  return (crc ^ 0xffffffff) >>> 0;
}
