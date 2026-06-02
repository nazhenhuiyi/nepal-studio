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
    _cv2, np = load_cv2()
    soft_alpha = build_alpha(
        bgr,
        key_bgr,
        transparent_threshold,
        opaque_threshold,
    )
    external_mask = external_background_mask(bgr, key_bgr, opaque_threshold)
    alpha = source_alpha.copy()
    alpha[external_mask] = np.minimum(
        soft_alpha[external_mask],
        source_alpha[external_mask],
    )
    return alpha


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


def despill(bgr, key_bgr, alpha):
    _cv2, np = load_cv2()
    spill_channels = spill_channel_indexes(key_bgr)
    if not spill_channels:
        return bgr

    output = bgr.astype(np.float32)
    non_spill = [index for index in range(3) if index not in spill_channels]
    cap = np.max(output[:, :, non_spill], axis=2) if non_spill else 0
    edge = outer_edge_mask(alpha)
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
    if args.edge_feather:
        cv2, _np = load_cv2()
        alpha = cv2.GaussianBlur(alpha, (0, 0), args.edge_feather)

    output_bgr = despill(bgr, key_bgr, alpha)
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


def edge_spill_pixels(bgra, key_bgr, threshold: float = 8.0) -> int:
    _cv2, np = load_cv2()
    if bgra.ndim != 3 or bgra.shape[2] < 4:
        return 0

    spill_channels = spill_channel_indexes(key_bgr)
    if not spill_channels:
        return 0

    bgr = bgra[:, :, :3].astype(np.float32)
    alpha = bgra[:, :, 3]
    edge = outer_edge_mask(alpha)
    non_spill = [index for index in range(3) if index not in spill_channels]
    cap = np.max(bgr[:, :, non_spill], axis=2) if non_spill else 0
    spill = neutral_key_tint_mask(bgr, key_bgr, edge)

    for channel in spill_channels:
        spill |= bgr[:, :, channel] > cap + threshold

    return int(np.count_nonzero(edge & spill))


def key_rgb_string(key_bgr) -> str:
    key_rgb = tuple(int(round(value)) for value in key_bgr[::-1])
    return f"#{key_rgb[0]:02x}{key_rgb[1]:02x}{key_rgb[2]:02x}"
