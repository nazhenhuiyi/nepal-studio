from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "calendar-tear"
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)
    write_png(TARGET_DIR / "paper-page.png", make_paper_page())
    write_png(TARGET_DIR / "calendar-paper.png", make_calendar_paper())
    write_png(TARGET_DIR / "binding-strip.png", make_binding_strip())


def make_paper_page() -> np.ndarray:
    image = solid_bgr(720, 960, (215, 229, 239))
    add_paper_noise(image, strength=10)

    for y in range(80, 900, 34):
        cv2.line(image, (74, y), (650, y + 8), (201, 210, 218), 1, cv2.LINE_AA)

    cv2.ellipse(image, (360, 232), (270, 160), 0, 0, 360, (228, 237, 244), -1, cv2.LINE_AA)
    cv2.addWeighted(
        image,
        0.92,
        solid_bgr(720, 960, (206, 219, 235)),
        0.08,
        0,
        image,
    )
    return image


def make_calendar_paper() -> np.ndarray:
    image = solid_rgba(512, 492, (246, 234, 206, 255))
    add_rgba_noise(image, strength=12)
    cv2.rectangle(image, (22, 20), (490, 470), (255, 247, 224, 255), -1, cv2.LINE_AA)
    cv2.rectangle(image, (22, 20), (490, 470), (194, 155, 100, 130), 2, cv2.LINE_AA)
    cv2.rectangle(image, (22, 20), (490, 84), (197, 73, 64, 255), -1, cv2.LINE_AA)
    cv2.rectangle(image, (22, 84), (490, 88), (116, 63, 45, 70), -1, cv2.LINE_AA)

    for x in range(58, 468, 66):
        cv2.circle(image, (x, 52), 10, (119, 52, 45, 210), -1, cv2.LINE_AA)
        cv2.circle(image, (x, 52), 5, (238, 218, 180, 255), -1, cv2.LINE_AA)

    for row, y in enumerate(range(136, 412, 52)):
        for col, x in enumerate(range(70, 456, 64)):
            color = (163, 137, 102, 95)
            if (row + col) % 6 == 0:
                color = (195, 76, 66, 120)
            cv2.circle(image, (x, y), 3, color, -1, cv2.LINE_AA)
            cv2.line(image, (x - 18, y + 22), (x + 18, y + 22), (204, 178, 132, 62), 1, cv2.LINE_AA)

    add_torn_bottom(image)
    return image


def make_binding_strip() -> np.ndarray:
    image = np.zeros((88, 540, 4), dtype=np.uint8)
    rounded_rect(image, (12, 18), (528, 70), 18, (171, 70, 62, 255), -1)
    rounded_rect(image, (18, 24), (522, 48), 12, (211, 99, 86, 255), -1)
    cv2.line(image, (30, 68), (510, 68), (91, 48, 42, 110), 2, cv2.LINE_AA)

    for x in range(54, 500, 72):
        cv2.circle(image, (x, 48), 13, (113, 55, 47, 210), -1, cv2.LINE_AA)
        cv2.circle(image, (x, 48), 7, (245, 221, 179, 255), -1, cv2.LINE_AA)
        cv2.line(image, (x, 18), (x, 48), (114, 62, 45, 120), 3, cv2.LINE_AA)

    add_rgba_noise(image, strength=5, alpha_threshold=1)
    return image


def add_torn_bottom(image: np.ndarray) -> None:
    points = []
    for index, x in enumerate(range(22, 491, 20)):
        y = 470 + (index % 3 - 1) * 5
        points.append((x, y))
    points.extend([(490, 492), (22, 492)])
    mask = np.zeros(image.shape[:2], dtype=np.uint8)
    cv2.fillPoly(mask, [np.array(points, dtype=np.int32)], 255)
    image[mask > 0, 3] = 0


def rounded_rect(
    image: np.ndarray,
    top_left: tuple[int, int],
    bottom_right: tuple[int, int],
    radius: int,
    color: tuple[int, int, int, int],
    thickness: int,
) -> None:
    x0, y0 = top_left
    x1, y1 = bottom_right
    cv2.rectangle(image, (x0 + radius, y0), (x1 - radius, y1), color, thickness, cv2.LINE_AA)
    cv2.rectangle(image, (x0, y0 + radius), (x1, y1 - radius), color, thickness, cv2.LINE_AA)
    cv2.circle(image, (x0 + radius, y0 + radius), radius, color, thickness, cv2.LINE_AA)
    cv2.circle(image, (x1 - radius, y0 + radius), radius, color, thickness, cv2.LINE_AA)
    cv2.circle(image, (x0 + radius, y1 - radius), radius, color, thickness, cv2.LINE_AA)
    cv2.circle(image, (x1 - radius, y1 - radius), radius, color, thickness, cv2.LINE_AA)


def solid_bgr(width: int, height: int, color: tuple[int, int, int]) -> np.ndarray:
    return np.full((height, width, 3), np.array(color, dtype=np.uint8), dtype=np.uint8)


def solid_rgba(width: int, height: int, color: tuple[int, int, int, int]) -> np.ndarray:
    return np.full((height, width, 4), np.array(color, dtype=np.uint8), dtype=np.uint8)


def add_paper_noise(image: np.ndarray, strength: int) -> None:
    noise = np.random.default_rng(520).integers(-strength, strength + 1, image.shape, dtype=np.int16)
    image[:] = np.clip(image.astype(np.int16) + noise, 0, 255).astype(np.uint8)


def add_rgba_noise(image: np.ndarray, strength: int, alpha_threshold: int = 0) -> None:
    rgb = image[:, :, :3]
    mask = image[:, :, 3] > alpha_threshold
    noise = np.random.default_rng(520).integers(-strength, strength + 1, rgb.shape, dtype=np.int16)
    rgb[mask] = np.clip(rgb.astype(np.int16)[mask] + noise[mask], 0, 255).astype(np.uint8)


def write_png(path: Path, image: np.ndarray) -> None:
    output = image
    if image.shape[2] == 3:
        output = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
    elif image.shape[2] == 4:
        output = cv2.cvtColor(image, cv2.COLOR_RGBA2BGRA)
    cv2.imwrite(str(path), output, PNG_COMPRESSION)
    print(f"wrote {path.relative_to(ROOT)} {image.shape[1]}x{image.shape[0]}")


if __name__ == "__main__":
    main()
