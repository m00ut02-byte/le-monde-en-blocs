# -*- coding: utf-8 -*-
"""Pipette : couleur moyenne d'un petit carré autour de points d'une image.
Usage : python pipette.py image.png x,y[,rayon] [x,y ...]"""
import sys
from PIL import Image


def lum(c):
    f = lambda v: (v / 255 / 12.92) if v / 255 <= 0.04045 else ((v / 255 + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])


def contraste(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)


if __name__ == "__main__":
    img = Image.open(sys.argv[1]).convert("RGB")
    vus = []
    for arg in sys.argv[2:]:
        v = [int(t) for t in arg.split(",")]
        x, y, r = v[0], v[1], (v[2] if len(v) > 2 else 3)
        zone = img.crop((x - r, y - r, x + r + 1, y + r + 1))
        px = list(zone.getdata())
        c = tuple(round(sum(p[i] for p in px) / len(px)) for i in range(3))
        vus.append(c)
        print(f"({x},{y}) #{c[0]:02X}{c[1]:02X}{c[2]:02X}  lum {lum(c):.3f}")
    if len(vus) >= 2:
        print("contraste 1er/2e : %.2f" % contraste(vus[0], vus[1]))
