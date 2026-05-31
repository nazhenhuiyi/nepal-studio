#!/usr/bin/env python3
"""Split a chroma-key asset sheet into alpha PNG cutouts with OpenCV.

The sheet splitter is intentionally auto-first: it finds foreground units from
the external chroma-key background instead of trusting a fixed grid.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from pathlib import Path
import re

from chroma_key_common import (
    die,
    ensure_usable_alpha,
    external_background_mask,
    green_residue_pixels,
    key_rgb_string,
    load_cv2,
    parse_rgb,
    read_bgra,
    remove_chroma_key_image,
    sample_key_bgr,
)

INVALID_OUTPUT_NAME_CHARS = re.compile(r"[/\\]")


@dataclass(frozen=True)
class Component:
    area: int
    bbox: tuple[int, int, int, int]
    touched_edge: bool


@dataclass(frozen=True)
class Cutout:
    image: object
    name: str
    source_bbox: tuple[int, int, int, int]
    stats: object
    residue_pixels: int
    touched_edge: bool


def validate_args(args: argparse.Namespace) -> None:
    if args.expected_count is not None and (
        args.expected_count < 1 or args.expected_count > 20
    ):
        die("--expected-count must be between 1 and 20.")
    if args.gutter < 0 or args.gutter > 512:
        die("--gutter must be between 0 and 512.")
    if args.transparent_threshold < 0 or args.transparent_threshold > 255:
        die("--transparent-threshold must be between 0 and 255.")
    if args.opaque_threshold < 0 or args.opaque_threshold > 255:
        die("--opaque-threshold must be between 0 and 255.")
    if args.transparent_threshold >= args.opaque_threshold:
        die("--transparent-threshold must be lower than --opaque-threshold.")
    if args.background_threshold < 0 or args.background_threshold > 255:
        die("--background-threshold must be between 0 and 255.")
    if args.edge_contract < 0 or args.edge_contract > 16:
        die("--edge-contract must be between 0 and 16.")
    if args.edge_feather < 0 or args.edge_feather > 32:
        die("--edge-feather must be between 0 and 32.")
    if args.padding < 0 or args.padding > 512:
        die("--padding must be between 0 and 512.")
    if args.close_size < 0 or args.close_size > 63:
        die("--close-size must be between 0 and 63.")
    if args.dilate_iterations < 0 or args.dilate_iterations > 8:
        die("--dilate-iterations must be between 0 and 8.")
    if args.min_component_area < 0:
        die("--min-component-area must be 0 or greater.")
    if args.min_component_ratio < 0 or args.min_component_ratio > 1:
        die("--min-component-ratio must be between 0 and 1.")
    if not Path(args.input).exists():
        die(f"Input image not found: {args.input}")


def resolve_expected_count(args: argparse.Namespace) -> int | None:
    return args.expected_count


def output_names(args: argparse.Namespace, count: int) -> list[str]:
    if not args.names:
        return [
            safe_output_name(f"{args.prefix}-{index + args.start_index:02d}.png")
            for index in range(count)
        ]

    names = [name.strip() for name in args.names.split(",") if name.strip()]
    if len(names) != count:
        die("--names must contain exactly one comma-separated name per output.")
    return [
        safe_output_name(name if name.lower().endswith(".png") else f"{name}.png")
        for name in names
    ]


def safe_output_name(name: str) -> str:
    if (
        not name
        or name in {".", ".."}
        or Path(name).is_absolute()
        or Path(name).name != name
        or INVALID_OUTPUT_NAME_CHARS.search(name)
    ):
        die(f"Output name must be a filename inside --out-dir: {name}")
    return name


def auto_foreground_mask(image, args: argparse.Namespace, key_bgr):
    cv2, np = load_cv2()
    bgr = image[:, :, :3]
    source_alpha = image[:, :, 3]
    external_background = external_background_mask(
        bgr, key_bgr, args.background_threshold
    )
    foreground = (~external_background & (source_alpha > 8)).astype(np.uint8) * 255

    if args.close_size:
        close_size = args.close_size + (1 if args.close_size % 2 == 0 else 0)
        kernel = cv2.getStructuringElement(
            cv2.MORPH_ELLIPSE, (close_size, close_size)
        )
        foreground = cv2.morphologyEx(foreground, cv2.MORPH_CLOSE, kernel)

    if args.dilate_iterations:
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        foreground = cv2.dilate(
            foreground, kernel, iterations=args.dilate_iterations
        )

    return foreground


def detect_components(image, args: argparse.Namespace, key_bgr) -> list[Component]:
    cv2, np = load_cv2()
    mask = auto_foreground_mask(image, args, key_bgr)
    height, width = mask.shape[:2]
    image_area = height * width
    min_area = max(
        int(args.min_component_area),
        int(round(image_area * args.min_component_ratio)),
    )
    labels_count, _labels, stats, _centroids = cv2.connectedComponentsWithStats(
        (mask > 0).astype(np.uint8), connectivity=8
    )
    components: list[Component] = []

    for label in range(1, labels_count):
        x = int(stats[label, cv2.CC_STAT_LEFT])
        y = int(stats[label, cv2.CC_STAT_TOP])
        w = int(stats[label, cv2.CC_STAT_WIDTH])
        h = int(stats[label, cv2.CC_STAT_HEIGHT])
        area = int(stats[label, cv2.CC_STAT_AREA])
        if area < min_area:
            continue

        touched_edge = x <= 0 or y <= 0 or x + w >= width or y + h >= height
        if touched_edge:
            die(
                "Detected a foreground unit touching the sheet edge; regenerate "
                "with more padding before registering separate assets."
            )

        components.append(Component(area=area, bbox=(x, y, w, h), touched_edge=False))

    if not components:
        die("No foreground units found on the chroma-key sheet.")

    return reading_order(components)


def reading_order(components: list[Component]) -> list[Component]:
    rows: list[list[Component]] = []
    median_height = sorted(component.bbox[3] for component in components)[
        len(components) // 2
    ]
    row_tolerance = max(8.0, median_height * 0.45)

    for component in sorted(components, key=lambda item: bbox_center(item.bbox)[1]):
        center_y = bbox_center(component.bbox)[1]
        for row in rows:
            row_center = sum(bbox_center(item.bbox)[1] for item in row) / len(row)
            if abs(center_y - row_center) <= row_tolerance:
                row.append(component)
                break
        else:
            rows.append([component])

    ordered: list[Component] = []
    for row in rows:
        ordered.extend(sorted(row, key=lambda item: item.bbox[0]))
    return ordered


def bbox_center(bbox: tuple[int, int, int, int]) -> tuple[float, float]:
    x, y, width, height = bbox
    return x + width / 2, y + height / 2


def crop_for_component(image, bbox: tuple[int, int, int, int], padding: int):
    x, y, width, height = bbox
    image_height, image_width = image.shape[:2]
    left = max(0, x - padding)
    top = max(0, y - padding)
    right = min(image_width, x + width + padding)
    bottom = min(image_height, y + height + padding)
    return image[top:bottom, left:right]


def build_cutouts(
    image,
    args: argparse.Namespace,
    components: list[Component],
    key_bgr,
) -> list[Cutout]:
    names = output_names(args, len(components))
    cutouts: list[Cutout] = []

    for index, component in enumerate(components):
        crop = crop_for_component(image, component.bbox, args.padding + args.gutter)
        cutout, cutout_key_bgr = remove_chroma_key_image(crop, args)
        stats = ensure_usable_alpha(cutout, f"Output image {index + 1}")
        residue = green_residue_pixels(cutout, cutout_key_bgr)
        cutouts.append(
            Cutout(
                image=cutout,
                name=names[index],
                source_bbox=component.bbox,
                stats=stats,
                residue_pixels=residue,
                touched_edge=component.touched_edge,
            )
        )

    return cutouts


def assert_output_paths_available(out_dir: Path, cutouts: list[Cutout], force: bool):
    for cutout in cutouts:
        out = out_dir / cutout.name
        if out.exists() and not force:
            die(f"Output already exists: {out} (use --force to overwrite)")


def write_cutouts(out_dir: Path, cutouts: list[Cutout]) -> None:
    cv2, _np = load_cv2()
    out_dir.mkdir(parents=True, exist_ok=True)

    for cutout in cutouts:
        out = out_dir / cutout.name
        if not cv2.imwrite(str(out), cutout.image, [cv2.IMWRITE_PNG_COMPRESSION, 9]):
            die(f"Could not write image: {out}")


def split_sheet(args: argparse.Namespace) -> None:
    image = read_bgra(Path(args.input))
    key_bgr = sample_key_bgr(image[:, :, :3], args.auto_key, parse_rgb(args.key_color))
    components = detect_components(image, args, key_bgr)
    expected_count = resolve_expected_count(args)

    if expected_count is not None and len(components) != expected_count:
        die(
            f"Expected {expected_count} foreground units, but detected "
            f"{len(components)}. Regenerate a cleaner sheet or adjust the count."
        )

    cutouts = build_cutouts(image, args, components, key_bgr)
    out_dir = Path(args.out_dir)
    assert_output_paths_available(out_dir, cutouts, args.force)
    write_cutouts(out_dir, cutouts)

    print(f"Detected units: {len(cutouts)}")
    print(f"Key color: {key_rgb_string(key_bgr)}")
    for cutout in cutouts:
        out = out_dir / cutout.name
        x, y, width, height = cutout.source_bbox
        stats = cutout.stats
        print(
            f"{out} {stats.width}x{stats.height} "
            f"source_bbox={x},{y},{width},{height} "
            f"transparent={stats.transparent_pixels} "
            f"partial={stats.partial_pixels} "
            f"touched_edge={str(cutout.touched_edge).lower()}"
        )
        if cutout.residue_pixels > max(24, stats.total_pixels // 1000):
            print(
                f"Warning: possible chroma-key residue pixels in {out}: "
                f"{cutout.residue_pixels}"
            )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Auto-split a flat chroma-key sheet into alpha PNGs."
    )
    parser.add_argument("--input", required=True, help="Input sheet image path.")
    parser.add_argument("--out-dir", required=True, help="Output directory.")
    parser.add_argument("--prefix", default="asset", help="Output filename prefix.")
    parser.add_argument("--names", help="Optional comma-separated output names.")
    parser.add_argument(
        "--expected-count",
        type=int,
        help="Fail unless this many foreground units are detected.",
    )
    parser.add_argument("--start-index", type=int, default=1)
    parser.add_argument(
        "--gutter",
        type=int,
        default=0,
        help="Extra padding added around detected component crops.",
    )
    parser.add_argument("--key-color", default="#00ff00")
    parser.add_argument(
        "--auto-key",
        choices=["none", "corners", "border"],
        default="border",
        help="Sample the key color from sheet borders, corners, or not at all.",
    )
    parser.add_argument("--background-threshold", type=float, default=62.0)
    parser.add_argument("--transparent-threshold", type=float, default=18.0)
    parser.add_argument("--opaque-threshold", type=float, default=112.0)
    parser.add_argument("--edge-contract", type=int, default=0)
    parser.add_argument("--edge-feather", type=float, default=0.35)
    parser.add_argument("--despill", action="store_true")
    parser.add_argument("--crop-alpha", action="store_true")
    parser.add_argument("--padding", type=int, default=16)
    parser.add_argument("--close-size", type=int, default=7)
    parser.add_argument("--dilate-iterations", type=int, default=1)
    parser.add_argument("--min-component-area", type=int, default=128)
    parser.add_argument("--min-component-ratio", type=float, default=0.00035)
    parser.add_argument("--force", action="store_true")
    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()
    validate_args(args)
    split_sheet(args)


if __name__ == "__main__":
    main()
