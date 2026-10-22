# python mesure.py <banniere.png> <sans_texte.png> : boîtes mesurées (texte, planète, lune, soleil) et marges dans la zone sûre
import sys
import numpy as np
from PIL import Image

a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(int)
b = np.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(int)
ZX0, ZX1, ZY0, ZY1 = 507, 2053, 508, 931


def boite(m, nom, seuil=3):
    ys = np.where(m.sum(axis=1) >= seuil)[0]
    xs = np.where(m.sum(axis=0) >= seuil)[0]
    if not len(xs):
        print(nom, 'introuvable')
        return None
    x0, x1, y0, y1 = xs[0], xs[-1], ys[0], ys[-1]
    print(f"{nom}: x {x0}->{x1}, y {y0}->{y1} | marges zone: gauche {x0 - ZX0}, droite {ZX1 - x1}, haut {y0 - ZY0}, bas {ZY1 - y1}")
    return x0, x1, y0, y1


d = np.abs(a - b).sum(axis=2)
# texte net (sans l'ombre douce) : forte différence
t = boite(d > 90, 'texte (lettres + plaque, hors ombre douce)')
boite(d > 12, 'texte avec son ombre douce')
R, G, B = b[..., 0], b[..., 1], b[..., 2]
reg = np.zeros(R.shape, bool)
reg[440:1000, 480:1100] = True
planete = reg & (((B > 150) & (R < 120) & (B > G + 40)) | ((G > 110) & (R < 130) & (B < 110) & (G > R + 40)))
p = boite(planete, 'planete (bleu + vert)', 6)
lune = np.zeros(R.shape, bool)
if p:
    lune[p[2] - 40:p[2] + 160, p[1] - 80:p[1] + 110] = True
    lune &= (R > 110) & (G > 120) & (B > 150) & (abs(R - G) < 40) & (B < 256) & ~((B > 150) & (R < 120))
    boite(lune, 'lune (gris clair)', 6)
soleil = reg & (R > 225) & (G > 180) & (G < 222) & (B < 110)
boite(soleil, 'disque du soleil (jaune)', 6)
# ligne de mer : première ligne sous 931 où la colonne x = 1500 devient « mer » (rupture de teinte)
col = b[900:1000, 1500].astype(int)
dif = np.abs(np.diff(col, axis=0)).sum(axis=1)
print('rupture ciel/mer en x=1500 : y =', 900 + int(dif.argmax()) + 1)
# tranches au bord droit des recadrages : luminance max dans une colonne de 30 px avant le bord, dans la bande
lum = 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]
for nom, x in (('telephone', 2053), ('tablette', 2208)):
    z = lum[ZY0:ZY1, x - 40:x]
    print(f"bord droit {nom} (x {x - 40}->{x}) : luminance max {z.max():.0f}, moyenne {z.mean():.0f}")
for nom, x in (('telephone', 507), ('tablette', 352)):
    z = lum[ZY0:ZY1, x:x + 40]
    print(f"bord gauche {nom} (x {x}->{x + 40}) : luminance max {z.max():.0f}, moyenne {z.mean():.0f}")
