#!/usr/bin/env python3
"""Create alpha PNG cutouts from a flat chroma-key image with OpenCV.

The program always detects foreground units first. A single object and a
multi-object sheet therefore use the same path: detect connected foreground
components, crop each component, remove the chroma-key background, clean edge
spill, and write the resulting alpha PNGs.
"""

from __future__ import annotations

import argparse
from dataclasses import dataclass
from pathlib import Path
import re

from chroma_key_common import (
    ChromaKeyOptions,
    die,
    edge_key_tint_pixels,
    ensure_usable_alpha,
    external_background_mask,
    key_rgb_string,
    load_cv2,
    near_key_nontransparent_pixels,
    parse_rgb,
    read_bgra,
    remove_chroma_key_image,
    sample_key_bgr,
    transparent_rgb_residue_pixels,
)

BACKGROUND_THRESHOLD = 62.0
CLOSE_SIZE = 7
DILATE_ITERATIONS = 1
MAX_OUTPUTS = 20
MIN_COMPONENT_AREA = 128
MIN_COMPONENT_RATIO = 0.00035
OUTPUT_PADDING = 16

INVALID_OUTPUT_NAME_CHARS = re.compile(r"[/\\]")


@dataclass(frozen=True)
class Component:
    area: int
    bbox: tuple[int, int, int, int]
    touched_edge: bool


@dataclass(frozen=True)
class Cutout:
    image: object
    out: Path
    source_bbox: tuple[int, int, int, int]
    edge_key_tint_pixels: int
    near_key_nontransparent_pixels: int
    stats: object
    touched_edge: bool
    transparent_rgb_residue_pixels: int


def validate_args(args: argparse.Namespace) -> None:
    if args.expected_count is not None and (
        args.expected_count < 1 or args.expected_count > MAX_OUTPUTS
    ):
        die(f"--expected-count must be between 1 and {MAX_OUTPUTS}.")
    if not Path(args.input).exists():
        die(f"Input image not found: {args.input}")


def foreground_mask(image, key_bgr):
    cv2, np = load_cv2()
    bgr = image[:, :, :3]
    source_alpha = image[:, :, 3]
    external_background = external_background_mask(
        bgr, key_bgr, BACKGROUND_THRESHOLD
    )
    foreground = (~external_background & (source_alpha > 8)).astype(np.uint8) * 255

    if CLOSE_SIZE:
        close_size = CLOSE_SIZE + (1 if CLOSE_SIZE % 2 == 0 else 0)
        kernel = cv2.getStructuringElement(
            cv2.MORPH_ELLIPSE, (close_size, close_size)
        )
        foreground = cv2.morphologyEx(foreground, cv2.MORPH_CLOSE, kernel)

    if DILATE_ITERATIONS:
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        foreground = cv2.dilate(foreground, kernel, iterations=DILATE_ITERATIONS)

    return foreground


def detect_components(image, key_bgr) -> list[Component]:
    cv2, np = load_cv2()
    mask = foreground_mask(image, key_bgr)
    height, width = mask.shape[:2]
    image_area = height * width
    min_area = max(
        MIN_COMPONENT_AREA,
        int(round(image_area * MIN_COMPONENT_RATIO)),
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
                "Detected a foreground unit touching the image edge; regenerate "
                "with more padding before registering cutout assets."
            )

        components.append(Component(area=area, bbox=(x, y, w, h), touched_edge=False))

    if not components:
        die("No foreground units found in the chroma-key image.")

    return reading_order(components)


def normalize_components(
    components: list[Component], expected_count: int | None
) -> list[Component]:
    if expected_count == 1:
        return [merge_components(components)]
    if len(components) > MAX_OUTPUTS:
        die(
            f"Detected {len(components)} foreground units; expected at most "
            f"{MAX_OUTPUTS}. Regenerate a cleaner image."
        )
    if expected_count is not None and len(components) != expected_count:
        die(
            f"Expected {expected_count} foreground units, but detected "
            f"{len(components)}. Regenerate a cleaner image or adjust the count."
        )
    return components


def merge_components(components: list[Component]) -> Component:
    left = min(component.bbox[0] for component in components)
    top = min(component.bbox[1] for component in components)
    right = max(component.bbox[0] + component.bbox[2] for component in components)
    bottom = max(component.bbox[1] + component.bbox[3] for component in components)
    return Component(
        area=sum(component.area for component in components),
        bbox=(left, top, right - left, bottom - top),
        touched_edge=any(component.touched_edge for component in components),
    )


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


def crop_for_component(image, bbox: tuple[int, int, int, int]):
    x, y, width, height = bbox
    image_height, image_width = image.shape[:2]
    left = max(0, x - OUTPUT_PADDING)
    top = max(0, y - OUTPUT_PADDING)
    right = min(image_width, x + width + OUTPUT_PADDING)
    bottom = min(image_height, y + height + OUTPUT_PADDING)
    return image[top:bottom, left:right]


def output_paths(args: argparse.Namespace, count: int) -> list[Path]:
    out_dir = Path(args.out_dir)
    return [
        out_dir / f"{safe_output_name(args.prefix)}-{index + 1:02d}.png"
        for index in range(count)
    ]


def safe_output_name(name: str) -> str:
    if (
        not name
        or name in {".", ".."}
        or Path(name).is_absolute()
        or Path(name).name != name
        or INVALID_OUTPUT_NAME_CHARS.search(name)
    ):
        die(f"Output prefix must stay inside --out-dir: {name}")
    return name


def build_cutouts(
    image,
    components: list[Component],
    paths: list[Path],
) -> list[Cutout]:
    options = ChromaKeyOptions()
    cutouts: list[Cutout] = []

    for index, component in enumerate(components):
        crop = crop_for_component(image, component.bbox)
        cutout, cutout_key_bgr = remove_chroma_key_image(crop, options)
        stats = ensure_usable_alpha(cutout, f"Output image {index + 1}")
        near_key = near_key_nontransparent_pixels(cutout, cutout_key_bgr)
        transparent_residue = transparent_rgb_residue_pixels(cutout)
        edge_tint = edge_key_tint_pixels(cutout, cutout_key_bgr)
        cutouts.append(
            Cutout(
                image=cutout,
                out=paths[index],
                source_bbox=component.bbox,
                edge_key_tint_pixels=edge_tint,
                near_key_nontransparent_pixels=near_key,
                stats=stats,
                touched_edge=component.touched_edge,
                transparent_rgb_residue_pixels=transparent_residue,
            )
        )

    return cutouts


def assert_output_paths_available(cutouts: list[Cutout], force: bool) -> None:
    for cutout in cutouts:
        if cutout.out.suffix.lower() != ".png":
            die(f"Output must end in .png: {cutout.out}")
        if cutout.out.exists() and not force:
            die(f"Output already exists: {cutout.out} (use --force to overwrite)")


def write_cutouts(cutouts: list[Cutout]) -> None:
    cv2, _np = load_cv2()

    for cutout in cutouts:
        cutout.out.parent.mkdir(parents=True, exist_ok=True)
        if not cv2.imwrite(
            str(cutout.out), cutout.image, [cv2.IMWRITE_PNG_COMPRESSION, 9]
        ):
            die(f"Could not write image: {cutout.out}")


def ensure_cutout_quality(cutouts: list[Cutout]) -> None:
    for cutout in cutouts:
        threshold = max(8, cutout.stats.total_pixels // 10000)
        if cutout.near_key_nontransparent_pixels > threshold:
            die(
                f"Output image still has near-key nontransparent pixels in "
                f"{cutout.out}: {cutout.near_key_nontransparent_pixels} "
                f"(max {threshold}). Regenerate the chroma-key source with a "
                "cleaner flat background and no key-colored subject details."
            )
        if cutout.edge_key_tint_pixels > threshold:
            die(
                f"Output image still has key-tinted edge pixels in {cutout.out}: "
                f"{cutout.edge_key_tint_pixels} (max {threshold}). Regenerate "
                "the chroma-key source with cleaner edges."
            )
        if cutout.transparent_rgb_residue_pixels != 0:
            die(
                f"Output image has RGB residue in transparent pixels in "
                f"{cutout.out}: {cutout.transparent_rgb_residue_pixels}."
            )


def cutout_chroma_key(args: argparse.Namespace) -> None:
    image = read_bgra(Path(args.input))
    options = ChromaKeyOptions()
    key_bgr = sample_key_bgr(
        image[:, :, :3],
        options.auto_key,
        parse_rgb(options.key_color),
    )
    components = normalize_components(
        detect_components(image, key_bgr), args.expected_count
    )

    paths = output_paths(args, len(components))
    cutouts = build_cutouts(image, components, paths)
    assert_output_paths_available(cutouts, args.force)
    ensure_cutout_quality(cutouts)
    write_cutouts(cutouts)

    print(f"Detected units: {len(cutouts)}")
    print(f"Key color: {key_rgb_string(key_bgr)}")
    for cutout in cutouts:
        x, y, width, height = cutout.source_bbox
        stats = cutout.stats
        print(
            f"{cutout.out} {stats.width}x{stats.height} "
            f"source_bbox={x},{y},{width},{height} "
            f"transparent={stats.transparent_pixels} "
            f"partial={stats.partial_pixels} "
            f"near_key_nontransparent={cutout.near_key_nontransparent_pixels} "
            f"transparent_rgb_residue={cutout.transparent_rgb_residue_pixels} "
            f"edge_key_tint={cutout.edge_key_tint_pixels} "
            f"touched_edge={str(cutout.touched_edge).lower()}"
        )


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Auto-detect chroma-key foreground units and write alpha PNGs."
    )
    parser.add_argument("--input", required=True, help="Input chroma-key image path.")
    parser.add_argument("--out-dir", required=True, help="Output directory.")
    parser.add_argument("--prefix", default="asset", help="Output filename prefix.")
    parser.add_argument(
        "--expected-count",
        type=int,
        help="Fail unless this many foreground units are detected.",
    )
    parser.add_argument("--force", action="store_true")
    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()
    validate_args(args)
    cutout_chroma_key(args)


if __name__ == "__main__":
    main()
