"""Generate Wispx README hero and feature artwork.

Run from the repo root:  python scripts/brand/generate_readme_art.py

Writes the PNGs into assets/ using only the Wispx brand geometry and the
Pillow/numpy libraries already used by generate_brand.py. All copy is original
Wispx copy; the upstream marketing screenshots were removed in the rebrand.
"""

from __future__ import annotations

import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets"
BRAND = ASSETS / "brand"
ICON = BRAND / "wispx-icon-512.png"
LOGO_LIGHT = ASSETS / "wispx-logo-light.png"  # dark text for light backgrounds
LOGO_DARK = ASSETS / "wispx-logo-dark.png"  # light text for dark backgrounds

TEAL = (45, 212, 191, 255)
SKY = (56, 189, 248, 255)
VIOLET = (167, 139, 250, 255)
AMBER = (251, 191, 36, 255)
WHITE = (248, 250, 252, 255)
INK = (11, 18, 38, 255)
MUTED_LIGHT = (71, 85, 105, 255)
MUTED_DARK = (148, 163, 196, 255)
CARD_LIGHT = (255, 255, 255, 235)
CARD_DARK = (255, 255, 255, 18)
LINE_LIGHT = (15, 23, 42, 26)
LINE_DARK = (255, 255, 255, 26)

FONT_BOLD = "C:/Windows/Fonts/segoeuib.ttf"
FONT_SEMI = "C:/Windows/Fonts/seguisb.ttf"
FONT_REG = "C:/Windows/Fonts/segoeui.ttf"
FONT_MONO = "C:/Windows/Fonts/consola.ttf"


def font(size: int, kind: str = "bold") -> ImageFont.FreeTypeFont:
    path = {"bold": FONT_BOLD, "semi": FONT_SEMI, "reg": FONT_REG, "mono": FONT_MONO}[kind]
    if os.path.exists(path):
        return ImageFont.truetype(path, size)
    return ImageFont.load_default()


# ----------------------------------------------------------------- background
def gradient_bg(w: int, h: int, top, bottom) -> Image.Image:
    t = np.linspace(0, 1, h, dtype=np.float32)[:, None, None]
    top_a = np.array(top, dtype=np.float32)[None, None, :]
    bot_a = np.array(bottom, dtype=np.float32)[None, None, :]
    arr = top_a * (1 - t) + bot_a * t
    arr = np.repeat(arr, w, axis=1)
    return Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")


def add_glow(canvas: Image.Image, cx: int, cy: int, rx: int, ry: int, color, blur: int = 140, alpha: int = 110) -> None:
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(color[0], color[1], color[2], alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(layer)


def card(canvas: Image.Image, box, radius: int, fill, outline=None, width: int = 2) -> None:
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)
    canvas.alpha_composite(layer)


def pill(
    canvas: Image.Image,
    xy,
    text: str,
    fnt,
    fg,
    bg,
    outline=None,
    pad_x: int = 18,
    pad_y: int = 9,
    radius: int | None = None,
):
    x, y = xy
    d = ImageDraw.Draw(canvas)
    tw = d.textlength(text, font=fnt)
    height = fnt.size + pad_y * 2 + 4
    width = int(tw + pad_x * 2)
    r = radius if radius is not None else height // 2
    card(canvas, (x, y, x + width, y + height), r, bg, outline)
    d = ImageDraw.Draw(canvas)
    d.text((x + pad_x, y + pad_y), text, font=fnt, fill=fg)
    return width, height


def paste_icon(canvas: Image.Image, size: int, xy, glow_color=None) -> None:
    if glow_color is not None:
        glow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        x, y = xy
        ImageDraw.Draw(glow).ellipse(
            (x + size * 0.08, y + size * 0.18, x + size * 0.92, y + size * 1.02), fill=glow_color
        )
        glow = glow.filter(ImageFilter.GaussianBlur(size * 0.16))
        canvas.alpha_composite(glow)
    icon = Image.open(ICON).convert("RGBA").resize((size, size), Image.LANCZOS)
    canvas.alpha_composite(icon, xy)


def fit_text(draw: ImageDraw.ImageDraw, text: str, fnt, max_width: int) -> None:
    pass


def wrap(draw: ImageDraw.ImageDraw, text: str, fnt, max_width: int) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        trial = (cur + " " + word).strip()
        if draw.textlength(trial, font=fnt) <= max_width:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def block(canvas: Image.Image, xy, text: str, fnt, fill, max_width: int, line_gap: int = 10, anchor: str = "la") -> int:
    d = ImageDraw.Draw(canvas)
    x, y = xy
    lines = wrap(d, text, fnt, max_width)
    for line in lines:
        d.text((x, y), line, font=fnt, fill=fill, anchor=anchor)
        y += fnt.size + line_gap
    return y


def arrow(draw: ImageDraw.ImageDraw, p1, p2, color, width: int = 5, head: int = 16) -> None:
    draw.line([p1, p2], fill=color, width=width)
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    length = math.hypot(dx, dy) or 1
    ux, uy = dx / length, dy / length
    px, py = -uy, ux
    base = (p2[0] - ux * head, p2[1] - uy * head)
    draw.polygon(
        [
            p2,
            (base[0] + px * head * 0.55, base[1] + py * head * 0.55),
            (base[0] - px * head * 0.55, base[1] - py * head * 0.55),
        ],
        fill=color,
    )


def poly_arrow(draw: ImageDraw.ImageDraw, points, color, width: int = 5, head: int = 16) -> None:
    for a, b in zip(points[:-2], points[1:-1]):
        draw.line([a, b], fill=color, width=width)
    arrow(draw, points[-2], points[-1], color, width, head)


# ---------------------------------------------------------------------- hero
def hero(dark: bool) -> Image.Image:
    W, H = 1600, 640
    canvas = gradient_bg(W, H, (10, 15, 34) if dark else (247, 248, 253), (20, 21, 55) if dark else (237, 240, 251))
    add_glow(canvas, 1420, 120, 380, 300, TEAL, 170, 70 if dark else 55)
    add_glow(canvas, 1200, 600, 420, 320, VIOLET, 180, 85 if dark else 55)
    add_glow(canvas, 80, 40, 300, 240, SKY, 180, 50 if dark else 35)

    # wordmark
    logo = Image.open(LOGO_DARK if dark else LOGO_LIGHT).convert("RGBA")
    lh = 58
    lw = int(logo.width * lh / logo.height)
    canvas.alpha_composite(logo.resize((lw, lh), Image.LANCZOS), (102, 76))

    # badge
    badge_text = "OPEN SOURCE ALTERNATIVE TO OPENAI SKYDIVE"
    f_badge = font(17, "semi")
    bx, by = 110, 168
    pill(
        canvas,
        (bx, by),
        badge_text,
        f_badge,
        (94, 234, 212, 255) if dark else (13, 116, 108, 255),
        (45, 212, 191, 28) if dark else (45, 212, 191, 30),
        (45, 212, 191, 90) if dark else (13, 148, 136, 80),
    )

    d = ImageDraw.Draw(canvas)
    text_main = WHITE if dark else INK
    text_mut = MUTED_DARK if dark else MUTED_LIGHT
    d.text((106, 218), "Talk, it clicks.", font=font(102, "bold"), fill=text_main)
    y = 352
    d.text(
        (110, y), "A voice-and-screen companion for Windows, Linux and macOS.", font=font(27, "semi"), fill=text_main
    )
    y += 44
    d.text((110, y), "Works with any model — Claude Code, Codex, OpenCode,", font=font(25, "reg"), fill=text_mut)
    y += 34
    d.text((110, y), "API keys or local models.", font=font(25, "reg"), fill=text_mut)

    # chips bottom-left
    chips = ["Any model", "4 modes", "Safety gate", "Esc twice stops"]
    x, cy = 110, 518
    f_chip = font(19, "semi")
    for label in chips:
        w, _ = pill(
            canvas,
            (x, cy),
            label,
            f_chip,
            text_main,
            (255, 255, 255, 16) if dark else (255, 255, 255, 230),
            (255, 255, 255, 38) if dark else (15, 23, 42, 26),
            pad_x=16,
            pad_y=8,
        )
        x += w + 10

    # right art: glowing icon + floating command pills
    paste_icon(canvas, 330, (1195, 130), (45, 212, 191, 110) if dark else (45, 212, 191, 80))
    cmds = [
        ("click 412 230", 1040, 92),
        ('type "hello"', 1368, 168),
        ('done "summary"', 1378, 470),
        ("press cmd+t", 1010, 500),
    ]
    f_mono = font(20, "mono")
    for text, px, py in cmds:
        pill(
            canvas,
            (px, py),
            text,
            f_mono,
            (224, 231, 255, 255),
            (11, 18, 38, 235) if not dark else (15, 23, 48, 245),
            (125, 211, 252, 90),
            pad_x=15,
            pad_y=8,
            radius=14,
        )

    # soft border
    d.rectangle((0, 0, W - 1, H - 1), outline=(255, 255, 255, 26) if dark else (15, 23, 42, 14), width=2)
    return canvas.convert("RGB")


# --------------------------------------------------------------- how it works
def how_it_works() -> Image.Image:
    W, H = 1600, 820
    canvas = gradient_bg(W, H, (10, 15, 34), (20, 21, 55))
    add_glow(canvas, 150, 80, 320, 240, TEAL, 180, 45)
    add_glow(canvas, 1450, 700, 400, 300, VIOLET, 190, 60)

    d = ImageDraw.Draw(canvas)
    d.text((90, 62), "How Wispx works", font=font(46, "bold"), fill=WHITE)
    d.text(
        (92, 126),
        "Screen and voice stream in. Every command line is checked, then acted on.",
        font=font(24, "reg"),
        fill=MUTED_DARK,
    )

    def box(x, y, w, h, title, sub, accent, title_size=26):
        card(canvas, (x, y, x + w, y + h), 22, (255, 255, 255, 16), (255, 255, 255, 40), 2)
        # accent bar at left
        layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        ImageDraw.Draw(layer).rounded_rectangle((x + 14, y + 18, x + 20, y + h - 18), radius=3, fill=accent)
        canvas.alpha_composite(layer)
        dr = ImageDraw.Draw(canvas)
        dr.text((x + 38, y + 20), title, font=font(title_size, "bold"), fill=WHITE)
        yy = y + 20 + title_size + 12
        for line in wrap(dr, sub, font(18, "reg"), w - 54):
            dr.text((x + 38, yy), line, font=font(18, "reg"), fill=MUTED_DARK)
            yy += 26

    box(80, 195, 310, 120, "Screen stream", "change-gated, timestamped frames", TEAL)
    box(80, 395, 310, 110, "Voice / text", "push to talk or type a request", SKY)

    box(
        480,
        175,
        330,
        160,
        "Planner model",
        "writes one command per line: click, type, press, drag, scroll, done.",
        VIOLET,
    )
    box(480, 420, 290, 140, "Decision model", "fast yes/no: is this for me? risky? done?", AMBER, title_size=24)

    box(
        895,
        175,
        290,
        160,
        "Safety gate",
        "rules · risk check · confirmation for send, delete, pay and credentials.",
        TEAL,
        title_size=24,
    )
    box(1268, 175, 250, 160, "OS executor", "mouse, keyboard and apps on your computer.", SKY, title_size=24)

    # arrows
    AR = (148, 163, 196, 220)
    arrow(d, (390, 255), (475, 255), AR)
    arrow(d, (390, 450), (475, 490), AR)
    arrow(d, (625, 420), (625, 340), AR)
    arrow(d, (810, 255), (890, 255), AR)
    arrow(d, (1185, 255), (1263, 255), AR)

    # feedback loop from executor back to screen (routed left of the boxes)
    loop = [(1393, 335), (1393, 700), (46, 700), (46, 255), (72, 255)]
    poly_arrow(d, loop, (125, 211, 252, 150), width=4, head=15)
    d.text((770, 666), "fresh frames flow back", font=font(19, "semi"), fill=MUTED_DARK)

    # stop note
    pill(
        canvas,
        (480, 735),
        "Esc twice stops everything  ·  touching the mouse or keyboard pauses",
        font(19, "semi"),
        (254, 243, 199, 255),
        (251, 191, 36, 24),
        (251, 191, 36, 90),
        pad_x=22,
        pad_y=10,
    )

    d = ImageDraw.Draw(canvas)
    d.rectangle((0, 0, W - 1, H - 1), outline=(255, 255, 255, 26), width=2)
    return canvas.convert("RGB")


# --------------------------------------------------------------------- modes
def modes() -> Image.Image:
    W, H = 1600, 560
    canvas = gradient_bg(W, H, (247, 248, 253), (237, 240, 251))
    add_glow(canvas, 1400, 80, 360, 260, TEAL, 180, 55)
    add_glow(canvas, 180, 520, 380, 260, VIOLET, 180, 50)
    d = ImageDraw.Draw(canvas)
    d.text((72, 50), "Four modes, one safety gate", font=font(44, "bold"), fill=INK)
    d.text((74, 112), "Choose how much Wispx touches your mouse and keyboard.", font=font(23, "reg"), fill=MUTED_LIGHT)

    cards = [
        ("Dry run", "Plans every step and shows where it would act. Posts nothing.", TEAL, "dry"),
        ("Background", "Acts inside the target app. Your pointer stays exactly where it is.", SKY, "bg"),
        ("Drive", "Uses your real mouse and keyboard. Move it to take over.", VIOLET, "drive"),
        ("Guide", "Explains, points and draws on screen. Never clicks or types.", AMBER, "guide"),
    ]
    x0, y0, cw, ch, gap = 72, 178, 349, 286, 22
    for i, (name, desc, accent, glyph) in enumerate(cards):
        x = x0 + i * (cw + gap)
        card(canvas, (x, y0, x + cw, y0 + ch), 24, (255, 255, 255, 240), (15, 23, 42, 22), 2)
        # accent top strip + icon tile
        layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.rounded_rectangle(
            (x + 24, y0 + 24, x + 24 + 56, y0 + 24 + 56), radius=16, fill=(accent[0], accent[1], accent[2], 38)
        )
        cx, cy = x + 24 + 28, y0 + 24 + 28
        col = accent
        if glyph == "dry":
            ld.ellipse((cx - 15, cy - 15, cx + 15, cy + 15), outline=col, width=4)
            ld.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=col)
        elif glyph == "bg":
            ld.rounded_rectangle((cx - 17, cy - 14, cx + 17, cy + 14), radius=5, outline=col, width=4)
            ld.line((cx - 17, cy - 5, cx + 17, cy - 5), fill=col, width=3)
            ld.polygon([(cx + 2, cy + 1), (cx + 13, cy + 6), (cx + 7, cy + 8), (cx + 4, cy + 13)], fill=col)
        elif glyph == "drive":
            ld.polygon(
                [
                    (cx - 11, cy - 16),
                    (cx + 15, cy + 2),
                    (cx + 4, cy + 5),
                    (cx + 10, cy + 16),
                    (cx + 4, cy + 18),
                    (cx - 3, cy + 7),
                    (cx - 11, cy + 13),
                ],
                fill=col,
            )
        else:
            ld.line((cx - 13, cy + 13, cx + 11, cy - 11), fill=col, width=4)
            ld.polygon([(cx + 13, cy - 13), (cx + 3, cy - 11), (cx + 11, cy - 3)], fill=col)
            ld.ellipse((cx - 16, cy + 8, cx - 8, cy + 16), outline=col, width=3)
        canvas.alpha_composite(layer)
        dr = ImageDraw.Draw(canvas)
        dr.text((x + 24, y0 + 100), name, font=font(29, "bold"), fill=INK)
        block(canvas, (x + 24, y0 + 148), desc, font(19, "reg"), MUTED_LIGHT, cw - 48, line_gap=8)

        # active underline tint
        d = ImageDraw.Draw(canvas)
        d.rounded_rectangle(
            (x + 24, y0 + ch - 28, x + 64, y0 + ch - 22), radius=3, fill=(accent[0], accent[1], accent[2], 255)
        )

    d = ImageDraw.Draw(canvas)
    d.text(
        (72, 498),
        "All modes:  Esc twice stops everything  ·  passwords are never read  ·  send, delete, pay and credentials ask first",
        font=font(18, "semi"),
        fill=MUTED_LIGHT,
    )
    d.rectangle((0, 0, W - 1, H - 1), outline=(15, 23, 42, 16), width=2)
    return canvas.convert("RGB")


# ----------------------------------------------------------------------- why
def why() -> Image.Image:
    W, H = 1600, 600
    canvas = gradient_bg(W, H, (10, 15, 34), (20, 21, 55))
    add_glow(canvas, 260, 60, 360, 250, TEAL, 180, 50)
    add_glow(canvas, 1420, 560, 420, 280, VIOLET, 190, 65)
    d = ImageDraw.Draw(canvas)
    d.text((76, 52), "Built for real control", font=font(44, "bold"), fill=WHITE)
    d.text(
        (78, 114),
        "Open source, model-agnostic, and fast where it actually matters.",
        font=font(23, "reg"),
        fill=MUTED_DARK,
    )

    items = [
        ("Open source · MIT", "Fork it, audit it, make it yours.", TEAL),
        (
            "Any model",
            "OpenAI, Anthropic, Gemini, DeepSeek, OpenRouter, local models, Claude Code, Codex and OpenCode.",
            VIOLET,
        ),
        ("Windows · Linux · macOS", "One brain and protocol, native clients on every desktop.", SKY),
        ("Runs as commands stream", "The first click happens while the plan is still being written.", TEAL),
        ("Safety gate built in", "Every line passes rules and risk checks. Irreversible actions ask first.", AMBER),
        ("You stay in control", "Esc twice stops everything. Touch the mouse or keyboard to pause.", VIOLET),
    ]
    x0, y0, cw, ch, gx, gy = 76, 176, 464, 166, 28, 24
    for i, (title, desc, accent) in enumerate(items):
        col, row = i % 3, i // 3
        x = x0 + col * (cw + gx)
        y = y0 + row * (ch + gy)
        card(canvas, (x, y, x + cw, y + ch), 20, (255, 255, 255, 15), (255, 255, 255, 36), 2)
        layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        ImageDraw.Draw(layer).rounded_rectangle((x + 22, y + 22, x + 28, y + 52), radius=3, fill=accent)
        canvas.alpha_composite(layer)
        dr = ImageDraw.Draw(canvas)
        dr.text((x + 44, y + 20), title, font=font(24, "bold"), fill=WHITE)
        block(canvas, (x + 24, y + 68), desc, font(18, "reg"), MUTED_DARK, cw - 48, line_gap=7)

    d = ImageDraw.Draw(canvas)
    d.rectangle((0, 0, W - 1, H - 1), outline=(255, 255, 255, 26), width=2)
    return canvas.convert("RGB")


def main() -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)
    hero(False).save(ASSETS / "wispx-readme-hero-light.png")
    hero(True).save(ASSETS / "wispx-readme-hero-dark.png")
    how_it_works().save(ASSETS / "wispx-feature-how-it-works.png")
    modes().save(ASSETS / "wispx-feature-modes.png")
    why().save(ASSETS / "wispx-feature-why.png")
    print("README artwork written to", ASSETS)


if __name__ == "__main__":
    main()
