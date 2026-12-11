#!/usr/bin/env python3
"""Erzeugt die PNG-Launcher-Icons (für Android 5-7) aus demselben Motiv wie das adaptive Icon."""
import math
import os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
RES = os.path.join(ROOT, "app", "src", "main", "res")
SIZES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
SS = 8  # Supersampling für weiche Kanten


def render(size):
    n = size * SS
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    u = n / 108.0  # Koordinaten wie im 108er-Raster des adaptiven Icons, auf 92% gezoomt
    pad = 4 * u
    d.ellipse([pad, pad, n - pad, n - pad], fill=(0x15, 0x15, 0x1F, 255))

    def circle(cx, cy, r, **kw):
        z = 1.35  # Motiv vergrößern, da kein Maskenrand
        cx, cy, r = 54 + (cx - 54) * z, 54 + (cy - 54) * z, r * z
        d.ellipse([(cx - r) * u, (cy - r) * u, (cx + r) * u, (cy + r) * u], **kw)

    for ang, col in [(-150, (0xFF, 0x52, 0x52)), (-30, (0x40, 0xC4, 0xFF)), (90, (0x69, 0xF0, 0xAE))]:
        circle(54 + 25 * math.cos(math.radians(ang)), 54 + 25 * math.sin(math.radians(ang)), 5.5, fill=col + (255,))
    circle(54, 54, 15, fill=(0xFF, 0xB3, 0x00, 0x40))
    circle(54, 54, 11, fill=(0xFF, 0xB3, 0x00, 255))
    circle(54, 54, 16.5, outline=(255, 255, 255, 255), width=int(2.5 * 1.35 * u))
    return img.resize((size, size), Image.LANCZOS)


for name, px in SIZES.items():
    out = os.path.join(RES, f"mipmap-{name}")
    os.makedirs(out, exist_ok=True)
    render(px).save(os.path.join(out, "ic_launcher.png"), optimize=True)
    print("ok", name, px)
