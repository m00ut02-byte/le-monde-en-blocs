# Planche de contrôle de la bannière YouTube : ce que chaque appareil en montre.
#   python src/blocs/marque/banniere/apercu_appareils.py <banniere.png> <planche.png> [telephone_400.png]
# YouTube recadre toujours au centre : télévision = toute l'image (2560 × 1440), ordinateur = 2560 × 423,
# tablette = 1855 × 423, téléphone = 1546 × 423 (la « zone sûre » où tout doit se lire).
import sys
from PIL import Image, ImageDraw, ImageFont

L, H = 2560, 1440
BANDE = 423
Y0 = (H - BANDE) // 2  # 508
APPAREILS = [
    ("ORDINATEUR", 2560, (255, 77, 109)),
    ("TABLETTE", 1855, (255, 216, 74)),
    ("TÉLÉPHONE (ZONE SÛRE)", 1546, (92, 242, 160)),
]
FOND = (14, 24, 54)
CREME = (255, 244, 220)


def police(taille):
    for nom in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(nom, taille)
        except OSError:
            pass
    return ImageFont.load_default()


def cadre_pointille(d, boite, couleur, ep=4, pas=22):
    x0, y0, x1, y1 = boite
    for x in range(x0, x1, pas * 2):
        d.rectangle([x, y0, min(x + pas, x1), y0 + ep - 1], fill=couleur)
        d.rectangle([x, y1 - ep + 1, min(x + pas, x1), y1], fill=couleur)
    for y in range(y0, y1, pas * 2):
        d.rectangle([x0, y, x0 + ep - 1, min(y + pas, y1)], fill=couleur)
        d.rectangle([x1 - ep + 1, y, x1, min(y + pas, y1)], fill=couleur)


def main():
    src, sortie = sys.argv[1], sys.argv[2]
    im = Image.open(src).convert("RGB")
    assert im.size == (L, H), f"taille inattendue : {im.size}"
    marge, titre, gap = 40, 54, 26
    larg = 1600  # largeur utile de la planche
    f_titre, f_note = police(30), police(22)

    def bande(largeur):
        x0 = (L - largeur) // 2
        return im.crop((x0, Y0, x0 + largeur, Y0 + BANDE))

    # 1) télévision : toute l'image, avec les trois zones tracées
    tv = im.copy()
    d = ImageDraw.Draw(tv)
    for nom, largeur, couleur in APPAREILS:
        x0 = (L - largeur) // 2
        cadre_pointille(d, (x0, Y0, x0 + largeur - 1, Y0 + BANDE - 1), couleur, ep=5)
    tv = tv.resize((larg, round(larg * H / L)), Image.LANCZOS)

    blocs = [("TÉLÉVISION — toute l'image, 2560 × 1440 (en pointillé : ordinateur, tablette, téléphone)", tv, CREME)]
    # 2) ordinateur, tablette, téléphone : à la même échelle (celle de l'ordinateur ramené à la largeur de la planche)
    k = larg / L
    for nom, largeur, couleur in APPAREILS:
        b = bande(largeur)
        if largeur != 1546:
            # la zone sûre tracée dans les recadrages plus larges
            dd = ImageDraw.Draw(b)
            x0 = (largeur - 1546) // 2
            cadre_pointille(dd, (x0, 0, x0 + 1545, BANDE - 1), APPAREILS[2][2], ep=4)
        b = b.resize((round(largeur * k), round(BANDE * k)), Image.LANCZOS)
        blocs.append((f"{nom} — {largeur} × {BANDE}", b, couleur))
    # 3) téléphone à sa taille réelle d'affichage (≈ 400 px de large)
    tel = bande(1546).resize((400, round(400 * BANDE / 1546)), Image.LANCZOS)
    blocs.append(("TÉLÉPHONE — taille réelle à l'écran (400 px de large)", tel, APPAREILS[2][2]))
    if len(sys.argv) > 3:
        tel.save(sys.argv[3])

    hauteur = marge + sum(titre + b.height + gap for _, b, _ in blocs) + marge
    planche = Image.new("RGB", (larg + 2 * marge, hauteur), FOND)
    d = ImageDraw.Draw(planche)
    y = marge
    for nom, b, couleur in blocs:
        d.rectangle([marge, y + 8, marge + 14, y + 38], fill=couleur)
        d.text((marge + 26, y + 4), nom, font=f_titre, fill=CREME)
        y += titre
        planche.paste(b, (marge + (larg - b.width) // 2 if b.width < larg and b.width > 400 else marge, y))
        y += b.height + gap
    d.text((marge, hauteur - marge - 4), "Zone sûre : x 507 → 2053, y 508 → 931. Tout ce qui se lit doit y tenir.", font=f_note, fill=(150, 165, 215))
    planche.save(sortie)
    print(sortie, planche.size)


if __name__ == "__main__":
    main()
