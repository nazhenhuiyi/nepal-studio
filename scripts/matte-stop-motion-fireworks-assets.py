from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "assets" / "mechanisms" / "stop-motion-fireworks" / "source"
TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "stop-motion-fireworks"

BACKGROUND_ASSET = ("paper-page", "paper-page.png", 720, 960)
CUTOUT_SHEET = "cutout-sheet-chroma.png"
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]
GREEN_LOWER = np.array([45, 70, 70])
GREEN_UPPER = np.array([92, 255, 255])
SCRAP_TARGET_COUNT = 12


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)
    write_background_asset()

    sheet = read_color(SOURCE_DIR / CUTOUT_SHEET)
    components = extract_components(sheet)
    named, scraps = classify_components(components)

    write_named_cutout(sheet, named["fuse-strip"], "fuse-strip")
    write_named_cutout(sheet, named["film-timeline"], "film-timeline")
    write_named_cutout(sheet, named["final-seal"], "final-seal")
    write_scrap_cutouts(sheet, scraps)


def write_background_asset() -> None:
    name, source_name, output_width, output_height = BACKGROUND_ASSET
    source = read_color(SOURCE_DIR / source_name)
    background = resize_to_cover(source, output_width, output_height)
    target_path = TARGET_DIR / f"{name}.png"
    cv2.imwrite(str(target_path), background, PNG_COMPRESSION)
    print(
        f"wrote {target_path.relative_to(ROOT)} "
        f"{background.shape[1]}x{background.shape[0]}"
    )


def extract_components(image: np.ndarray) -> list[dict[str, int]]:
    mask = foreground_mask(image)
    mask = cv2.morphologyEx(
        mask,
        cv2.MORPH_OPEN,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)),
        iterations=1,
    )
    mask = cv2.morphologyEx(
        mask,
        cv2.MORPH_CLOSE,
        cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5)),
        iterations=1,
    )

    count, _labels, stats, _centroids = cv2.connectedComponentsWithStats(mask, 8)
    components: list[dict[str, int]] = []

    for index in range(1, count):
        x, y, width, height, area = stats[index]
        if area < 500:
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

    if len(components) < 3:
        raise RuntimeError("Expected at least three cutout components in source sheet.")

    return components


def classify_components(
    components: list[dict[str, int]],
) -> tuple[dict[str, dict[str, int]], list[dict[str, int]]]:
    sorted_by_width = sorted(components, key=lambda item: item["width"], reverse=True)
    film_timeline = sorted_by_width[0]
    fuse_strip = sorted_by_width[1]
    remaining = [
        component
        for component in components
        if component is not film_timeline and component is not fuse_strip
    ]
    final_seal = max(remaining, key=lambda item: item["area"])
    scraps = [
        component
        for component in remaining
        if component is not final_seal and component["area"] >= 900
    ]
    scraps = sorted(scraps, key=lambda item: (item["y"], item["x"]))

    return (
        {
            "film-timeline": film_timeline,
            "fuse-strip": fuse_strip,
            "final-seal": final_seal,
        },
        scraps,
    )


def write_named_cutout(
    image: np.ndarray,
    component: dict[str, int],
    name: str,
) -> None:
    source_crop = crop_component(image, component, padding=28)
    source_path = SOURCE_DIR / f"{name}-chroma.png"
    cv2.imwrite(str(source_path), source_crop, PNG_COMPRESSION)

    cutout = remove_green_screen(source_crop)
    cutout = crop_alpha(cutout, padding=12)
    target_path = TARGET_DIR / f"{name}.png"
    cv2.imwrite(str(target_path), cutout, PNG_COMPRESSION)
    print(f"wrote {target_path.relative_to(ROOT)} {cutout.shape[1]}x{cutout.shape[0]}")


def write_scrap_cutouts(image: np.ndarray, scraps: list[dict[str, int]]) -> None:
    scrap_sources: list[np.ndarray] = []

    for component in scraps[:SCRAP_TARGET_COUNT]:
        scrap_sources.append(crop_component(image, component, padding=18))

    while len(scrap_sources) < SCRAP_TARGET_COUNT:
        scrap_sources.append(create_fallback_scrap(len(scrap_sources)))

    source_sheet = build_source_sheet(scrap_sources)
    cv2.imwrite(str(SOURCE_DIR / "spark-scraps-chroma.png"), source_sheet, PNG_COMPRESSION)

    for index, scrap_source in enumerate(scrap_sources[:SCRAP_TARGET_COUNT], start=1):
        cutout = remove_green_screen(scrap_source)
        cutout = crop_alpha(cutout, padding=8)
        target_path = TARGET_DIR / f"spark-scrap-{index:02}.png"
        cv2.imwrite(str(target_path), cutout, PNG_COMPRESSION)
        print(f"wrote {target_path.relative_to(ROOT)} {cutout.shape[1]}x{cutout.shape[0]}")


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
    bgr[:, :, 1] = np.clip(green - spill * (0.85 + edge_strength), 0, 255)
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


def create_fallback_scrap(index: int) -> np.ndarray:
    size = 132
    green = np.array([0, 255, 0], dtype=np.uint8)
    image = np.full((size, size, 3), green, dtype=np.uint8)
    palette = [
        (58, 169, 226),
        (74, 196, 176),
        (250, 219, 93),
        (241, 117, 88),
        (244, 238, 212),
        (185, 137, 219),
    ]
    color = palette[index % len(palette)]
    center = np.array([size // 2, size // 2])
    radius_outer = 42
    radius_inner = 18
    points = []

    for point_index in range(10):
        angle = -np.pi / 2 + point_index * np.pi / 5
        radius = radius_outer if point_index % 2 == 0 else radius_inner
        point = center + np.array([np.cos(angle), np.sin(angle)]) * radius
        points.append(point.astype(np.int32))

    cv2.fillPoly(image, [np.array(points, dtype=np.int32)], color)
    cv2.polylines(image, [np.array(points, dtype=np.int32)], True, (238, 230, 199), 3)
    return image


def build_source_sheet(images: list[np.ndarray]) -> np.ndarray:
    cell = 180
    columns = 4
    rows = int(np.ceil(len(images) / columns))
    sheet = np.full((rows * cell, columns * cell, 3), (0, 255, 0), dtype=np.uint8)

    for index, image in enumerate(images):
        row = index // columns
        column = index % columns
        scale = min((cell - 36) / image.shape[1], (cell - 36) / image.shape[0], 1)
        resized = cv2.resize(
            image,
            (round(image.shape[1] * scale), round(image.shape[0] * scale)),
            interpolation=cv2.INTER_AREA,
        )
        y = row * cell + (cell - resized.shape[0]) // 2
        x = column * cell + (cell - resized.shape[1]) // 2
        sheet[y : y + resized.shape[0], x : x + resized.shape[1]] = resized

    return sheet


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


def read_color(path: Path) -> np.ndarray:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)

    if image is None:
        raise FileNotFoundError(path)

    return image


if __name__ == "__main__":
    main()
