#!/usr/bin/env python3
"""Icon für Compile Decks: drei aufgefächerte Karten (adaptiver Vordergrund + PNGs)."""
import math
import os
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
RES = os.path.join(ROOT, "decks", "src", "main", "res")
CARDS = [(-20, "#40C4FF"), (20, "#FF5252"), (0, "#FFB300")]  # mittlere Karte zuletzt (oben)
W, H, R = 24.0, 34.0, 3.5      # Kartengröße im 108er-Raster
PIVOT = (54.0, 76.0)           # Fächer-Drehpunkt (unten Mitte)
CY = 52.0                      # Kartenmitte


def rounded_rect_path(x, y, w, h, r):
    return (f"M{x+r:.2f},{y:.2f} h{w-2*r:.2f} a{r},{r} 0 0 1 {r},{r} v{h-2*r:.2f} "
            f"a{r},{r} 0 0 1 {-r},{r} h{-(w-2*r):.2f} a{r},{r} 0 0 1 {-r},{-r} "
            f"v{-(h-2*r):.2f} a{r},{r} 0 0 1 {r},{-r} Z")


def vector():
    x, y = 54 - W / 2, CY - H / 2
    path = rounded_rect_path(x, y, W, H, R)
    inner = rounded_rect_path(x + 5, y + 5, W - 10, 3, 1.5)
    groups = []
    for ang, col in CARDS:
        groups.append(
            f'    <group android:rotation="{ang}" android:pivotX="{PIVOT[0]}" android:pivotY="{PIVOT[1]}">\n'
            f'        <path android:fillColor="#FF{col[1:]}" android:strokeColor="#FF15151F" android:strokeWidth="2" android:pathData="{path}" />\n'
            f'        <path android:fillColor="#66000000" android:pathData="{inner}" />\n'
            f'    </group>')
    xml = ('<?xml version="1.0" encoding="utf-8"?>\n'
           '<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
           '    android:width="108dp"\n    android:height="108dp"\n'
           '    android:viewportWidth="108"\n    android:viewportHeight="108">\n'
           + "\n".join(groups) + "\n</vector>\n")
    with open(os.path.join(RES, "drawable", "ic_launcher_foreground.xml"), "w") as f:
        f.write(xml)


def png(size):
    ss = 8
    n = size * ss
    u = n / 108.0
    z = 1.3  # ohne Maske etwas größer
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(img).ellipse([4 * u, 4 * u, n - 4 * u, n - 4 * u], fill=(0x15, 0x15, 0x1F, 255))

    def tr(px, py):
        return ((54 + (px - 54) * z) * u, (54 + (py - 54) * z) * u)

    for ang, col in CARDS:
        layer = Image.new("RGBA", (n, n), (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        x0, y0 = tr(54 - W / 2, CY - H / 2)
        x1, y1 = tr(54 + W / 2, CY + H / 2)
        rgb = tuple(int(col[i:i + 2], 16) for i in (1, 3, 5))
        d.rounded_rectangle([x0, y0, x1, y1], radius=R * z * u, fill=rgb + (255,),
                            outline=(0x15, 0x15, 0x1F, 255), width=int(2 * z * u))
        ix0, iy0 = tr(54 - W / 2 + 5, CY - H / 2 + 5)
        ix1, iy1 = tr(54 + W / 2 - 5, CY - H / 2 + 8)
        d.rounded_rectangle([ix0, iy0, ix1, iy1], radius=1.5 * z * u, fill=(0, 0, 0, 0x66))
        px, py = tr(*PIVOT)
        layer = layer.rotate(-ang, resample=Image.BICUBIC, center=(px, py))
        img.alpha_composite(layer)
    return img.resize((size, size), Image.LANCZOS)


if __name__ == "__main__":
    os.makedirs(os.path.join(RES, "drawable"), exist_ok=True)
    vector()
    for name, px in {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}.items():
        out = os.path.join(RES, f"mipmap-{name}")
        os.makedirs(out, exist_ok=True)
        png(px).save(os.path.join(out, "ic_launcher.png"), optimize=True)
    print("ok")
