from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SCRATCH_SOURCE_DIR = ROOT / "assets" / "mechanisms" / "scratch-card" / "source"
SCRATCH_TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "scratch-card"
WHEEL_SOURCE_DIR = ROOT / "assets" / "mechanisms" / "lucky-wheel" / "source"
WHEEL_TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "lucky-wheel"
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]


def main() -> None:
    SCRATCH_TARGET_DIR.mkdir(parents=True, exist_ok=True)
    WHEEL_TARGET_DIR.mkdir(parents=True, exist_ok=True)

    scratch_coating = read_color(SCRATCH_SOURCE_DIR / "scratch-coating-texture.png")
    scratch_paper = read_color(SCRATCH_SOURCE_DIR / "vintage-paper-page.png")
    wheel_paper = read_color(WHEEL_SOURCE_DIR / "vintage-wheel-paper.png")

    write_png(
        SCRATCH_TARGET_DIR / "coating-texture.png",
        resize_to_cover(enhance_scratch_coating(scratch_coating), 960, 620),
    )
    write_png(
        SCRATCH_TARGET_DIR / "paper-page.png",
        resize_to_cover(warm_page(scratch_paper), 720, 960),
    )
    write_png(
        WHEEL_TARGET_DIR / "paper-page.png",
        resize_to_cover(warm_page(wheel_paper), 720, 960),
    )
    write_png(
        WHEEL_TARGET_DIR / "wheel-texture.png",
        resize_to_cover(enhance_wheel_paper(wheel_paper), 880, 880),
    )


def read_color(path: Path) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)

    if image is None:
        raise FileNotFoundError(path)

    return image


def write_png(path: Path, image: np.ndarray) -> None:
    cv2.imwrite(str(path), image, PNG_COMPRESSION)
    print(f"wrote {path.relative_to(ROOT)} {image.shape[1]}x{image.shape[0]}")


def warm_page(image: np.ndarray) -> np.ndarray:
    bgr = image.astype(np.float32)
    tint = np.array([242, 247, 255], dtype=np.float32)
    warmed = bgr * 0.88 + tint * 0.12
    return np.clip(warmed, 0, 255).astype(np.uint8)


def enhance_scratch_coating(image: np.ndarray) -> np.ndarray:
    bgr = cv2.GaussianBlur(image, (0, 0), 0.35).astype(np.float32)
    gray = cv2.cvtColor(bgr.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    detail = gray - cv2.GaussianBlur(gray, (0, 0), 9)
    bgr += detail[:, :, None] * 0.28
    bgr[:, :, 0] *= 1.03
    bgr[:, :, 1] *= 1.01
    bgr[:, :, 2] *= 0.98
    return np.clip(bgr, 0, 255).astype(np.uint8)


def enhance_wheel_paper(image: np.ndarray) -> np.ndarray:
    paper = warm_page(image).astype(np.float32)
    height, width = paper.shape[:2]
    y, x = np.ogrid[:height, :width]
    cx = width / 2
    cy = height / 2
    radius = np.sqrt((x - cx) ** 2 + (y - cy) ** 2)
    vignette = np.clip(1 - radius / max(width, height), 0.72, 1.0)
    paper *= (0.92 + vignette[:, :, None] * 0.09)
    return np.clip(paper, 0, 255).astype(np.uint8)


def resize_to_cover(image: np.ndarray, width: int, height: int) -> np.ndarray:
    scale = max(width / image.shape[1], height / image.shape[0])
    resized_width = round(image.shape[1] * scale)
    resized_height = round(image.shape[0] * scale)
    resized = cv2.resize(
        image,
        (resized_width, resized_height),
        interpolation=cv2.INTER_AREA,
    )
    x0 = max(0, (resized_width - width) // 2)
    y0 = max(0, (resized_height - height) // 2)
    return resized[y0 : y0 + height, x0 : x0 + width]


if __name__ == "__main__":
    main()
