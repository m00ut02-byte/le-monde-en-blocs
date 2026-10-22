# Vidéo complète « le plus grand barrage de castors » — contrat commun des agents

## Le but
Un short vertical d'environ 40 s (1080×1920, 30 i/s) en **style blocs façon Minecraft** (textures maison), entièrement rendu en code (Remotion + Three.js), pour lancer une chaîne d'explainers série « ANIMAUX ». L'utilisateur a jugé le test de 10 s « vraiment qualitatif » et veut s'en servir pour se démarquer des chaînes de motion design qui se ressemblent toutes : **le niveau doit être au-dessus du test, partout**.

Le test de 10 s existe : `src/blocs/castor/` (lire `src/blocs/castor/CONTRAT.md` pour le kit, les conventions et les pièges ; vidéo `out/blocs/barrage_castor_v2.mp4`, planche `out/blocs/barrage_castor_v2_planche.png`). On réutilise son monde, son castor, son habillage et ses sons, et on corrige ses défauts.

Les faits sont validés par l'utilisateur : ne pas les re-vérifier, ne pas les modifier.

## Storyboard (minutage calculé par `timing.ts` à partir de `voix.json`)
| Plan | Chapitre | Image | Voix |
|---|---|---|---|
| S01 | C1 | Hook : gros plan, le castor claque sa bûche (repris du test) | L01 « Ce barrage de castors se voit depuis l'espace. » |
| S02 | C1 | Grand recul continu vers le ciel (repris du test, amélioré) | (fin de L01) |
| S03 | C1 | Vue satellite, ligne de mesure qui suit l'arc → « 800 m » (repris du test) | L02 « 800 mètres : le plus long du monde. » |
| S04 | C2 | La caméra continue de monter : la Terre entière en blocs (globe), le point du barrage minuscule, un « ? » | L03 « Et pourtant, personne ne le connaissait. » |
| S05 | C2 | 2007 : un chercheur en blocs devant son écran, il zoome sur l'image satellite, se fige, se penche, pointe l'écran (surprise) | L04 « En 2007, un chercheur le repère… sur Google Earth. » |
| S06 | C3 | Carte du Canada en blocs (diorama), zoom vers un repère au fond du parc Wood Buffalo ; forêt à perte de vue, aucune route | L05 « Il est perdu au fond du parc Wood Buffalo, sans route ni sentier. » |
| S07 | C3 | Construction : le castor ronge un arbre qui tombe, porte des branches, tasse la boue ; gros plan sur les dents orange qui brillent (fer) | L06 « Pour le bâtir : des branches, de la boue… et des dents orange, durcies au fer. » |
| S08 | C3→C4 | Vue en coupe de la hutte : chambre au sec, tunnel d'entrée sous l'eau, réserve de branches ; l'hiver arrive, la glace se forme en surface, l'entrée reste sous l'eau | L07 « Le but : un lac assez profond pour que l'entrée de la hutte reste sous l'eau, même sous la glace. » |
| S09 | C4 | Accéléré 1980 → 1990 : compteur d'années, saisons qui défilent (neige, printemps, automne), le barrage pousse d'un bout à l'autre ; les castors grandissent et se succèdent (générations) | L08 « En 1980, il n'existait pas. 10 ans plus tard, il était là. » + L09 « Bâti par des générations de castors. » |
| S10 | C5 | 2014 : un petit humain en blocs (explorateur) patauge dans le marais, moustiques, arrive sur le barrage, lève les bras ; le castor le regarde, perplexe | L10 « Le premier humain à marcher dessus ? C'était en 2014. » |
| S11 | C5 | Gros plan : le castor regarde la caméra, clin d'œil (repris du test) ; l'image de fin doit pouvoir boucler sur S01 | — |

## Corrections obligatoires tirées du test
1. **Lisibilité de la police** : en Pixelify Sans, le « C » se lit « O » (« OE BARRAGE », « L'ESPAOE »). Tout texte doit être vérifié lettre par lettre en taille téléphone (C/O/G/Q/E/É).
2. **Jamais de plan « figurines »** (le plan famille du test) : en plan moyen, le sujet occupe au moins 25 % de la largeur ; pas de masse sombre sans fonction dans le cadre ; pas d'avant-plan vide ; pas de personnages qui se chevauchent ou se traversent.
3. **L'eau doit se lire comme de l'eau** sous tous les angles : couleur selon la profondeur (berges claires, fond sombre), reflets et scintillement du soleil, jamais « miroir mauve » en rasant ni « aplat bleu marine » vu du ciel.
4. **Barrage** : plus de « moquette » répétitive : variété de textures (bâtons, boue, pierres, bûches).
5. **Pas de trou** de plus de 0,8 s sans voix NI mouvement NI son marquant.
6. **Sous-titres** : jamais à cheval sur une coupe ; jamais sur un visage.
7. **Musique** : sur 40 s, une musique discrète est nécessaire (synthèse locale soignée), sous la voix.

## Goûts de l'utilisateur (non négociables)
- **Jamais de personnage figé** : écrasement/étirement 15-20 %, anticipation, rebonds amortis, suivi décalé, regards et clignements fréquents, petits effets (poussière, éclats), caméra qui vit.
- Personnages **simples**, grand visage pixel lisible, expressions par textures.
- Lumière soignée = le levier n° 1 : soleil bas, ombres douces, ombrage des recoins, brume, halo, profondeur de champ en gros plan.
- Gratuit et local : aucun téléchargement, aucune API, aucun service en ligne, aucun paquet à installer.

## Le kit et les conventions
Tout est décrit dans `src/blocs/castor/CONTRAT.md` (kit `src/blocs/kit/*`, caméra pure, rig de pavés, règles de déterminisme, comment rendre une image). Rappels :
- Tout est une fonction pure du numéro d'image ; pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame`.
- Rendu : `--gl=angle` obligatoire. Pendant la construction (plusieurs agents en même temps sur la même machine), utiliser `--concurrency=2` pour les rendus de plusieurs images.
- `VoxelWorld` met désormais les maillages en cache par grille : réutiliser la MÊME instance de `Grid` (mémorisée au niveau du module) d'un plan à l'autre.
- 1 bloc = 1 unité, Y vers le haut ; un personnage regarde +Z à yaw 0.
- Polices installées : `@fontsource/pixelify-sans`, `silkscreen`, `press-start-2p`, `rubik`, `lilita-one`.

## Minutage (`src/blocs/barrage/timing.ts`)
- `VOIX` (phrases placées dans le temps, avec `mots` et `affiche` = texte des sous-titres), `SHOTS` (S01…S11), `CHAPITRES` (C1…C5), `DURATION`, `motAt(id, i)` (image globale du i-ème mot d'une phrase), type `Cue`.
- Tant que `voix.json` est provisoire (`"provisoire": true`), les durées sont estimées ; après l'agent voix, elles sont exactes. **Ne jamais coder un numéro d'image en dur** : tout doit suivre SHOTS / VOIX.

## Organisation de l'écran (calques 2D par-dessus la 3D)
- Pastille de série en haut à gauche (y ≈ 130-200). Hook en haut pendant S01-S02 (y ≈ 300-750).
- Sous-titres : bande y ≈ 1180-1420. Les visages et l'action principale ne doivent pas être dans cette bande pendant que la voix parle (cadrer le sujet entre y ≈ 500 et 1150 en gros plan).
- Safe zone : 120 px en haut, 350 px en bas, 140 px à droite.

## Qui fait quoi
| Agent | Fichiers (ne touche qu'aux tiens) | Composition de test |
|---|---|---|
| voix (Sonnet) | `public/blocs/barrage/voix/*`, `src/blocs/barrage/voix.json` | — |
| eau + matières (kit) | `src/blocs/kit/*` (API stable : ne rien casser, seulement ajouter/améliorer) | `BarrageTestEau` → `barrage/tests/TestEau.tsx` |
| humain | `src/blocs/persos/*` | `BarrageTestHumain` → `barrage/tests/TestHumain.tsx` |
| castor (actions en plus) | `src/blocs/castor/Castor.tsx`, `src/blocs/castor/perso/*` (API existante conservée) | `BarrageTestCastor` → `barrage/tests/TestCastor.tsx` |
| géo (globe, carte) | `src/blocs/geo/*` | `BarrageTestGeo` → `barrage/tests/TestGeo.tsx` |
| décors spéciaux | `src/blocs/barrage/decors/*` | `BarrageTestDecors` → `barrage/tests/TestDecors.tsx` |
| sons (bibliothèque + musique) | `audio/barrage_sons.py`, `public/blocs/barrage/son/*`, `src/blocs/barrage/sons.json` | — |
| habillage | `src/blocs/barrage/Habillage.tsx` (+ `barrage/habillage/*`) | `BarrageTestHabillage` → `barrage/tests/TestHabillage.tsx` |
| chapitre Cn | `src/blocs/barrage/chapitres/Cn.tsx` (+ `chapitres/cn/*`) | `BarrageCn` (déjà déclarée) |
| mixage (Sonnet) | `audio/barrage_mix.py`, `public/blocs/barrage/mix.wav` | — |
| assemblage | `src/blocs/barrage/BarrageLong.tsx` | `BarrageLong` |

Ne pas modifier `src/Root.tsx` ni `timing.ts` (sauf l'agent d'assemblage, et seulement les écarts `GAP`).

## Vérifier son travail (obligatoire)
- Une image : `npx remotion still src/index.ts <Composition> out/blocs/barrage/<nom>.png --frame=<n> --gl=angle --log=error`, puis la REGARDER (outil Read) et corriger.
- Une planche : `npx remotion render src/index.ts <Composition> out/blocs/barrage/<nom>.mp4 --gl=angle --concurrency=2 --log=error` puis `ffmpeg -y -v error -i <mp4> -vf "fps=4,scale=216:-1,tile=6x4" -frames:v 1 <planche>.png`.
- Juger sans complaisance : « film tourné dans un monde Minecraft avec un shader pack », pas « jeu mobile ».

## Décisions de l'utilisateur (10/10/2026) — elles priment sur tout le reste
- Chaîne : **« LE MONDE EN BLOCS »**, mascotte **Mondo** (module `src/blocs/marque`).
- Voix : ElevenLabs par l'API (prise validée : `public/blocs/barrage/voix_eleven/narration.mp3`).
- Fin de marque : la prise « À demain ! » **choisie par l'utilisateur est la n° 2**, copiée sous le nom canonique `public/blocs/marque/voix/a_demain.mp3`. **Utiliser CE fichier** pour la fin de marque de toutes les vidéos (et non `a_demain_1.mp3`).
- Comptes créés : YouTube, Instagram et TikTok, même nom « Le monde en blocs », même identifiant **@lemondeenblocs** partout (à utiliser dans le kit de publication ; ne pas l'incruster dans l'image sans demande).
