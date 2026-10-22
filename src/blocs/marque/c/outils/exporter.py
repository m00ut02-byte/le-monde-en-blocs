# -*- coding: utf-8 -*-
"""Exporte l'identité « Le Monde en Blocs » (piste C), dans l'ordre :
  1. le logo carré            -> out/blocs/marque/c/logo.png (1080 × 1080)
  2. la photo de profil ronde -> out/blocs/marque/c/avatar.png (400 × 400, transparent hors du disque)
     + les réductions 320 / 96 / 40 px et l'image de vidéo dont la planche a besoin (public/blocs/marque/c/)
  3. la planche               -> out/blocs/marque/c/planche.png (1600 × 2000)
  4. deux vidéos de contrôle  -> fin_de_video.mp4 (1 s, 1080 × 1920) et mascotte_vivante.mp4 (3 s, 1080 × 1080)
Usage (depuis la racine du projet) : python src/blocs/marque/c/outils/exporter.py [logo] [planche] [videos]
Sans argument : logo + planche.
Les images passent par outils/rendre.mjs (un seul empaquetage par étape, puis ~3 s par image)."""
import json
import os
import shutil
import subprocess
import sys

from PIL import Image, ImageDraw

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", ".."))
SORTIE = os.path.join(RACINE, "out", "blocs", "marque", "c")
PUBLIC = os.path.join(RACINE, "public", "blocs", "marque", "c")
ESSAIS = os.path.join(SORTIE, "essais")
IMAGE_VIDEO = os.path.join(RACINE, "out", "blocs", "barrage", "cles_v3", "0570_S07_dents.png")


def rendre(taches):
    """taches : liste de dicts {composition, image, sortie (relative à la racine), props}."""
    os.makedirs(ESSAIS, exist_ok=True)
    chemin = os.path.join(ESSAIS, "taches.json")
    with open(chemin, "w", encoding="utf-8") as fh:
        json.dump(taches, fh)
    cmd = ["node", os.path.join("src", "blocs", "marque", "c", "outils", "rendre.mjs"), chemin]
    print(">", " ".join(cmd), flush=True)
    subprocess.run(cmd, cwd=RACINE, check=True)


def rond(img, taille):
    """Recadrage rond d'une photo de profil : réduction Lanczos + masque lissé (suréchantillonné ×4)."""
    img = img.convert("RGBA").resize((taille, taille), Image.LANCZOS)
    masque = Image.new("L", (taille * 4, taille * 4), 0)
    ImageDraw.Draw(masque).ellipse((0, 0, taille * 4 - 1, taille * 4 - 1), fill=255)
    img.putalpha(masque.resize((taille, taille), Image.LANCZOS))
    return img


def logo():
    os.makedirs(SORTIE, exist_ok=True)
    os.makedirs(PUBLIC, exist_ok=True)
    rendre([{"composition": "MarqueCLogo", "image": 0, "sortie": "out/blocs/marque/c/logo.png"}])
    chemin = os.path.join(SORTIE, "logo.png")
    src = Image.open(chemin)
    rond(src, 400).save(os.path.join(SORTIE, "avatar.png"))
    shutil.copyfile(chemin, os.path.join(PUBLIC, "logo.png"))
    for t in (320, 96, 40):
        rond(src, t).save(os.path.join(PUBLIC, f"avatar_{t}.png"))
    shutil.copyfile(IMAGE_VIDEO, os.path.join(PUBLIC, "video_0570.png"))


def planche():
    rendre([{"composition": "MarqueCPlanche", "image": 0, "sortie": "out/blocs/marque/c/planche.png"}])


def videos():
    """Les vues de contrôle de MarqueCPlanche (props « vue »), recadrées par ffmpeg."""
    os.makedirs(ESSAIS, exist_ok=True)
    for vue, images, cadre, nom in (("fin", "0-29", "1080:1920", "fin_de_video.mp4"), ("vie", "0-89", "1080:1080", "mascotte_vivante.mp4")):
        props = os.path.join(ESSAIS, f"vue_{vue}.json")
        with open(props, "w", encoding="utf-8") as fh:
            fh.write('{"vue":"%s"}' % vue)
        brut = os.path.join(ESSAIS, f"{vue}_brut.mp4")
        cmd = f'npx remotion render src/index.ts MarqueCPlanche "{brut}" --gl=angle --frames={images} --concurrency=3 --log=error --props="{props}"'
        print(">", cmd, flush=True)
        subprocess.run(cmd, cwd=RACINE, shell=True, check=True)
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", brut, "-vf", f"crop={cadre}:0:0", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", os.path.join(SORTIE, nom)],
            check=True,
        )


if __name__ == "__main__":
    quoi = sys.argv[1:] or ["logo", "planche"]
    if "logo" in quoi:
        logo()
    if "planche" in quoi:
        planche()
    if "videos" in quoi:
        videos()
