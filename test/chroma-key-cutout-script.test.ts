import { execFile as execFileCallback } from "node:child_process";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const execFile = promisify(execFileCallback);
const cutoutScript = path.join(
  process.cwd(),
  "skills",
  "nepal-memory-asset-variants",
  "scripts",
  "cutout-chroma-key-opencv.py"
);

describe("cutout-chroma-key-opencv.py", () => {
  it("writes one alpha PNG when one foreground unit is detected", async () => {
    const fixture = await createFixture();

    try {
      await writeSingleCutout(fixture.inputPath);
      const { stdout } = await runPython([
        cutoutScript,
        "--input",
        fixture.inputPath,
        "--out-dir",
        fixture.outputDirectory,
        "--prefix",
        "single",
        "--expected-count",
        "1",
      ]);

      expect(stdout).toContain("Detected units: 1");
      await expect(listPngs(fixture.outputDirectory)).resolves.toEqual([
        "single-01.png",
      ]);
      const [stats] = await inspectImages([
        path.join(fixture.outputDirectory, "single-01.png"),
      ]);

      expect(stats?.transparentPixels).toBeGreaterThan(0);
      expect(stats?.cornerAlphas.every((alpha) => alpha <= 8)).toBe(true);
      expect(stats?.edgeGreenSpillPixels).toBe(0);
      expect(stats?.edgeKeyTintPixels).toBe(0);
      expect(stats?.transparentRgbResiduePixels).toBe(0);
    } finally {
      await fixture.cleanup();
    }
  });

  it("merges detached foreground parts when one unit is expected", async () => {
    const fixture = await createFixture();

    try {
      await writeDetachedSingleCutout(fixture.inputPath);
      const { stdout } = await runPython([
        cutoutScript,
        "--input",
        fixture.inputPath,
        "--out-dir",
        fixture.outputDirectory,
        "--prefix",
        "merged",
        "--expected-count",
        "1",
      ]);

      expect(stdout).toContain("Detected units: 1");
      await expect(listPngs(fixture.outputDirectory)).resolves.toEqual([
        "merged-01.png",
      ]);
      const [stats] = await inspectImages([
        path.join(fixture.outputDirectory, "merged-01.png"),
      ]);

      expect(stats?.transparentPixels).toBeGreaterThan(0);
      expect(stats?.cornerAlphas.every((alpha) => alpha <= 8)).toBe(true);
      expect(stats?.edgeGreenSpillPixels).toBe(0);
      expect(stats?.edgeKeyTintPixels).toBe(0);
      expect(stats?.transparentRgbResiduePixels).toBe(0);
      expect(stats?.width).toBeGreaterThan(120);
    } finally {
      await fixture.cleanup();
    }
  });

  it("writes multiple alpha PNGs when multiple foreground units are detected", async () => {
    const fixture = await createFixture();

    try {
      await writeIrregularSheet(fixture.inputPath);
      const { stdout } = await runPython([
        cutoutScript,
        "--input",
        fixture.inputPath,
        "--out-dir",
        fixture.outputDirectory,
        "--prefix",
        "unit",
        "--expected-count",
        "3",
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
        expect(item.edgeGreenSpillPixels).toBe(0);
        expect(item.edgeKeyTintPixels).toBe(0);
        expect(item.transparentRgbResiduePixels).toBe(0);
      }
      expect(stats[1]?.nearKeyGreenOpaquePixels).toBeGreaterThan(100);
    } finally {
      await fixture.cleanup();
    }
  });

  it("cleans internal key holes without deleting ordinary green details", async () => {
    const fixture = await createFixture();

    try {
      await writeInternalHoleCutout(fixture.inputPath);
      const { stdout } = await runPython([
        cutoutScript,
        "--input",
        fixture.inputPath,
        "--out-dir",
        fixture.outputDirectory,
        "--prefix",
        "hole",
        "--expected-count",
        "1",
      ]);

      expect(stdout).toContain("Detected units: 1");
      expect(stdout).toContain("near_key_nontransparent=0");
      await expect(listPngs(fixture.outputDirectory)).resolves.toEqual([
        "hole-01.png",
      ]);
      const [stats] = await inspectImages([
        path.join(fixture.outputDirectory, "hole-01.png"),
      ]);

      expect(stats?.cornerAlphas.every((alpha) => alpha <= 8)).toBe(true);
      expect(stats?.exactKeyOpaquePixels).toBe(0);
      expect(stats?.internalTransparentPixels).toBeGreaterThan(60);
      expect(stats?.nearKeyGreenOpaquePixels).toBeGreaterThan(100);
      expect(stats?.edgeKeyTintPixels).toBe(0);
      expect(stats?.transparentRgbResiduePixels).toBe(0);
    } finally {
      await fixture.cleanup();
    }
  });

  it("removes low-chroma outer halos that are not key-colored", async () => {
    const fixture = await createFixture();

    try {
      await writeLowChromaHaloCutout(fixture.inputPath);
      const { stdout } = await runPython([
        cutoutScript,
        "--input",
        fixture.inputPath,
        "--out-dir",
        fixture.outputDirectory,
        "--prefix",
        "halo",
        "--expected-count",
        "1",
      ]);

      expect(stdout).toContain("Detected units: 1");
      await expect(listPngs(fixture.outputDirectory)).resolves.toEqual([
        "halo-01.png",
      ]);
      const [stats] = await inspectImages([
        path.join(fixture.outputDirectory, "halo-01.png"),
      ]);

      expect(stats?.cornerAlphas.every((alpha) => alpha <= 8)).toBe(true);
      expect(stats?.edgeKeyTintPixels).toBe(0);
      expect(stats?.hardEdgeHaloPixels).toBe(0);
      expect(stats?.transparentRgbResiduePixels).toBe(0);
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
          cutoutScript,
          "--input",
          fixture.inputPath,
          "--out-dir",
          fixture.outputDirectory,
          "--prefix",
          "unit",
          "--expected-count",
          "4",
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

async function writeSingleCutout(outputPath: string) {
  await runPython([
    "-c",
    `
import cv2
import numpy as np
import sys

image = np.zeros((180, 180, 4), dtype=np.uint8)
image[:] = [0, 255, 0, 255]

cv2.rectangle(image, (42, 36), (138, 132), (248, 248, 240, 252), -1)
cv2.rectangle(image, (46, 40), (134, 128), (255, 255, 255, 255), -1)
cv2.circle(image, (90, 84), 34, (40, 80, 220, 255), -1)

if not cv2.imwrite(sys.argv[1], image):
    raise SystemExit("could not write image")
`,
    outputPath,
  ]);
}

async function writeDetachedSingleCutout(outputPath: string) {
  await runPython([
    "-c",
    `
import cv2
import numpy as np
import sys

image = np.zeros((200, 220, 4), dtype=np.uint8)
image[:] = [0, 255, 0, 255]

cv2.rectangle(image, (38, 68), (128, 158), (196, 252, 180, 252), -1)
cv2.rectangle(image, (42, 72), (124, 154), (255, 255, 255, 255), -1)
cv2.circle(image, (83, 113), 30, (40, 80, 220, 255), -1)
cv2.rectangle(image, (166, 42), (180, 56), (255, 255, 255, 255), -1)
cv2.circle(image, (173, 49), 4, (90, 80, 230, 255), -1)

if not cv2.imwrite(sys.argv[1], image):
    raise SystemExit("could not write image")
`,
    outputPath,
  ]);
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

cv2.rectangle(image, (166, 46), (266, 146), (196, 252, 180, 252), -1)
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

async function writeInternalHoleCutout(outputPath: string) {
  await runPython([
    "-c",
    `
import cv2
import numpy as np
import sys

image = np.zeros((220, 220, 4), dtype=np.uint8)
image[:] = [0, 255, 0, 255]

cv2.rectangle(image, (42, 36), (178, 174), (245, 245, 238, 255), -1)
cv2.rectangle(image, (48, 42), (172, 168), (255, 255, 255, 255), -1)
cv2.circle(image, (110, 90), 18, (0, 255, 0, 255), -1)
cv2.circle(image, (110, 90), 22, (68, 220, 68, 240), 3)
cv2.rectangle(image, (126, 128), (148, 150), (0, 220, 0, 255), -1)
cv2.circle(image, (78, 128), 24, (40, 80, 220, 255), -1)

if not cv2.imwrite(sys.argv[1], image):
    raise SystemExit("could not write image")
`,
    outputPath,
  ]);
}

async function writeLowChromaHaloCutout(outputPath: string) {
  await runPython([
    "-c",
    `
import cv2
import numpy as np
import sys

image = np.zeros((240, 240, 4), dtype=np.uint8)
image[:] = [0, 255, 0, 255]

cv2.circle(image, (120, 120), 66, (206, 180, 212, 255), -1)
cv2.circle(image, (120, 120), 60, (255, 255, 255, 255), -1)
cv2.circle(image, (120, 120), 34, (40, 80, 220, 255), -1)

if not cv2.imwrite(sys.argv[1], image):
    raise SystemExit("could not write image")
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
    foreground = (alpha > 8).astype(np.uint8)
    background = (alpha <= 8).astype(np.uint8)
    _count, labels = cv2.connectedComponents(background, connectivity=8)
    border_labels = np.unique(np.concatenate([
        labels[0, :],
        labels[-1, :],
        labels[:, 0],
        labels[:, -1],
    ]))
    border_labels = border_labels[border_labels != 0]
    external_background = np.isin(labels, border_labels).astype(np.uint8)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    edge = (
        (cv2.dilate(background, kernel, iterations=3) > 0)
        & (foreground > 0)
    )
    edge1 = (
        (cv2.dilate(background, kernel, iterations=1) > 0)
        & (foreground > 0)
    )
    green_spill = (
        bgr[:, :, 1].astype(np.int16)
        > np.maximum(bgr[:, :, 0].astype(np.int16), bgr[:, :, 2].astype(np.int16)) + 8
    )
    channel_min = np.min(bgr.astype(np.int16), axis=2)
    channel_max = np.max(bgr.astype(np.int16), axis=2)
    low_saturation_key_tint = (
        (channel_max - channel_min <= 72)
        & (np.abs(bgr[:, :, 0].astype(np.int16) - bgr[:, :, 2].astype(np.int16)) <= 24)
        & (bgr[:, :, 1].astype(np.int16) > np.minimum(bgr[:, :, 0].astype(np.int16), bgr[:, :, 2].astype(np.int16)) + 3)
    )
    near_key_green = (
        (np.abs(bgr[:, :, 0].astype(np.int16) - 0) <= 2)
        & (np.abs(bgr[:, :, 1].astype(np.int16) - 220) <= 2)
        & (np.abs(bgr[:, :, 2].astype(np.int16) - 0) <= 2)
        & (alpha > 200)
    )
    exact_key = (
        (np.abs(bgr[:, :, 0].astype(np.int16) - 0) <= 2)
        & (np.abs(bgr[:, :, 1].astype(np.int16) - 255) <= 2)
        & (np.abs(bgr[:, :, 2].astype(np.int16) - 0) <= 2)
        & (alpha > 8)
    )
    transparent_rgb_residue = (
        (alpha <= 8)
        & np.any(bgr != 0, axis=2)
    )
    hard_edge_halo = (
        edge1
        & (alpha > 200)
        & (channel_max < 235)
        & (channel_max - channel_min <= 90)
    )
    internal_transparent = (
        (alpha <= 8)
        & (external_background == 0)
    )
    items.append({
        "cornerAlphas": [
            int(alpha[0, 0]),
            int(alpha[0, alpha.shape[1] - 1]),
            int(alpha[alpha.shape[0] - 1, 0]),
            int(alpha[alpha.shape[0] - 1, alpha.shape[1] - 1]),
        ],
        "edgeGreenSpillPixels": int(np.count_nonzero(edge & green_spill)),
        "edgeKeyTintPixels": int(np.count_nonzero(edge & (green_spill | low_saturation_key_tint))),
        "exactKeyOpaquePixels": int(np.count_nonzero(exact_key)),
        "hardEdgeHaloPixels": int(np.count_nonzero(hard_edge_halo)),
        "internalTransparentPixels": int(np.count_nonzero(internal_transparent)),
        "nearKeyGreenOpaquePixels": int(np.count_nonzero(near_key_green)),
        "height": int(image.shape[0]),
        "transparentRgbResiduePixels": int(np.count_nonzero(transparent_rgb_residue)),
        "transparentPixels": int(np.count_nonzero(alpha == 0)),
        "width": int(image.shape[1]),
    })

print(json.dumps(items))
`,
    ...imagePaths,
  ]);

  return JSON.parse(stdout) as Array<{
    cornerAlphas: number[];
    edgeGreenSpillPixels: number;
    edgeKeyTintPixels: number;
    exactKeyOpaquePixels: number;
    hardEdgeHaloPixels: number;
    internalTransparentPixels: number;
    nearKeyGreenOpaquePixels: number;
    height: number;
    transparentRgbResiduePixels: number;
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
