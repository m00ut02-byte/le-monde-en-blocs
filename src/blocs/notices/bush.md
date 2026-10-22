# Notice « bush » : le décor d'extérieur de la vidéo 4 (le wombat et ses cubes)

Un coin de bush du sud-est de l'Australie, UN seul décor pour S01, S02, S03, S04 et S11 : eucalyptus (troncs crème qui pèlent, houppiers gris-vert ajourés), herbe sèche blonde en touffes, terre ocre, granit gris, fougères (au sol et arborescentes), mimosas en fleur, collines boisées au loin. `npx tsc --noEmit -p .` passe. Vérifié sur images fixes et sur la visite de 300 images, avec des bouche-trous en pavés (pas avec le vrai wombat, les vrais cubes ni Mondo).

## Fichiers
- `src/blocs/wombat/decors/Bush.tsx` : `Bush`, `REPERES_BUSH`, type `PropsBush`
- `src/blocs/wombat/decors/bush/textures.ts` : atlas de tuiles propre au décor (`atlasBush`, `M` = matières, `BLOCS`) ; le kit n'est pas modifié
- `src/blocs/wombat/decors/bush/mailleur.ts` : `mailler(grille, { cellule, texels, origine, teinte })` (faces visibles + ombrage des recoins, cellules de taille libre), `fusionner(poses)`, `matiereBush()`
- `src/blocs/wombat/decors/bush/arbres.ts` : `eucalyptus(graine, 'pres' | 'loin')`, `fougere(graine, stipe, envergure)`, `mimosa(graine, taille)`, `troncCouche(graine, L, d)` (géométries mémorisées, pied en (0, 0, 0))
- `src/blocs/wombat/decors/bush/pierres.ts` : `dalle`, `souche`, `bombee`, `arche`, `profilBombee`, `BOMBEE_DIM`
- `src/blocs/wombat/decors/bush/terrain.ts` : relief, sentier, placement, `getTerrainBush()` (tout est construit une fois par onglet)
- `src/blocs/wombat/decors/bush/lumieres.tsx` : `CREPUSCULE`, `NUIT`, `AUBE`, `LOOKS_BUSH`, type `LumiereBush`, `Lune`, `DIR_LUNE`
- `src/blocs/wombat/tests/TestBush.tsx` : composition `WombatTestBush` (300 images)

## Emploi
```tsx
import { Bush, REPERES_BUSH as RB } from '../decors/Bush';
const cam = RB.cameras.s01;
<Stage width={1080} height={1920} cam={cam} look={RB.look('crepuscule', cam)} frame={f} {...RB.ombres(cam)}>
  <Bush lumiere="crepuscule" />
  <Wombat at={RB.vedette.wombat} yaw={RB.vedette.wombatLacet} … />
</Stage>
```
Conventions : 1 unité = 1 m, Y en haut, +X = est, +Z = sud, lacets en degrés (0 = regarde +Z, 90 = +X). Le décor se pose tel quel, sans position. **Origine = centre de la pierre plate vedette, au sol.** Le sol est à y = 0 dans toute la clairière (bande de 6 m de part et d'autre du sentier).

| Prop de `Bush` | Type | Défaut | Rôle |
|---|---|---|---|
| `lumiere` | `'crepuscule' \| 'nuit' \| 'aube'` | `'crepuscule'` | ne règle que la lune et les nuages ; le look se passe au `Stage` |
| `lune` | 0 → 1 | 1 de nuit, 0 sinon | force de la lune (pour fondre deux looks avec `mixLook`) |
| `lointain` | booléen | true | plaine et collines boisées au-delà de la zone détaillée |
| `semis` | booléen | true | touffes d'herbe, cailloux, écorces tombées |
| `nuages` | booléen | oui sauf de nuit | nuages en blocs |

## Plan du décor
La clairière court d'ouest en est. Le sentier (terre battue, 2 m de large) sort du terrier, passe devant la pierre plate, longe la souche, la seconde pierre et la pierre bombée, puis serpente vers l'est.

| Élément | Position (x, z) | Cotes |
|---|---|---|
| Pierre plate vedette | (0, 0) | dessus à y = 0,35 ; 1,3 × 0,6 (utile 1,15 × 0,48), grand axe le long de X |
| Place du wombat de S01 | (−0,8, 0,85) | devant la pierre, à gauche ; lacet conseillé −30 |
| Terrier | seuil (−3,5, −2), tunnel vers −Z sur 4 m | bouche en arche 0,84 × 0,87 dans un talus de 2 m (x de −11 à −1,5, au nord de z = −2) |
| Souche | (5,6, 1,15) | dessus à y = 0,45 ; diamètre 0,6 ; une esquille dépasse au bord nord |
| Seconde pierre | (8,8, 1,0) | dessus à y = 0,35 ; 0,9 × 0,6 |
| Pierre bombée | (13,4, −1,6) | 1,7 × 1,04 au sol ; calotte plate à y = 0,5 de dx = −0,22 à +0,51 ; pente ronde vers −X |
| 7 piédestaux lointains | le long du sentier, x de 18 à 37 | pierres et souches, dessus de 0,3 à 0,6 |

## `REPERES_BUSH`
- `vedette` : `dessus` [0, 0.35, 0], `yDessus`, `longueur`, `largeur`, `rangee` (4 places de cube, centre du DESSOUS, d'ouest en est : x = −0,15 ; 0,07 ; 0,29 ; 0,51), `vitrine` (= `rangee[1]`), `wombat`, `wombatLacet` (−30), `touffe` (pied de la touffe mâchonnée).
- `souche` : `dessus` [5.6, 0.45, 1.15], `rayon` 0,3, `arret` (pivot du wombat, cap 90, pattes avant sur le bord), `cube` (place du cube, côté est du dessus).
- `pierre` : `dessus` [8.8, 0.35, 1.0], `longueur`, `largeur`, `arret`, `cube`.
- `marche` : ligne de S03, d'ouest en est : `cap` 90, `depart` [1.6, 0, 1.3], `souche` (arrêt), `contourneSouche` (2 points, par le sud), `pierre` (arrêt), `contournePierre`, `sortie` [12.6, 0, 1.3], `points` (les 9 points dans l'ordre).
- `bombee` : `centre`, `yDessus` 0,5, `demiLargeur` 0,85, `zCrete`, `boulette` (départ, point de la SURFACE, dx = −0,28), `cube` (dx = +0,42, sur la calotte), `profil(dx)`, `pente(u)` (surface de 0 = départ à 1 = bord au sol ; y ajouter le rayon de la boulette), `chute`, `herbe` (touffes hautes où elle disparaît), `wombat2 { arrivee, renifle, lacet: −90 }`.
- `piedestaux` : 10 entrées `{ nom, type: 'pierre' | 'souche', dessus: V3, demi }` d'ouest en est : `souche`, `pierre`, `bombee`, puis `p4` … `p10`. La pierre vedette n'y est pas.
- `terrier` : `seuil`, `fond`, `lacet` 180, `largeur`, `hauteur`, `chemin` (5 points depuis la place du wombat de S01 jusqu'au fond).
- `sentier` : `axe` (tous les points), `point(s)` et `cap(s)` (s mètres après la pierre bombée), `largeur`.
- `hauteurSol(x, z)`, `zoneDetail` (x −46…98, z −60…44), `lune` (direction de la lune visible).
- `looks { crepuscule, nuit, aube }`, `look(nom, cam?)` (recule la brume en grand recul), `ombres(cam)` (`shadowSize`, `shadowCenter`).

## Lumières
| Look | Lumière (azimut, hauteur) | Caractère |
|---|---|---|
| `crepuscule` | soleil −92° (plein ouest), 10° | doré, ombres très longues vers l'est, brume dorée ; à gauche des caméras qui regardent le nord |
| `nuit` | lumière 215°, 34° ; lune VISIBLE à 187°, 15° | bleu clair, étoiles, exposition 1,5 et forte lumière d'ambiance : tout reste lisible |
| `aube` | soleil 96° (plein est), 8° | rosée, brume proche (7 → 170), le soleil se lève au bout de la clairière |

Aucun arbre à moins de 6 m de l'axe de la clairière : les deux soleils rasants l'enfilent. Au nord du sentier, une trouée sans arbre (« échappée ») laisse voir le ciel et la lune ; les eucalyptus proches restent, la lune passe sous leurs houppiers.

## Caméras conseillées (`REPERES_BUSH.cameras`)
| Nom | pos → cible, focale | Cadre |
|---|---|---|
| `s01` | [0.4, 0.72, 7.1] → [−0.3, 0.3, 0.3], 36°, flou 2,6 | gros plan au ras du sol : wombat à gauche (≈ 45 % de la largeur avec le pavé), rangée de cubes à droite, haut du cadre calme (ciel, bois lointain) pour le hook |
| `s02Vitrine` | [−0.45, 0.62, 1.2] → cube n° 2, 26°, flou 3 | le cube fait 55 % de la largeur |
| `s02Recul` | [−11.5, 3.6, 4.2] → [6, 0.6, −0.4], 50° | grand recul vers l'est : pierre plate, souche, pierre, sentier jalonné |
| `s03Souche`, `s03Pierre` | [5.2 ou 8.5, 0.95, 8.6] → [idem, 0.62, 1.2], 44° | plan moyen de profil, lune en haut à gauche |
| `s03Large` | [7, 1.25, 11.6] → [7.1, 0.7, 1.1], 44° | les deux piédestaux |
| `s04` | [13.5, 0.85, 5.6] → [13.5, 0.6, −1.6], 48° | frontal, pierre bombée au centre, lune en haut à gauche |
| `s11Recul` | comme `s02Recul` | soleil levant en haut à droite |
| `s11Premier` | [3.4, 1.25, 3.9] → [−1.7, 0.45, −0.5], 42° | pierre plate à droite, terrier au fond à gauche |

## Images de contrôle (`out/blocs/wombat/bush/`)
- `visite.mp4`, `visite_planche.png` : la visite ; `v7_s01.png`, `v7_s02Recul.png`, `v7_s04.png`, `v7_s11Recul.png` : état final en pleine taille ; `v2_planche.png` … `v7_planche.png` : les itérations.
- Mode exploration : `npx remotion still src/index.ts WombatTestBush x.png --frame=30 --gl=angle --log=error --props='{"vue":"s04","lumiere":"nuit","cam":{"pos":[…],"target":[…],"fov":40},"nus":true}'` (`vue` = nom d'une caméra ; `nus` = sans bouche-trous ; `brut` = sans effets).

## Limites connues
- Caméras prévues au sud (elles regardent le nord) ou à l'ouest (elles regardent l'est), à moins de 8 m de haut. Rien n'est construit au sud de z = 44 ; au-delà de la zone détaillée le relief est en cases de 8 m (grossier vu de haut).
- Le relief est en gradins d'un mètre hors de la clairière ; la pierre bombée est en gradins de 5 cm (elle se lit comme une pierre à degrés de très près).
- De nuit, la lumière vient de 28° plus à l'ouest et de plus haut que la lune visible (triche assumée) ; les eucalyptus du nord posent des ombres en travers du sentier.
- Au crépuscule le soleil est rasant : le DESSUS des pierres est éclairé par le ciel (gris-mauve), seuls les flancs ouest sont dorés. Avec `s02Vitrine`, le fond est une fougère et le talus.
- `s01` et `s04` : le tiers bas est du sentier et de l'herbe rase, floue en `s01` ; aucun objet n'y est posé (c'est la zone des sous-titres).
- `s11Premier` : le talus occupe une large bande du cadre.
- Les arrêts `souche.arret` et `pierre.arret` supposent des pattes avant à 0,42 devant le pivot : à recaler sur `reperesWombat`.
- Coût : une image fixe en 26 s, lancement compris ; la visite de 300 images en 50 s (`--concurrency=2`). Deux images identiques à caméra fixe (pas de clignotement mesuré).
