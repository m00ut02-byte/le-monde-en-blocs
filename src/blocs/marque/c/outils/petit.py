# -*- coding: utf-8 -*-
"""Contrôle de lisibilité : recadre des logos en rond et les montre à 96 et 40 px sur fil sombre et clair.
Usage : python petit.py sortie.png logo1.png [logo2.png ...]
La ligne du bas montre les 40 px agrandis ×4 (pixels nets) pour juger ce qu'on lit vraiment."""
import sys
from PIL import Image, ImageDraw


def rond(img, taille):
    """Recadrage rond comme une photo de profil (suréchantillonné ×4 pour un bord lisse)."""
    img = img.convert("RGBA").resize((taille, taille), Image.LANCZOS)
    m = Image.new("L", (taille * 4, taille * 4), 0)
    ImageDraw.Draw(m).ellipse((0, 0, taille * 4 - 1, taille * 4 - 1), fill=255)
    img.putalpha(m.resize((taille, taille), Image.LANCZOS))
    return img


def planche(sortie, fichiers):
    col = 560
    out = Image.new("RGB", (col * len(fichiers), 620), "#000000")
    d = ImageDraw.Draw(out)
    for i, f in enumerate(fichiers):
        src = Image.open(f)
        x0 = i * col
        d.rectangle((x0 + col // 2, 0, x0 + col, 620), fill="#ffffff")
        d.rectangle((x0, 0, x0 + 2, 620), fill="#ff00ff")
        for j, fond in enumerate(("sombre", "clair")):
            x = x0 + j * (col // 2)
            a = rond(src, 200); out.paste(a, (x + 40, 20), a)
            b = rond(src, 96); out.paste(b, (x + 20, 240), b)
            c = rond(src, 40); out.paste(c, (x + 140, 268), c)
            c2 = rond(src, 24); out.paste(c2, (x + 200, 276), c2)
            g = c.resize((160, 160), Image.NEAREST); out.paste(g, (x + 60, 380), g)
    out.save(sortie)


if __name__ == "__main__":
    planche(sys.argv[1], sys.argv[2:])
