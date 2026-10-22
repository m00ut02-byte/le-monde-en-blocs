# Rapport : test de rendu Remotion en local (laptop ASUS VivoBook)

**Verdict : oui, ce laptop peut rendre nos vidéos grâce à sa carte graphique intégrée, à condition de surveiller la chaleur.** `PasDeTirLong` (2108 images) a été rendue en **30 min**, contre ~15 h estimées dans le cloud, puis le son a été ajouté. Le premier rendu complet, sans protection, a fait couper le PC par surchauffe (seuil critique : 99,85 °C). Avec une pause automatique à 93 °C, la vidéo complète passe sans incident et sans perte de vitesse. Réglage à garder : `--gl=angle --concurrency=1`.

## Machine
- ASUS VivoBook 15 X515DA, Windows 11 Pro 64 bits (build 26200). Les mises à jour KB5127690 et KB5127648 se sont installées pendant le test, au redémarrage qui a suivi la coupure.
- Processeur : AMD Ryzen 3 3250U, **2 cœurs / 4 threads**, 2,6 GHz (3,5 GHz en boost).
- RAM : 4 Go DDR4-3200 (une seule barrette), dont **3,5 Go utilisables** : 0,5 Go sont réservés à la carte graphique. Seulement 0,4 Go étaient libres au départ : l'appli Claude prend 1 à 1,6 Go, le client Shadow environ 0,2 Go. La mémoire engagée est montée jusqu'à 9,8 Go, grâce au fichier d'échange géré par Windows.
- Carte graphique : **AMD Radeon intégrée (Vega 3, 0x15D8)**, 0,5 Go dédiés + 1,7 Go partagés. Pilote 27.20.11044.5003 du 19/11/2020, DirectX 12 (niveau 12_1). Pas de carte NVIDIA, donc pas de `nvidia-smi`.
- Disque : SSD NVMe 256 Go, **105 Go libres**.
- Chaleur : la zone thermique ACPI (`\_TZ.THRM`) est déjà à **83–88 °C presque au repos**. Son **seuil critique (`_CRT`) est 373 K, soit 99,85 °C** : à ce seuil, Windows coupe la machine sur-le-champ.
- Sur secteur, plan « AMD Ryzen Balanced », mise en veille sur secteur au bout de 45 min d'inactivité.

## Installation et préparation
| Étape | Durée |
|---|---|
| Git 2.55.0 et Python 3.11.4 | déjà installés |
| Node.js 24.22.1 LTS : zip officiel, empreinte SHA-256 vérifiée, installé dans le profil sans droits admin, ajouté au PATH utilisateur | 19 s |
| ffmpeg 9.0.1 (winget, `Gyan.FFmpeg.Essentials`) | 41 s |
| `pip install numpy scipy pillow requests` | 67 s |
| Connexion GitHub (dépôt privé, fenêtre Git Credential Manager) | 69 s |
| `git clone` (1,24 Go, 2907 fichiers) | 233 s |
| `npm ci` (358 paquets, 301 Mo) | 279 s |
| Chrome Headless Shell de Remotion (120 Mo) | 16 s |
| `python audio/pasdetir_mix.py` (mix.wav : −14,00 LUFS, crête −1,10 dBTP, 70,267 s = 2108 images) | 100 s (cloud : 52 s) |

## La carte graphique est-elle utilisée ?
- `npx remotion gpu` échoue, avec ou sans `--gl` : `net::ERR_FAILED at chrome://gpu`. Le navigateur de rendu de Remotion (chrome-headless-shell) n'a pas la page `chrome://gpu`.
- `npx remotion gpu --chrome-mode=chrome-for-testing --gl=angle` fonctionne (il télécharge Chrome for Testing en 27 s) : **WebGL: Hardware accelerated**. Canvas, Compositing, Rasterization et WebGPU sont aussi accélérés.
- Une sonde a été lancée dans le navigateur de rendu lui-même, avec exactement les options de Remotion, avec un petit banc d'essai : un shader plein écran 1080×1920, avec lecture des pixels.

| `--gl` | Moteur WebGL réellement utilisé | Banc d'essai |
|---|---|---|
| (aucun) | SwiftShader (logiciel) | 464 ms |
| **angle** | **AMD Radeon (0x15D8), Direct3D 11** | **25 ms** |
| vulkan | Microsoft Basic Render Driver (logiciel) : Vulkan ne marche pas avec ce pilote de 2020 | 287 ms |
| swangle | SwiftShader (logiciel) | 436 ms |

**Il faut toujours passer `--gl=angle`.** Sans cette option, Chrome rend en logiciel, 18 fois plus lentement au banc d'essai.

## Temps par image : essais de 30 images
Réglages communs : 1080×1920, 30 i/s, images 0–29, `--muted --timeout=300000`.

| Réglage | Durée totale | 1re image à | Régime établi | RAM libre min | Chrome max | Temp. max |
|---|---|---|---|---|---|---|
| angle, concurrence 2 (1er essai, cache webpack vide) | 158 s | ~135 s | ~0,6 s/image | 16 Mo | 1,0 Go | 96 °C |
| angle, concurrence 2 | 95 s | 68 s | 0,69 s/image | 15 Mo | 1,3 Go | 97 °C |
| **angle, concurrence 1** | **85 s** | **60 s** | **0,60 s/image** | 77 Mo | 0,8 Go | 96 °C |
| angle, concurrence 4 | 263 s | 142 s | **5,05 s/image** | 3 Mo | 1,5 Go | 93 °C |

- **Concurrence 4 est à proscrire.** La RAM sature (9,5 Go de mémoire engagée pour 3,5 Go de RAM) et le PC se fige environ 100 s.
- **vulkan et swangle n'ont pas été essayés en rendu réel.** angle n'a ni échoué ni été lent, et la sonde montre que ces deux modes rendent en logiciel : 11 à 18 fois plus lents que angle au banc d'essai.
- **Meilleur réglage : `--gl=angle --concurrency=1`.** C'est le plus rapide et le moins gourmand en RAM. Le GPU est le facteur limitant : il tourne à 64–100 % pendant le rendu des images.
- La préparation prend 1 à 2 min par rendu : bundle webpack, copie du dossier `public` (1,6 Go), ouverture de Chrome.

## Vidéo complète (2108 images)
L'essai donnait 2108 × 0,60 s ≈ 21 min, plus ~1 min de préparation. C'est sous 1 h 30, le rendu complet a donc été lancé.

| Tentative | Résultat | Rythme | Température |
|---|---|---|---|
| 1 — sans protection thermique | **PC coupé** à l'image 1425/2108, après 20 min | 0,82 s/image | 87–98 °C, puis **100,1 °C** juste avant la coupure |
| 2 — pause automatique à 93 °C, reprise sous 85 °C | **Vidéo complète en 29,9 min**, préparation (1 min 26 s) incluse | 0,81 s/image pauses comprises, 0,64 s hors pauses | moy. 87 °C, max 96,1 °C ; 55 pauses, 6 min en tout |

- **Assemblage du son** (4 s) : `ffmpeg -i video_muet.mp4 -i public/blocs/pasdetir/mix.wav -c:v copy -c:a aac -b:a 192k -shortest video.mp4`.
- **Fichier produit** : `out/blocs/pasdetir/local/video.mp4`, 70,27 s, H.264 1080×1920 30 i/s + AAC 48 kHz stéréo, 126 Mo. Il n'est pas versionné, car `out/` est ignoré par git.
- **Contrôle de l'image.**
  - Luminosité mesurée sur les 2108 images : aucune image noire.
  - Seul saut brusque, aux images 2075–2076 : c'est le flash voulu de l'impact sur le bouton « ABONNE-TOI », dans la fin de marque.
  - Planche de 10 images vérifiée à l'œil : scènes, sous-titres et habillage corrects.
- **La pause ne casse pas le rendu.** Le rendu est suspendu pendant la pause. Ce mécanisme a aussi été testé avec une pause forcée de 20 s en plein rendu : le rendu repart et finit normalement.
- **La protection ne ralentit pas le rendu.** Sans elle, le processeur se bridait déjà tout seul entre 95 et 100 °C : sa fréquence tombait par moments à 15 % de la fréquence de base. Le rythme est le même avec ou sans : 0,82 contre 0,81 s/image.
- **RAM** : 273 Mo libres en moyenne, avec des creux à quelques Mo, sans blocage en concurrence 1.

## Problèmes rencontrés
1. **Surchauffe : le PC s'est coupé pendant le premier rendu complet.** Le capteur a lu 100,1 °C, au-dessus du seuil critique de 99,85 °C.
   - **Ce n'est pas la mise à jour.** Aucun redémarrage n'avait été demandé avant la coupure, il n'y a pas eu d'écran bleu, et les mises à jour en attente se sont installées au démarrage suivant.
   - **Une surveillance lente arrive trop tard.** La température monte de ~9 °C en 1 s dès que la charge reprend. Seule une pause du rendu bien avant le seuil protège la machine : température lue chaque seconde, pause à 93 °C, reprise sous 85 °C.
2. **Dépôt privé.** Ce laptop n'avait pas d'identifiants GitHub pour `m00ut02-byte`. La connexion a été faite via la fenêtre Git Credential Manager et reste désormais mémorisée dans Windows.
3. **Node.js absent**, et son installeur MSI demande les droits admin. Il a été installé depuis le zip officiel dans `%LOCALAPPDATA%\Programs\nodejs`, avec le PATH utilisateur.
4. **npm 11 (fourni avec Node 24) ne lance plus les scripts d'installation non approuvés.** Il affiche un avertissement pour esbuild 0.28.1. Esbuild fonctionne quand même : le bundle Remotion et `pasdetir_mix.py` passent. Si besoin un jour : `npm install-scripts approve esbuild`.
5. **`npx remotion gpu` ne marche qu'avec `--chrome-mode=chrome-for-testing`** (voir plus haut).
6. **Sans `--gl=angle`, le rendu est logiciel** (SwiftShader). `--gl=vulkan` retombe aussi en logiciel avec ce pilote AMD de 2020.
7. **La mémoire est l'autre limite.** Pendant le rendu, l'appli Claude prend 1,6 Go de mémoire privée, Chrome 1,2 Go et l'encodeur ffmpeg 0,6 Go. Windows échange beaucoup avec le disque, sans bloquer en concurrence 1.
8. **La mise en veille sur secteur arrive au bout de 45 min d'inactivité** : un rendu de nuit serait coupé. Pendant le test, un maintien d'éveil temporaire a été demandé, sans modifier aucun réglage.
9. **Avertissements sans conséquence** : `THREE.Clock` déprécié, et le warning X4122 du compilateur de shaders D3D.

## Rendu de nuit : ce qu'on peut attendre
- **Débit mesuré** : ~24 s de rendu par seconde de vidéo, plus ~1 min 30 fixe par vidéo. Une vidéo de 70 s prend donc **~30 min**. Sur une nuit de 8 h, cela fait 16 vidéos au maximum : **compter 10 à 12**, pour garder de la marge si une vidéo est plus lourde ou si la pièce est plus chaude.
- **Indispensable :**
  1. `--gl=angle --concurrency=1` et la protection thermique (pause à 93 °C, reprise sous 85 °C).
  2. Désactiver la mise en veille sur secteur et laisser le capot ouvert. Dans les Paramètres : Système > Alimentation et batterie > Écran, veille et veille prolongée, choisir « Jamais » sur secteur. En commande : `powercfg -change -standby-timeout-ac 0`.
  3. Windows Update redémarre en dehors des « heures d'activité », donc la nuit. Il faut régler les heures d'activité pour couvrir la nuit, ou suspendre les mises à jour pendant les semaines de production.
- **Pour aller plus vite (moins de pauses) :**
  - **Refroidir** : surface dure, arrière surélevé ou support ventilé, aérations nettoyées. 83–88 °C presque au repos, ce n'est pas normal pour ce processeur : de la poussière est probable.
  - **À essayer : plafonner le processeur à 99 % sur secteur.** Cela coupe le boost et ses pics de chaleur, alors que le rendu dépend surtout du GPU. Réglage : Options d'alimentation > Modifier les paramètres avancés > Gestion de l'alimentation du processeur > État maximal du processeur.
  - **Faire le bundle une seule fois par nuit** (`npx remotion bundle`), puis rendre chaque vidéo depuis ce dossier, car la commande de rendu accepte un dossier de bundle. Gain : environ 1 min par vidéo. Pas encore testé ici.
- **L'appli Claude peut rester ouverte** : les temps ci-dessus ont été mesurés avec elle. Fermer le client Shadow libère ~0,2 Go.
- **Les scripts de surveillance du test sont hors du dépôt** (relevés toutes les 5 s, pause thermique). On peut en faire un outil de rendu de nuit.

## Et l'abonnement Shadow ?
- **Faisable sur le laptop** : le rendu final des vidéos (de nuit), le mixage audio (`audio/*_mix.py`) et les voix ElevenLabs, un service en ligne. Il faut seulement recréer le fichier `.env` à la racine du projet, avec `ELEVENLABS_API_KEY=...`, copié depuis le PC Shadow ou créé dans le compte ElevenLabs.
- **Lent sur le laptop** : l'aperçu des scènes 3D dans Remotion Studio, et les sessions Claude Code (l'appli prend 1 à 1,6 Go de RAM).
- **Pas faisable sur le laptop** : les voix Kyutai, qui ne sont plus utilisées, et le détourage SAM2 via ComfyUI (`tools/sam2_mask.py`). Les deux demandent une vraie carte graphique.

## Comparaison
| | Cloud (sans GPU, 4 cœurs, 15 Go) | Laptop (GPU intégré, 2 cœurs, 3,5 Go) |
|---|---|---|
| Temps par image | ~25 s (swangle) | 0,60 s sur les 30 premières images ; 0,81 s sur la vidéo entière, pauses comprises |
| PasDeTirLong (2108 images) | ~14–15 h (estimé, rendu non fait) | **29,9 min** (rendu réel), + 4 s pour le son |
| Limite | le CPU | la chaleur (seuil critique 99,85 °C), puis la RAM |

Aucun code source n'a été modifié. Seul ce rapport est ajouté ; `mix.wav` et les vidéos de `out/` ont été régénérés, mais git les ignore.
