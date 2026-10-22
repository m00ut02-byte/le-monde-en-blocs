# Test « barrage de castors » — contrat de travail entre agents

## Le but
Une vidéo verticale de ~10 s (1080×1920, 30 i/s) en **style blocs façon Minecraft** (textures maison, pas les assets du jeu), entièrement rendue en code (Remotion + Three.js), pour répondre à 4 questions :
1. la lumière fait-elle « film » (look shader pack, diorama) ou « jeu mobile » ?
2. le personnage en blocs est-il **vivant** ?
3. le hook accroche-t-il dès la 1re seconde ?
4. combien ça coûte (temps) pour 10 s ?

Sujet : « Ce barrage de castors se voit depuis l'espace » (barrage du parc national Wood Buffalo, Canada, ~800-850 m selon les sources ; la vidéo dit « environ huit cents mètres », repéré sur images satellite).

## Storyboard (minutage réel dans `timing.ts` — v2 : 8,7 s, B resserré à 1,3 s, hook écrit = phrase L1)
| Plan | Image | Voix |
|---|---|---|
| A (0–1,4 s) | Gros plan : le castor héros pose/claque une bûche sur le barrage (anticipation, écrasement, poussière, micro-secousse caméra). Texte du hook à l'écran dès l'image 0. Bandeau couleur « série animaux ». | « Ce barrage de castors se voit depuis l'espace. » |
| B (1,4–4 s) | Un seul grand recul continu vers le ciel : le barrage s'allonge, le lac apparaît derrière, la forêt boréale autour. | (fin de L1) |
| C (4–6,5 s) | Vue satellite (de dessus) : cadre « satellite » discret, une ligne de mesure se trace le long du barrage jusqu'à « 800 m » (`MESURE_M`). | « Environ huit cents mètres de long. » |
| D (6,5–8,7 s) | Retour au barrage, plan moyen : plusieurs castors (grands, moyens, petits = générations) qui travaillent : portent des branches, nagent, tassent la boue. | « Bâti par des générations de castors. » |
| E (8,7–10 s) | Gros plan : le héros se tourne vers la caméra, fier, clin d'œil. | — |

## Goûts de l'utilisateur (obligatoires)
- **Jamais de personnage figé** : écrasement/étirement 15-20 %, anticipation avant chaque action, rebonds amortis, suivi décalé (tête, queue), regards et clignements fréquents, petits effets (poussière, éclats), caméra qui vit légèrement.
- Personnage **simple** à grand visage lisible (visage en pixels, expressions par changement de texture).
- Lumière soignée : c'est LE levier de qualité (soleil bas, ombres douces, ombrage des recoins, brume, halo léger, profondeur de champ en gros plan).
- Gratuit et local uniquement : pas de téléchargement, pas d'API, pas de service en ligne.

## Le kit (ne PAS modifier `src/blocs/kit/*` — si un changement du kit est nécessaire, le décrire dans ton rapport final)
- `kit/textures.ts` : atlas de tuiles pixel 16×16 (`getAtlas`, `tileUV`, `TILES`), `pixelTexture(w, h, (x,y)=>'#hex'|null)` pour les persos, `rnd(seed,x,y,salt)`, `hex`.
- `kit/voxel.ts` : `Grid(sx,sy,sz)` (`get/set/fill/top`), blocs `B.{air,grass,dirt,stone,sand,log,spruce,mud,branches,water,gravel,aspen,dam,reeds,coarse,birch,snow}`, `buildMeshes` (faces visibles + occlusion des recoins par sommet).
- `kit/World.tsx` : `<VoxelWorld grid={g} position? tint? />` (géométrie construite une fois par grille, mémorisée), eau transparente séparée.
- `kit/noise.ts` : `hash2`, `vnoise`, `fbm` (déterministes).
- `kit/camera.ts` : type `Cam {pos,target,fov,roll?,focus?,bokeh?,up?}`, `camKeys(f, [[frame, Cam, ease?], …])`, `mixCam`, `shake`, `project(cam, point, W, H)` → coordonnées écran (pour les calques 2D qui suivent un point 3D).
- `kit/Stage.tsx` : `<Stage width height cam look? shadowSize? shadowCenter? raw?>` = ThreeCanvas + soleil à ombres douces qui suivent la caméra + ciel dégradé + reflets du ciel + brume + effets (profondeur de champ via `cam.bokeh`/`cam.focus`, halo, tons ACES, vignette). `GOLDEN_HOUR` = look par défaut (type `Look`).
- `kit/rig.tsx` : `<Joint at rot(deg, ordre YXZ) scale>` (pivot) + `<Box size at skin|color fallback>` (pavé texturé, une texture par face possible : px,nx,py,ny,pz(avant),nz) + `squash(s)` (écrasement à volume constant).
- `src/anim/motion.ts` : `kf(f, [[frame, valeur, ease?]…])`, `E` (easings), `wobble/wobbleCos` (rebond amorti), `noise`, `bump`, `blinkAt`, `saccade`, `deg`.

## Conventions du monde
- 1 bloc = 1 unité, Y vers le haut, coin (0,0,0) de la grille à l'origine du monde.
- Le barrage suit **l'axe X** ; le lac (amont) est du côté **+Z**, l'aval du côté **−Z**.
- Un personnage regarde vers **+Z** quand sa rotation Y vaut 0.
- Taille du castor héros ≈ 1,2 bloc de long (comme un animal de Minecraft).
- Échelle « trichée » : le barrage fait ~200-260 blocs de long mais on affiche « 800 m » (personne ne compte les blocs).

## Règles techniques
- Tout est une **fonction pure du numéro d'image** : pas de `Math.random`, pas de `Date`, pas d'animation par `useFrame` (le Stage s'occupe de la caméra). Aléatoire = `random()` de remotion ou `kit/noise`.
- Lire le minutage dans `timing.ts` (`SHOTS`, `VOIX`, `BEATS`) — jamais de numéro d'image en dur pour les événements partagés.
- Budget du monde : grille ≤ 420×64×420, viser < 600 000 faces visibles (le maillage est reconstruit dans chaque onglet de rendu).
- Ne pas installer de paquet, ne pas modifier `src/Root.tsx` (les compositions de test sont déjà déclarées), ne pas toucher aux fichiers des autres agents.
- Polices installées (OFL, locales) : `@fontsource/pixelify-sans`, `@fontsource/silkscreen`, `@fontsource/press-start-2p`, `@fontsource/rubik`, `@fontsource/lilita-one` (import CSS, puis attendre le chargement avec `delayRender` + `document.fonts.load`).

## Vérifier son travail (obligatoire)
- Une image : `npx remotion still src/index.ts <Composition> out/blocs/<nom>.png --frame=<n> --gl=angle --log=error` (≈ 1 min, dont 40 s de préparation). Puis **regarder l'image** (outil Read) et corriger.
- Plusieurs images d'un coup : `npx remotion render src/index.ts <Composition> out/blocs/<nom>.mp4 --gl=angle --frames=<a>-<b> --concurrency=4 --log=error`, puis planche : `ffmpeg -y -v error -i out/blocs/<nom>.mp4 -vf "fps=4,scale=270:-1,tile=6x3" -frames:v 1 out/blocs/<nom>_planche.png`.
- `--gl=angle` est indispensable (GPU) ; sans lui la 3D est lente ou vide.

## Qui fait quoi (fichiers)
| Agent | Fichiers | Composition de test |
|---|---|---|
| monde + caméra | `castor/monde.ts` (`getMonde()`), `castor/camera.ts` (`camAt(f)`), `castor/look.ts` (`LOOK`) | `CastorTestMonde` → `castor/tests/TestMonde.tsx` |
| castor | `castor/Castor.tsx` (+ `castor/perso/*`) | `CastorTestPerso` → `castor/tests/TestCastor.tsx` |
| habillage | `castor/Habillage.tsx` | `CastorTestHabillage` → `castor/tests/TestHabillage.tsx` |
| voix | `public/blocs/castor/voix/*`, `castor/voix.json` | — |
| son | `audio/castor_son.py`, `public/blocs/castor/son/*`, `castor/son.json`, `out/blocs/castor_audio.wav` | — |
| assemblage | `castor/BarrageCastor.tsx`, `castor/timing.ts` | `BarrageCastor` |
