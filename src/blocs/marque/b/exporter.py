# Piste B — « Bloc-Notes » : fabrique la photo de profil ronde à partir du logo carré.
#
#   python src/blocs/marque/b/exporter.py
#
# Entrée : out/blocs/marque/b/logo.png (1080 x 1080, rendu de la composition MarqueBLogo).
# Sorties : out/blocs/marque/b/avatar.png (400 x 400, transparent hors du disque)
#           out/blocs/marque/b/avatar_controle.png (l'avatar à 40 et 96 px, taille réelle et agrandi,
#           sur fil clair et sombre : pour juger la lisibilité en tout petit)
#           public/blocs/marque/b/logo.png + avatar_320.png, avatar_96.png, avatar_40.png (pour la planche).
# Conseil : téléverser le logo CARRÉ sur les plateformes (elles recadrent elles-mêmes en rond).
import os
import shutil
from PIL import Image, ImageDraw

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
SORTIE = os.path.join(RACINE, 'out', 'blocs', 'marque', 'b')
PUBLIC = os.path.join(RACINE, 'public', 'blocs', 'marque', 'b')


def rond(logo: Image.Image, d: int) -> Image.Image:
    """Recadre en disque (bord adouci : masque dessine 2 fois plus grand) puis reduit a d pixels."""
    grand = logo.convert('RGBA')
    masque = Image.new('L', (grand.width * 2, grand.height * 2), 0)
    ImageDraw.Draw(masque).ellipse((0, 0, masque.width - 1, masque.height - 1), fill=255)
    grand.putalpha(masque.resize(grand.size, Image.LANCZOS))
    return grand.resize((d, d), Image.LANCZOS)


def controle(logo: Image.Image) -> Image.Image:
    """Planche de controle : 40 et 96 px en taille reelle puis agrandis (x8 et x4), sur clair et sombre."""
    planche = Image.new('RGB', (1560, 420), (255, 255, 255))
    for k, fond in enumerate([(255, 255, 255), (15, 15, 15)]):
        x0 = k * 780
        planche.paste(fond, (x0, 0, x0 + 780, 420))
        a40, a96 = rond(logo, 40), rond(logo, 96)
        tuile = Image.new('RGBA', (780, 420), fond + (255,))
        tuile.alpha_composite(a40, (20, 20))
        tuile.alpha_composite(a96, (20, 80))
        tuile.alpha_composite(a40.resize((320, 320), Image.NEAREST), (140, 50))
        tuile.alpha_composite(a96.resize((384, 384), Image.NEAREST), (480 - 100, 18))
        planche.paste(tuile.convert('RGB'), (x0, 0))
    return planche


def main() -> None:
    os.makedirs(PUBLIC, exist_ok=True)
    source = os.path.join(SORTIE, 'logo.png')
    logo = Image.open(source)
    assert logo.size == (1080, 1080), f'logo attendu en 1080 x 1080, trouve {logo.size}'
    avatar = rond(logo, 400)
    avatar.save(os.path.join(SORTIE, 'avatar.png'))
    assert avatar.getpixel((2, 2))[3] == 0 and avatar.getpixel((200, 200))[3] == 255, 'transparence du disque incorrecte'
    controle(logo).save(os.path.join(SORTIE, 'avatar_controle.png'))
    shutil.copyfile(source, os.path.join(PUBLIC, 'logo.png'))
    for d in (320, 96, 40):
        rond(logo, d).save(os.path.join(PUBLIC, f'avatar_{d}.png'))
    print('avatar.png (400 x 400) + avatar_controle.png + copies pour la planche : OK')


if __name__ == '__main__':
    main()
