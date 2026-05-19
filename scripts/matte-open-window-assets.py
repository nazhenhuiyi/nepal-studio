from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "assets" / "mechanisms" / "open-window" / "source"
TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "open-window"

WINDOW_SHEET = "open-window-sheet-chroma.png"
REVEAL_IMAGE = "memory-garden.png"
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]
GREEN_LOWER = np.array([45, 70, 70])
GREEN_UPPER = np.array([92, 255, 255])


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)

    sheet = read_color(SOURCE_DIR / WINDOW_SHEET)
    components = extract_components(sheet)
    pieces = classify_components(components)

    write_cutout(sheet, pieces["left-door"], "window-left-door", 282)
    write_cutout(sheet, pieces["right-door"], "window-right-door", 282)
    write_cutout(sheet, pieces["frame"], "window-frame", 500)
    write_cutout(sheet, pieces["note-strip"], "note-strip", 430)
    write_reveal_image()


def read_color(path: Path) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)

    if image is None:
        raise FileNotFoundError(path)

    return image


def extract_components(image: np.ndarray) -> list[dict[str, int]]:
    mask = foreground_mask(image)
    mask = cv2.morphologyEx(
        mask,
        cv2.MORPH_OPEN,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3)),
        iterations=1,
    )
    mask = cv2.morphologyEx(
        mask,
        cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)),
        iterations=1,
    )

    count, _labels, stats, _centroids = cv2.connectedComponentsWithStats(mask, 8)
    components: list[dict[str, int]] = []

    for index in range(1, count):
        x, y, width, height, area = stats[index]

        if area < 2000:
            continue

        components.append(
            {
                "x": int(x),
                "y": int(y),
                "width": int(width),
                "height": int(height),
                "area": int(area),
            }
        )

    if len(components) < 4:
        raise RuntimeError("Expected at least four open-window source pieces.")

    return components


def classify_components(
    components: list[dict[str, int]]
) -> dict[str, dict[str, int]]:
    note_strip = max(components, key=lambda item: item["y"] + item["height"])
    remaining = [component for component in components if component is not note_strip]
    frame = max(remaining, key=lambda item: item["width"] * item["height"])
    doors = [component for component in remaining if component is not frame]

    if len(doors) < 2:
        raise RuntimeError("Expected two open-window door pieces.")

    doors = sorted(doors, key=lambda item: item["x"])

    return {
        "frame": frame,
        "left-door": doors[0],
        "right-door": doors[-1],
        "note-strip": note_strip,
    }


def write_cutout(
    image: np.ndarray,
    component: dict[str, int],
    name: str,
    output_width: int,
) -> None:
    source_crop = crop_component(image, component, padding=18)
    cutout = remove_green_screen(source_crop)
    cutout = crop_alpha(cutout, padding=8)
    cutout = resize_to_width(cutout, output_width)

    target_path = TARGET_DIR / f"{name}.png"
    cv2.imwrite(str(target_path), cutout, PNG_COMPRESSION)
    print(f"wrote {target_path.relative_to(ROOT)} {cutout.shape[1]}x{cutout.shape[0]}")


def write_reveal_image() -> None:
    source = read_color(SOURCE_DIR / REVEAL_IMAGE)
    reveal = resize_to_cover(source, 840, 630)
    target_path = TARGET_DIR / "memory-garden.png"
    cv2.imwrite(str(target_path), reveal, PNG_COMPRESSION)
    print(f"wrote {target_path.relative_to(ROOT)} {reveal.shape[1]}x{reveal.shape[0]}")


def remove_green_screen(image: np.ndarray) -> np.ndarray:
    green_mask = green_screen_mask(image)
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


def green_screen_mask(image: np.ndarray) -> np.ndarray:
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    return cv2.inRange(hsv, GREEN_LOWER, GREEN_UPPER)


def foreground_mask(image: np.ndarray) -> np.ndarray:
    return cv2.bitwise_not(green_screen_mask(image))


def despill_green(image: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    bgr = image.astype(np.float32)
    blue = bgr[:, :, 0]
    green = bgr[:, :, 1]
    red = bgr[:, :, 2]
    spill = np.maximum(green - np.maximum(red, blue), 0)
    edge_strength = (alpha.astype(np.float32) / 255.0) * (
        1 - np.abs(alpha.astype(np.float32) / 255.0 - 0.5)
    )
    bgr[:, :, 1] = np.clip(green - spill * (0.88 + edge_strength), 0, 255)
    return bgr.astype(np.uint8)


def crop_component(
    image: np.ndarray,
    component: dict[str, int],
    padding: int,
) -> np.ndarray:
    x0 = max(0, component["x"] - padding)
    y0 = max(0, component["y"] - padding)
    x1 = min(image.shape[1], component["x"] + component["width"] + padding)
    y1 = min(image.shape[0], component["y"] + component["height"] + padding)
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
