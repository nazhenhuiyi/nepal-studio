from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "assets" / "mechanisms" / "love-letter-mailbox" / "source"
TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "love-letter-mailbox"

SOURCE_SHEET = "love-letter-mailbox-sheet-chroma.png"
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]
GREEN_LOWER = np.array([45, 55, 55])
GREEN_UPPER = np.array([92, 255, 255])

ASSET_REGIONS = {
    "paper-page": {"height": 420, "width": 360, "x": 42, "y": 62},
    "mailbox-body": {"height": 426, "width": 390, "x": 420, "y": 50},
    "mailbox-door": {"height": 430, "width": 330, "x": 840, "y": 58},
    "mailbox-flag": {"height": 430, "width": 300, "x": 1212, "y": 58},
    "envelope-back": {"height": 340, "width": 354, "x": 32, "y": 560},
    "envelope-front": {"height": 352, "width": 366, "x": 414, "y": 558},
    "envelope-flap": {"height": 230, "width": 350, "x": 806, "y": 616},
    "letter-paper": {"height": 426, "width": 330, "x": 1172, "y": 504},
}

OUTPUT_WIDTHS = {
    "mailbox-body": 380,
    "mailbox-door": 250,
    "mailbox-flag": 210,
    "envelope-back": 310,
    "envelope-front": 320,
    "envelope-flap": 292,
    "letter-paper": 320,
}


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)
    sheet = read_color(SOURCE_DIR / SOURCE_SHEET)

    write_background(sheet)

    for name in [
        "mailbox-body",
        "mailbox-door",
        "mailbox-flag",
        "envelope-back",
        "envelope-front",
        "envelope-flap",
        "letter-paper",
    ]:
        crop = crop_region(sheet, ASSET_REGIONS[name], padding=18)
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
    paper = np.full_like(bgr, np.array([204, 224, 242], dtype=np.float32))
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
