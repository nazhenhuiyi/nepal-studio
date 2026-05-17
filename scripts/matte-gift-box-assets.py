from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "assets" / "mechanisms" / "gift-box-pull" / "source"
TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "gift-box-pull"

CUTOUT_ASSETS = [
    ("gift-pocket", "gift-pocket-chroma.png", 928),
    ("pull-card-bear", "pull-card-bear-chroma.png", 360),
    ("ribbon-bow", "ribbon-bow-chroma.png", 940),
    ("top-guide", "top-guide-chroma.png", 784),
    ("top-lid-parallelogram", "top-lid-parallelogram-chroma.png", 820),
]
BACKGROUND_ASSET = ("paper-page", "paper-page.png", 720, 960)
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)

    for name, source_name, output_width in CUTOUT_ASSETS:
        source_path = SOURCE_DIR / source_name
        target_path = TARGET_DIR / f"{name}.png"

        image = cv2.imread(str(source_path), cv2.IMREAD_COLOR)
        if image is None:
            raise FileNotFoundError(source_path)

        cutout = remove_green_screen(image)
        cutout = crop_alpha(cutout, padding=38)
        cutout = resize_to_width(cutout, output_width)
        cv2.imwrite(str(target_path), cutout, PNG_COMPRESSION)
        print(f"wrote {target_path.relative_to(ROOT)} {cutout.shape[1]}x{cutout.shape[0]}")

    write_background_asset()


def remove_green_screen(image: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    green_mask = cv2.inRange(hsv, np.array([45, 70, 70]), np.array([92, 255, 255]))

    green_mask = cv2.morphologyEx(
        green_mask,
        cv2.MORPH_OPEN,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)),
        iterations=1,
    )
    green_mask = cv2.morphologyEx(
        green_mask,
        cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)),
        iterations=1,
    )

    subject_mask = cv2.bitwise_not(green_mask)
    subject_mask = cv2.medianBlur(subject_mask, 5)

    alpha = cv2.GaussianBlur(subject_mask, (0, 0), 1.15)
    alpha = np.where(subject_mask > 245, 255, alpha).astype(np.uint8)
    alpha[green_mask > 245] = 0

    bgr = despill_green(image, alpha)
    return np.dstack([bgr, alpha])


def despill_green(image: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    bgr = image.astype(np.float32)
    blue = bgr[:, :, 0]
    green = bgr[:, :, 1]
    red = bgr[:, :, 2]
    spill = np.maximum(green - np.maximum(red, blue), 0)
    edge_strength = (alpha.astype(np.float32) / 255.0) * (1 - np.abs(alpha.astype(np.float32) / 255.0 - 0.5))
    bgr[:, :, 1] = np.clip(green - spill * (0.9 + edge_strength), 0, 255)
    return bgr.astype(np.uint8)


def crop_alpha(image: np.ndarray, padding: int) -> np.ndarray:
    alpha = image[:, :, 3]
    points = cv2.findNonZero((alpha > 8).astype(np.uint8))
    if points is None:
        return image

    x, y, width, height = cv2.boundingRect(points)
    y0 = max(0, y - padding)
    x0 = max(0, x - padding)
    y1 = min(image.shape[0], y + height + padding)
    x1 = min(image.shape[1], x + width + padding)
    return image[y0:y1, x0:x1]


def write_background_asset() -> None:
    name, source_name, output_width, output_height = BACKGROUND_ASSET
    source_path = SOURCE_DIR / source_name
    target_path = TARGET_DIR / f"{name}.png"
    image = cv2.imread(str(source_path), cv2.IMREAD_COLOR)
    if image is None:
        raise FileNotFoundError(source_path)

    background = resize_to_cover(image, output_width, output_height)
    cv2.imwrite(str(target_path), background, PNG_COMPRESSION)
    print(
        f"wrote {target_path.relative_to(ROOT)} "
        f"{background.shape[1]}x{background.shape[0]}"
    )


def resize_to_width(image: np.ndarray, width: int) -> np.ndarray:
    scale = width / image.shape[1]
    height = round(image.shape[0] * scale)
    return cv2.resize(image, (width, height), interpolation=cv2.INTER_AREA)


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
