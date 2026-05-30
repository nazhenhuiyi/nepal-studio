import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import { CHROMA_KEY_COLOR } from "@shared/asset-recipes";

const PNG_SIGNATURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

type PngAlphaStats = {
  cornerAlphas: [number, number, number, number];
  hasAlphaChannel: boolean;
  height: number;
  opaquePixels: number;
  partialAlphaPixels: number;
  totalPixels: number;
  transparentPixels: number;
  width: number;
};

export async function assertPngHasUsableTransparency(
  filePath: string,
  label: string
) {
  const stats = await readPngAlphaStats(filePath);

  if (!stats.hasAlphaChannel) {
    throw new Error(
      `${label}必须是真正带 alpha 通道的 PNG。请先使用 ${CHROMA_KEY_COLOR} chroma-key 背景，并通过 OpenCV 去背后再登记。`
    );
  }

  if (stats.transparentPixels + stats.partialAlphaPixels === 0) {
    throw new Error(
      `${label}没有透明像素。请先使用 ${CHROMA_KEY_COLOR} chroma-key 背景，并通过 OpenCV 去背后再登记。`
    );
  }

  if (stats.cornerAlphas.some((alpha) => alpha > 8)) {
    throw new Error(
      `${label}四角必须透明，避免把 chroma-key 或浅色底作为方块一起登记。`
    );
  }
}

async function readPngAlphaStats(filePath: string) {
  try {
    return parsePngAlphaStats(await readFile(filePath));
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`无法检查透明 PNG：${error.message}`);
    }

    throw error;
  }
}

function parsePngAlphaStats(buffer: Buffer): PngAlphaStats {
  if (
    buffer.length < PNG_SIGNATURE.length ||
    !buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)
  ) {
    throw new Error("文件不是有效的 PNG。");
  }

  let offset = PNG_SIGNATURE.length;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks: Buffer[] = [];

  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;

    if (dataEnd + 4 > buffer.length) {
      throw new Error("PNG chunk 长度无效。");
    }

    const data = buffer.subarray(dataStart, dataEnd);

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8] ?? 0;
      colorType = data[9] ?? 0;
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }

    offset = dataEnd + 4;
  }

  if (!width || !height || idatChunks.length === 0) {
    throw new Error("PNG 缺少 IHDR 或 IDAT。");
  }

  if (bitDepth !== 8) {
    throw new Error("暂时只支持 8-bit PNG alpha 检查。");
  }

  if (colorType !== 4 && colorType !== 6) {
    return {
      cornerAlphas: [255, 255, 255, 255],
      hasAlphaChannel: false,
      height,
      opaquePixels: width * height,
      partialAlphaPixels: 0,
      totalPixels: width * height,
      transparentPixels: 0,
      width,
    };
  }

  return scanAlpha({
    colorType,
    height,
    inflated: inflateSync(Buffer.concat(idatChunks)),
    width,
  });
}

function scanAlpha({
  colorType,
  height,
  inflated,
  width,
}: {
  colorType: number;
  height: number;
  inflated: Buffer;
  width: number;
}): PngAlphaStats {
  const channels = colorType === 6 ? 4 : 2;
  const bytesPerPixel = channels;
  const rowBytes = width * channels;
  let sourceOffset = 0;
  let previous = Buffer.alloc(rowBytes);
  let transparentPixels = 0;
  let partialAlphaPixels = 0;
  let opaquePixels = 0;
  const cornerAlphas: [number, number, number, number] = [255, 255, 255, 255];

  for (let y = 0; y < height; y += 1) {
    const filter = inflated[sourceOffset];
    sourceOffset += 1;

    const raw = inflated.subarray(sourceOffset, sourceOffset + rowBytes);
    sourceOffset += rowBytes;

    if (raw.length !== rowBytes) {
      throw new Error("PNG scanline 长度无效。");
    }

    const row = unfilterScanline(raw, previous, filter, bytesPerPixel);
    const alphaOffset = colorType === 6 ? 3 : 1;

    for (let x = 0; x < width; x += 1) {
      const alpha = row[x * channels + alphaOffset] ?? 255;

      if (alpha === 0) {
        transparentPixels += 1;
      } else if (alpha === 255) {
        opaquePixels += 1;
      } else {
        partialAlphaPixels += 1;
      }

      if (x === 0 && y === 0) {
        cornerAlphas[0] = alpha;
      } else if (x === width - 1 && y === 0) {
        cornerAlphas[1] = alpha;
      } else if (x === 0 && y === height - 1) {
        cornerAlphas[2] = alpha;
      } else if (x === width - 1 && y === height - 1) {
        cornerAlphas[3] = alpha;
      }
    }

    previous = row;
  }

  return {
    cornerAlphas,
    hasAlphaChannel: true,
    height,
    opaquePixels,
    partialAlphaPixels,
    totalPixels: width * height,
    transparentPixels,
    width,
  };
}

function unfilterScanline(
  raw: Buffer,
  previous: Buffer,
  filter: number | undefined,
  bytesPerPixel: number
) {
  const row = Buffer.alloc(raw.length);

  for (let index = 0; index < raw.length; index += 1) {
    const rawValue = raw[index] ?? 0;
    const left = index >= bytesPerPixel ? row[index - bytesPerPixel] ?? 0 : 0;
    const up = previous[index] ?? 0;
    const upLeft =
      index >= bytesPerPixel ? previous[index - bytesPerPixel] ?? 0 : 0;
    let value: number;

    switch (filter) {
      case 0:
        value = rawValue;
        break;
      case 1:
        value = rawValue + left;
        break;
      case 2:
        value = rawValue + up;
        break;
      case 3:
        value = rawValue + Math.floor((left + up) / 2);
        break;
      case 4:
        value = rawValue + paethPredictor(left, up, upLeft);
        break;
      default:
        throw new Error(`不支持的 PNG filter：${String(filter)}`);
    }

    row[index] = value & 0xff;
  }

  return row;
}

function paethPredictor(left: number, up: number, upLeft: number) {
  const estimate = left + up - upLeft;
  const leftDistance = Math.abs(estimate - left);
  const upDistance = Math.abs(estimate - up);
  const upLeftDistance = Math.abs(estimate - upLeft);

  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) {
    return left;
  }

  return upDistance <= upLeftDistance ? up : upLeft;
}
