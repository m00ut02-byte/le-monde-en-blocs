# Rapport : test de rendu Remotion dans le cloud (claude.ai/code)

**Verdict : ce cloud ne peut pas rendre nos vidéos dans un temps raisonnable.** Il faut environ 25 s par image, soit **~14–15 h** pour les 2108 images de `PasDeTirLong`. Le test a été arrêté pendant l'étape 3 : aucune vidéo n'a été produite ni poussée.

## Machine
- `nproc` : **4** cœurs
- `free -h` : **15 Gi** de RAM au total (11 Gi libres au départ), pas de swap
- Pas de GPU ; Node v22.22.0, ffmpeg 6.1.1
- Remotion signale une limite mémoire cgroup aberrante (8,8 To) et retombe sur MemAvailable : simple avertissement, sans effet sur le rendu.

## Durées
| Étape | Durée |
|---|---|
| `bash tools/cloud/setup.sh` (apt + pip + `npm ci` + Chrome Headless Shell 99 Mo) | **32 s** |
| `python3 audio/pasdetir_mix.py` (mix.wav : −14 LUFS, 70,27 s) | **52 s** |
| Préparation du bundle Remotion | ~6 s |

## Temps par image (1080×1920, 30 i/s)
- `--gl=swangle --concurrency=1 --timeout=300000`, images 0–7 : **20 à 24 s par image** (183 s pour 8 images). La préparation de la scène three.js est rapide (moins de 40 ms par image) : c'est la rastérisation logicielle WebGL (SwiftShader) et la capture de l'image qui prennent tout le temps.
- `--gl=swangle --concurrency=4 --timeout=300000`, images 0–149 : 9 images en ~4 min, les 4 cœurs à ~100 %. Ça fait **~25 s par image en effectif** : la concurrence n'accélère presque rien, car le CPU est déjà saturé. Remotion estimait 55 min pour 150 images ; le rendu a été arrêté.
- Projection pour 2108 images : **~14–15 h**, bien au-delà du seuil de 2 h. Les étapes 4 et 5 (morceaux de 300 images, assemblage, vidéo finale) n'ont donc pas été faites.

## Problèmes rencontrés
1. **swangle avec le délai par défaut** (commande d'origine) : échec sur `TimeoutError: waiting for the page to render the React component failed: timeout 33000ms exceeded`. Avec 4 onglets en parallèle, la première image dépasse 30 s. Il faut ajouter `--timeout=300000`.
2. **`--gl=angle`** : échec immédiat, `THREE.WebGLRenderer: Error creating WebGL context` (GL_VENDOR = Disabled), car il n'y a pas de GPU.
3. Rien d'autre : l'installation et le mixage ont fonctionné du premier coup.

## Conclusion
Le cloud convient pour l'installation, le son, les tests et les petits aperçus de quelques images. Il ne convient pas au rendu complet des vidéos three.js : il faudrait une machine avec GPU, ou beaucoup plus de cœurs CPU (le temps baisse à peu près en proportion du nombre de cœurs).
