"""Génère les cartes en caractères de la chaîne « géo » à partir des tracés dessinés à la main (traces.py).

  python src/blocs/geo/outils/generer_cartes.py [dossier_apercus]

Écrit :
  src/blocs/geo/grilleMonde.ts   — planisphère équirectangulaire LARGEUR × HAUTEUR (biomes)
  src/blocs/geo/grilleCanada.ts  — Canada en projection conique conforme de Lambert (biomes + provinces)
et, si un dossier est donné, des aperçus PNG pour vérifier les silhouettes.
Tout est déterministe (aucun hasard non semé).
"""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import traces as T  # noqa: E402

ICI = os.path.dirname(os.path.abspath(__file__))
GEO = os.path.dirname(ICI)


# ——— Outils ———
def dans_polygone(lon, lat, poly):
    """Test pair-impair vectorisé (lon, lat : tableaux numpy)."""
    p = np.asarray(poly, dtype=np.float64)
    x, y = p[:, 0], p[:, 1]
    x2, y2 = np.roll(x, -1), np.roll(y, -1)
    res = np.zeros(lon.shape, dtype=bool)
    for i in range(len(p)):
        xi, yi, xj, yj = x[i], y[i], x2[i], y2[i]
        if yi == yj:
            continue
        c = ((yi > lat) != (yj > lat)) & (lon < (xj - xi) * (lat - yi) / (yj - yi) + xi)
        res ^= c
    return res


def dans(lon, lat, poly):
    """Comme dans_polygone, mais tolère les longitudes > 180 du tracé (antiméridien)."""
    r = dans_polygone(lon, lat, poly)
    mx = max(p[0] for p in poly)
    mn = min(p[0] for p in poly)
    if mx > 180:
        r |= dans_polygone(lon + 360, lat, poly)
    if mn < -180:
        r |= dans_polygone(lon - 360, lat, poly)
    return r


def hash2(x, y, s=0):
    h = (x.astype(np.int64) * 374761393 + y.astype(np.int64) * 668265263 + (s + 1013) * 982451653) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    h ^= h >> 16
    return h.astype(np.float64) / 4294967296.0


def vbruit(x, y, s=0):
    xi, yi = np.floor(x), np.floor(y)
    xf, yf = x - xi, y - yi
    u, v = xf * xf * (3 - 2 * xf), yf * yf * (3 - 2 * yf)
    xi, yi = xi.astype(np.int64), yi.astype(np.int64)
    a, b = hash2(xi, yi, s), hash2(xi + 1, yi, s)
    c, d = hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s)
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v


def fbm(x, y, s=0, octaves=4):
    tot, amp, norm, f = 0.0, 1.0, 0.0, 1.0
    for i in range(octaves):
        tot = tot + vbruit(x * f, y * f, s + i * 17) * amp
        norm += amp
        amp *= 0.5
        f *= 2
    return tot / norm


def distance_lignes(lon, lat, lignes, kx=1.0):
    """Distance (en degrés « locaux ») de chaque point à un ensemble de polylignes."""
    best = np.full(lon.shape, 1e9)
    for ligne in lignes:
        for (x1, y1), (x2, y2) in zip(ligne[:-1], ligne[1:]):
            ax, ay = (x2 - x1) * kx, y2 - y1
            px, py = (lon - x1) * kx, lat - y1
            l2 = ax * ax + ay * ay
            t = np.clip((px * ax + py * ay) / np.maximum(l2, 1e-12), 0, 1)
            d = np.hypot(px - t * ax, py - t * ay)
            best = np.minimum(best, d)
    return best


def ecrire_ts(chemin, entete, blocs):
    with open(chemin, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(entete)
        for nom, lignes, doc in blocs:
            fh.write(f'\n/** {doc} */\nexport const {nom}: readonly string[] = [\n')
            for l in lignes:
                fh.write(f"  '{l}',\n")
            fh.write('];\n')


# ——— Régions de biomes pour le planisphère ———
DESERTS = [
    [(-17, 21), (-13, 28), (-8, 30), (0, 31), (10, 31), (20, 30.5), (30, 30.5), (33, 27), (35, 22), (37, 18), (33, 16), (23, 15.5), (15, 15.5), (5, 16), (-5, 16), (-16, 16)],
    [(35, 30), (39, 32), (47, 30), (50, 26), (56, 24), (59, 22), (56, 17), (52, 16.5), (45, 14), (43, 17), (39, 22), (35, 28)],
    [(53, 34), (61, 35), (64, 30), (70, 28), (72, 26), (70, 24), (66, 25), (57, 26), (51, 29)],
    [(52, 45), (62, 45), (66, 42), (64, 38), (56, 38), (53, 40)],
    [(76, 40), (80, 41.5), (88, 41), (91, 39), (87, 37), (78, 37)],
    [(92, 44), (100, 45.5), (110, 45), (114, 43), (108, 40), (100, 40), (94, 41)],
    [(12, -17), (16, -18), (22, -19), (25, -22), (24, -27), (19, -29), (15, -27), (13, -22)],
    [(116, -22), (121, -20), (128, -19), (136, -20), (141, -24), (141, -30), (136, -31), (128, -30), (120, -29), (116, -26)],
    [(-70.5, -17), (-69, -17.5), (-69.5, -26), (-71, -27), (-70.5, -22)],
    [(-118, 36), (-114, 38), (-110, 36), (-106, 33), (-104, 30), (-108, 30), (-113, 31), (-116, 32.5)],
    [(-111, 31), (-106, 29), (-103, 26), (-101, 28), (-105, 31)],
]
TROPICALES = [
    [(-79, 1), (-75, 4), (-67, 6), (-60, 6), (-52, 4), (-50, 0), (-46, -2), (-45, -6), (-50, -10), (-56, -12), (-63, -13), (-70, -13), (-76, -9), (-78, -3)],
    [(-13, 10), (-8, 8), (0, 7), (8, 6.5), (10, 6), (16, 4.5), (28, 4), (30, 1), (30, -4), (26, -6), (18, -6), (12, -5), (9, -2), (9, 4), (5, 5.5), (-3, 5.5), (-8, 5)],
    [(97, 18), (101, 20), (106, 20), (109, 15), (106, 10), (102, 12), (100, 8), (104, 1), (100, 3), (98, 8)],
    [(-92, 18), (-88, 21.5), (-83, 15.5), (-77, 9), (-80, 7), (-86, 11), (-92, 15)],
    [(-35, -6), (-39, -13), (-41, -22), (-48, -27), (-50, -24), (-42, -17), (-37, -8)],
    [(47.5, -15), (50.5, -15.5), (48, -23), (47, -22)],
    [(73, 16), (76, 8), (77.5, 8.5), (75, 15)],
    [(143, -11), (146, -15), (146.5, -19), (145, -18), (142.5, -12)],
    [(88, 27), (97, 28), (97, 21), (92, 22)],
]
SAVANES = [
    [(-17, 16), (40, 16), (52, 10), (42, -2), (40, -18), (35, -26), (25, -27), (12, -18), (12, -5), (-17, 11)],
    [(68, 8), (90, 8), (90, 26), (80, 30), (68, 28)],
    [(-60, -5), (-40, -4), (-40, -22), (-50, -22), (-60, -18)],
    [(112, -10), (145, -10), (145, -21), (112, -21)],
    [(-106, 29), (-97, 29), (-96, 18), (-105, 19)],
    [(-104, 30), (-97, 30), (-96.5, 49), (-104.5, 49)],
    [(47, 45), (85, 45), (85, 52), (47, 52)],
    [(28, 37), (45, 41), (60, 37), (50, 32), (38, 36)],
    [(100, 40), (118, 41), (120, 50), (100, 50)],
    [(-71, -38), (-62, -39), (-65, -44), (-68, -50), (-70, -51), (-71.5, -46)],
    [(-120, 48), (-111, 48), (-104, 41), (-105, 35), (-112, 33), (-117, 35), (-121, 40)],
    [(-65, -30), (-60, -24), (-58, -30), (-62, -35), (-66, -36)],
]
BOREALES = [
    [(-168, 50), (-55, 47), (-55, 70), (-168, 70)],  # coupée par la ligne des arbres
    [(25, 56), (180, 50), (190, 60), (190, 70), (25, 70)],
    [(10, 58), (32, 58), (32, 70), (10, 70)],
    [(46, 52), (90, 52), (90, 56), (46, 56)],
]
MONTAGNES = [
    # Rocheuses (Alaska → Nouveau-Mexique), chaînes côtières / Sierra Nevada, Sierra Madre
    [(-114, 49), (-116.5, 51.5), (-120, 54.5), (-124, 58), (-126, 61), (-130, 64), (-137, 67), (-145, 68.5), (-155, 68.3), (-162, 68.3), (-160, 67.5), (-150, 67.3), (-140, 66.5), (-132, 63), (-128, 59), (-124, 55), (-119, 51), (-116, 48), (-113, 44), (-109, 40), (-106, 35), (-105, 33), (-108, 33), (-110, 38), (-112.5, 43), (-114.5, 46)],
    [(-123, 49), (-125, 50.5), (-129, 54), (-134, 58), (-139, 60), (-147, 61.5), (-153, 60), (-152, 62), (-145, 63), (-139, 61.5), (-132, 59), (-127, 55), (-122.5, 51), (-121, 47), (-121.5, 43), (-119, 38), (-118, 36), (-119.5, 36.5), (-121, 40), (-122.5, 45)],
    [(-108, 30), (-105, 24), (-100, 19), (-98, 19), (-103, 24), (-106, 30)],
    [(-78, 8), (-73, 10), (-72, 7), (-77, 0), (-79, -4), (-75, -10), (-69, -15), (-66, -18), (-67, -24), (-69, -28), (-69.5, -33), (-70.5, -38), (-71, -42), (-72, -47), (-73, -51), (-74.5, -51), (-74.5, -46), (-73.5, -41), (-72.2, -35), (-71.3, -30), (-70.2, -24), (-70.5, -18), (-75, -14), (-78.8, -8), (-80.5, -3), (-79.5, 1), (-77.5, 4)],
    [(68, 35), (72, 37), (76, 40), (80, 42.5), (86, 44), (90, 43), (86, 42.5), (80, 41), (76, 39), (72, 35.5), (69, 34)],
    [(37.5, 44.5), (40, 43.8), (44, 43), (48.5, 41.5), (47, 41), (44, 42.2), (40, 43), (37.5, 44)],
    [(58, 51), (60, 51), (61, 56), (60.5, 61), (60, 65), (65, 68), (66, 68), (61.5, 65), (61.5, 60), (62, 56), (60.5, 51)],
    [(5, 58.5), (8, 62), (12, 64), (15, 66.5), (18, 68.5), (21, 69.5), (22, 69), (18, 67.5), (15, 65), (13, 63), (10, 61.5), (8, 59)],
    [(-9.5, 30.5), (-5, 32.5), (0, 34), (5, 35.3), (9, 36), (9, 35), (3, 34.3), (-2, 33), (-6, 31), (-8, 30.2)],
    [(36, 8), (37, 13), (39, 14), (40.5, 11), (39.5, 7), (37.5, 6)],
    [(45, 36), (48, 34), (52, 30), (56, 27.5), (55, 27), (51, 29.5), (47, 33), (44.5, 35.5)],
    [(34, -1), (37.5, 1), (38, -3), (35.5, -8), (33.5, -5)],
    [(155, 51), (160, 54), (162, 58), (164, 59), (160, 56), (157, 52)],
    [(125, 62), (130, 68), (140, 70), (150, 68), (160, 66), (165, 63), (155, 62), (145, 64), (135, 62)],
    [(-3, 42.3), (3, 42.8), (2, 42.3), (-2, 42.6)],
]
NEIGES = [
    [(73, 35.5), (76, 35.5), (81, 30.6), (88, 28.4), (97, 28.6), (97, 27.4), (88, 27.2), (81, 29.2), (76, 32.4), (73, 34)],
    [(5.5, 44), (7, 46.5), (10, 47.3), (13.5, 47.5), (16, 47.5), (13.5, 46.3), (10, 45.8), (7.2, 45), (6.5, 44)],
    [(166.5, -45.8), (170.5, -43.0), (172.5, -41.5), (171.5, -42.5), (168.5, -45.5)],
    [(-73, -48), (-72, -46), (-72.5, -51), (-74, -51)],
    [(-150, 61.5), (-147, 63.5), (-141, 61.5), (-145, 61)],
]
PLATEAUX = [
    [(75, 36), (80, 36.5), (90, 36.5), (97, 35), (101, 33), (102, 29), (98, 27.6), (92, 27.6), (85, 28.3), (80, 30.5), (75, 33)],
    [(-69, -15), (-66, -18), (-67, -23), (-68.5, -23), (-70, -18)],
]


def carte_monde(largeur=256, hauteur=128):
    lon = (np.arange(largeur) + 0.5) / largeur * 360 - 180
    lat = 90 - (np.arange(hauteur) + 0.5) / hauteur * 180
    LON, LAT = np.meshgrid(lon, lat)
    terre = np.zeros(LON.shape, bool)
    origine = np.full(LON.shape, '', dtype=object)
    for nom, poly in T.TERRES.items():
        m = dans(LON, LAT, poly)
        origine[m & ~terre] = nom
        terre |= m
    for poly in T.LACS.values():
        terre &= ~dans(LON, LAT, poly)
    # Détroits : deux terres distinctes qui se touchent (Manche, Messine, Japon, Nares…) sont séparées
    # par une case d'eau, creusée du côté de la plus grande (les îles gardent leur silhouette).
    taille = {nom: int(((origine == nom) & terre).sum()) for nom in T.TERRES}
    soudees = {frozenset(('amerique_nord', 'amerique_sud')), frozenset(('afrique', 'eurasie'))}
    creuser = np.zeros(LON.shape, bool)
    for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        voisin = np.roll(np.roll(origine, dr, 0), dc, 1)
        vterre = np.roll(np.roll(terre, dr, 0), dc, 1)
        diff = terre & vterre & (origine != voisin)
        for r, c in zip(*np.nonzero(diff)):
            a, b = origine[r, c], voisin[r, c]
            if frozenset((a, b)) in soudees:
                continue
            if taille[a] >= taille[b]:
                creuser[r, c] = True
    terre &= ~creuser
    out = np.full(LON.shape, '#', dtype='<U1')
    # les frontières de biomes sont « déformées » par un bruit (contours organiques, pas de lignes droites)
    terre_lon, terre_lat = LON, LAT
    LON = LON + (fbm(terre_lon / 7, terre_lat / 7, 11, 3) - 0.5) * 7
    LAT = LAT + (fbm(terre_lon / 7, terre_lat / 7, 23, 3) - 0.5) * 5
    # biome par défaut selon la latitude
    a = np.abs(LAT)
    out[a < 23] = 's'
    for p in SAVANES:
        out[dans(LON, LAT, p)] = 's'
    for p in TROPICALES:
        out[dans(LON, LAT, p)] = 't'
    # Asie du Sud-Est insulaire et Nouvelle-Guinée : forêt tropicale
    out[(LON > 94) & (LON < 156) & (LAT > -9) & (LAT < 12)] = 't'
    for p in DESERTS:
        out[dans(LON, LAT, p)] = 'd'
    bor = np.zeros(LON.shape, bool)
    for p in BOREALES:
        bor |= dans(LON, LAT, p)
    # ligne des arbres en Amérique (tracé) et en Eurasie (~ 67-70° N)
    arbres = np.interp(LON, [p[0] for p in T.LIGNE_ARBRES], [p[1] for p in T.LIGNE_ARBRES])
    nord_am = (LON < -50)
    toundra = np.where(nord_am, LAT > arbres, LAT > 68.5 + 1.5 * np.sin(np.radians(LON * 2)))
    out[bor & ~toundra] = 'b'
    out[toundra & (LAT > 55)] = 'u'
    out[(LAT > 77)] = 'i'
    for p in PLATEAUX:
        out[dans(LON, LAT, p)] = 'p'
    for p in MONTAGNES:
        out[dans(LON, LAT, p)] = 'm'
    for p in NEIGES:
        out[dans(LON, LAT, p)] = 'n'
    # Groenland : calotte, bord rocheux ; Antarctique : glace ; Islande : toundra
    out[origine == 'groenland'] = 'i'
    out[origine == 'antarctique'] = 'i'
    out[origine == 'islande'] = 'u'
    out[np.isin(origine, ['svalbard', 'severnaia', 'nouvelle_zemble'])] = 'i'
    out[origine == 'nz_sud'] = np.where(out[origine == 'nz_sud'] == 'n', 'n', '#')
    LON, LAT = terre_lon, terre_lat
    out[~terre] = '~'
    # bord libre du Groenland en roche/toundra (une case)
    g = (origine == 'groenland') & terre
    bord = g & ~(np.roll(g, 1, 0) & np.roll(g, -1, 0) & np.roll(g, 1, 1) & np.roll(g, -1, 1))
    out[bord & (LAT < 80)] = 'u'
    return out


def apercu_monde(carte, chemin):
    from PIL import Image
    pal = {
        '~': (31, 90, 160), '#': (95, 154, 58), 'b': (47, 90, 44), 't': (44, 122, 42), 's': (165, 160, 74),
        'd': (224, 194, 122), 'u': (142, 144, 112), 'i': (242, 246, 250), 'm': (138, 127, 114), 'n': (225, 228, 232),
        'p': (160, 143, 112),
    }
    h, w = carte.shape
    img = np.zeros((h, w, 3), np.uint8)
    for k, c in pal.items():
        img[carte == k] = c
    Image.fromarray(img).resize((w * 4, h * 4), Image.NEAREST).save(chemin)


# ——— Canada : projection conique conforme de Lambert ———
LCC = dict(lat1=49.0, lat2=77.0, lat0=63.0, lon0=-96.0)


def lcc_constantes():
    p1, p2, p0 = (math.radians(LCC[k]) for k in ('lat1', 'lat2', 'lat0'))
    n = math.log(math.cos(p1) / math.cos(p2)) / math.log(math.tan(math.pi / 4 + p2 / 2) / math.tan(math.pi / 4 + p1 / 2))
    F = math.cos(p1) * math.tan(math.pi / 4 + p1 / 2) ** n / n
    rho0 = F / math.tan(math.pi / 4 + p0 / 2) ** n
    return n, F, rho0


def lcc(lon, lat):
    n, F, rho0 = lcc_constantes()
    rho = F / np.tan(np.pi / 4 + np.radians(lat) / 2) ** n
    th = n * np.radians(lon - LCC['lon0'])
    return rho * np.sin(th), rho0 - rho * np.cos(th)


def lcc_inverse(x, y):
    n, F, rho0 = lcc_constantes()
    dy = rho0 - y
    rho = np.sign(n) * np.hypot(x, dy)
    th = np.arctan2(x, dy)
    lat = np.degrees(2 * np.arctan((F / rho) ** (1 / n)) - np.pi / 2)
    lon = LCC['lon0'] + np.degrees(th / n)
    return lon, lat


# Cadre de la maquette (unités de la projection = rayons terrestres) et taille des cases
CANADA = dict(km_par_case=24.0, xmin=-0.48, xmax=0.535, ymin=-0.36, ymax=0.40)


def carte_canada():
    R = 6371.0
    pas = CANADA['km_par_case'] / R
    nx = int(round((CANADA['xmax'] - CANADA['xmin']) / pas))
    ny = int(round((CANADA['ymax'] - CANADA['ymin']) / pas))
    # ligne j = 0 au nord (ymax)
    xs = CANADA['xmin'] + (np.arange(nx) + 0.5) * pas
    ys = CANADA['ymax'] - (np.arange(ny) + 0.5) * pas
    X, Y = np.meshgrid(xs, ys)
    LON, LAT = lcc_inverse(X, Y)
    terre = np.zeros(X.shape, bool)
    origine = np.full(X.shape, '', dtype=object)
    for nom, poly in T.TERRES.items():
        m = dans(LON, LAT, poly)
        origine[m & ~terre] = nom
        terre |= m
    lac = np.zeros(X.shape, bool)
    for poly in T.LACS.values():
        lac |= dans(LON, LAT, poly)
    lac &= terre
    # (les lacs restent « terre » pour le masque du pays : un lac canadien reçoit sa province)
    canada = terre & dans(LON, LAT, T.REGION_CANADA) & (origine != 'groenland')
    # petits lacs du Bouclier canadien (bruit déterministe)
    bouclier = dans(LON, LAT, [(-120, 66), (-105, 60.5), (-100, 57), (-95, 50), (-88, 48.5), (-80, 46.5), (-74, 46.2), (-66, 48.5), (-58, 51.5), (-61, 57), (-70, 62), (-80, 62), (-94, 66), (-110, 69), (-122, 68)])
    nb = fbm(X / pas / 3.1, Y / pas / 3.1, 7, 3)
    petits_lacs = bouclier & canada & (nb > 0.66) & ~lac
    # arbres / toundra
    arbres = np.interp(LON, [p[0] for p in T.LIGNE_ARBRES], [p[1] for p in T.LIGNE_ARBRES])
    toundra = LAT > arbres + (fbm(X / pas / 4, Y / pas / 4, 3, 3) - 0.5) * 1.2
    prairie = dans(LON, LAT, T.PRAIRIES)
    cordillere = dans(LON, LAT, T.CORDILLERE)
    out = np.full(X.shape, 'b', dtype='<U1')
    # forêt mixte du Sud (Grands Lacs, Saint-Laurent, Maritimes)
    mixte = (LAT < 47.6) & (LON > -92) | (LAT < 46.2) & (LON > -68)
    out[mixte] = 'f'
    out[prairie] = 'p'
    # parc-forêt (tremble) entre prairie et forêt boréale
    tremble = dans(LON, LAT, [(-118, 52.5), (-114.5, 55.0), (-108, 54.5), (-102, 53.8), (-97.5, 51.2), (-96.0, 49.0), (-96.0, 50.0), (-100.5, 51.4), (-104, 52.9), (-108, 53.6), (-112, 53.4), (-113.6, 52.6), (-114.4, 50.0)]) & ~prairie
    out[tremble] = 'a'
    out[toundra] = 'u'
    out[cordillere] = 'm'
    # haute Arctique : désert polaire / calottes
    out[(LAT > 74) & ~cordillere] = 'r'
    calottes = dans(LON, LAT, [(-92, 80.5), (-80, 83), (-63, 82.5), (-68, 80), (-76, 78.5), (-80, 77), (-85, 79), (-90, 79)]) | \
        dans(LON, LAT, [(-82, 75.5), (-80, 75.0), (-79.5, 75.8), (-82, 76.0)]) | \
        dans(LON, LAT, [(-71, 71.5), (-66, 68.5), (-62.5, 66.8), (-64, 66.6), (-68, 69), (-72, 71)])
    out[calottes] = 'i'
    # Rocheuses : sommets enneigés (haute montagne) le long de la ligne de partage
    crete = distance_lignes(LON, LAT, [T.DIVISION_AB_BC[1:] + [(-122.5, 56.5), (-124.0, 58.5)], [(-139.5, 60.3), (-141, 61), (-146, 61.5), (-152, 61.5)]], kx=0.5)
    out[cordillere & (crete < 0.55) & (fbm(X / pas / 2.5, Y / pas / 2.5, 5, 3) > 0.42)] = 'n'
    out[petits_lacs] = 'l'
    out[lac] = 'l'
    # fleuves
    fl = distance_lignes(LON, LAT, list(T.FLEUVES.values()), kx=np.cos(np.radians(LAT)))
    riviere = terre & ~lac & (fl < 0.11)
    out[riviere & canada] = 'w'
    # voisins : mêmes reliefs, mais forêt « neutre » (ils seront désaturés au rendu, CANADA_PROVINCES = '.')
    etranger = terre & ~canada & ~lac
    out[etranger & np.isin(out, ['b', 'a', 'p', 'l', 'w'])] = 'f'
    out[etranger & (LAT > arbres) & (LON < -140)] = 'u'
    out[(origine == 'groenland')] = 'i'
    gr = (origine == 'groenland')
    bord_gr = gr & ~(np.roll(gr, 1, 0) & np.roll(gr, -1, 0) & np.roll(gr, 1, 1) & np.roll(gr, -1, 1))
    out[bord_gr] = 'r'
    out[~terre] = '~'
    # provinces
    prov = np.full(X.shape, '.', dtype='<U1')
    pris = np.zeros(X.shape, bool)
    for nom in T.ORDRE_PROVINCES:
        m = dans(LON, LAT, T.PROVINCES[nom]) & canada & ~pris
        prov[m] = T.CODE_PROVINCE[nom]
        pris |= m
    # îles : rattachement explicite
    for ile, code in (('terre_neuve', 'L'), ('ipe', 'P'), ('vancouver', 'B'), ('haida_gwaii', 'B'), ('anticosti', 'Q')):
        prov[(origine == ile) & canada] = code
    prov[canada & (prov == '.')] = 'U'
    parc = dans(LON, LAT, T.PARC_WOOD_BUFFALO)
    return out, prov, parc, (nx, ny, pas)


def apercu_canada(carte, prov, parc, chemin):
    from PIL import Image
    pal = {
        '~': (31, 90, 160), 'l': (60, 130, 190), 'w': (70, 140, 200), 'b': (40, 82, 44), 'f': (80, 128, 56),
        'p': (205, 180, 100), 'a': (140, 150, 60), 'u': (140, 140, 110), 'm': (120, 112, 104), 'n': (230, 232, 236),
        'r': (175, 165, 150), 'i': (240, 246, 250),
    }
    h, w = carte.shape
    img = np.zeros((h, w, 3), np.uint8)
    for k, c in pal.items():
        img[carte == k] = c
    gris = (prov == '.') & (carte != '~')
    img[gris] = (img[gris] * 0.35 + np.array([150, 148, 140]) * 0.65).astype(np.uint8)
    # contours de provinces
    bord = (prov != np.roll(prov, 1, 1)) | (prov != np.roll(prov, 1, 0))
    img[bord & (prov != '.') & (carte != '~')] = (250, 250, 250)
    img[(prov == 'A') & ((np.arange(w)[None, :] + np.arange(h)[:, None]) % 6 == 0)] = (255, 120, 40)
    pb = parc & ~(np.roll(parc, 1, 0) & np.roll(parc, -1, 0) & np.roll(parc, 1, 1) & np.roll(parc, -1, 1))
    img[pb] = (255, 40, 40)
    Image.fromarray(img).resize((w * 3, h * 3), Image.NEAREST).save(chemin)


def main():
    apercus = sys.argv[1] if len(sys.argv) > 1 else None
    monde = carte_monde()
    h, w = monde.shape
    entete = (
        "// FICHIER GÉNÉRÉ par src/blocs/geo/outils/generer_cartes.py à partir des tracés dessinés à la main (traces.py).\n"
        "// On peut aussi retoucher les caractères directement (puis ne plus régénérer).\n"
        "// Planisphère équirectangulaire : colonne 0 = 180° O, ligne 0 = 90° N.\n"
        "// Légende : ~ océan · # tempéré · b forêt boréale · t forêt tropicale · s savane/steppe · d désert\n"
        "//           u toundra · i glace · m montagne · n haute montagne enneigée · p haut plateau\n\n"
        f"export const MONDE_LARGEUR = {w};\nexport const MONDE_HAUTEUR = {h};\n"
    )
    ecrire_ts(os.path.join(GEO, 'grilleMonde.ts'), entete, [('MONDE', [''.join(r) for r in monde], 'Une chaîne par ligne de latitude (nord → sud).')])
    if apercus:
        apercu_monde(monde, os.path.join(apercus, 'apercu_monde.png'))

    carte, prov, parc, (nx, ny, pas) = carte_canada()
    n, F, rho0 = lcc_constantes()
    entete = (
        "// FICHIER GÉNÉRÉ par src/blocs/geo/outils/generer_cartes.py à partir des tracés dessinés à la main (traces.py).\n"
        "// Canada en projection conique conforme de Lambert (parallèles 49° et 77° N, méridien central 96° O).\n"
        "// Ligne 0 = nord. Légende CANADA_BIOMES : ~ océan · l lac · w rivière · b forêt boréale · f forêt mixte\n"
        "//   p prairie · a parc à trembles · u toundra · r désert polaire · i calotte glaciaire · m montagne\n"
        "//   n haute montagne (les terres hors Canada ont CANADA_PROVINCES = '.')\n"
        "// Légende CANADA_PROVINCES : A Alberta · B Colombie-Britannique · S Saskatchewan · M Manitoba · O Ontario\n"
        "//   Q Québec · L Terre-Neuve-et-Labrador · N Nouveau-Brunswick · E Nouvelle-Écosse · P Î.-P.-É.\n"
        "//   Y Yukon · T Territoires du Nord-Ouest · U Nunavut · . hors Canada / eau\n"
        "// Masque CANADA_PARC : # = parc national Wood Buffalo.\n\n"
        f"export const CANADA_LARGEUR = {nx};\nexport const CANADA_HAUTEUR = {ny};\n"
        f"/** Projection : x, y en rayons terrestres ; case (i, j) ↔ x = XMIN + (i + 0,5)·PAS, y = YMAX − (j + 0,5)·PAS. */\n"
        f"export const CANADA_PROJ = {{ lat1: {LCC['lat1']}, lat2: {LCC['lat2']}, lat0: {LCC['lat0']}, lon0: {LCC['lon0']}, "
        f"n: {n!r}, F: {F!r}, rho0: {rho0!r}, xmin: {CANADA['xmin']}, ymax: {CANADA['ymax']}, pas: {pas!r}, kmParCase: {CANADA['km_par_case']} }} as const;\n"
    )
    ecrire_ts(os.path.join(GEO, 'grilleCanada.ts'), entete, [
        ('CANADA_BIOMES', [''.join(r) for r in carte], 'Biomes, une chaîne par ligne (nord → sud).'),
        ('CANADA_PROVINCES', [''.join(r) for r in prov], 'Provinces et territoires (même grille).'),
        ('CANADA_PARC', [''.join('#' if v else '.' for v in r) for r in parc], 'Parc national Wood Buffalo (même grille).'),
    ])
    if apercus:
        apercu_canada(carte, prov, parc, os.path.join(apercus, 'apercu_canada.png'))
    print('monde', w, 'x', h, '| canada', nx, 'x', ny)


if __name__ == '__main__':
    main()
