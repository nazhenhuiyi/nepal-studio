#!/usr/bin/env python3
"""Shared OpenCV chroma-key helpers for Nepal memory asset generation."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re
import sys


def die(message: str, code: int = 1) -> None:
    print(f"Error: {message}", file=sys.stderr)
    raise SystemExit(code)


def load_cv2():
    try:
        import cv2
        import numpy as np
    except ImportError:
        die("OpenCV and NumPy are required for this skill's cutout helpers.")
    return cv2, np


def load_pymatting():
    try:
        from pymatting import estimate_alpha_cf, estimate_foreground_cf
    except ImportError:
        requirements = Path(__file__).with_name("requirements-cutout.txt")
        die(
            "PyMatting is required for chroma-key cutout edge cleanup. "
            "Install the cutout dependencies into the Python environment used "
            "to run this helper:\n"
            f"python3 -m pip install -r {requirements}\n"
            "If system Python is externally managed, create and activate a "
            "virtualenv first."
        )
    return estimate_alpha_cf, estimate_foreground_cf


def parse_rgb(value: str):
    match = re.fullmatch(r"#?([0-9a-fA-F]{6})", value.strip())
    if not match:
        die("key color must be a hex RGB value like #00ff00.")
    raw = match.group(1)
    return tuple(int(raw[index : index + 2], 16) for index in (0, 2, 4))


def read_bgra(path: Path):
    cv2, np = load_cv2()
    image = cv2.imread(str(path), cv2.IMREAD_UNCHANGED)
    if image is None:
        die(f"Could not read image: {path}")
    if image.ndim == 2:
        image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGRA)
    elif image.shape[2] == 3:
        alpha = np.full(image.shape[:2], 255, dtype=np.uint8)
        image = np.dstack([image, alpha])
    elif image.shape[2] == 4:
        image = image.copy()
    else:
        die("Unsupported image channel count.")
    return image


def sample_key_bgr(bgr, mode: str, key_rgb: tuple[int, int, int]):
    _cv2, np = load_cv2()
    if mode == "none":
        red, green, blue = key_rgb
        return np.array([blue, green, red], dtype=np.float32)

    height, width = bgr.shape[:2]
    samples = []
    if mode == "corners":
        patch = max(1, min(width, height, 16))
        boxes = [
            (0, 0, patch, patch),
            (width - patch, 0, width, patch),
            (0, height - patch, patch, height),
            (width - patch, height - patch, width, height),
        ]
        for left, top, right, bottom in boxes:
            samples.append(bgr[top:bottom, left:right].reshape(-1, 3))
    else:
        band = max(1, min(width, height, 8))
        samples.extend(
            [
                bgr[:band, :, :].reshape(-1, 3),
                bgr[height - band :, :, :].reshape(-1, 3),
                bgr[:, :band, :].reshape(-1, 3),
                bgr[:, width - band :, :].reshape(-1, 3),
            ]
        )

    merged = np.concatenate(samples, axis=0)
    if merged.size == 0:
        die("Could not sample background key color.")
    return np.median(merged.astype(np.float32), axis=0)


def color_distance(bgr, key_bgr):
    _cv2, np = load_cv2()
    return np.max(np.abs(bgr.astype(np.float32) - key_bgr), axis=2)


def smoothstep(value):
    _cv2, np = load_cv2()
    clipped = np.clip(value, 0.0, 1.0)
    return clipped * clipped * (3.0 - 2.0 * clipped)


def build_alpha(bgr, key_bgr, transparent_threshold: float, opaque_threshold: float):
    _cv2, np = load_cv2()
    distance = color_distance(bgr, key_bgr)
    ratio = (distance - transparent_threshold) / (
        opaque_threshold - transparent_threshold
    )
    return np.clip(smoothstep(ratio) * 255.0, 0, 255).astype(np.uint8)


def build_external_alpha(
    bgr,
    source_alpha,
    key_bgr,
    transparent_threshold: float,
    opaque_threshold: float,
):
    external_mask = external_background_mask(bgr, key_bgr, opaque_threshold)
    internal_mask = internal_key_hole_mask(
        bgr,
        key_bgr,
        transparent_threshold,
        opaque_threshold,
        external_mask,
    )
    background_mask = external_mask | internal_mask

    return estimate_clean_alpha(
        bgr,
        source_alpha,
        background_mask,
    )


def estimate_clean_alpha(
    bgr,
    source_alpha,
    background_mask,
    unknown_iterations: int = 7,
):
    cv2, np = load_cv2()
    if not np.any(background_mask):
        return source_alpha.copy()

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    unknown = (
        cv2.dilate(
            background_mask.astype(np.uint8),
            kernel,
            iterations=unknown_iterations,
        )
        > 0
    ) & (~background_mask) & (source_alpha > 8)

    alpha = source_alpha.copy().astype(np.float64) / 255.0
    alpha[background_mask | (source_alpha <= 8)] = 0.0
    if not np.any(unknown):
        return np.clip(alpha * 255.0, 0, 255).astype(np.uint8)

    estimate_alpha_cf, _estimate_foreground_cf = load_pymatting()
    trimap = np.ones(background_mask.shape, dtype=np.float64)
    trimap[background_mask | (source_alpha <= 8)] = 0.0
    trimap[unknown] = 0.5
    rgb = bgr[:, :, ::-1].astype(np.float64) / 255.0
    alpha_estimate = estimate_alpha_cf(rgb, trimap)
    alpha[unknown] = np.clip(alpha_estimate[unknown], 0.0, 1.0)
    return np.clip(alpha * 255.0, 0, 255).astype(np.uint8)


def external_background_mask(bgr, key_bgr, threshold: float):
    cv2, np = load_cv2()
    candidate = (color_distance(bgr, key_bgr) <= threshold).astype(np.uint8)
    if not np.any(candidate):
        return candidate.astype(bool)

    labels_count, labels = cv2.connectedComponents(candidate, connectivity=8)
    if labels_count <= 1:
        return candidate.astype(bool)

    border_labels = np.unique(
        np.concatenate(
            [
                labels[0, :],
                labels[-1, :],
                labels[:, 0],
                labels[:, -1],
            ]
        )
    )
    border_labels = border_labels[border_labels != 0]
    if border_labels.size == 0:
        return np.zeros(candidate.shape, dtype=bool)
    return np.isin(labels, border_labels) & (candidate > 0)


def internal_key_hole_mask(
    bgr,
    key_bgr,
    transparent_threshold: float,
    opaque_threshold: float,
    external_background,
):
    cv2, np = load_cv2()
    distance = color_distance(bgr, key_bgr)
    core = (distance <= transparent_threshold) & (~external_background)
    if not np.any(core):
        return np.zeros(core.shape, dtype=bool)

    labels_count, labels, stats, _centroids = cv2.connectedComponentsWithStats(
        core.astype(np.uint8),
        connectivity=8,
    )
    if labels_count <= 1:
        return np.zeros(core.shape, dtype=bool)

    height, width = core.shape
    core_mask = np.zeros(core.shape, dtype=bool)
    min_area = max(4, int(round(height * width * 0.000002)))
    max_area = max(64, int(round(height * width * 0.08)))

    for label in range(1, labels_count):
        x = int(stats[label, cv2.CC_STAT_LEFT])
        y = int(stats[label, cv2.CC_STAT_TOP])
        w = int(stats[label, cv2.CC_STAT_WIDTH])
        h = int(stats[label, cv2.CC_STAT_HEIGHT])
        area = int(stats[label, cv2.CC_STAT_AREA])
        touches_canvas = x <= 0 or y <= 0 or x + w >= width or y + h >= height
        if touches_canvas or area < min_area or area > max_area:
            continue
        core_mask |= labels == label

    if not np.any(core_mask):
        return np.zeros(core.shape, dtype=bool)

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    expanded = cv2.dilate(core_mask.astype(np.uint8), kernel, iterations=2) > 0
    return expanded & (distance <= opaque_threshold) & (~external_background)


def alpha_boundary_mask(alpha, foreground_threshold: int = 8, dilate_iterations: int = 3):
    cv2, np = load_cv2()
    foreground = alpha > foreground_threshold
    background = (~foreground).astype(np.uint8)
    if not np.any(background):
        return np.zeros(alpha.shape, dtype=bool)

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    dilated = cv2.dilate(background, kernel, iterations=dilate_iterations)
    return (dilated > 0) & foreground


def strip_low_chroma_edge_halo(
    bgr,
    alpha,
    max_iterations: int = 6,
    min_alpha: int = 160,
):
    cv2, np = load_cv2()
    output = alpha.copy()
    if output.ndim != 2:
        return output

    bgr_int = bgr.astype(np.int16)
    channel_min = np.min(bgr_int, axis=2)
    channel_max = np.max(bgr_int, axis=2)
    chroma = channel_max - channel_min
    low_chroma_midtone = (
        (chroma <= 72)
        & (channel_max >= 88)
        & (channel_max < 232)
        & (channel_min < 224)
    )

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    for _index in range(max_iterations):
        foreground = output > 8
        if not np.any(foreground):
            break
        boundary = (
            cv2.dilate((~foreground).astype(np.uint8), kernel, iterations=1) > 0
        ) & foreground
        halo = boundary & (output >= min_alpha) & low_chroma_midtone
        if not np.any(halo):
            break
        output[halo] = 0

    return output


def outer_edge_mask(alpha, foreground_threshold: int = 8, dilate_iterations: int = 2):
    cv2, np = load_cv2()
    foreground = alpha > foreground_threshold
    background = (~foreground).astype(np.uint8)

    labels_count, labels = cv2.connectedComponents(background, connectivity=8)
    if labels_count <= 1:
        external_background = background.astype(bool)
    else:
        border_labels = np.unique(
            np.concatenate(
                [
                    labels[0, :],
                    labels[-1, :],
                    labels[:, 0],
                    labels[:, -1],
                ]
            )
        )
        border_labels = border_labels[border_labels != 0]
        external_background = np.isin(labels, border_labels) & (background > 0)

    if not np.any(external_background):
        return np.zeros(alpha.shape, dtype=bool)

    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    dilated = cv2.dilate(
        external_background.astype(np.uint8),
        kernel,
        iterations=dilate_iterations,
    )
    return (dilated > 0) & foreground


def spill_channel_indexes(key_bgr):
    _cv2, np = load_cv2()
    key_max = float(np.max(key_bgr))
    return [
        index
        for index, value in enumerate(key_bgr)
        if value >= key_max - 16 and value >= 128
    ]


def neutral_key_tint_mask(bgr, key_bgr, edge):
    _cv2, np = load_cv2()
    spill_channels = spill_channel_indexes(key_bgr)
    if len(spill_channels) != 1:
        return np.zeros(edge.shape, dtype=bool)

    non_spill = [index for index in range(3) if index not in spill_channels]
    if len(non_spill) != 2:
        return np.zeros(edge.shape, dtype=bool)

    channel_min = np.min(bgr, axis=2)
    channel_max = np.max(bgr, axis=2)
    low_saturation = channel_max - channel_min <= 72
    non_spill_close = (
        np.abs(bgr[:, :, non_spill[0]] - bgr[:, :, non_spill[1]]) <= 24
    )
    key_bias = bgr[:, :, spill_channels[0]] > np.min(bgr[:, :, non_spill], axis=2) + 3
    return edge & low_saturation & non_spill_close & key_bias


def key_tint_mask(bgr, key_bgr, edge, threshold: float = 8.0):
    _cv2, np = load_cv2()
    spill_channels = spill_channel_indexes(key_bgr)
    if not spill_channels:
        return np.zeros(edge.shape, dtype=bool)

    non_spill = [index for index in range(3) if index not in spill_channels]
    cap = np.max(bgr[:, :, non_spill], axis=2) if non_spill else 0
    spill = neutral_key_tint_mask(bgr, key_bgr, edge)

    for channel in spill_channels:
        spill |= bgr[:, :, channel] > cap + threshold

    return edge & spill


def despill(bgr, key_bgr, alpha):
    _cv2, np = load_cv2()
    spill_channels = spill_channel_indexes(key_bgr)
    if not spill_channels:
        return bgr

    output = bgr.astype(np.float32)
    non_spill = [index for index in range(3) if index not in spill_channels]
    cap = np.max(output[:, :, non_spill], axis=2) if non_spill else 0
    edge = alpha_boundary_mask(alpha)
    neutral_tint = neutral_key_tint_mask(output, key_bgr, edge)
    if np.any(neutral_tint):
        neutral = np.max(output, axis=2)
        for channel in range(3):
            output[:, :, channel] = np.where(
                neutral_tint,
                neutral,
                output[:, :, channel],
            )

    for channel in spill_channels:
        output[:, :, channel] = np.where(
            edge & (output[:, :, channel] > cap + 8),
            cap,
            output[:, :, channel],
        )
    return np.clip(output, 0, 255).astype(np.uint8)


def estimate_clean_foreground_bgr(bgr, alpha):
    _estimate_alpha_cf, estimate_foreground_cf = load_pymatting()
    _cv2, np = load_cv2()
    rgb = bgr[:, :, ::-1].astype(np.float64) / 255.0
    alpha_float = alpha.astype(np.float64) / 255.0
    foreground_rgb = estimate_foreground_cf(rgb, alpha_float)
    foreground_rgb = np.clip(foreground_rgb, 0.0, 1.0)
    return (foreground_rgb[:, :, ::-1] * 255.0).astype(np.float32)


def clean_boundary_rgb(bgr, key_bgr, alpha):
    _cv2, np = load_cv2()
    boundary = alpha_boundary_mask(alpha)
    if not np.any(boundary):
        output = bgr.copy()
        output[alpha <= 8] = 0
        return output

    foreground_bgr = estimate_clean_foreground_bgr(bgr, alpha)
    output = bgr.astype(np.float32)
    output[boundary] = foreground_bgr[boundary]
    output = despill(output, key_bgr, alpha).astype(np.float32)
    tint = key_tint_mask(output, key_bgr, boundary)
    if np.any(tint):
        luminance = (
            0.114 * output[:, :, 0]
            + 0.587 * output[:, :, 1]
            + 0.299 * output[:, :, 2]
        )
        for channel in range(3):
            output[:, :, channel] = np.where(tint, luminance, output[:, :, channel])
    partial_boundary = boundary & (alpha < 252)
    channel_min = np.min(output, axis=2)
    channel_max = np.max(output, axis=2)
    low_chroma_light_edge = partial_boundary & (channel_max - channel_min <= 80) & (
        channel_max >= 120
    )
    if np.any(low_chroma_light_edge):
        luminance = (
            0.114 * output[:, :, 0]
            + 0.587 * output[:, :, 1]
            + 0.299 * output[:, :, 2]
        )
        for channel in range(3):
            output[:, :, channel] = np.where(
                low_chroma_light_edge,
                luminance,
                output[:, :, channel],
            )
    output[alpha <= 8] = 0
    return np.clip(output, 0, 255).astype(np.uint8)


def crop_alpha(bgra, padding: int):
    cv2, np = load_cv2()
    alpha = bgra[:, :, 3]
    points = cv2.findNonZero((alpha > 8).astype(np.uint8))
    if points is None:
        return bgra
    x, y, width, height = cv2.boundingRect(points)
    top = max(0, y - padding)
    left = max(0, x - padding)
    bottom = min(bgra.shape[0], y + height + padding)
    right = min(bgra.shape[1], x + width + padding)
    return bgra[top:bottom, left:right]


@dataclass(frozen=True)
class ChromaKeyOptions:
    auto_key: str = "border"
    crop_alpha: bool = True
    edge_contract: int = 0
    edge_feather: float = 0.35
    key_color: str = "#00ff00"
    opaque_threshold: float = 112.0
    padding: int = 16
    transparent_threshold: float = 18.0


def remove_chroma_key_image(image, args):
    _cv2, np = load_cv2()
    bgr = image[:, :, :3]
    source_alpha = image[:, :, 3]
    key_bgr = sample_key_bgr(bgr, args.auto_key, parse_rgb(args.key_color))
    alpha = build_external_alpha(
        bgr,
        source_alpha,
        key_bgr,
        args.transparent_threshold,
        args.opaque_threshold,
    )

    if args.edge_contract:
        cv2, _np = load_cv2()
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        for _ in range(args.edge_contract):
            alpha = cv2.erode(alpha, kernel)
    alpha = strip_low_chroma_edge_halo(bgr, alpha)
    if args.edge_feather:
        cv2, _np = load_cv2()
        alpha = cv2.GaussianBlur(alpha, (0, 0), args.edge_feather)
    alpha = strip_low_chroma_edge_halo(bgr, alpha, min_alpha=80)
    alpha = np.where(alpha <= 8, 0, alpha).astype(np.uint8)

    output_bgr = clean_boundary_rgb(bgr, key_bgr, alpha)
    output = np.dstack([output_bgr, alpha])
    if args.crop_alpha:
        output = crop_alpha(output, args.padding)
    return output, key_bgr


@dataclass(frozen=True)
class AlphaStats:
    corner_alphas: tuple[int, int, int, int]
    has_alpha: bool
    height: int
    opaque_pixels: int
    partial_pixels: int
    total_pixels: int
    transparent_pixels: int
    width: int


def alpha_stats(bgra) -> AlphaStats:
    _cv2, np = load_cv2()
    height, width = bgra.shape[:2]
    has_alpha = bgra.ndim == 3 and bgra.shape[2] == 4
    if not has_alpha:
        total = width * height
        return AlphaStats(
            corner_alphas=(255, 255, 255, 255),
            has_alpha=False,
            height=height,
            opaque_pixels=total,
            partial_pixels=0,
            total_pixels=total,
            transparent_pixels=0,
            width=width,
        )

    alpha = bgra[:, :, 3]
    return AlphaStats(
        corner_alphas=(
            int(alpha[0, 0]),
            int(alpha[0, width - 1]),
            int(alpha[height - 1, 0]),
            int(alpha[height - 1, width - 1]),
        ),
        has_alpha=True,
        height=height,
        opaque_pixels=int(np.count_nonzero(alpha == 255)),
        partial_pixels=int(np.count_nonzero((alpha > 0) & (alpha < 255))),
        total_pixels=int(alpha.size),
        transparent_pixels=int(np.count_nonzero(alpha == 0)),
        width=width,
    )


def ensure_usable_alpha(bgra, label: str) -> AlphaStats:
    stats = alpha_stats(bgra)
    if not stats.has_alpha:
        die(f"{label} must have an alpha channel.")
    if stats.transparent_pixels + stats.partial_pixels == 0:
        die(f"{label} has no transparent pixels.")
    if any(alpha > 8 for alpha in stats.corner_alphas):
        die(f"{label} must have transparent corners.")
    return stats


def green_residue_pixels(bgra, key_bgr, threshold: float = 42.0) -> int:
    _cv2, np = load_cv2()
    if bgra.ndim != 3 or bgra.shape[2] < 4:
        return 0
    opaque = bgra[:, :, 3] > 32
    near_key = color_distance(bgra[:, :, :3], key_bgr) <= threshold
    return int(np.count_nonzero(opaque & near_key))


def near_key_nontransparent_pixels(bgra, key_bgr, threshold: float = 18.0) -> int:
    return green_residue_pixels(bgra, key_bgr, threshold)


def transparent_rgb_residue_pixels(bgra) -> int:
    _cv2, np = load_cv2()
    if bgra.ndim != 3 or bgra.shape[2] < 4:
        return 0
    transparent = bgra[:, :, 3] <= 8
    rgb_nonzero = np.any(bgra[:, :, :3] != 0, axis=2)
    return int(np.count_nonzero(transparent & rgb_nonzero))


def edge_key_tint_pixels(bgra, key_bgr, threshold: float = 8.0) -> int:
    _cv2, np = load_cv2()
    if bgra.ndim != 3 or bgra.shape[2] < 4:
        return 0

    bgr = bgra[:, :, :3].astype(np.float32)
    alpha = bgra[:, :, 3]
    edge = alpha_boundary_mask(alpha)
    return int(np.count_nonzero(key_tint_mask(bgr, key_bgr, edge, threshold)))


def edge_spill_pixels(bgra, key_bgr, threshold: float = 8.0) -> int:
    return edge_key_tint_pixels(bgra, key_bgr, threshold)


def key_rgb_string(key_bgr) -> str:
    key_rgb = tuple(int(round(value)) for value in key_bgr[::-1])
    return f"#{key_rgb[0]:02x}{key_rgb[1]:02x}{key_rgb[2]:02x}"
