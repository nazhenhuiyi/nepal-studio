from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "assets" / "mechanisms" / "emotion-static" / "source"
TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "emotion-static"
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]

CANVAS_WIDTH = 720
CANVAS_HEIGHT = 960
PAPER_TONE_TARGET_RGB = np.uint8([[[248, 245, 238]]])

ASSETS = {
    "apple-frame": {
        "source": "apple-frame.png",
        "regions": [
            ("ellipse", (134, 230, 452, 360), 0.5),
            ("rect", (210, 312, 300, 220), 0.22),
        ],
    },
    "bandaged-heart": {
        "source": "bandaged-heart.png",
        "regions": [
            ("rect", (314, 156, 332, 568), 0.48),
            ("rect", (176, 810, 364, 70), 0.44),
        ],
    },
    "hourglass-flower": {
        "source": "hourglass-flower.png",
        "regions": [
            ("rect", (322, 120, 316, 594), 0.5),
            ("rect", (188, 792, 346, 72), 0.42),
        ],
    },
    "star-cat-cheer": {
        "source": "star-cat-cheer.png",
        "regions": [
            ("rect", (118, 214, 486, 430), 0.18),
            ("ellipse", (190, 696, 356, 102), 0.2),
        ],
    },
    "blue-night-wave": {
        "source": "blue-night-wave.png",
        "regions": [
            ("ellipse", (132, 238, 468, 142), 0.2),
            ("rect", (138, 348, 452, 328), 0.24),
            ("rect", (126, 692, 486, 104), 0.28),
        ],
    },
    "butterfly-heart": {
        "source": "butterfly-heart.png",
        "regions": [
            ("rect", (258, 196, 356, 486), 0.2),
            ("rect", (144, 724, 430, 94), 0.24),
        ],
    },
    "seaside-shell": {
        "source": "seaside-shell.png",
        "regions": [
            ("rect", (166, 202, 416, 436), 0.18),
            ("ellipse", (116, 658, 500, 128), 0.16),
        ],
    },
    "mountain-lake-dawn": {
        "source": "mountain-lake-dawn.png",
        "regions": [
            ("rect", (116, 236, 498, 398), 0.18),
            ("ellipse", (182, 684, 370, 96), 0.2),
        ],
    },
    "river-valley-trail": {
        "source": "river-valley-trail.png",
        "regions": [
            ("rect", (238, 194, 362, 446), 0.16),
            ("rect", (98, 708, 434, 102), 0.22),
        ],
    },
    "seasonal-meal-grid": {
        "source": "seasonal-meal-grid.png",
        "regions": [
            ("rect", (124, 210, 474, 442), 0.14),
            ("rect", (178, 700, 368, 100), 0.2),
        ],
    },
    "kitchen-supper-window": {
        "source": "kitchen-supper-window.png",
        "regions": [
            ("rect", (118, 176, 430, 448), 0.16),
            ("rect", (236, 662, 350, 100), 0.2),
        ],
    },
    "wind-flower-moon": {
        "source": "wind-flower-moon.png",
        "regions": [
            ("rect", (92, 210, 434, 444), 0.16),
            ("rect", (170, 710, 366, 104), 0.2),
        ],
    },
    "snow-moon-letter": {
        "source": "snow-moon-letter.png",
        "regions": [
            ("rect", (148, 228, 424, 430), 0.12),
            ("rect", (190, 686, 358, 100), 0.18),
        ],
    },
}


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)

    for name, config in ASSETS.items():
        source_path = SOURCE_DIR / config["source"]
        target_path = TARGET_DIR / f"{name}.png"
        image = cv2.imread(str(source_path), cv2.IMREAD_COLOR)

        if image is None:
            raise FileNotFoundError(source_path)

        page = resize_to_cover(image, CANVAS_WIDTH, CANVAS_HEIGHT)
        page = clean_reserved_regions(page, config["regions"])
        page = sharpen(page)
        page = normalize_paper_tone(page)
        cv2.imwrite(str(target_path), page, PNG_COMPRESSION)
        print(f"wrote {target_path.relative_to(ROOT)} {page.shape[1]}x{page.shape[0]}")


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


def clean_reserved_regions(
    image: np.ndarray,
    regions: list[tuple[str, tuple[int, int, int, int], float]],
) -> np.ndarray:
    cleaned = image.astype(np.float32)

    for shape, bounds, strength in regions:
        mask = np.zeros(image.shape[:2], dtype=np.uint8)
        x, y, width, height = bounds

        if shape == "ellipse":
            center = (x + width // 2, y + height // 2)
            axes = (width // 2, height // 2)
            cv2.ellipse(mask, center, axes, 0, 0, 360, 255, -1)
        else:
            cv2.rectangle(mask, (x, y), (x + width, y + height), 255, -1)

        soft_mask = cv2.GaussianBlur(mask, (0, 0), 18).astype(np.float32) / 255.0
        soft_mask = soft_mask[:, :, np.newaxis] * strength
        region_pixels = image[mask > 128]

        if region_pixels.size == 0:
            continue

        paper_color = np.median(region_pixels, axis=0).astype(np.float32)
        blurred = cv2.GaussianBlur(image, (0, 0), 5).astype(np.float32)
        neutral_paper = blurred * 0.34 + paper_color * 0.66
        cleaned = cleaned * (1 - soft_mask) + neutral_paper * soft_mask

    return np.clip(cleaned, 0, 255).astype(np.uint8)


def sharpen(image: np.ndarray) -> np.ndarray:
    blurred = cv2.GaussianBlur(image, (0, 0), 0.8)
    return cv2.addWeighted(image, 1.16, blurred, -0.16, 0)


def normalize_paper_tone(image: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV).astype(np.float32)
    hue = hsv[:, :, 0]
    saturation = hsv[:, :, 1]
    value = hsv[:, :, 2]

    warm_paper = np.exp(-((hue - 20.0) / 14.0) ** 2)
    paper_saturation = 1.0 / (1.0 + np.exp((saturation - 220.0) / 13.0))
    paper_brightness = 1.0 / (1.0 + np.exp((112.0 - value) / 12.0))
    paper_mask = np.clip(warm_paper * paper_saturation * paper_brightness, 0, 1)
    paper_mask = cv2.GaussianBlur(paper_mask, (0, 0), 2.0)
    paper_mask = np.clip(paper_mask, 0, 1)
    paper_mask_3d = paper_mask[:, :, np.newaxis]

    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB).astype(np.float32)
    target_lab = cv2.cvtColor(PAPER_TONE_TARGET_RGB, cv2.COLOR_RGB2LAB).astype(
        np.float32
    )[0, 0]
    strength = 0.94

    lab[:, :, 0] = lab[:, :, 0] + 30.0 * paper_mask
    lab[:, :, 1] = (
        lab[:, :, 1] * (1 - paper_mask * strength)
        + target_lab[1] * (paper_mask * strength)
    )
    lab[:, :, 2] = (
        lab[:, :, 2] * (1 - paper_mask * strength)
        + target_lab[2] * (paper_mask * strength)
    )

    corrected = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
    blended = image.astype(np.float32) * (1 - paper_mask_3d * 0.96) + corrected.astype(
        np.float32
    ) * (paper_mask_3d * 0.96)

    return np.clip(blended, 0, 255).astype(np.uint8)


if __name__ == "__main__":
    main()
