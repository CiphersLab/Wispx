"""Build the two Wispx promo/setup videos.

Run from the repo root with the system Python (needs Pillow, numpy, ffmpeg and
Windows SAPI TTS):

    python videos/src/build_videos.py

Outputs:
    videos/wispx-how-it-works.mp4
    videos/wispx-setup-opencode.mp4
    videos/posters/...
"""

from __future__ import annotations

import subprocess
import sys
import tempfile
import wave
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets"
SRC = ROOT / "videos" / "src"
OUT = ROOT / "videos"
POSTERS = OUT / "posters"
WORK = Path(tempfile.gettempdir()) / "wispx-video-build"
WORK.mkdir(parents=True, exist_ok=True)
(WORK / "tts").mkdir(exist_ok=True)

W, H, FPS = 1920, 1080, 30

TEAL = (45, 212, 191)
SKY = (56, 189, 248)
VIOLET = (167, 139, 250)
AMBER = (251, 191, 36)
WHITE = (248, 250, 252)
MUTED = (148, 163, 196)
DIM = (102, 115, 154)
INK = (11, 18, 38)
DARK_BG_TOP = (10, 15, 34)
DARK_BG_BOTTOM = (20, 21, 55)

F_BOLD = "C:/Windows/Fonts/segoeuib.ttf"
F_SEMI = "C:/Windows/Fonts/seguisb.ttf"
F_REG = "C:/Windows/Fonts/segoeui.ttf"
F_MONO = "C:/Windows/Fonts/consola.ttf"

FONTS: dict[tuple[int, str], ImageFont.FreeTypeFont] = {}


def font(size: int, kind: str = "semi") -> ImageFont.FreeTypeFont:
    key = (size, kind)
    if key not in FONTS:
        path = {"bold": F_BOLD, "semi": F_SEMI, "reg": F_REG, "mono": F_MONO}[kind]
        FONTS[key] = ImageFont.truetype(path, size)
    return FONTS[key]


# ------------------------------------------------------------------ helpers
def lgrad(size, top, bottom) -> Image.Image:
    w, h = size
    base = Image.new("RGB", (1, h))
    px = base.load()
    for y in range(h):
        t = y / max(1, h - 1)
        px[0, y] = tuple(int(top[i] * (1 - t) + bottom[i] * t) for i in range(3))
    return base.resize((w, h)).convert("RGBA")


GRAD = lgrad((W, H), DARK_BG_TOP, DARK_BG_BOTTOM)


def add_glow(img: Image.Image, cx, cy, rx, ry, color, blur=150, alpha=85):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(color[0], color[1], color[2], alpha))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    img.alpha_composite(layer)


def new_bg(glows=()):
    img = GRAD.copy()
    for g in glows:
        add_glow(img, *g)
    return img


def card(img, box, radius=24, fill=(255, 255, 255, 16), outline=(255, 255, 255, 40), width=2):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)
    img.alpha_composite(layer)


def accent_bar(img, x, y, h, color, w=7):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(
        (x, y, x + w, y + h), radius=w // 2, fill=(color[0], color[1], color[2], 255)
    )
    img.alpha_composite(layer)


def txt(img, xy, s, fname, size, fill=WHITE, anchor="la", kind="semi"):
    ImageDraw.Draw(img).text(xy, s, font=font(size, kind), fill=fill, anchor=anchor)


def wrap(draw, text, fnt, max_w):
    lines, cur = [], ""
    for word in text.split():
        trial = (cur + " " + word).strip()
        if draw.textlength(trial, font=fnt) <= max_w:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def text_block(img, xy, text, size=26, kind="reg", fill=MUTED, max_w=700, line_gap=10, anchor_x=None):
    d = ImageDraw.Draw(img)
    fnt = font(size, kind)
    lines = wrap(d, text, fnt, max_w)
    x, y = xy
    for line in lines:
        if anchor_x == "center":
            w = d.textlength(line, font=fnt)
            d.text((W / 2 - w / 2, y), line, font=fnt, fill=fill)
        else:
            d.text((x, y), line, font=fnt, fill=fill)
        y += size + line_gap
    return y


def pill(
    img,
    xy,
    text,
    size=22,
    fg=WHITE,
    fill=(255, 255, 255, 18),
    outline=(255, 255, 255, 48),
    kind="semi",
    pad_x=20,
    pad_y=10,
    radius=None,
):
    fnt = font(size, kind)
    d = ImageDraw.Draw(img)
    tw = d.textlength(text, font=fnt)
    h = size + pad_y * 2 + 4
    w = int(tw + pad_x * 2)
    x, y = xy
    r = radius if radius is not None else h // 2
    card(img, (x, y, x + w, y + h), radius=r, fill=fill, outline=outline, width=2)
    d = ImageDraw.Draw(img)
    d.text((x + pad_x, y + pad_y), text, font=fnt, fill=fg)
    return w, h


def keycap(img, x, y, label, size=30):
    d = ImageDraw.Draw(img)
    fnt = font(size, "semi")
    tw = d.textlength(label, font=fnt)
    w = max(64, int(tw + 38))
    h = size + 30
    card(img, (x, y, x + w, y + h), radius=12, fill=(255, 255, 255, 24), outline=(255, 255, 255, 90), width=2)
    d = ImageDraw.Draw(img)
    d.text((x + w / 2, y + h / 2 - 1), label, font=fnt, fill=WHITE, anchor="mm")
    return w


def paste_logo(img, path, height, x=None, center_x=None, y=0):
    logo = Image.open(path).convert("RGBA")
    w = int(logo.width * height / logo.height)
    logo = logo.resize((w, height), Image.LANCZOS)
    if center_x is not None:
        x = center_x - w // 2
    img.alpha_composite(logo, (int(x), int(y)))
    return w


def paste_rounded(img, im, xy, radius, border=None, border_w=2):
    x, y = xy
    im = im.convert("RGBA")
    mask = Image.new("L", im.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, im.width, im.height), radius=radius, fill=255)
    rounded = Image.new("RGBA", im.size, (0, 0, 0, 0))
    rounded.paste(im, (0, 0), mask)
    if border:
        ImageDraw.Draw(rounded).rounded_rectangle(
            (0, 0, im.width - 1, im.height - 1), radius=radius, outline=border, width=border_w
        )
    img.alpha_composite(rounded, (x, y))
    return im.size


def app_shot(img, name, height, x, y, radius=28):
    shot = Image.open(SRC / name).convert("RGBA")
    w = int(shot.width * height / shot.height)
    shot = shot.resize((w, height), Image.LANCZOS)
    # soft shadow
    shadow = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sx, sy = x, y
    ImageDraw.Draw(shadow).rounded_rectangle(
        (sx + 12, sy + 18, sx + w + 12, sy + height + 18), radius=radius, fill=(0, 0, 0, 170)
    )
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(26)))
    paste_rounded(img, shot, (x, y), radius, border=(255, 255, 255, 46), border_w=2)
    return w, height


def arrow(draw, p1, p2, color=(148, 163, 196, 220), width=5, head=18):
    draw.line([p1, p2], fill=color, width=width)
    dx, dy = p2[0] - p1[0], p2[1] - p1[1]
    length = (dx * dx + dy * dy) ** 0.5 or 1
    ux, uy = dx / length, dy / length
    px, py = -uy, ux
    bx, by = p2[0] - ux * head, p2[1] - uy * head
    draw.polygon(
        [p2, (bx + px * head * 0.55, by + py * head * 0.55), (bx - px * head * 0.55, by - py * head * 0.55)], fill=color
    )


def poly_arrow(draw, pts, color=(125, 211, 252, 160), width=4, head=16):
    for a, b in zip(pts[:-2], pts[1:-1]):
        draw.line([a, b], fill=color, width=width)
    arrow(draw, pts[-2], pts[-1], color, width, head)


# -------------------------------------------------------------- overlays
def ciphers_badge(img, right_x=W - 64, top_y=42):
    # Ciphers Lab lockup on the right, mirrored against the Wispx logo on the left.
    avatar = Image.open(ASSETS / "brand" / "cipherslab-logo.png").convert("RGBA")
    # crop the mark (top part of the square avatar) and place it on a white rounded tile
    mark = avatar.crop((18, 8, 182, 160))
    tile = 72
    tile_img = Image.new("RGBA", (tile, tile), (255, 255, 255, 255))
    mh = 56
    mw = int(mark.width * mh / mark.height)
    mark = mark.resize((mw, mh), Image.LANCZOS)
    tile_img.alpha_composite(mark, ((tile - mw) // 2, (tile - mh) // 2 + 1))
    # rounded corners
    mask = Image.new("L", (tile, tile), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, tile - 1, tile - 1), radius=16, fill=255)
    tile_round = Image.new("RGBA", (tile, tile), (0, 0, 0, 0))
    tile_round.paste(tile_img, (0, 0), mask)
    tx = right_x - tile
    img.alpha_composite(tile_round, (tx, top_y + 1))
    label = "Ciphers Lab"
    fnt = font(28, "semi")
    tw = ImageDraw.Draw(img).textlength(label, font=fnt)
    ImageDraw.Draw(img).text((tx - 16 - tw, top_y + 22), label, font=fnt, fill=WHITE)


HEADER_CACHE: dict[str, Image.Image] = {}


def header_footer(video: dict) -> Image.Image:
    key = video["id"]
    if key in HEADER_CACHE:
        return HEADER_CACHE[key]
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    paste_logo(ov, ASSETS / "wispx-logo-dark.png", 54, x=64, y=42)
    ciphers_badge(ov)
    d = ImageDraw.Draw(ov)
    d.text((64, H - 50), "github.com/CiphersLab/Wispx", font=font(24, "reg"), fill=(148, 163, 196, 235))
    title = video["short"]
    fnt = font(24, "semi")
    tw = d.textlength(title, font=fnt)
    d.text((W - 64 - tw, H - 50), title, font=fnt, fill=(148, 163, 196, 210))
    HEADER_CACHE[key] = ov
    return ov


def caption_overlay(text: str) -> Image.Image:
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    fnt = font(36, "semi")
    d = ImageDraw.Draw(ov)
    lines = wrap(d, text, fnt, 1500)
    line_h = 47
    max_w = max(d.textlength(line, font=fnt) for line in lines)
    bw = int(max_w + 84)
    bh = len(lines) * line_h + 32
    x = (W - bw) // 2
    y = H - 88 - bh
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(layer).rounded_rectangle(
        (x, y, x + bw, y + bh), radius=22, fill=(7, 11, 27, 232), outline=(255, 255, 255, 46), width=2
    )
    ov.alpha_composite(layer)
    d = ImageDraw.Draw(ov)
    for i, line in enumerate(lines):
        d.text((W / 2, y + 20 + i * line_h), line, font=fnt, fill=WHITE, anchor="ma")
    return ov


PROGRESS = Image.new("RGB", (W, 5))
_px = PROGRESS.load()
for _x in range(W):
    t = _x / (W - 1)
    if t < 0.5:
        u = t / 0.5
        c = tuple(int(TEAL[i] * (1 - u) + SKY[i] * u) for i in range(3))
    else:
        u = (t - 0.5) / 0.5
        c = tuple(int(SKY[i] * (1 - u) + VIOLET[i] * u) for i in range(3))
    for _y in range(5):
        _px[_x, _y] = c


# =============================================================== VIDEO 1 SCENES
def v1_title(i):
    img = new_bg(
        [
            (1520, 150, 420, 320, TEAL, 160, 70),
            (350, 950, 480, 340, VIOLET, 170, 80),
            (180, 100, 320, 240, SKY, 160, 55),
        ]
    )
    paste_logo(img, ASSETS / "wispx-logo-dark.png", 190, center_x=W // 2, y=150)
    txt(img, (W // 2, 485), "Talk, it clicks.", "bold", 110, WHITE, anchor="ma")
    text_block(
        img,
        (0, 622),
        "An open-source voice-and-screen companion for Windows, Linux and macOS. Works with any model.",
        34,
        "reg",
        MUTED,
        1350,
        10,
        anchor_x="center",
    )
    x = 380
    for label in ["Any model", "Open source · MIT", "Windows · Linux · macOS"]:
        w, _ = pill(img, (x, 735), label, 26, WHITE, (255, 255, 255, 18), (255, 255, 255, 55), pad_x=24, pad_y=12)
        x += w + 16
    return img.convert("RGB")


def v1_problem(i):
    img = new_bg([(1650, 900, 420, 300, VIOLET, 160, 65), (150, 900, 360, 260, TEAL, 160, 55)])
    txt(img, (100, 110), "No more screenshot-by-screenshot.", "bold", 58, WHITE)
    txt(img, (102, 192), "One continuous loop instead of waiting on separate turns.", "reg", 28, MUTED)
    # left card: old way
    lx, ly, lw, lh = 130, 285, 760, 470
    card(img, (lx, ly, lx + lw, ly + lh), 26, (255, 255, 255, 9), (255, 255, 255, 28), 2)
    txt(img, (lx + 44, ly + 40), "Screenshot turns", "semi", 40, (148, 163, 196))
    rows = ["Wait for the model each turn", "One step per screenshot", "You babysit the whole loop"]
    for k, r in enumerate(rows):
        y = ly + 135 + k * 88
        d = ImageDraw.Draw(img)
        d.ellipse((lx + 48, y + 6, lx + 78, y + 36), outline=(120, 130, 160), width=3)
        d.line((lx + 56, y + 28, lx + 70, y + 14), fill=(120, 130, 160), width=4)
        txt(img, (lx + 104, y), r, "reg", 31, MUTED)
    # right card: Wispx
    rx, ry, rw, rh = 1030, 285, 760, 470
    card(img, (rx, ry, rx + rw, ry + rh), 26, (45, 212, 191, 20), (45, 212, 191, 150), 3)
    accent_bar(img, rx + 26, ry + 42, 62, TEAL, 8)
    txt(img, (rx + 54, ry + 38), "Wispx", "bold", 42, WHITE)
    rows2 = ["Continuous screen + voice", "Acts while you are speaking", "Line by line, with a safety gate"]
    for k, r in enumerate(rows2):
        y = ry + 135 + k * 88
        d = ImageDraw.Draw(img)
        d.ellipse((rx + 48, y + 4, rx + 82, y + 38), fill=(45, 212, 191, 55), outline=(45, 212, 191), width=3)
        d.line((rx + 57, y + 21, rx + 63, y + 28, rx + 74, y + 13), fill=TEAL, width=4)
        txt(img, (rx + 104, y), r, "reg", 31, WHITE)
    # arrow between cards
    d = ImageDraw.Draw(img)
    arrow(d, (915, 520), (1005, 520), (125, 211, 252, 200), 6, 20)
    return img.convert("RGB")


def v1_architecture(i):
    img = new_bg([(1750, 80, 380, 280, TEAL, 160, 55), (120, 940, 420, 300, VIOLET, 170, 65)])
    txt(img, (100, 64), "How a request becomes an action", "bold", 54, WHITE)
    txt(img, (102, 138), "Screen and voice stream in. Every command line is checked before it runs.", "reg", 27, MUTED)

    def box(x, y, w, h, title, sub, accent, active=False, mono=None):
        fill = (255, 255, 255, 26 if active else 15)
        outline = (accent[0], accent[1], accent[2], 230) if active else (255, 255, 255, 38)
        card(img, (x, y, x + w, y + h), 24, fill, outline, 3 if active else 2)
        accent_bar(img, x + 22, y + 26, h - 52, accent, 7)
        txt(img, (x + 46, y + 24), title, "bold", 31, WHITE)
        yy = y + 76
        if mono:
            d = ImageDraw.Draw(img)
            for line in mono:
                lw = d.textlength(line, font=font(20, "mono"))
                card(img, (x + 42, yy - 2, x + 56 + int(lw), yy + 30), 8, (6, 10, 26, 200), (125, 211, 252, 80), 1)
                d = ImageDraw.Draw(img)
                d.text((x + 50, yy + 3), line, font=font(20, "mono"), fill=(203, 213, 225))
                yy += 36
        else:
            d = ImageDraw.Draw(img)
            for line in wrap(d, sub, font(20, "reg"), w - 60):
                d.text((x + 46, yy), line, font=font(20, "reg"), fill=MUTED)
                yy += 28

    box(100, 205, 310, 140, "Screen stream", "change-gated, timestamped frames", TEAL)
    box(100, 430, 310, 130, "Voice / text", "push to talk or type a request", SKY)
    box(
        490,
        200,
        340,
        175,
        "Planner model",
        "writes one command per line",
        VIOLET,
        active=(i == 0),
        mono=["click 412 230", 'type "hello"', 'done "summary"'] if i == 0 else None,
    )
    box(490, 430, 320, 150, "Decision model", "is this for me? risky? done?", AMBER, active=(i == 1))
    box(
        910,
        200,
        300,
        175,
        "Safety gate",
        "rules · risk check · confirmations for send, delete, pay, credentials",
        TEAL,
        active=(i == 2),
    )
    box(1310, 200, 480, 175, "OS executor", "mouse, keyboard and apps on your computer", SKY)

    d = ImageDraw.Draw(img)
    AR = (148, 163, 196, 220)
    arrow(d, (410, 275), (485, 275), AR)
    arrow(d, (410, 460), (485, 485), AR)
    arrow(d, (640, 430), (640, 380), AR)
    arrow(d, (830, 285), (905, 285), AR)
    arrow(d, (1210, 285), (1305, 285), AR)
    loop = [(1550, 375), (1550, 725), (255, 725), (255, 350)]
    poly_arrow(d, loop, (125, 211, 252, 165), 4, 16)
    txt(img, (850, 703), "fresh frames flow back", "semi", 22, MUTED, anchor="ma")
    return img.convert("RGB")


def v1_modes(i):
    img = new_bg([(1650, 980, 420, 300, TEAL, 170, 55), (200, 100, 380, 260, VIOLET, 170, 55)])
    txt(img, (100, 96), "Four modes. One safety gate.", "bold", 54, WHITE)
    txt(img, (102, 172), "Esc twice stops everything, in every mode.", "reg", 27, MUTED)
    modes = [
        ("Dry run", "Plans every step and shows where it would act.", "Posts nothing", TEAL, "01"),
        ("Background", "Acts inside the target app. Your pointer stays put.", "Pointer untouched", SKY, "02"),
        ("Drive", "Uses your real mouse and keyboard. You take over.", "Real input", VIOLET, "03"),
        ("Guide", "Explains, points and draws. Never clicks or types.", "Never acts", AMBER, "04"),
    ]
    active = [0] if i == 0 else ([1, 2] if i == 1 else [3])
    cw, ch, gap, x0, y0 = 395, 480, 30, 125, 270
    for k, (name, desc, tag, color, num) in enumerate(modes):
        x = x0 + k * (cw + gap)
        on = k in active
        fill = (color[0], color[1], color[2], 26) if on else (255, 255, 255, 9)
        outline = (color[0], color[1], color[2], 230) if on else (255, 255, 255, 28)
        card(img, (x, y0, x + cw, y0 + ch), 26, fill, outline, 3 if on else 2)
        # badge
        layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.rounded_rectangle(
            (x + 32, y0 + 34, x + 112, y0 + 114), radius=20, fill=(color[0], color[1], color[2], 46 if on else 20)
        )
        img.alpha_composite(layer)
        txt(img, (x + 72, y0 + 74), num, "bold", 34, color if on else MUTED, anchor="mm")
        txt(img, (x + 32, y0 + 155), name, "bold", 40, WHITE if on else MUTED)
        d = ImageDraw.Draw(img)
        yy = y0 + 225
        for line in wrap(d, desc, font(25, "reg"), cw - 64):
            d.text((x + 32, yy), line, font=font(25, "reg"), fill=MUTED if on else DIM)
            yy += 36
        # tag at bottom
        pill(
            img,
            (x + 32, y0 + ch - 86),
            tag,
            22,
            WHITE if on else MUTED,
            (color[0], color[1], color[2], 40 if on else 14),
            (color[0], color[1], color[2], 150 if on else 40),
            pad_x=18,
            pad_y=9,
        )
    return img.convert("RGB")


def v1_safety(i):
    img = new_bg([(1700, 140, 380, 280, AMBER, 160, 45), (200, 950, 400, 280, TEAL, 160, 50)])
    txt(img, (100, 96), "Safety is built into every command.", "bold", 54, WHITE)
    txt(img, (102, 172), "Nothing irreversible happens without asking first.", "reg", 27, MUTED)
    rows = [
        ("Send · delete · pay · credentials", "Asks first", AMBER, "ask"),
        ("Esc  Esc", "Stops everything", TEAL, "stop"),
        ("Password fields", "Never read or sent", VIOLET, "lock"),
    ]
    active = [0] if i == 0 else [1, 2]
    x0, w0, y = 250, 1420, 260
    for k, (label, tag, color, glyph) in enumerate(rows):
        yy = y + k * 170
        on = k in active
        card(
            img,
            (x0, yy, x0 + w0, yy + 140),
            24,
            (color[0], color[1], color[2], 24 if on else 9),
            (color[0], color[1], color[2], 220 if on else 30),
            3 if on else 2,
        )
        accent_bar(img, x0 + 26, yy + 34, 72, color, 8)
        if glyph == "stop":
            keycap(img, x0 + 56, yy + 46, "Esc", 28)
            keycap(img, x0 + 138, yy + 46, "Esc", 28)
            tx = x0 + 250
        else:
            tx = x0 + 56
        txt(img, (tx, yy + 47), label, "semi", 36, WHITE if on else MUTED)
        # tag pill right
        fnt = font(26, "semi")
        d = ImageDraw.Draw(img)
        tw = d.textlength(tag, font=fnt)
        px = x0 + w0 - int(tw) - 74
        pill(
            img,
            (px, yy + 46),
            tag,
            26,
            color if on else MUTED,
            (color[0], color[1], color[2], 38 if on else 14),
            (color[0], color[1], color[2], 150 if on else 38),
            pad_x=20,
            pad_y=9,
        )
    return img.convert("RGB")


def v1_models(i):
    img = new_bg([(1650, 900, 420, 300, VIOLET, 160, 55), (180, 130, 380, 260, TEAL, 160, 50)])
    txt(img, (100, 96), "Any model. Including free ones.", "bold", 54, WHITE)
    txt(img, (102, 172), "Use an API key, your existing CLI plan, or a local model.", "reg", 27, MUTED)
    # API keys card
    top_on = i == 0
    card(img, (130, 250, 1790, 470), 26, (255, 255, 255, 16 if top_on else 8), (255, 255, 255, 70 if top_on else 28), 2)
    txt(img, (170, 278), "API keys", "semi", 28, MUTED if not top_on else WHITE)
    x = 170
    for label in ["OpenAI", "Anthropic", "Gemini", "OpenRouter", "DeepSeek"]:
        w, _ = pill(
            img,
            (x, 350),
            label,
            31,
            WHITE if top_on else MUTED,
            (255, 255, 255, 24),
            (255, 255, 255, 80 if top_on else 35),
            pad_x=26,
            pad_y=14,
        )
        x += w + 16
    # CLI & local card
    bot_on = i == 1
    card(
        img,
        (130, 510, 1790, 810),
        26,
        (45, 212, 191, 22 if bot_on else 7),
        (45, 212, 191, 180 if bot_on else 28),
        3 if bot_on else 2,
    )
    txt(img, (170, 538), "CLI plans & local models", "semi", 28, WHITE if bot_on else MUTED)
    x = 170
    for label, accent, special in [
        ("OpenCode · free models", TEAL, True),
        ("Codex · ChatGPT plan", VIOLET, False),
        ("Ollama", SKY, False),
        ("LM Studio", SKY, False),
        ("vLLM", SKY, False),
    ]:
        col = (accent[0], accent[1], accent[2], 46) if special and bot_on else (255, 255, 255, 22)
        out = (accent[0], accent[1], accent[2], 210) if bot_on else (255, 255, 255, 45)
        w, _ = pill(img, (x, 612), label, 31, WHITE if bot_on else MUTED, col, out, pad_x=26, pad_y=14)
        if special:
            pill(
                img,
                (x + w - 96, 592),
                "FREE",
                19,
                (6, 18, 38),
                (45, 212, 191, 255),
                (45, 212, 191, 255),
                kind="bold",
                pad_x=12,
                pad_y=6,
            )
        x += w + 18
    txt(
        img,
        (170, 725),
        "Bring your own key, use a free OpenCode model, or keep everything on this computer.",
        "reg",
        25,
        MUTED,
    )
    return img.convert("RGB")


def v1_outro(i):
    img = new_bg([(1560, 130, 420, 300, TEAL, 160, 65), (330, 930, 440, 320, VIOLET, 170, 70)])
    paste_logo(img, ASSETS / "wispx-logo-dark.png", 190, center_x=W // 2, y=160)
    txt(img, (W // 2, 470), "Talk, it clicks.", "bold", 96, WHITE, anchor="ma")
    x0 = 500
    w, _ = (
        pill(
            img,
            (x0, 620),
            "Talk, it clicks. Tap to download",
            1,
            WHITE,
            (0, 0, 0, 0),
            (255, 255, 255, 0),
            pad_x=0,
            pad_y=0,
        )
        if False
        else (0, 0)
    )
    txt(img, (W // 2, 610), "github.com/CiphersLab/Wispx", "semi", 48, (207, 250, 254), anchor="ma")
    txt(img, (W // 2, 690), "Open source · MIT License · Built by Ciphers Lab", "reg", 30, MUTED, anchor="ma")
    x = W // 2 - 340
    for label in ["Windows", "Linux", "macOS"]:
        w, _ = pill(img, (x, 775), label, 26, WHITE, (255, 255, 255, 18), (255, 255, 255, 55), pad_x=26, pad_y=12)
        x += w + 16
    return img.convert("RGB")


# =============================================================== VIDEO 2 SCENES
def v2_title(i):
    img = new_bg(
        [
            (1500, 170, 400, 320, TEAL, 150, 70),
            (380, 950, 460, 330, VIOLET, 165, 75),
            (180, 100, 300, 220, SKY, 150, 50),
        ]
    )
    paste_logo(img, ASSETS / "wispx-logo-dark.png", 170, center_x=W // 2, y=120)
    txt(img, (W // 2, 400), "Setup guide: Wispx + OpenCode", "bold", 82, WHITE, anchor="ma")
    txt(img, (W // 2, 520), "Use free OpenCode models — no API key needed.", "semi", 40, (165, 243, 252), anchor="ma")
    x = 405
    for label in ["1 · Install Wispx", "2 · Install OpenCode", "3 · Connect & run"]:
        w, _ = pill(img, (x, 665), label, 28, WHITE, (255, 255, 255, 18), (255, 255, 255, 55), pad_x=26, pad_y=13)
        x += w + 16
    txt(img, (W // 2, 760), "Windows · macOS · Linux  |  about three minutes", "reg", 27, MUTED, anchor="ma")
    return img.convert("RGB")


def v2_download(i):
    img = new_bg([(1700, 120, 380, 280, TEAL, 160, 50), (180, 950, 420, 300, VIOLET, 165, 55)])
    txt(img, (100, 84), "Step 1 · Download Wispx", "bold", 52, WHITE)
    txt(img, (102, 158), "Pick the file for your computer from GitHub Releases.", "reg", 27, MUTED)
    bx, by, bw, bh = 190, 240, 1540, 610
    card(img, (bx, by, bx + bw, by + bh), 26, (10, 14, 34, 242), (255, 255, 255, 48), 2)
    d = ImageDraw.Draw(img)
    for k, col in enumerate([(248, 113, 113), (251, 191, 36), (74, 222, 128)]):
        d.ellipse((bx + 28 + k * 26, by + 26, bx + 44 + k * 26, by + 42), fill=col)
    url_x, url_y = bx + 130, by + 18
    ub_on = i == 0
    card(
        img,
        (url_x, url_y, bx + bw - 40, url_y + 38),
        12,
        (255, 255, 255, 12),
        (56, 189, 248, 190) if ub_on else (255, 255, 255, 50),
        2,
    )
    txt(
        img,
        (url_x + 20, url_y + 5),
        "github.com/CiphersLab/Wispx/releases",
        "mono",
        24,
        (207, 250, 254) if ub_on else MUTED,
    )
    d = ImageDraw.Draw(img)
    d.line((bx, by + 72, bx + bw, by + 72), fill=(255, 255, 255, 34), width=2)
    txt(img, (bx + 40, by + 96), "Latest release  ·  desktop-v0.1.1", "semi", 28, MUTED)
    rows = [
        ("Windows", "Wispx.Setup.0.1.1.exe", SKY, "x64 installer"),
        ("macOS", "Wispx-0.1.1.dmg", VIOLET, "x64 disk image"),
        ("Linux", "Wispx-0.1.1.AppImage", TEAL, "portable"),
        ("Linux", "wispx-desktop_0.1.1_amd64.deb", TEAL, "Debian / Ubuntu"),
        ("Verify", "SHA256SUMS.txt", AMBER, "checksums"),
    ]
    ry = by + 146
    for osname, fname, color, note in rows:
        on = i == 1
        card(
            img,
            (bx + 36, ry, bx + bw - 36, ry + 76),
            16,
            (color[0], color[1], color[2], 18 if on else 9),
            (color[0], color[1], color[2], 145 if on else 28),
            2,
        )
        pill(
            img,
            (bx + 56, ry + 18),
            osname,
            21,
            WHITE if on else MUTED,
            (color[0], color[1], color[2], 44 if on else 16),
            (color[0], color[1], color[2], 150 if on else 40),
            pad_x=16,
            pad_y=7,
        )
        txt(img, (bx + 250, ry + 19), fname, "mono", 27, WHITE if on else MUTED)
        tw = ImageDraw.Draw(img).textlength(note, font=font(22, "reg"))
        txt(img, (bx + bw - 60 - tw, ry + 22), note, "reg", 22, MUTED)
        ry += 86
    return img.convert("RGB")


def v2_install(i):
    img = new_bg([(1650, 930, 420, 300, TEAL, 165, 55), (220, 130, 380, 260, VIOLET, 160, 50)])
    txt(img, (100, 84), "Step 2 · Install Wispx", "bold", 52, WHITE)
    txt(img, (102, 158), "A normal desktop install — about one minute.", "reg", 27, MUTED)
    cols = [
        (
            "Windows 10 / 11",
            SKY,
            [
                ("reg", "Run the setup file:"),
                ("mono", "Wispx.Setup.0.1.1.exe"),
                ("reg", "If SmartScreen appears:"),
                ("mono", "More info → Run anyway"),
                ("reg", "Wispx opens in the system tray near the clock."),
            ],
        ),
        (
            "macOS 14+",
            VIOLET,
            [
                ("reg", "Open the disk image:"),
                ("mono", "Wispx-0.1.1.dmg"),
                ("reg", "Drag Wispx into Applications, then open it."),
                ("reg", "Blocked the first time?"),
                ("mono", "System Settings → Privacy & Security → Open Anyway"),
            ],
        ),
        (
            "Linux x64",
            TEAL,
            [
                ("reg", "AppImage: allow executing, then double-click."),
                ("mono", "Wispx-0.1.1.AppImage"),
                ("reg", "Debian / Ubuntu:"),
                ("mono", "sudo apt install ./wispx-desktop_0.1.1_amd64.deb"),
            ],
        ),
    ]
    active = [0] if i == 0 else [1, 2]
    cw, gap, x0, y0, ch = 560, 30, 90, 255, 565
    for k, (title, color, items) in enumerate(cols):
        x = x0 + k * (cw + gap)
        on = k in active
        card(
            img,
            (x, y0, x + cw, y0 + ch),
            26,
            (color[0], color[1], color[2], 22 if on else 8),
            (color[0], color[1], color[2], 205 if on else 30),
            3 if on else 2,
        )
        accent_bar(img, x + 28, y0 + 32, 54, color, 8)
        txt(img, (x + 52, y0 + 32), title, "bold", 34, WHITE if on else MUTED)
        yy = y0 + 125
        for kind, text in items:
            if kind == "mono":
                d = ImageDraw.Draw(img)
                lines = wrap(d, text, font(21, "mono"), cw - 96)
                for line in lines:
                    lw = d.textlength(line, font=font(21, "mono"))
                    card(img, (x + 34, yy - 3, x + 58 + int(lw), yy + 34), 9, (6, 10, 26, 210), (125, 211, 252, 80), 1)
                    d = ImageDraw.Draw(img)
                    d.text((x + 46, yy + 2), line, font=font(21, "mono"), fill=(203, 213, 225))
                    yy += 40
                yy += 8
            else:
                d = ImageDraw.Draw(img)
                for line in wrap(d, text, font(25, "reg"), cw - 70):
                    d.text((x + 34, yy), line, font=font(25, "reg"), fill=MUTED if on else DIM)
                    yy += 36
                yy += 12
    return img.convert("RGB")


def code_block(img, x, y, lines, width, size=24, max_lines=None):
    d = ImageDraw.Draw(img)
    for item in lines:
        text = item[0] if isinstance(item, tuple) else item
        kind = item[1] if isinstance(item, tuple) else "code"
        color = DIM if kind == "comment" else ((207, 250, 254) if kind == "prompt" else WHITE)
        for line in wrap(d, text, font(size, "mono"), width):
            d.text((x, y), line, font=font(size, "mono"), fill=color)
            y += size + 15
        y += 4
    return y


def v2_opencode(i):
    img = new_bg([(1700, 140, 380, 280, TEAL, 160, 50), (180, 950, 420, 300, SKY, 165, 45)])
    txt(img, (100, 84), "Step 3 · Install OpenCode and sign in", "bold", 50, WHITE)
    txt(img, (102, 156), "OpenCode is free and open source. Install it once; then sign in.", "reg", 27, MUTED)
    left_on = i == 0
    cw, gap, x0, y0, ch = 850, 40, 90, 245, 570
    # Windows card
    card(
        img,
        (x0, y0, x0 + cw, y0 + ch),
        26,
        (56, 189, 248, 22 if left_on else 8),
        (56, 189, 248, 205 if left_on else 30),
        3 if left_on else 2,
    )
    accent_bar(img, x0 + 28, y0 + 32, 54, SKY, 8)
    txt(img, (x0 + 52, y0 + 32), "Windows 10 / 11 x64", "bold", 34, WHITE if left_on else MUTED)
    txt(img, (x0 + 36, y0 + 98), "1. Download the CLI zip:", "reg", 24, MUTED)
    txt(
        img,
        (x0 + 36, y0 + 132),
        "opencode.ai/update/api/latest/cli/opencode/opencode-windows-x64.zip",
        "mono",
        20,
        (207, 250, 254) if left_on else MUTED,
    )
    txt(img, (x0 + 36, y0 + 186), "2. Extract opencode.exe into this folder:", "reg", 24, MUTED)
    code_block(
        img,
        x0 + 40,
        y0 + 226,
        [
            ("%USERPROFILE%\\.opencode\\bin\\", "prompt"),
            ("(create the folder if it does not exist)", "comment"),
            ("", "comment"),
            "opencode --version",
            "opencode auth login",
        ],
        cw - 80,
        24,
    )
    # mac/linux
    rx = x0 + cw + gap
    right_on = i == 1
    card(
        img,
        (rx, y0, rx + cw, y0 + ch),
        26,
        (45, 212, 191, 22 if right_on else 8),
        (45, 212, 191, 205 if right_on else 30),
        3 if right_on else 2,
    )
    accent_bar(img, rx + 28, y0 + 32, 54, TEAL, 8)
    txt(img, (rx + 52, y0 + 32), "macOS / Linux", "bold", 34, WHITE if right_on else MUTED)
    code_block(
        img,
        rx + 40,
        y0 + 118,
        [
            ("# install the CLI", "comment"),
            ("curl -fsSL https://opencode.ai/v2/install | bash", "prompt"),
            ("", "comment"),
            "# sign in once",
            ("opencode auth login", "prompt"),
            ("", "comment"),
            "# confirm the account is stored",
            "opencode auth list",
        ],
        cw - 80,
        25,
    )
    txt(
        img,
        (W // 2, 836),
        "Windows: after extracting, run these from PowerShell or Command Prompt.",
        "reg",
        21,
        DIM,
        anchor="ma",
    )
    return img.convert("RGB")


def v2_model(i):
    img = new_bg([(1700, 930, 420, 300, TEAL, 165, 55), (180, 130, 380, 260, VIOLET, 160, 50)])
    txt(img, (100, 84), "Step 4 · Pick a free model", "bold", 52, WHITE)
    txt(img, (102, 158), "OpenCode lists free models with names ending in -free.", "reg", 27, MUTED)
    x, y, w, h = 250, 225, 1420, 510
    card(img, (x, y, x + w, y + h), 26, (7, 11, 27, 245), (255, 255, 255, 45), 2)
    d = ImageDraw.Draw(img)
    for k, col in enumerate([(248, 113, 113), (251, 191, 36), (74, 222, 128)]):
        d.ellipse((x + 28 + k * 26, y + 24, x + 44 + k * 26, y + 40), fill=col)
    txt(img, (x + w // 2, y + 22), "Terminal · opencode models", "semi", 23, MUTED, anchor="ma")
    d = ImageDraw.Draw(img)
    d.line((x, y + 62, x + w, y + 62), fill=(255, 255, 255, 32), width=2)
    prompt = "> opencode models"
    d.text((x + 48, y + 92), prompt, font=font(31, "mono"), fill=(125, 211, 252))
    # blinking cursor drawn dynamically too
    models = [
        "opencode/deepseek-v4.1-flash-free",
        "opencode/mimo-v2.6-flash-free",
        "opencode/hy4-flash-free",
        "opencode/nemotron-3.5-lightning-free",
        "opencode/flint-v1.1-free",
    ]
    yy = y + 158
    for name in models:
        d.text((x + 48, yy), name, font=font(31, "mono"), fill=WHITE)
        nw = d.textlength(name, font=font(31, "mono"))
        pill(
            img,
            (x + 48 + int(nw) + 34, yy - 3),
            "FREE",
            20,
            (6, 18, 38),
            (45, 212, 191, 255),
            (45, 212, 191, 255),
            kind="bold",
            pad_x=14,
            pad_y=7,
        )
        yy += 64
    txt(img, (W // 2, 770), "Windows PowerShell:  opencode models | Select-String free", "mono", 24, MUTED, anchor="ma")
    txt(img, (W // 2, 818), "macOS / Linux:  opencode models | grep free", "mono", 24, MUTED, anchor="ma")
    return img.convert("RGB")


def v2_connect(i):
    img = new_bg([(1660, 930, 420, 300, TEAL, 160, 55), (200, 140, 380, 260, VIOLET, 165, 50)])
    txt(img, (100, 84), "Step 5 · Connect OpenCode to Wispx", "bold", 50, WHITE)
    shot_name = "app-onboarding-opencode.png" if i == 0 else "app-connected-opencode.png"
    app_shot(img, shot_name, 670, 215, 185, radius=30)
    rx, y = 850, 210
    txt(img, (rx, y), "In the Wispx desktop app", "semi", 28, MUTED)
    y += 62
    steps = [
        ("1", "Open Wispx", "The tray icon opens the popover."),
        ("2", "Choose “Use my OpenCode login”", "Free models are listed on the card."),
        ("3", "Paste the model name and click Connect OpenCode", "Example: opencode/deepseek-v4.1-flash-free"),
    ]
    active_step = 1 if i == 0 else 2
    for idx, (num, title, sub) in enumerate(steps):
        on = idx == active_step
        done = idx < active_step
        color = TEAL if (on or done) else (148, 163, 196)
        card(
            img,
            (rx, y, rx + 920, y + 155),
            22,
            (45, 212, 191, 22 if on else 9),
            (45, 212, 191, 190 if on else 32),
            3 if on else 2,
        )
        layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
        ImageDraw.Draw(layer).rounded_rectangle(
            (rx + 26, y + 30, rx + 90, y + 94),
            radius=18,
            fill=(color[0], color[1], color[2], 46 if (on or done) else 20),
        )
        img.alpha_composite(layer)
        txt(img, (rx + 58, y + 62), num, "bold", 32, color if (on or done) else MUTED, anchor="mm")
        txt(img, (rx + 116, y + 28), title, "semi", 31, WHITE if on or done else MUTED)
        txt(img, (rx + 116, y + 82), sub, "reg", 23, MUTED)
        y += 178
    txt(img, (rx, y + 6), "Tip: leave the model blank to use OpenCode's default model.", "reg", 23, DIM)
    if i == 1:
        pill(
            img,
            (rx + 700, 22),
            "Connected",
            24,
            (6, 18, 38),
            (45, 212, 191, 255),
            (45, 212, 191, 255),
            kind="bold",
            pad_x=20,
            pad_y=9,
        )
    return img.convert("RGB")


def v2_dryrun(i):
    img = new_bg([(1680, 930, 420, 300, TEAL, 165, 55), (200, 140, 380, 260, VIOLET, 160, 50)])
    txt(img, (100, 84), "Step 6 · Try a safe Dry run", "bold", 52, WHITE)
    txt(img, (102, 158), "Ask in plain language. Dry run plans everything and clicks nothing.", "reg", 27, MUTED)
    # task card left
    lx, ly, lw, lh = 100, 235, 800, 560
    on = i == 0
    card(
        img,
        (lx, ly, lx + lw, ly + lh),
        26,
        (56, 189, 248, 22 if on else 10),
        (56, 189, 248, 190 if on else 35),
        3 if on else 2,
    )
    txt(img, (lx + 36, ly + 32), "ASK WISPX", "bold", 22, SKY)
    q = "“In Word, write me a one-page plan to start an ecommerce business as a side hustle.”"
    d = ImageDraw.Draw(img)
    yy = ly + 86
    for line in wrap(d, q, font(38, "semi"), lw - 72):
        d.text((lx + 36, yy), line, font=font(38, "semi"), fill=WHITE)
        yy += 52
    d.line((lx + 36, ly + 320, lx + lw - 36, ly + 320), fill=(255, 255, 255, 35), width=2)
    bullets = [
        "Dry run previews every command first",
        "Nothing is clicked or typed on your computer",
        "This clip uses the offline Demo model — no account or quota",
    ]
    for k, b in enumerate(bullets):
        by = ly + 350 + k * 58
        d = ImageDraw.Draw(img)
        d.ellipse((lx + 40, by + 8, lx + 58, by + 26), fill=(45, 212, 191))
        d.text((lx + 74, by), b, font=font(25, "reg"), fill=MUTED if k != 2 else (207, 250, 254))
    # screenshot right
    app_shot(img, "app-demo-dryrun.png", 660, 1230, 185, radius=30)
    return img.convert("RGB")


def v2_drive(i):
    img = new_bg([(1680, 930, 420, 300, AMBER, 160, 42), (200, 140, 380, 260, VIOLET, 160, 45)])
    txt(img, (100, 84), "Step 7 · Go live with Drive, carefully", "bold", 50, WHITE)
    txt(img, (102, 156), "Drive asks for confirmation first. Esc twice stops everything.", "reg", 27, MUTED)
    app_shot(img, "app-drive-confirm.png", 660, 210, 190, radius=30)
    rx, ry = 860, 220
    on = i == 0
    card(
        img,
        (rx, ry, rx + 930, ry + 330),
        26,
        (251, 191, 36, 24 if on else 10),
        (251, 191, 36, 190 if on else 40),
        3 if on else 2,
    )
    txt(img, (rx + 38, ry + 30), "Run live on your computer?", "bold", 36, AMBER)
    for k, b in enumerate(
        [
            "Uses your real mouse and keyboard",
            "Send · delete · pay · passwords still ask first",
            "Nothing runs until you confirm",
        ]
    ):
        txt(img, (rx + 42, ry + 110 + k * 58), "•  " + b, "reg", 28, WHITE)
    # Esc panel
    on2 = i == 1
    card(
        img,
        (rx, ry + 365, rx + 930, ry + 590),
        26,
        (45, 212, 191, 22 if on2 else 9),
        (45, 212, 191, 190 if on2 else 35),
        3 if on2 else 2,
    )
    txt(img, (rx + 38, ry + 395), "Stop immediately", "bold", 32, TEAL if on2 else MUTED)
    kx = rx + 40
    kx += keycap(img, kx, ry + 465, "Esc", 34) + 12
    keycap(img, kx, ry + 465, "Esc", 34)
    txt(img, (rx + 260, ry + 470), "Press twice within one second", "semi", 28, WHITE, anchor="la")
    txt(img, (rx, 825), "Also: confirmations for sending, deleting, paying and entering credentials.", "reg", 22, MUTED)
    return img.convert("RGB")


def v2_outro(i):
    img = new_bg([(1560, 140, 420, 300, TEAL, 160, 65), (330, 930, 440, 320, VIOLET, 170, 70)])
    paste_logo(img, ASSETS / "wispx-logo-dark.png", 190, center_x=W // 2, y=150)
    txt(img, (W // 2, 455), "You're ready to go.", "bold", 92, WHITE, anchor="ma")
    txt(img, (W // 2, 590), "github.com/CiphersLab/Wispx/releases", "semi", 48, (207, 250, 254), anchor="ma")
    txt(img, (W // 2, 675), "Wispx — by Ciphers Lab · Open source under the MIT License", "reg", 30, MUTED, anchor="ma")
    x = W // 2 - 390
    for label in ["Download for Windows", "macOS", "Linux"]:
        w, _ = pill(img, (x, 765), label, 26, WHITE, (255, 255, 255, 18), (255, 255, 255, 55), pad_x=24, pad_y=12)
        x += w + 16
    return img.convert("RGB")


# ================================================================== DEFINITIONS
VIDEO1 = {
    "id": "how",
    "short": "How Wispx works",
    "out": OUT / "wispx-how-it-works.mp4",
    "poster": POSTERS / "wispx-how-it-works-poster.png",
    "scenes": [
        {
            "fn": v1_title,
            "captions": [
                "Meet Wispx: an open-source voice-and-screen companion for Windows, Linux and macOS.",
                "It works with any model, so you can use the one you already have.",
            ],
        },
        {
            "fn": v1_problem,
            "captions": [
                "Instead of taking screenshots turn by turn, Wispx streams your screen and voice continuously.",
                "You say what you want in plain language. Wispx works out the steps and gets them done.",
            ],
        },
        {
            "fn": v1_architecture,
            "captions": [
                "The planner model writes one command per line: click, type, press, scroll, or open.",
                "A fast decision model answers the small questions: is this for me, is it risky, and is the step done?",
                "Every command passes through a safety gate before anything happens on your computer.",
            ],
            "anim": "arch",
        },
        {
            "fn": v1_modes,
            "captions": [
                "Choose how much control it has. Dry run plans everything and clicks nothing.",
                "Background works inside your app without moving your pointer. Drive uses your real mouse and keyboard.",
                "And Guide explains and points at the screen, but never acts.",
            ],
        },
        {
            "fn": v1_safety,
            "captions": [
                "Sending, deleting, paying, or entering credentials always asks first.",
                "Press Escape twice to stop everything. Password fields are never read.",
            ],
        },
        {
            "fn": v1_models,
            "captions": [
                "Use API keys with OpenAI, Anthropic, Gemini, OpenRouter, or DeepSeek.",
                "Or go free with OpenCode models, use your Codex login, or run a local model.",
            ],
        },
        {
            "fn": v1_outro,
            "captions": [
                "Wispx is open source under the MIT license. Find it on GitHub at Ciphers Lab, slash Wispx.",
                "Talk, it clicks.",
            ],
        },
    ],
}

VIDEO2 = {
    "id": "setup",
    "short": "Setup guide · Wispx + OpenCode",
    "out": OUT / "wispx-setup-opencode.mp4",
    "poster": POSTERS / "wispx-setup-opencode-poster.png",
    "scenes": [
        {
            "fn": v2_title,
            "captions": [
                "This is how to install Wispx and connect a free OpenCode model in a few minutes.",
                "No API key, and no terminal needed for the desktop app.",
            ],
        },
        {
            "fn": v2_download,
            "captions": [
                "First, open github dot com slash Ciphers Lab slash Wispx, then Releases.",
                "Download the installer for your system: an installer for Windows, a DMG for macOS, or an AppImage or deb for Linux.",
            ],
        },
        {
            "fn": v2_install,
            "captions": [
                "On Windows, run the setup file. If SmartScreen appears, choose More info, then Run anyway.",
                "On macOS, drag Wispx into Applications and use Open Anyway once. On Linux, make the AppImage executable, or install the deb.",
            ],
        },
        {
            "fn": v2_opencode,
            "captions": [
                "To use free models, install OpenCode and sign in. On Windows, download the OpenCode CLI zip and put opencode dot exe in your user folder under dot opencode, bin.",
                "On macOS or Linux, run the install command from OpenCode, then opencode auth login.",
            ],
        },
        {
            "fn": v2_model,
            "captions": [
                "List models with opencode models, and pick a name ending in dash free, like opencode slash deepseek v4 point 1 flash free.",
            ],
            "anim": "cursor",
        },
        {
            "fn": v2_connect,
            "captions": [
                "Open Wispx. On the welcome screen, choose Use my OpenCode login.",
                "Paste the free model name, and select Connect OpenCode. Wispx is ready.",
            ],
        },
        {
            "fn": v2_dryrun,
            "captions": [
                "Now ask for something useful. In Word, write a one-page plan to start an ecommerce business as a side hustle.",
                "Wispx starts in Dry run: it shows the plan, and nothing is clicked.",
                "This clip uses the offline Demo model, so it works without any account at all.",
                "Here it plans to open Microsoft Word and type headings, steps, and a checklist.",
            ],
        },
        {
            "fn": v2_drive,
            "captions": [
                "When you are ready, choose Drive and confirm. Wispx can now control your mouse and keyboard.",
                "Press Escape twice at any time to stop it immediately.",
            ],
        },
        {
            "fn": v2_outro,
            "captions": [
                "That's it. Downloads and the full guide are in the description. Wispx is open source by Ciphers Lab.",
                "Talk, it clicks.",
            ],
        },
    ],
}


# ============================================================== TTS AND TIMELINE
TTS_PS1 = WORK / "tts.ps1"
TTS_PS1.write_text(
    r"""param([string]$TextFile, [string]$OutFile, [int]$Rate = 2)
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
try { $s.SelectVoice('Microsoft Zira Desktop') } catch {}
$s.Rate = $Rate
$fmt = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(44100, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToWaveFile($OutFile, $fmt)
$s.Speak([IO.File]::ReadAllText($TextFile, [Text.Encoding]::UTF8))
$s.Dispose()
""",
    encoding="utf-8",
)


def probe(path: Path) -> float:
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", str(path)],
        capture_output=True,
        text=True,
        check=True,
    )
    return float(r.stdout.strip())


def synth(text: str, path: Path) -> float:
    tfile = path.with_suffix(".txt")
    tfile.write_text(text, encoding="utf-8")
    subprocess.run(
        [
            "powershell",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(TTS_PS1),
            "-TextFile",
            str(tfile),
            "-OutFile",
            str(path),
            "-Rate",
            "2",
        ],
        check=True,
        capture_output=True,
    )
    return probe(path)


def build_timeline(video: dict):
    t = 0.0
    timeline = []
    audio_pcm = bytearray()
    gap = 0.2
    tail = 0.35
    for si, scene in enumerate(video["scenes"]):
        caps = []
        for ci, text in enumerate(scene["captions"]):
            wav = WORK / "tts" / f"{video['id']}_s{si}_c{ci}.wav"
            if not wav.exists():
                dur = synth(text, wav)
            else:
                dur = probe(wav)
            start = t
            end = start + dur + gap
            caps.append({"text": text, "wav": wav, "start": start, "end": end, "dur": dur})
            with wave.open(str(wav), "rb") as wf:
                assert (wf.getnchannels(), wf.getsampwidth(), wf.getframerate()) == (1, 2, 44100), (wav, wf.getparams())
                audio_pcm.extend(wf.readframes(wf.getnframes()))
            audio_pcm.extend(b"\x00\x00" * int(44100 * gap))
            t = end
        scene_end = t + tail
        audio_pcm.extend(b"\x00\x00" * int(44100 * tail))
        t = scene_end
        timeline.append({"scene": si, "start": start if False else (caps[0]["start"]), "end": scene_end, "caps": caps})
    # fix scene starts
    cursor = 0.0
    for item in timeline:
        item["start"] = cursor
        cursor = item["end"]
    audio_path = WORK / f"{video['id']}-voice.wav"
    with wave.open(str(audio_path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(44100)
        wf.writeframes(bytes(audio_pcm))
    return timeline, audio_path, t


# ================================================================ FRAME RENDERING
def anim_arch(img: Image.Image, t: float, local: float):
    # glowing dots moving along the main arrows
    d = ImageDraw.Draw(img)
    paths = [
        ((410, 275), (485, 275)),
        ((830, 275), (905, 275)),
        ((1210, 275), (1305, 275)),
    ]
    for k, (a, b) in enumerate(paths):
        u = (t * 0.55 + k * 0.33) % 1.0
        x = a[0] + (b[0] - a[0]) * u
        y = a[1] + (b[1] - a[1]) * u
        r = 6
        d.ellipse((x - r - 3, y - r - 3, x + r + 3, y + r + 3), fill=(125, 211, 252, 70))
        d.ellipse((x - r, y - r, x + r, y + r), fill=(224, 242, 254))


def anim_cursor(img: Image.Image, t: float, local: float):
    # blinking block cursor after the prompt line in the terminal
    if int(local * 2.2) % 2 == 0:
        d = ImageDraw.Draw(img)
        x0 = 250 + 48
        # prompt "> opencode models" at mono 31; approximate width with textlength
        tw = d.textlength("> opencode models", font=font(31, "mono"))
        d.rectangle((x0 + tw + 10, 225 + 96, x0 + tw + 26, 225 + 132), fill=(224, 242, 254))


def render_video(video: dict, timeline, audio_path: Path, total: float):
    header = header_footer(video)
    caption_ovs: dict[str, Image.Image] = {}
    variants: dict[tuple[int, int], Image.Image] = {}

    def get_variant(si: int, ci: int) -> Image.Image:
        key = (si, ci)
        if key not in variants:
            scene = timeline[si]
            base = video["scenes"][si]["fn"](ci).convert("RGBA")
            base.alpha_composite(header)
            text = scene["caps"][ci]["text"]
            if text not in caption_ovs:
                caption_ovs[text] = caption_overlay(text)
            base.alpha_composite(caption_ovs[text])
            variants[key] = base.convert("RGB")
        return variants[key]

    # assemble per-scene frames list conceptually; render into ffmpeg sequentially
    raw_path = video["out"]  # temp video-only
    tmp_video = WORK / f"{video['id']}-video-only.mp4"
    ff = subprocess.Popen(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-f",
            "rawvideo",
            "-vcodec",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "-s",
            f"{W}x{H}",
            "-r",
            str(FPS),
            "-i",
            "-",
            "-an",
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-crf",
            "20",
            "-pix_fmt",
            "yuv420p",
            "-movflags",
            "+faststart",
            str(tmp_video),
        ],
        stdin=subprocess.PIPE,
    )
    assert ff.stdin is not None
    total_frames = int(round(total * FPS))
    prev_last: Image.Image | None = None
    frame_index = 0
    for si, scene in enumerate(timeline):
        s_start = scene["start"]
        s_end = scene["end"]
        first_frame = int(round(s_start * FPS))
        last_frame = int(round(s_end * FPS))
        caps = scene["caps"]
        scene_anim = video["scenes"][si].get("anim")
        rendered = []
        for fi in range(first_frame, last_frame):
            t = fi / FPS
            # active caption: latest cap with start <= t
            ci = 0
            for k, c in enumerate(caps):
                if t >= c["start"]:
                    ci = k
            img = get_variant(si, ci).copy()
            local = t - s_start
            if scene_anim == "arch":
                anim_arch(img, t, local)
            elif scene_anim == "cursor":
                anim_cursor(img, t, local)
            # quick fade in from black at the start of each scene
            if local < 0.25:
                alpha = local / 0.25
                black = Image.new("RGB", (W, H), (0, 0, 0))
                img = Image.blend(black, img, alpha)
            # crossfade with the previous scene tail
            if prev_last is not None and local < 0.2:
                img = Image.blend(prev_last, img, local / 0.2)
            # progress bar
            prog = min(W, max(0, int(W * (frame_index / max(1, total_frames - 1)))))
            if prog > 0:
                img.paste(PROGRESS.crop((0, 0, prog, 5)), (0, H - 5))
            ff.stdin.write(img.tobytes())
            frame_index += 1
            rendered.append(img)
        prev_last = rendered[-1] if rendered else prev_last
    # handle any leftover due to rounding
    while frame_index < total_frames:
        img = prev_last.copy() if prev_last is not None else Image.new("RGB", (W, H), (0, 0, 0))
        ff.stdin.write(img.tobytes())
        frame_index += 1
    ff.stdin.close()
    rc = ff.wait()
    if rc != 0:
        raise RuntimeError(f"ffmpeg video encode failed for {video['id']}: {rc}")

    # poster: pick a frame 2 seconds after the first scene starts
    poster_frame = min(total_frames - 1, int(2.0 * FPS))
    poster_t = poster_frame / FPS
    for si, scene in enumerate(timeline):
        if scene["start"] <= poster_t < scene["end"]:
            caps = scene["caps"]
            ci = 0
            for k, c in enumerate(caps):
                if poster_t >= c["start"]:
                    ci = k
            poster = get_variant(si, ci).copy()
            if video["scenes"][si].get("anim") == "arch":
                anim_arch(poster, poster_t, poster_t - scene["start"])
            POSTERS.mkdir(parents=True, exist_ok=True)
            poster.save(video["poster"])
            break

    # mux audio with voice cleanup and loudness normalization
    af = "highpass=f=85,loudnorm=I=-16:TP=-1.5:LRA=11"
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-loglevel",
            "error",
            "-i",
            str(tmp_video),
            "-i",
            str(audio_path),
            "-af",
            af,
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-shortest",
            "-movflags",
            "+faststart",
            str(raw_path),
        ],
        check=True,
    )
    print(f"wrote {raw_path} ({raw_path.stat().st_size / 1e6:.1f} MB, {total:.1f}s)")


def main():
    OUT.mkdir(exist_ok=True)
    POSTERS.mkdir(exist_ok=True)
    only = set(sys.argv[1:])
    for video in (VIDEO1, VIDEO2):
        if only and video["id"] not in only:
            continue
        print("timeline", video["id"])
        timeline, audio_path, total = build_timeline(video)
        print(video["id"], "duration", round(total, 1), "s; scenes:", len(timeline))
        render_video(video, timeline, audio_path, total)


if __name__ == "__main__":
    main()
