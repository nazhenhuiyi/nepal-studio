from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[1]
BRAND_DIR = ROOT / "src" / "renderer" / "assets" / "brand"
MATERIALS_DIR = BRAND_DIR / "materials"
PUBLIC_DIR = ROOT / "public"
BUILD_DIR = ROOT / "build"

PAPER = (247, 243, 233)
PAPER_2 = (250, 247, 239)
INK = (20, 61, 56)
INK_SOFT = (69, 95, 90)
ACCENT = (216, 106, 88)
BORDER = (230, 221, 205)

TITLE = "所念成册"
SUBTITLE = "记忆书创作台"
SLOGAN = "不是编造回忆，是认真成册。"
VALUE = "把真实素材里的所念，整理成一本可送出的记忆书。"

FONT_CANDIDATES = [
    "/System/Library/Fonts/Hiragino Sans GB.ttc",
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/STHeiti Light.ttc",
]
LATIN_FONT_CANDIDATES = [
    "/System/Library/Fonts/Supplemental/Avenir Next.ttc",
    "/System/Library/Fonts/Helvetica.ttc",
]


def main() -> None:
    MATERIALS_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)
    BUILD_DIR.mkdir(parents=True, exist_ok=True)

    mark = Image.open(BRAND_DIR / "suonian-chengce-mark.png").convert("RGBA")
    reverse = make_reverse_mark(mark)
    reverse.save(BRAND_DIR / "suonian-chengce-mark-reverse.png")
    mark.resize((round(mark.width * 256 / mark.height), 256), Image.Resampling.LANCZOS).save(
        BRAND_DIR / "suonian-chengce-mark-small.png"
    )
    make_wordmark(mark).save(BRAND_DIR / "suonian-chengce-wordmark.png")

    app_icon = make_app_icon(mark)
    app_icon.save(BUILD_DIR / "icon.png")
    app_icon.resize((512, 512), Image.Resampling.LANCZOS).save(PUBLIC_DIR / "favicon.png")
    app_icon.resize((180, 180), Image.Resampling.LANCZOS).save(PUBLIC_DIR / "apple-touch-icon.png")
    write_icns()

    write_brand_board(mark)
    write_logo_usage_sheet(mark, reverse, app_icon)
    print("generated core 所念成册 brand assets")


def font(size: int, weight: str = "regular") -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    return load_font(FONT_CANDIDATES, size, weight)


def latin_font(size: int, weight: str = "regular") -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    return load_font(LATIN_FONT_CANDIDATES, size, weight)


def load_font(
    candidates: list[str], size: int, weight: str
) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    index = 1 if weight in {"medium", "bold"} else 0
    for candidate in candidates:
        if not Path(candidate).exists():
            continue
        try:
            return ImageFont.truetype(candidate, size, index=index)
        except Exception:
            try:
                return ImageFont.truetype(candidate, size)
            except Exception:
                pass
    return ImageFont.load_default()


def round_rect(
    draw: ImageDraw.ImageDraw,
    box: tuple[int, int, int, int],
    radius: int,
    fill: tuple[int, ...] | None = None,
    outline: tuple[int, ...] | None = None,
    width: int = 1,
) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def paste_fit(canvas: Image.Image, image: Image.Image, box: tuple[int, int, int, int]) -> None:
    x1, y1, x2, y2 = box
    box_width = x2 - x1
    box_height = y2 - y1
    scale = min(box_width / image.width, box_height / image.height)
    width = round(image.width * scale)
    height = round(image.height * scale)
    resized = image.resize((width, height), Image.Resampling.LANCZOS)
    canvas.alpha_composite(resized, (round(x1 + (box_width - width) / 2), round(y1 + (box_height - height) / 2)))


def draw_wrapped(
    draw: ImageDraw.ImageDraw,
    xy: tuple[int, int],
    text: str,
    text_font: ImageFont.FreeTypeFont | ImageFont.ImageFont,
    fill: tuple[int, ...],
    max_width: int,
    line_gap: int = 16,
) -> int:
    lines: list[str] = []
    current = ""
    for char in text:
        candidate = current + char
        if draw.textbbox((0, 0), candidate, font=text_font)[2] <= max_width or not current:
            current = candidate
        else:
            lines.append(current)
            current = char
    if current:
        lines.append(current)

    x, y = xy
    for line in lines:
        draw.text((x, y), line, font=text_font, fill=fill)
        y += getattr(text_font, "size", 28) + line_gap
    return y


def make_reverse_mark(mark: Image.Image) -> Image.Image:
    reverse = Image.new("RGBA", mark.size, (0, 0, 0, 0))
    for y in range(mark.height):
        for x in range(mark.width):
            red, green, blue, alpha = mark.getpixel((x, y))
            if alpha == 0:
                continue
            if red > 130 and green < 135 and blue < 120:
                reverse.putpixel((x, y), (*ACCENT, alpha))
            else:
                reverse.putpixel((x, y), (*PAPER, alpha))
    return reverse


def make_wordmark(mark: Image.Image) -> Image.Image:
    canvas = Image.new("RGBA", (1500, 520), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    paste_fit(canvas, mark, (82, 82, 304, 430))
    draw.text((370, 112), TITLE, font=font(118, "bold"), fill=INK)
    draw.text((376, 268), SUBTITLE, font=font(40, "medium"), fill=INK_SOFT)
    draw.line((376, 344, 906, 344), fill=(*ACCENT, 150), width=3)
    draw.text((376, 372), SLOGAN, font=font(38), fill=INK)
    bbox = canvas.getchannel("A").getbbox()
    if not bbox:
        return canvas
    left, top, right, bottom = bbox
    return canvas.crop((max(0, left - 24), max(0, top - 24), min(canvas.width, right + 24), min(canvas.height, bottom + 24)))


def make_app_icon(mark: Image.Image) -> Image.Image:
    size = 1024
    scale = 4
    full_size = size * scale
    canvas = Image.new("RGBA", (full_size, full_size), (0, 0, 0, 0))
    inset = round(size * 0.055 * scale)
    radius = round(size * 0.17 * scale)
    box = (inset, inset, full_size - inset, full_size - inset)

    shadow = Image.new("RGBA", (full_size, full_size), (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow)
    offset = round(size * 0.012 * scale)
    shadow_draw.rounded_rectangle((box[0], box[1] + offset, box[2], box[3] + offset), radius=radius, fill=(*INK, 28))
    canvas.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(round(size * 0.018 * scale))))

    card = Image.new("RGBA", (full_size, full_size), (0, 0, 0, 0))
    card_draw = ImageDraw.Draw(card)
    card_draw.rounded_rectangle(box, radius=radius, fill=(*PAPER_2, 255))
    card_draw.rounded_rectangle(box, radius=radius, outline=(*BORDER, 255), width=round(size * 0.007 * scale))
    canvas.alpha_composite(card)

    paste_fit(
        canvas,
        mark,
        (
            round(size * 0.24 * scale),
            round(size * 0.12 * scale),
            round(size * 0.76 * scale),
            round(size * 0.84 * scale),
        ),
    )
    return canvas.resize((size, size), Image.Resampling.LANCZOS)


def write_icns() -> None:
    iconset = BUILD_DIR / "icon.iconset"
    iconset.mkdir(exist_ok=True)
    icon = Image.open(BUILD_DIR / "icon.png").convert("RGBA")
    for logical, scale in [(16, 1), (16, 2), (32, 1), (32, 2), (128, 1), (128, 2), (256, 1), (256, 2), (512, 1), (512, 2)]:
        pixels = logical * scale
        name = f"icon_{logical}x{logical}" + (f"@{scale}x" if scale > 1 else "") + ".png"
        icon.resize((pixels, pixels), Image.Resampling.LANCZOS).save(iconset / name)
    try:
        import subprocess

        subprocess.run(["iconutil", "-c", "icns", str(iconset), "-o", str(BUILD_DIR / "icon.icns")], check=True)
    finally:
        for path in iconset.glob("*.png"):
            path.unlink()
        iconset.rmdir()


def write_brand_board(mark: Image.Image) -> None:
    canvas = Image.new("RGBA", (1800, 1400), (*PAPER, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((112, 90), "所念成册品牌系统", font=font(74, "bold"), fill=INK)
    draw.text((116, 178), "诗意但不古风；温柔但不甜腻；真实素材，认真成册。", font=font(34), fill=INK_SOFT)
    round_rect(draw, (110, 260, 780, 812), 28, fill=(*PAPER_2, 255), outline=BORDER, width=3)
    paste_fit(canvas, mark, (334, 332, 556, 640))
    draw.text((210, 684), "主 logo 使用紧边距透明 PNG", font=font(34, "medium"), fill=INK)
    draw.text((210, 736), "界面中按高度显示，避免拉伸成方形。", font=font(27), fill=INK_SOFT)
    round_rect(draw, (860, 260, 1690, 812), 28, fill=(*PAPER_2, 255), outline=BORDER, width=3)
    draw.text((940, 342), TITLE, font=font(98, "bold"), fill=INK)
    draw.text((948, 468), SUBTITLE, font=font(38, "medium"), fill=INK_SOFT)
    draw.text((948, 568), SLOGAN, font=font(42, "medium"), fill=INK)
    draw_wrapped(draw, (948, 658), VALUE, font(30), INK_SOFT, 560, 12)
    draw.ellipse((1512, 570, 1558, 616), fill=ACCENT)
    for index, (name, hex_value, color) in enumerate([("纸白", "#f7f3e9", PAPER), ("墨绿", "#143d38", INK), ("朱砂", "#d86a58", ACCENT)]):
        x = 118 + index * 276
        y = 900
        round_rect(draw, (x, y, x + 218, y + 160), 20, fill=color, outline=BORDER, width=2)
        draw.text((x, y + 190), name, font=font(32, "medium"), fill=INK)
        draw.text((x, y + 238), hex_value, font=latin_font(26), fill=INK_SOFT)
    draw.text((940, 912), "传播短句", font=font(44, "bold"), fill=INK)
    for index, line in enumerate(["把没说出口的话，放进一册里。", "每一页，都有真实来处。", "给重要的人，做一本有根据的心意。"]):
        draw.text((946, 988 + index * 74), line, font=font(32), fill=INK_SOFT)
    canvas.convert("RGB").save(MATERIALS_DIR / "suonian-brand-board.png", quality=95)


def write_logo_usage_sheet(mark: Image.Image, reverse: Image.Image, app_icon: Image.Image) -> None:
    canvas = Image.new("RGBA", (1800, 1100), (*PAPER, 255))
    draw = ImageDraw.Draw(canvas)
    draw.text((110, 82), "Logo 使用场景", font=font(72, "bold"), fill=INK)
    draw.text((114, 164), "首版只保留最必要的品牌资产；探索稿放入本地草稿目录。", font=font(32), fill=INK_SOFT)
    cards = [
        ("浅色底 / 主 logo", mark, PAPER_2, INK, "suonian-chengce-mark.png"),
        ("深色底 / 反白版", reverse, INK, PAPER, "suonian-chengce-mark-reverse.png"),
        ("小尺寸 / 图形标", Image.open(BRAND_DIR / "suonian-chengce-mark-small.png").convert("RGBA"), PAPER_2, INK, "suonian-chengce-mark-small.png"),
        ("应用图标 / 透明外圈", app_icon, (236, 230, 218), INK, "build/icon.png"),
    ]
    for index, (title, image, bg, text_color, filename) in enumerate(cards):
        x = 110 + (index % 2) * 820
        y = 270 + (index // 2) * 390
        dark = bg == INK
        round_rect(draw, (x, y, x + 700, y + 300), 28, fill=bg, outline=(38, 82, 76) if dark else BORDER, width=3)
        box = (x + 296, y + 56, x + 404, y + 188) if "小尺寸" in title else (x + 268, y + 44, x + 432, y + 210)
        paste_fit(canvas, image, box)
        draw.text((x + 52, y + 226), title, font=font(30, "medium"), fill=text_color)
        draw.text((x + 52, y + 264), filename, font=latin_font(22), fill=text_color if dark else INK_SOFT)
    canvas.convert("RGB").save(MATERIALS_DIR / "suonian-logo-usage-sheet.png", quality=95)


if __name__ == "__main__":
    main()
