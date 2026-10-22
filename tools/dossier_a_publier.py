"""Fabrique le dossier propre « A PUBLIER/<numéro> - <nom>/ » d'une vidéo de la chaîne « Le Monde en Blocs ».

Le dossier ne contient QUE ce qu'il faut pour poster : la vidéo, la miniature, et un fichier texte par plateforme
(titre + description ou légende + hashtags, prêts à copier-coller), plus le commentaire à épingler.
Les fichiers de travail restent dans out/blocs/<vidéo>/ : on ne va plus y chercher quoi que ce soit pour publier.

Usage : python tools/dossier_a_publier.py <fiche.json>
La fiche (voir tools/a_publier/03_castors_parachutes.json) donne : numero, nom, video, miniature, titre,
youtube {description, hashtags, credit}, instagram {legende, hashtags, alt}, tiktok {legende, hashtags}, commentaire.
"""
import io
import json
import os
import shutil
import sys

TRAIT = '=' * 60


def bloc(titre, texte):
    return f'{TRAIT}\n{titre}\n{TRAIT}\n{texte.strip()}\n\n'


def main(chemin):
    f = json.load(io.open(chemin, encoding='utf-8'))
    dossier = os.path.join('A PUBLIER', f"{f['numero']:02d} - {f['nom']}")
    os.makedirs(dossier, exist_ok=True)
    shutil.copyfile(f['video'], os.path.join(dossier, 'video.mp4'))
    shutil.copyfile(f['miniature'], os.path.join(dossier, 'miniature.png'))

    def ecrit(nom, contenu):
        io.open(os.path.join(dossier, nom), 'w', encoding='utf-8-sig', newline='\r\n').write(contenu)

    y, i, t = f['youtube'], f['instagram'], f['tiktok']
    ecrit('1 - YouTube.txt',
          bloc('TITRE', f['titre'])
          + bloc('DESCRIPTION (tout coller dans le champ Description)', y['description'] + '\n\n' + y['hashtags'] + '\n\n' + y['credit'])
          + bloc('RÉGLAGES', "Miniature : miniature.png\nAudience : à choisir dans le formulaire (conçue pour les enfants : oui ou non)\nContenu modifié ou synthétique : lire la question telle qu'elle s'affiche (voix de synthèse, image animée stylisée)"))
    ecrit('2 - Instagram.txt',
          bloc('LÉGENDE (tout coller dans le champ Légende du Reel)', i['legende'] + '\n\n' + i['hashtags'])
          + bloc('COUVERTURE', 'miniature.png')
          + bloc('TEXTE ALTERNATIF (Paramètres avancés > Accessibilité)', i['alt']))
    ecrit('3 - TikTok.txt',
          bloc('LÉGENDE (tout coller dans le champ Description)', t['legende'] + '\n\n' + t['hashtags'])
          + bloc('COUVERTURE', 'miniature.png'))
    ecrit('4 - Commentaire à épingler.txt', bloc('À POSTER PUIS ÉPINGLER SUR LES TROIS PLATEFORMES', f['commentaire']))
    print('écrit :', dossier)
    for n in sorted(os.listdir(dossier)):
        print('  ', n)


if __name__ == '__main__':
    main(sys.argv[1])
