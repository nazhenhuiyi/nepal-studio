from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


ROOT = Path(__file__).resolve().parents[1]
TARGET_DIR = ROOT / "src" / "renderer" / "assets" / "mechanisms" / "wish-bottle"
PNG_COMPRESSION = [cv2.IMWRITE_PNG_COMPRESSION, 9]


def main() -> None:
    TARGET_DIR.mkdir(parents=True, exist_ok=True)
    write_png(TARGET_DIR / "paper-page.png", make_paper_page())
    write_png(TARGET_DIR / "bottle-back.png", make_bottle_layer(front=False))
    write_png(TARGET_DIR / "bottle-front.png", make_bottle_layer(front=True))
    write_png(TARGET_DIR / "cork.png", make_cork())
    write_png(TARGET_DIR / "scroll-paper.png", make_scroll_paper())


def make_paper_page() -> np.ndarray:
    image = solid_bgr(720, 960, (221, 231, 229))
    add_noise_bgr(image, strength=7)
    cv2.ellipse(image, (360, 438), (280, 356), 0, 0, 360, (232, 239, 235), -1, cv2.LINE_AA)
    cv2.addWeighted(image, 0.9, solid_bgr(720, 960, (224, 216, 197)), 0.1, 0, image)
    for radius, alpha_color in [(286, (238, 242, 236)), (210, (232, 235, 218)), (132, (242, 235, 199))]:
        overlay = image.copy()
        cv2.circle(overlay, (360, 514), radius, alpha_color, -1, cv2.LINE_AA)
        cv2.addWeighted(overlay, 0.065, image, 0.935, 0, image)
    for y, alpha in [(740, 0.09), (790, 0.07)]:
        overlay = image.copy()
        cv2.ellipse(overlay, (360, y), (206, 26), 0, 0, 360, (126, 154, 153), -1, cv2.LINE_AA)
        cv2.addWeighted(overlay, alpha, image, 1 - alpha, 0, image)
    return image


def make_bottle_layer(front: bool) -> np.ndarray:
    image = np.zeros((604, 460, 4), dtype=np.uint8)
    silhouette = np.zeros((604, 460), dtype=np.uint8)
    body = np.array(
        [
            (198, 86),
            (262, 86),
            (274, 190),
            (378, 290),
            (392, 502),
            (348, 570),
            (112, 570),
            (68, 502),
            (82, 290),
            (186, 190),
        ],
        dtype=np.int32,
    )
    cv2.fillPoly(silhouette, [body], 255)
    cv2.rectangle(silhouette, (190, 34), (270, 124), 255, -1, cv2.LINE_AA)
    cv2.ellipse(silhouette, (230, 34), (48, 12), 0, 0, 360, 255, -1, cv2.LINE_AA)
    cv2.GaussianBlur(silhouette, (0, 0), 1.05, dst=silhouette)

    light = vertical_gradient((604, 460), (187, 235, 238), (115, 203, 209))
    warmth = radial_alpha((604, 460), (242, 224, 176), (230, 372), 238)
    color = (light.astype(np.float32) * 0.82 + warmth.astype(np.float32) * 0.18).astype(np.uint8)
    image[:, :, :3] = color

    if front:
        image[:, :, 3] = (silhouette * 0.42).astype(np.uint8)
        cv2.polylines(image, [body], True, (72, 134, 143, 210), 7, cv2.LINE_AA)
        cv2.line(image, (176, 60), (186, 184), (72, 134, 143, 160), 6, cv2.LINE_AA)
        cv2.line(image, (284, 60), (274, 184), (72, 134, 143, 152), 6, cv2.LINE_AA)
        cv2.ellipse(image, (230, 568), (126, 24), 0, 0, 360, (70, 128, 137, 116), 4, cv2.LINE_AA)
        cv2.ellipse(image, (230, 568), (116, 16), 0, 0, 360, (234, 255, 251, 72), 2, cv2.LINE_AA)
        cv2.line(image, (148, 214), (106, 486), (255, 255, 255, 160), 13, cv2.LINE_AA)
        cv2.line(image, (330, 276), (354, 492), (255, 255, 255, 100), 8, cv2.LINE_AA)
        cv2.line(image, (186, 142), (274, 142), (255, 255, 255, 70), 5, cv2.LINE_AA)
    else:
        image[:, :, 3] = (silhouette * 0.26).astype(np.uint8)
        cv2.ellipse(image, (230, 440), (138, 78), 0, 0, 360, (106, 184, 190, 74), -1, cv2.LINE_AA)
        cv2.ellipse(image, (230, 315), (92, 42), 0, 0, 360, (238, 230, 173, 46), -1, cv2.LINE_AA)
        cv2.line(image, (124, 326), (336, 326), (75, 150, 158, 58), 2, cv2.LINE_AA)
        cv2.line(image, (108, 500), (352, 500), (75, 150, 158, 62), 2, cv2.LINE_AA)

    return crop_bottle_canvas(image)


def make_cork() -> np.ndarray:
    image = np.zeros((116, 150, 4), dtype=np.uint8)
    body = np.array([(40, 22), (108, 26), (116, 88), (32, 92)], dtype=np.int32)
    cv2.fillPoly(image, [body], (126, 88, 47, 255), cv2.LINE_AA)
    cv2.ellipse(image, (74, 25), (35, 9), 4, 0, 360, (167, 126, 75, 255), -1, cv2.LINE_AA)
    cv2.polylines(image, [body], True, (86, 58, 34, 210), 3, cv2.LINE_AA)
    for offset in [44, 58, 72, 88, 102]:
        cv2.line(image, (offset, 28), (offset - 12, 88), (194, 149, 88, 118), 3, cv2.LINE_AA)
    cv2.line(image, (44, 88), (112, 84), (76, 52, 34, 94), 4, cv2.LINE_AA)
    add_noise_rgba(image, strength=9, alpha_threshold=1)
    return image


def make_scroll_paper() -> np.ndarray:
    image = solid_rgba(532, 324, (244, 221, 171, 255))
    add_noise_rgba(image, strength=8)
    rounded_rect(image, (12, 12), (520, 312), 20, (255, 241, 201, 255), -1)
    rounded_rect(image, (12, 12), (520, 312), 20, (184, 135, 78, 118), 2)
    for y in [92, 162, 232]:
        cv2.line(image, (62, y), (470, y - 6), (189, 141, 86, 52), 1, cv2.LINE_AA)
    for x, shade in [(48, 100), (484, 82)]:
        cv2.ellipse(image, (x, 162), (28, 138), 0, 0, 360, (210, 160, 98, shade), 5, cv2.LINE_AA)
        cv2.ellipse(image, (x, 162), (16, 122), 0, 0, 360, (255, 245, 211, 62), 2, cv2.LINE_AA)
    cv2.ellipse(image, (264, 306), (190, 14), 0, 0, 360, (151, 111, 69, 36), -1, cv2.LINE_AA)
    return image


def vertical_gradient(
    shape: tuple[int, int],
    top: tuple[int, int, int],
    bottom: tuple[int, int, int],
) -> np.ndarray:
    height, width = shape
    factor = np.linspace(0, 1, height, dtype=np.float32)[:, None, None]
    top_color = np.array(top, dtype=np.float32)[None, None, :]
    bottom_color = np.array(bottom, dtype=np.float32)[None, None, :]
    return np.broadcast_to(top_color * (1 - factor) + bottom_color * factor, (height, width, 3)).copy()


def radial_alpha(
    shape: tuple[int, int],
    color: tuple[int, int, int],
    center: tuple[int, int],
    radius: int,
) -> np.ndarray:
    height, width = shape
    y, x = np.ogrid[:height, :width]
    distance = np.sqrt((x - center[0]) ** 2 + (y - center[1]) ** 2)
    strength = np.clip(1 - distance / radius, 0, 1)[:, :, None]
    return (np.array(color, dtype=np.float32)[None, None, :] * strength).astype(np.uint8)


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


def crop_bottle_canvas(image: np.ndarray) -> np.ndarray:
    # Keep front/back glass layers on the same transparent canvas so they align.
    return image[16:600, 52:408]



def solid_bgr(width: int, height: int, color: tuple[int, int, int]) -> np.ndarray:
    return np.full((height, width, 3), np.array(color, dtype=np.uint8), dtype=np.uint8)


def solid_rgba(width: int, height: int, color: tuple[int, int, int, int]) -> np.ndarray:
    return np.full((height, width, 4), np.array(color, dtype=np.uint8), dtype=np.uint8)


def add_noise_bgr(image: np.ndarray, strength: int) -> None:
    noise = np.random.default_rng(521).integers(-strength, strength + 1, image.shape, dtype=np.int16)
    image[:] = np.clip(image.astype(np.int16) + noise, 0, 255).astype(np.uint8)


def add_noise_rgba(image: np.ndarray, strength: int, alpha_threshold: int = 0) -> None:
    rgb = image[:, :, :3]
    mask = image[:, :, 3] > alpha_threshold
    noise = np.random.default_rng(521).integers(-strength, strength + 1, rgb.shape, dtype=np.int16)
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
