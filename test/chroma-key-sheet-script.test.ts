import { execFile as execFileCallback } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execFile = promisify(execFileCallback);
const splitScript = path.join(
  process.cwd(),
  "skills",
  "nepal-memory-asset-variants",
  "scripts",
  "split-chroma-key-sheet-opencv.py"
);

describe("split-chroma-key-sheet-opencv.py", () => {
  it("auto-splits an irregular chroma-key sheet into alpha PNG units", async () => {
    const fixture = await createFixture();

    try {
      await writeIrregularSheet(fixture.inputPath);
      const { stdout } = await runPython([
        splitScript,
        "--input",
        fixture.inputPath,
        "--out-dir",
        fixture.outputDirectory,
        "--prefix",
        "unit",
        "--expected-count",
        "3",
        "--despill",
        "--crop-alpha",
        "--force",
      ]);

      expect(stdout).toContain("Detected units: 3");
      await expect(listPngs(fixture.outputDirectory)).resolves.toEqual([
        "unit-01.png",
        "unit-02.png",
        "unit-03.png",
      ]);

      const stats = await inspectImages([
        path.join(fixture.outputDirectory, "unit-01.png"),
        path.join(fixture.outputDirectory, "unit-02.png"),
        path.join(fixture.outputDirectory, "unit-03.png"),
      ]);

      expect(stats).toHaveLength(3);
      for (const item of stats) {
        expect(item.transparentPixels).toBeGreaterThan(0);
        expect(item.cornerAlphas.every((alpha) => alpha <= 8)).toBe(true);
      }
      expect(stats[1]?.nearKeyGreenOpaquePixels).toBeGreaterThan(100);
    } finally {
      await fixture.cleanup();
    }
  });

  it("fails before writing outputs when the detected count is not expected", async () => {
    const fixture = await createFixture();

    try {
      await writeIrregularSheet(fixture.inputPath);
      await expect(
        runPython([
          splitScript,
          "--input",
          fixture.inputPath,
          "--out-dir",
          fixture.outputDirectory,
          "--prefix",
          "unit",
          "--expected-count",
          "4",
          "--despill",
          "--crop-alpha",
        ])
      ).rejects.toMatchObject({
        stderr: expect.stringContaining("Expected 4 foreground units"),
      });
      await expect(listPngs(fixture.outputDirectory)).resolves.toEqual([]);
    } finally {
      await fixture.cleanup();
    }
  });

});

async function createFixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "nepal-chroma-sheet-"));

  return {
    cleanup: () => rm(root, { force: true, recursive: true }),
    inputPath: path.join(root, "sheet.png"),
    outputDirectory: path.join(root, "out"),
    root,
  };
}

async function writeIrregularSheet(outputPath: string) {
  await runPython([
    "-c",
    `
import cv2
import numpy as np
import sys

image = np.zeros((280, 380, 4), dtype=np.uint8)
image[:] = [0, 255, 0, 255]

cv2.circle(image, (72, 82), 44, (255, 255, 255, 255), -1)
cv2.circle(image, (72, 82), 32, (40, 60, 220, 255), -1)

cv2.rectangle(image, (170, 50), (262, 142), (255, 255, 255, 255), -1)
cv2.rectangle(image, (184, 64), (248, 128), (220, 80, 40, 255), -1)
cv2.rectangle(image, (206, 84), (234, 110), (0, 220, 0, 255), -1)

outer = np.array([[284, 212], [320, 164], [356, 212], [340, 252], [300, 252]], dtype=np.int32)
inner = np.array([[302, 214], [322, 188], [342, 214], [332, 236], [310, 236]], dtype=np.int32)
cv2.fillConvexPoly(image, outer, (255, 255, 255, 255))
cv2.fillConvexPoly(image, inner, (40, 190, 230, 255))

cv2.circle(image, (18, 236), 3, (0, 0, 255, 255), -1)
cv2.rectangle(image, (336, 30), (339, 33), (255, 0, 0, 255), -1)

if not cv2.imwrite(sys.argv[1], image):
    raise SystemExit("could not write sheet")
`,
    outputPath,
  ]);
}

async function inspectImages(imagePaths: string[]) {
  const { stdout } = await runPython([
    "-c",
    `
import cv2
import json
import numpy as np
import sys

items = []
for image_path in sys.argv[1:]:
    image = cv2.imread(image_path, cv2.IMREAD_UNCHANGED)
    if image is None:
        raise SystemExit(f"could not read {image_path}")
    alpha = image[:, :, 3]
    bgr = image[:, :, :3]
    near_key_green = (
        (np.abs(bgr[:, :, 0].astype(np.int16) - 0) <= 2)
        & (np.abs(bgr[:, :, 1].astype(np.int16) - 220) <= 2)
        & (np.abs(bgr[:, :, 2].astype(np.int16) - 0) <= 2)
        & (alpha > 200)
    )
    items.append({
        "cornerAlphas": [
            int(alpha[0, 0]),
            int(alpha[0, alpha.shape[1] - 1]),
            int(alpha[alpha.shape[0] - 1, 0]),
            int(alpha[alpha.shape[0] - 1, alpha.shape[1] - 1]),
        ],
        "nearKeyGreenOpaquePixels": int(np.count_nonzero(near_key_green)),
        "height": int(image.shape[0]),
        "transparentPixels": int(np.count_nonzero(alpha == 0)),
        "width": int(image.shape[1]),
    })

print(json.dumps(items))
`,
    ...imagePaths,
  ]);

  return JSON.parse(stdout) as Array<{
    cornerAlphas: number[];
    nearKeyGreenOpaquePixels: number;
    height: number;
    transparentPixels: number;
    width: number;
  }>;
}

async function listPngs(directory: string) {
  try {
    return (await readdir(directory))
      .filter((name) => name.endsWith(".png"))
      .sort((left, right) => left.localeCompare(right));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

function runPython(args: string[]) {
  return execFile("python3", args, { maxBuffer: 1024 * 1024 });
}
