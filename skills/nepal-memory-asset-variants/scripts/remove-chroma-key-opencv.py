#!/usr/bin/env python3
"""Remove a flat chroma-key background and write an alpha PNG/WebP."""

from __future__ import annotations

import argparse
from pathlib import Path

from chroma_key_common import (
    die,
    ensure_usable_alpha,
    green_residue_pixels,
    key_rgb_string,
    load_cv2,
    read_bgra,
    remove_chroma_key_image,
)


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


def remove_chroma_key(args: argparse.Namespace) -> None:
    cv2, _np = load_cv2()
    output, key_bgr = remove_chroma_key_image(read_bgra(Path(args.input)), args)
    stats = ensure_usable_alpha(output, "Output image")

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    if not cv2.imwrite(str(out), output, [cv2.IMWRITE_PNG_COMPRESSION, 9]):
        die(f"Could not write image: {out}")

    residue = green_residue_pixels(output, key_bgr)
    print(f"Wrote {out}")
    print(f"Key color: {key_rgb_string(key_bgr)}")
    print(f"Transparent pixels: {stats.transparent_pixels}/{stats.total_pixels}")
    print(f"Partially transparent pixels: {stats.partial_pixels}/{stats.total_pixels}")
    if residue > max(24, stats.total_pixels // 1000):
        print(f"Warning: possible chroma-key residue pixels: {residue}")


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
