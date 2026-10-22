r"""Prépare les stickers générés par FLUX pour Remotion.

- Détourage : remplissage depuis les bords du fond gris uni (le contour blanc du sticker sert de barrière).
- Expressions : le visage de chaque variante est recollé sur la loutre de base avec un fondu doux,
  et toutes partagent la même silhouette → aucun saut quand on change d'expression.

Lancer avec le Python de ComfyUI (numpy, opencv, Pillow) :
  python tools/stickers.py
"""
import os
import cv2
import numpy as np
from PIL import Image

OUT = r"C:\Users\Shadow\AppData\Local\Comfy-Desktop\ComfyUI-Shared\output"
DEST = os.path.join(os.path.dirname(__file__), "..", "public", "vox")
os.makedirs(DEST, exist_ok=True)


def load(name):
    return np.array(Image.open(os.path.join(OUT, name)).convert("RGB"))


def alpha_from_grey_bg(img, tol=26):
    """Masque du sticker : tout ce qui n'est pas relié aux bords par du gris proche du fond."""
    h, w = img.shape[:2]
    border = np.concatenate([img[0], img[-1], img[:, 0], img[:, -1]])
    bg = np.median(border, axis=0)
    close = (np.abs(img.astype(int) - bg).max(axis=2) < tol).astype(np.uint8)
    flood = close.copy()
    mask = np.zeros((h + 2, w + 2), np.uint8)
    for x, y in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        if flood[y, x] == 1:
            cv2.floodFill(flood, mask, (x, y), 2)
    alpha = np.where(flood == 2, 0, 255).astype(np.uint8)
    # nettoyage : bouche les trous, adoucit le bord
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    alpha = cv2.erode(alpha, np.ones((3, 3), np.uint8))
    return cv2.GaussianBlur(alpha, (0, 0), 1.0)


def align(base, var, region):
    """Décalage (dx, dy) qui aligne var sur base dans une zone du corps (corrélation de phase)."""
    y0, y1, x0, x1 = region
    a = cv2.cvtColor(base[y0:y1, x0:x1], cv2.COLOR_RGB2GRAY).astype(np.float32)
    b = cv2.cvtColor(var[y0:y1, x0:x1], cv2.COLOR_RGB2GRAY).astype(np.float32)
    (dx, dy), _ = cv2.phaseCorrelate(a, b)
    return dx, dy


def save_rgba(rgb, alpha, name, bbox):
    x0, y0, x1, y1 = bbox
    rgba = np.dstack([rgb, alpha])[y0:y1, x0:x1]
    Image.fromarray(rgba, "RGBA").save(os.path.join(DEST, name))
    print(f"{name}: {x1 - x0}x{y1 - y0}")


def bbox_of(alpha, pad=6):
    ys, xs = np.where(alpha > 8)
    h, w = alpha.shape
    return max(0, xs.min() - pad), max(0, ys.min() - pad), min(w, xs.max() + pad), min(h, ys.max() + pad)


# --- loutre + expressions ---
base = load("vx_otter_00002_.png")
alpha = alpha_from_grey_bg(base)
box = bbox_of(alpha)
h, w = alpha.shape
# masque doux du visage (ellipse autour de la tête)
face = np.zeros((h, w), np.float32)
cv2.ellipse(face, (512, 255), (205, 175), 0, 0, 360, 1.0, -1)
face = cv2.GaussianBlur(face, (0, 0), 22)[..., None]

save_rgba(base, alpha, "otter_neutral.png", box)
for name, src in [("otter_happy.png", "vx_otter_happy_00001_.png"), ("otter_blink.png", "vx_otter_blink_00002_.png"), ("otter_wow.png", "vx_otter_wow_00001_.png")]:
    var = load(src)
    dx, dy = align(base, var, (520, 1150, 250, 780))
    if abs(dx) > 0.5 or abs(dy) > 0.5:
        var = cv2.warpAffine(var, np.float32([[1, 0, -dx], [0, 1, -dy]]), (w, h), borderMode=cv2.BORDER_REPLICATE)
    print(f"  {src}: décalage corrigé dx={dx:.1f} dy={dy:.1f}")
    comp = (var * face + base * (1 - face)).astype(np.uint8)
    save_rgba(comp, alpha, name, box)

# --- caillou ---
rock = load("vx_rock_00002_.png")
ra = alpha_from_grey_bg(rock)
save_rgba(rock, ra, "rock.png", bbox_of(ra))

# --- fond et papier ---
Image.open(os.path.join(OUT, "vx_bg_00003_.png")).convert("RGB").save(os.path.join(DEST, "bg.jpg"), quality=93)
Image.open(os.path.join(OUT, "vx_paper_00001_.png")).convert("RGB").save(os.path.join(DEST, "paper.jpg"), quality=92)
print("ok ->", os.path.abspath(DEST))
