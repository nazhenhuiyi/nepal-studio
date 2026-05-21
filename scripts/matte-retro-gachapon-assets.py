from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "assets" / "mechanisms" / "retro-gachapon" / "source"
TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "retro-gachapon"

SOURCE_SHEET = "retro-gachapon-sheet-chroma.png"
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]
GREEN_LOWER = np.array([45, 70, 70])
GREEN_UPPER = np.array([92, 255, 255])

ASSET_REGIONS = {
    "paper-page": {"height": 620, "width": 500, "x": 46, "y": 18},
    "machine-body": {"height": 612, "width": 486, "x": 558, "y": 16},
    "glass-dome": {"height": 546, "width": 462, "x": 1028, "y": 70},
    "lever": {"height": 388, "width": 294, "x": 164, "y": 624},
    "capsule": {"height": 292, "width": 330, "x": 606, "y": 682},
    "tray": {"height": 192, "width": 386, "x": 1072, "y": 752},
}

OUTPUT_WIDTHS = {
    "machine-body": 486,
    "glass-dome": 438,
    "lever": 216,
    "capsule": 178,
    "tray": 330,
}


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)
    sheet = read_color(SOURCE_DIR / SOURCE_SHEET)

    write_background(sheet)

    for name in ["machine-body", "glass-dome", "lever", "capsule", "tray"]:
        region = ASSET_REGIONS[name]
        crop = crop_region(sheet, region, padding=18)
        cutout = remove_green_screen(crop)
        cutout = crop_alpha(cutout, padding=10)
        cutout = resize_to_width(cutout, OUTPUT_WIDTHS[name])
        target_path = TARGET_DIR / f"{name}.png"
        cv2.imwrite(str(target_path), cutout, PNG_COMPRESSION)
        print(f"wrote {target_path.relative_to(ROOT)} {cutout.shape[1]}x{cutout.shape[0]}")


def read_color(path: Path) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)

    if image is None:
        raise FileNotFoundError(path)

    return image


def write_background(sheet: np.ndarray) -> None:
    crop = crop_region(sheet, ASSET_REGIONS["paper-page"], padding=0)
    cutout = crop_alpha(remove_green_screen(crop), padding=0)
    background = composite_on_paper(cutout)
    background = resize_to_cover(background, 720, 960)
    target_path = TARGET_DIR / "paper-page.png"
    cv2.imwrite(str(target_path), background, PNG_COMPRESSION)
    print(f"wrote {target_path.relative_to(ROOT)} {background.shape[1]}x{background.shape[0]}")


def remove_green_screen(image: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    green_mask = cv2.inRange(hsv, GREEN_LOWER, GREEN_UPPER)
    green_mask = cv2.morphologyEx(
        green_mask,
        cv2.MORPH_OPEN,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)),
        iterations=1,
    )
    green_mask = cv2.morphologyEx(
        green_mask,
        cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)),
        iterations=1,
    )

    subject_mask = cv2.bitwise_not(green_mask)
    subject_mask = cv2.medianBlur(subject_mask, 3)
    alpha = cv2.GaussianBlur(subject_mask, (0, 0), 0.9)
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
    edge_strength = (alpha.astype(np.float32) / 255.0) * (
        1 - np.abs(alpha.astype(np.float32) / 255.0 - 0.5)
    )
    bgr[:, :, 1] = np.clip(green - spill * (0.9 + edge_strength), 0, 255)
    return bgr.astype(np.uint8)


def crop_region(
    image: np.ndarray,
    region: dict[str, int],
    padding: int,
) -> np.ndarray:
    x0 = max(0, region["x"] - padding)
    y0 = max(0, region["y"] - padding)
    x1 = min(image.shape[1], region["x"] + region["width"] + padding)
    y1 = min(image.shape[0], region["y"] + region["height"] + padding)
    return image[y0:y1, x0:x1]


def crop_alpha(image: np.ndarray, padding: int) -> np.ndarray:
    alpha = image[:, :, 3]
    points = cv2.findNonZero((alpha > 8).astype(np.uint8))

    if points is None:
        return image

    x, y, width, height = cv2.boundingRect(points)
    x0 = max(0, x - padding)
    y0 = max(0, y - padding)
    x1 = min(image.shape[1], x + width + padding)
    y1 = min(image.shape[0], y + height + padding)
    return image[y0:y1, x0:x1]


def resize_to_width(image: np.ndarray, width: int) -> np.ndarray:
    scale = width / image.shape[1]
    height = round(image.shape[0] * scale)
    return cv2.resize(image, (width, height), interpolation=cv2.INTER_AREA)


def composite_on_paper(image: np.ndarray) -> np.ndarray:
    if image.shape[2] != 4:
        return image

    bgr = image[:, :, :3].astype(np.float32)
    alpha = image[:, :, 3:4].astype(np.float32) / 255.0
    paper = np.full_like(bgr, np.array([205, 226, 244], dtype=np.float32))
    return np.clip(bgr * alpha + paper * (1 - alpha), 0, 255).astype(np.uint8)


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
