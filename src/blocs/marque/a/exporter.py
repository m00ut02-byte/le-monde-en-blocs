# Piste A « Cube Curieux » : fabrique la photo de profil ronde à partir du logo rendu,
# et prépare les images de la vidéo utilisées par la planche (essais du filigrane et de l'image de fin).
#   python src/blocs/marque/a/exporter.py
# Entrée  : out/blocs/marque/a/logo.png (1080 x 1080, rendu de la composition MarqueALogo)
# Sorties : out/blocs/marque/a/avatar.png (400 x 400, transparent hors du disque)
#           out/blocs/marque/a/essais/avatar_tailles.png (320, 96, 40 px + le 40 px grossi 8 fois, pour juger)
#           public/blocs/marque/a/logo.png + avatar_320/96/40.png + images de la vidéo
import os
import shutil
from PIL import Image, ImageDraw

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))
SORTIE = os.path.join(RACINE, 'out', 'blocs', 'marque', 'a')
PUBLIC = os.path.join(RACINE, 'public', 'blocs', 'marque', 'a')
CLES = os.path.join(RACINE, 'out', 'blocs', 'barrage', 'cles_v3')
os.makedirs(PUBLIC, exist_ok=True)
os.makedirs(os.path.join(SORTIE, 'essais'), exist_ok=True)

logo = Image.open(os.path.join(SORTIE, 'logo.png')).convert('RGB')


def rond(taille: int) -> Image.Image:
    """Logo réduit (Lanczos) et découpé en disque, bord adouci (masque dessiné 4 fois plus grand)."""
    img = logo.resize((taille, taille), Image.LANCZOS).convert('RGBA')
    masque = Image.new('L', (taille * 4, taille * 4), 0)
    ImageDraw.Draw(masque).ellipse((0, 0, taille * 4 - 1, taille * 4 - 1), fill=255)
    img.putalpha(masque.resize((taille, taille), Image.LANCZOS))
    return img


rond(400).save(os.path.join(SORTIE, 'avatar.png'))
for t in (320, 96, 40):
    rond(t).save(os.path.join(PUBLIC, f'avatar_{t}.png'))
shutil.copyfile(os.path.join(SORTIE, 'logo.png'), os.path.join(PUBLIC, 'logo.png'))

# planche de contrôle : les 3 tailles sur fil clair et fil sombre, et le 40 px grossi 8 fois (pixels nets)
controle = Image.new('RGB', (1000, 720), '#FFFFFF')
ImageDraw.Draw(controle).rectangle((500, 0, 1000, 720), fill='#000000')
for i in range(2):
    x = i * 500
    controle.paste(rond(320), (x + 20, 20), rond(320))
    controle.paste(rond(96), (x + 360, 20), rond(96))
    controle.paste(rond(40), (x + 360, 140), rond(40))
    gros = rond(40).resize((320, 320), Image.NEAREST)
    controle.paste(gros, (x + 20, 370), gros)
    moyen = rond(96).resize((288, 288), Image.NEAREST)
    controle.paste(moyen, (x + 350, 240), moyen)
controle.save(os.path.join(SORTIE, 'essais', 'avatar_tailles.png'))

# images de la vidéo du castor : une très jaune et une très sombre (essais du filigrane), la dernière (image de fin)
for source, cible in (('0440_S06_foret.png', '0440_S06_foret.png'), ('0305_S05_scrute.png', '0305_S05_scrute.png'), ('1147_S11_fin.png', 'derniere.png')):
    if os.path.exists(os.path.join(CLES, source)):
        shutil.copyfile(os.path.join(CLES, source), os.path.join(PUBLIC, cible))
print('avatar.png (400), avatar_320/96/40.png, logo.png et images de la vidéo copiés dans', PUBLIC)
