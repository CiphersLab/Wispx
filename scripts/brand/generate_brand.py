"""Generate the Wispx brand assets (SVG sources + PNG exports + Windows .ico).

Run from the repo root:  python scripts/brand/generate_brand.py

The mark is a single luminous "W" wisp with a small companion spark at its
upper-right tip — the cursor-companion idea: a light that flies to where the
work is. Everything is drawn from the geometry below so the SVG and the PNG
exports stay in sync.
"""

from __future__ import annotations

import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "assets"
BRAND = ASSETS / "brand"

SIZE = 1024
W_POINTS = [(256, 344), (352, 652), (504, 468), (654, 652), (752, 344)]
STROKE = 96
SPARK = (764, 262, 52)  # cx, cy, r

# gradient stops for the W stroke (left -> right)
STOPS = [(0.0, (45, 212, 191)), (0.48, (56, 189, 248)), (1.0, (167, 139, 250))]
BG_TOP = (10, 15, 34)
BG_BOTTOM = (24, 22, 62)


# ----------------------------------------------------------------- geometry
def catmull_rom_beziers(pts, tension: float = 1.0):
    """Open Catmull-Rom spline -> list of cubic Bezier segments (p0,c1,c2,p3)."""
    p = [pts[0], *pts, pts[-1]]
    segs = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6 * tension, p1[1] + (p2[1] - p0[1]) / 6 * tension)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6 * tension, p2[1] - (p3[1] - p1[1]) / 6 * tension)
        segs.append((p1, c1, c2, p2))
    return segs


def sample_curve(n: int = 220):
    pts = []
    for p0, c1, c2, p3 in catmull_rom_beziers(W_POINTS):
        for i in range(n):
            t = i / n
            mt = 1 - t
            x = mt**3 * p0[0] + 3 * mt**2 * t * c1[0] + 3 * mt * t**2 * c2[0] + t**3 * p3[0]
            y = mt**3 * p0[1] + 3 * mt**2 * t * c1[1] + 3 * mt * t**2 * c2[1] + t**3 * p3[1]
            pts.append((x, y))
    pts.append(W_POINTS[-1])
    return pts


def path_d() -> str:
    segs = catmull_rom_beziers(W_POINTS)
    d = f"M {segs[0][0][0]} {segs[0][0][1]} "
    for _p0, c1, c2, p3 in segs:
        d += f"C {c1[0]:.1f} {c1[1]:.1f}, {c2[0]:.1f} {c2[1]:.1f}, {p3[0]} {p3[1]} "
    return d.strip()


# ----------------------------------------------------------------- SVG
def mark_svg(rounded: bool = True, size: int = SIZE) -> str:
    stops = "".join(f'<stop offset="{o}" stop-color="rgb({r},{g},{b})"/>' for o, (r, g, b) in STOPS)
    d = path_d()
    sx, sy, sr = SPARK
    tile = (
        '<rect x="32" y="32" width="960" height="960" rx="232" fill="url(#bg)"/>'
        '<rect x="32" y="32" width="960" height="960" rx="232" fill="none" stroke="url(#rim)" stroke-width="8"/>'
        if rounded
        else ""
    )
    bg = (
        """<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0A0F22"/>
      <stop offset="1" stop-color="#18163E"/>
    </linearGradient>
    <radialGradient id="sheen" cx="0.28" cy="0.18" r="0.85">
      <stop offset="0" stop-color="#7DD3FC" stop-opacity="0.22"/>
      <stop offset="0.55" stop-color="#7DD3FC" stop-opacity="0.03"/>
      <stop offset="1" stop-color="#7DD3FC" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.35"/>
      <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.04"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.14"/>
    </linearGradient>
    <linearGradient id="stroke" gradientUnits="userSpaceOnUse" x1="208" y1="0" x2="800" y2="0">
      """
        + stops
        + """
    </linearGradient>
    <radialGradient id="spark" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.55" stop-color="#E0F2FE"/>
      <stop offset="1" stop-color="#7DD3FC"/>
    </radialGradient>
    <filter id="blurL" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="38"/></filter>
    <filter id="blurM" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="26"/></filter>
  </defs>"""
    )
    content = (
        bg
        + (tile and '<rect x="32" y="32" width="960" height="960" rx="232" fill="url(#sheen)"/>')
        + f'<path d="{d}" fill="none" stroke="url(#stroke)" stroke-width="150" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" filter="url(#blurL)"/>'
        + f'<path d="{d}" fill="none" stroke="url(#stroke)" stroke-width="{STROKE}" stroke-linecap="round" stroke-linejoin="round"/>'
        + f'<path d="{d}" fill="none" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" opacity="0.22" transform="translate(0,-18)"/>'
        + f'<circle cx="{sx}" cy="{sy}" r="{sr * 2.6:.0f}" fill="#7DD3FC" opacity="0.55" filter="url(#blurM)"/>'
        + f'<circle cx="{sx}" cy="{sy}" r="{sr}" fill="url(#spark)"/>'
        + f'<circle cx="{sx - 14}" cy="{sy - 16}" r="{sr * 0.34:.0f}" fill="#FFFFFF" opacity="0.9"/>'
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="{size}" height="{size}" role="img" aria-label="Wispx">'
        + content
        + "</svg>\n"
    )


def lockup_svg(dark: bool) -> str:
    """Icon + lowercase "wispx" wordmark. `dark` = for dark backgrounds (white text)."""
    text_color = "#F8FAFC" if dark else "#0B1226"
    d = path_d()
    stops = "".join(f'<stop offset="{o}" stop-color="rgb({r},{g},{b})"/>' for o, (r, g, b) in STOPS)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1180 360" width="1180" height="360" role="img" aria-label="Wispx">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A0F22"/><stop offset="1" stop-color="#18163E"/></linearGradient>
    <linearGradient id="stroke" gradientUnits="userSpaceOnUse" x1="208" y1="0" x2="800" y2="0">{stops}</linearGradient>
    <radialGradient id="spark" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFF"/><stop offset="0.55" stop-color="#E0F2FE"/><stop offset="1" stop-color="#7DD3FC"/></radialGradient>
    <filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="38"/></filter>
  </defs>
  <g transform="translate(20 40) scale(0.274)">
    <rect x="32" y="32" width="960" height="960" rx="232" fill="url(#bg)"/>
    <path d="{d}" fill="none" stroke="url(#stroke)" stroke-width="150" stroke-linecap="round" stroke-linejoin="round" opacity="0.55" filter="url(#b)"/>
    <path d="{d}" fill="none" stroke="url(#stroke)" stroke-width="{STROKE}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="{d}" fill="none" stroke="#FFFFFF" stroke-width="16" stroke-linecap="round" stroke-linejoin="round" opacity="0.22" transform="translate(0,-18)"/>
    <circle cx="{SPARK[0]}" cy="{SPARK[1]}" r="{SPARK[2]}" fill="url(#spark)"/>
  </g>
  <text x="344" y="256" font-family="'Segoe UI','Inter',system-ui,-apple-system,sans-serif" font-size="244" font-weight="700" letter-spacing="10" fill="{text_color}">wispx</text>
</svg>
"""


# ----------------------------------------------------------------- PNG
def _lerp_stops(ts: np.ndarray) -> np.ndarray:
    out = np.zeros((ts.shape[0], 3), dtype=np.float32)
    offs = [o for o, _ in STOPS]
    cols = [c for _, c in STOPS]
    for ch in range(3):
        xs = [c[ch] for c in cols]
        out[:, ch] = np.interp(ts, offs, xs)
    return out


def _vertical_gradient(size: int, top, bottom) -> Image.Image:
    t = np.linspace(0, 1, size, dtype=np.float32)[:, None]
    arr = np.zeros((size, size, 3), dtype=np.float32)
    for ch in range(3):
        arr[:, :, ch] = top[ch] * (1 - t) + bottom[ch] * t
    return Image.fromarray(arr.astype(np.uint8), "RGB").convert("RGBA")


def _stroke_mask(size: int, width: int, pts) -> Image.Image:
    m = Image.new("L", (size, size), 0)
    dr = ImageDraw.Draw(m)
    r = width // 2
    scaled = [(x, y) for x, y in pts]
    for x, y in scaled:
        dr.ellipse((x - r, y - r, x + r, y + r), fill=255)
    dr.line(scaled, fill=255, width=width, joint="curve")
    return m


def render_mark(size: int = SIZE, rounded: bool = True) -> Image.Image:
    ss = 2
    S = size * ss
    k = S / SIZE
    pts = [(x * k, y * k) for x, y in sample_curve()]

    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    if rounded:
        tile = _vertical_gradient(S, BG_TOP, BG_BOTTOM)
        # sea-green/violet glow wash bottom-right + cyan sheen top-left
        yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / S
        sheen = np.clip(1 - np.sqrt((xx - 0.28) ** 2 + (yy - 0.18) ** 2) / 0.8, 0, 1) ** 2 * 0.22
        wash = np.clip(1 - np.sqrt((xx - 0.82) ** 2 + (yy - 0.9) ** 2) / 0.7, 0, 1) ** 2 * 0.28
        base = np.array(tile, dtype=np.float32)
        base[:, :, 0] = np.clip(base[:, :, 0] + sheen * 125 + wash * 139, 0, 255)
        base[:, :, 1] = np.clip(base[:, :, 1] + sheen * 211 + wash * 92, 0, 255)
        base[:, :, 2] = np.clip(base[:, :, 2] + sheen * 252 + wash * 246, 0, 255)
        tile = Image.fromarray(base.astype(np.uint8), "RGBA")
        mask = Image.new("L", (S, S), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (32 * k, 32 * k, (1024 - 32) * k, (1024 - 32) * k), radius=232 * k, fill=255
        )
        img.paste(tile, (0, 0), mask)
        # subtle inner rim
        rim = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ImageDraw.Draw(rim).rounded_rectangle(
            (36 * k, 36 * k, (1024 - 36) * k, (1024 - 36) * k),
            radius=228 * k,
            outline=(255, 255, 255, 46),
            width=max(1, int(4 * k)),
        )
        img.alpha_composite(rim)

    mask = _stroke_mask(S, int(STROKE * k), pts)

    # gradient-coloured stroke, left (x=208) -> right (x=800)
    xs = np.clip((np.arange(S, dtype=np.float32) / k - 208) / (800 - 208), 0, 1)
    grad_row = _lerp_stops(xs).astype(np.uint8)
    grad = Image.fromarray(np.tile(grad_row[None, :, :], (S, 1, 1)), "RGB").convert("RGBA")

    # outer glow
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    wide = _stroke_mask(S, int(150 * k), pts).filter(ImageFilter.GaussianBlur(38 * k))
    glow_col = Image.new("RGBA", (S, S), (96, 165, 250, 255))
    alpha = (np.array(wide, dtype=np.float32) * 0.55).astype(np.uint8)
    glow_col.putalpha(Image.fromarray(alpha, "L"))
    glow.alpha_composite(glow_col)
    img.alpha_composite(glow)

    # main stroke
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    layer.paste(grad, (0, 0), mask)
    img.alpha_composite(layer)

    # top highlight
    hi = _stroke_mask(S, int(16 * k), [(x, y - 18 * k) for x, y in pts])
    hi = Image.fromarray((np.array(hi, dtype=np.float32) * 0.22).astype(np.uint8), "L")
    hil = Image.new("RGBA", (S, S), (255, 255, 255, 255))
    hil.putalpha(hi)
    img.alpha_composite(hil)

    # companion spark
    cx, cy, sr = SPARK[0] * k, SPARK[1] * k, SPARK[2] * k
    halo = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse(
        (cx - sr * 2.6, cy - sr * 2.6, cx + sr * 2.6, cy + sr * 2.6), fill=(125, 211, 252, 150)
    )
    halo = halo.filter(ImageFilter.GaussianBlur(26 * k))
    img.alpha_composite(halo)
    spark = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(spark).ellipse((cx - sr, cy - sr, cx + sr, cy + sr), fill=(224, 242, 254, 255))
    inner = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(inner).ellipse(
        (cx - sr * 0.72, cy - sr * 0.72, cx + sr * 0.72, cy + sr * 0.72), fill=(255, 255, 255, 255)
    )
    spark.alpha_composite(inner.filter(ImageFilter.GaussianBlur(sr * 0.16)))
    img.alpha_composite(spark)

    return img.resize((size, size), Image.LANCZOS)


def _font(px: int) -> ImageFont.FreeTypeFont:
    for cand in (
        "C:/Windows/Fonts/segoeuib.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/System/Library/Fonts/SFNS.ttf",
    ):
        if os.path.exists(cand):
            try:
                return ImageFont.truetype(cand, px)
            except OSError:
                pass
    return ImageFont.load_default()


def render_lockup(dark: bool) -> Image.Image:
    W, H = 1180, 360
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    mark = render_mark(284)
    canvas.alpha_composite(mark, (14, 38))
    dr = ImageDraw.Draw(canvas)
    font = _font(244)
    color = (248, 250, 252, 255) if dark else (11, 18, 38, 255)
    tracking = 12
    # centre the ink box vertically (the descender of "p" must not clip)
    widths = [dr.textlength(ch, font=font) for ch in "wispx"]
    bbox = font.getbbox("wispx")
    x, y = 344, (H - (bbox[3] - bbox[1])) // 2 - bbox[1]
    for ch, w in zip("wispx", widths):
        dr.text((x, y), ch, font=font, fill=color)
        x += w + tracking
    return canvas


def main() -> None:
    BRAND.mkdir(parents=True, exist_ok=True)
    (BRAND / "wispx-mark.svg").write_text(mark_svg(rounded=True), encoding="utf-8")
    (BRAND / "wispx-mark-glyph.svg").write_text(mark_svg(rounded=False), encoding="utf-8")
    (BRAND / "wispx-logo-light.svg").write_text(lockup_svg(dark=False), encoding="utf-8")
    (BRAND / "wispx-logo-dark.svg").write_text(lockup_svg(dark=True), encoding="utf-8")

    icon = render_mark(1024)
    icon.save(BRAND / "wispx-icon-1024.png")
    icon.resize((512, 512), Image.LANCZOS).save(BRAND / "wispx-icon-512.png")
    icon.resize((256, 256), Image.LANCZOS).save(BRAND / "wispx-icon-256.png")
    icon.resize((64, 64), Image.LANCZOS).save(BRAND / "wispx-icon-64.png")
    icon.save(BRAND / "wispx-icon.ico", sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)])

    render_lockup(dark=False).save(ASSETS / "wispx-logo-light.png")
    render_lockup(dark=True).save(ASSETS / "wispx-logo-dark.png")

    # GitHub Pages / docs favicon (mark only)
    (BRAND / "favicon.svg").write_text(mark_svg(rounded=True), encoding="utf-8")
    print("brand assets written to", BRAND)


if __name__ == "__main__":
    main()
