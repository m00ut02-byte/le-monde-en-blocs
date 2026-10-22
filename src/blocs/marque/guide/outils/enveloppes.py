# -*- coding: utf-8 -*-
"""Enveloppe sonore des phrases de la voix, pour caler les lèvres de Mondo (src/blocs/marque/guide/levres.ts).

Pour chaque fichier public/blocs/<video>/voix/Lxx.wav : le niveau (RMS) par image à 30 i/s, normalisé de 0 à 1
(1 = le 95e centile de la phrase). Écrit src/blocs/marque/guide/enveloppes.json, indexé par le champ `fichier`
de voix.json. À relancer si la voix est refaite : une enveloppe dont la durée ne correspond plus à voix.json est
ignorée par levres.ts (les lèvres retombent alors sur le seul minutage des mots).

Usage : python src/blocs/marque/guide/outils/enveloppes.py [video ...]      (défaut : pyramide)
"""
import json
import os
import sys

import numpy as np
from scipy.io import wavfile

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..', '..'))
SORTIE = os.path.join(RACINE, 'src', 'blocs', 'marque', 'guide', 'enveloppes.json')
FPS = 30


def enveloppe(chemin):
    sr, x = wavfile.read(chemin)
    x = x.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    pas = sr / FPS
    n = int(np.ceil(len(x) / pas))
    # fenêtre de 1,5 image centrée sur l'image : assez fine pour voir une consonne fermée
    e = np.zeros(n)
    for i in range(n):
        a = int(max(0, (i - 0.25) * pas))
        b = int(min(len(x), (i + 1.25) * pas))
        if b > a:
            e[i] = np.sqrt(np.mean(x[a:b] ** 2))
    ref = np.percentile(e, 95) or 1.0
    return [round(float(min(1.0, v / ref)), 2) for v in e], len(x) / sr


def main():
    videos = sys.argv[1:] or ['pyramide']
    data = {}
    if os.path.exists(SORTIE):
        with open(SORTIE, encoding='utf-8') as fh:
            data = json.load(fh)
    for video in videos:
        with open(os.path.join(RACINE, 'src', 'blocs', video, 'voix.json'), encoding='utf-8') as fh:
            voix = json.load(fh)
        for ligne in voix['lignes']:
            chemin = os.path.join(RACINE, 'public', ligne['fichier'])
            if not os.path.exists(chemin):
                print('absent :', chemin)
                continue
            e, duree = enveloppe(chemin)
            data[ligne['fichier']] = {'duree_s': round(duree, 3), 'fps': FPS, 'niveau': e}
            print(ligne['id'], ligne['fichier'], len(e), 'images')
    with open(SORTIE, 'w', encoding='utf-8') as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(',', ':'))
    print('écrit', SORTIE)


if __name__ == '__main__':
    main()
