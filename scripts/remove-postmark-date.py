#!/usr/bin/env python3
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
POSTMARK_DIR = ROOT / "src" / "renderer" / "assets" / "decorations" / "postmarks"
POSTMARK_IDS = [f"postmark-{index:02d}.png" for index in range(1, 7)]

# Source postmarks are 512x512 transparent PNGs. The fixed date sits in a
# clear lower-center pocket, away from rings and wave cancellation marks.
DATE_CLEAR_BOX = (164, 315, 348, 370)


def remove_date(path: Path) -> None:
    image = Image.open(path).convert("RGBA")
    pixels = image.load()
    left, top, right, bottom = DATE_CLEAR_BOX

    for y in range(top, bottom):
        for x in range(left, right):
            pixels[x, y] = (0, 0, 0, 0)

    image.save(path)


def main() -> None:
    for filename in POSTMARK_IDS:
        path = POSTMARK_DIR / filename
        if not path.exists():
            raise FileNotFoundError(path)
        remove_date(path)


if __name__ == "__main__":
    main()
