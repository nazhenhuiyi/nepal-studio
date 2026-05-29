#!/usr/bin/env python3
"""Remove a flat chroma-key background and write an alpha PNG/WebP.

This helper is intentionally project-skill local. It is used after Codex
image_gen creates an asset on a removable solid background such as #00ff00.
"""

from __future__ import annotations

import argparse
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
        die(
            "OpenCV and NumPy are required for this skill's local cutout helper."
        )
    return cv2, np


def parse_rgb(value: str):
    match = re.fullmatch(r"#?([0-9a-fA-F]{6})", value.strip())
    if not match:
        die("key color must be a hex RGB value like #00ff00.")
    raw = match.group(1)
    return tuple(int(raw[index : index + 2], 16) for index in (0, 2, 4))


def validate_args(args: argparse.Namespace) -> None:
    if args.transparent_threshold < 0 or args.transparent_threshold > 255:
        die("--transparent-threshold must be between 0 and 255.")
    if args.opaque_threshold < 0 or args.opaque_threshold > 255:
        die("--opaque-threshold must be between 0 and 255.")
    if args.transparent_threshold >= args.opaque_threshold:
        die("--transparent-threshold must be lower than --opaque-threshold.")
    if args.edge_contract < 0 or args.edge_contract > 16:
        die("--edge-contract must be between 0 and 16.")
    if args.edge_feather < 0 or args.edge_feather > 32:
        die("--edge-feather must be between 0 and 32.")
    if args.padding < 0 or args.padding > 512:
        die("--padding must be between 0 and 512.")
    if not Path(args.input).exists():
        die(f"Input image not found: {args.input}")
    out = Path(args.out)
    if out.suffix.lower() not in {".png", ".webp"}:
        die("--out must end in .png or .webp so alpha is preserved.")
    if out.exists() and not args.force:
        die(f"Output already exists: {out} (use --force to overwrite)")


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


def smoothstep(value):
    _cv2, np = load_cv2()
    clipped = np.clip(value, 0.0, 1.0)
    return clipped * clipped * (3.0 - 2.0 * clipped)


def build_alpha(bgr, key_bgr, transparent_threshold: float, opaque_threshold: float):
    _cv2, np = load_cv2()
    distance = np.max(np.abs(bgr.astype(np.float32) - key_bgr), axis=2)
    ratio = (distance - transparent_threshold) / (
        opaque_threshold - transparent_threshold
    )
    return np.clip(smoothstep(ratio) * 255.0, 0, 255).astype(np.uint8)


def despill(bgr, key_bgr, alpha):
    _cv2, np = load_cv2()
    key_max = float(np.max(key_bgr))
    spill_channels = [
        index
        for index, value in enumerate(key_bgr)
        if value >= key_max - 16 and value >= 128
    ]
    if not spill_channels:
        return bgr

    output = bgr.astype(np.float32)
    non_spill = [index for index in range(3) if index not in spill_channels]
    cap = np.max(output[:, :, non_spill], axis=2) if non_spill else 0
    edge = (alpha > 0) & (alpha < 252)
    for channel in spill_channels:
        output[:, :, channel] = np.where(
            edge & (output[:, :, channel] > cap),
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


def remove_chroma_key(args: argparse.Namespace) -> None:
    cv2, np = load_cv2()
    image = read_bgra(Path(args.input))
    bgr = image[:, :, :3]
    source_alpha = image[:, :, 3]
    key_bgr = sample_key_bgr(bgr, args.auto_key, parse_rgb(args.key_color))
    alpha = build_alpha(
        bgr,
        key_bgr,
        args.transparent_threshold,
        args.opaque_threshold,
    )
    alpha = np.minimum(alpha, source_alpha)

    if args.edge_contract:
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        for _ in range(args.edge_contract):
            alpha = cv2.erode(alpha, kernel)
    if args.edge_feather:
        alpha = cv2.GaussianBlur(alpha, (0, 0), args.edge_feather)

    output_bgr = despill(bgr, key_bgr, alpha) if args.despill else bgr
    output = np.dstack([output_bgr, alpha])
    if args.crop_alpha:
        output = crop_alpha(output, args.padding)

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    if not cv2.imwrite(str(out), output, [cv2.IMWRITE_PNG_COMPRESSION, 9]):
        die(f"Could not write image: {out}")

    total = int(alpha.size)
    transparent = int(np.count_nonzero(alpha == 0))
    partial = int(np.count_nonzero((alpha > 0) & (alpha < 255)))
    key_rgb = tuple(int(round(value)) for value in key_bgr[::-1])
    print(f"Wrote {out}")
    print(f"Key color: #{key_rgb[0]:02x}{key_rgb[1]:02x}{key_rgb[2]:02x}")
    print(f"Transparent pixels: {transparent}/{total}")
    print(f"Partially transparent pixels: {partial}/{total}")
    if transparent == 0:
        print("Warning: no transparent pixels found.", file=sys.stderr)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Remove a flat chroma-key background with OpenCV."
    )
    parser.add_argument("--input", required=True, help="Input image path.")
    parser.add_argument("--out", required=True, help="Output .png or .webp path.")
    parser.add_argument("--key-color", default="#00ff00", help="Fallback key color.")
    parser.add_argument(
        "--auto-key",
        choices=["none", "corners", "border"],
        default="border",
        help="Sample the key color from image borders, corners, or not at all.",
    )
    parser.add_argument("--transparent-threshold", type=float, default=18.0)
    parser.add_argument("--opaque-threshold", type=float, default=112.0)
    parser.add_argument("--edge-contract", type=int, default=0)
    parser.add_argument("--edge-feather", type=float, default=0.35)
    parser.add_argument("--despill", action="store_true")
    parser.add_argument("--crop-alpha", action="store_true")
    parser.add_argument("--padding", type=int, default=16)
    parser.add_argument("--force", action="store_true")
    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()
    validate_args(args)
    remove_chroma_key(args)


if __name__ == "__main__":
    main()
