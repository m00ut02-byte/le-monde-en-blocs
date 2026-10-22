# Notice « décors nature » : Vallee, ChaletInonde, CielNuages, Sentier (vidéo 3, les castors parachutés)

`npx tsc --noEmit -p .` passe pour ces fichiers. Vérifié sur images fixes avec des bouche-trous en pavés (pas avec les vraies briques des autres agents).

## Fichiers
- `src/blocs/parachute/decors/Vallee.tsx` : `Vallee`, `REPERES_VALLEE`, type `PropsVallee`
- `src/blocs/parachute/decors/Chalet.tsx` : `ChaletInonde`, `REPERES_CHALET`, type `PropsChalet`
- `src/blocs/parachute/decors/Ciel.tsx` : `CielNuages`, `REPERES_CIEL`, type `PropsCiel`
- `src/blocs/parachute/decors/Sentier.tsx` : `Sentier`, `REPERES_SENTIER`, type `PropsSentier`
- `src/blocs/parachute/decors/nature/` : `outils.ts` (grille à plancher, arbres, rochers, cubes colorés, teintes, `LOOK_DOREE`, `LOOK_MATIN`, `brumeRecul`), `relief.ts` (relief de la vallée, `Montagnes` en gros blocs), `terrainVallee.ts`, `terrainChalet.ts`, `texturesChalet.ts`, `nuages.ts` (`Nuages`, `anneauNuages`, `geometrieNuage`)
- `src/blocs/parachute/tests/TestDecorsNature.tsx` : composition `ParachuteTestDecorsNature` (300 images)

Conventions : 1 unité = 1 m, Y en haut, +X = est, +Z = sud. Lacets en degrés : 0 = regarde +Z, 90 = +X. Tous les décors se posent tels quels dans un `<Stage>`, sans position. Dans les quatre, la caméra conseillée est au SUD et regarde vers le NORD (même massif, même soleil d'un plan à l'autre). Tout est mémorisé au niveau du module : aucun maillage reconstruit à l'image.

## 1. Vallee (S02, S10, S11)

```tsx
import { Vallee, REPERES_VALLEE as RV } from '../decors/Vallee';
const cam = mixCam(RV.cameras.s02Debut, RV.cameras.s02Fin, u);
<Stage width={1080} height={1920} cam={cam} look={RV.look('doree', cam)} frame={f} {...RV.ombres(cam)}>
  <Vallee barrage={0} />
  {/* caisses : RV.prairie.poses[n] (y = 0) */}
</Stage>
```
Origine = centre de la prairie d'atterrissage, dessus de l'herbe à y = 0. La vallée court du nord (elle se referme sur les sommets rocheux) au sud. Zone détaillée en cubes d'une unité : x −120…120, z −232…152 ; au-delà, montagnes en gros blocs de 5.

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `barrage` | 0 → 1 | 0 | le petit barrage neuf : 6 tronçons qui surgissent un par un (des berges vers le milieu, de 0 à 0,72), puis la retenue monte d'un bloc (de 0,5 à 1) |
| `lointain` | booléen | true | montagnes en gros blocs |
| `semis` | booléen | true | fleurs et touffes d'herbe |
| `nuages` | booléen | true | nuages en blocs au-dessus des sommets |

`REPERES_VALLEE` :
- `prairie` : `centre [0,0,0]`, `rayonX 24`, `rayonZ 40` (ellipse parfaitement plane, sans arbre ni rocher ni herbe haute), `y 0`, `poses` (14 points `V3` en spirale, du centre vers les bords), `premierPose [-6.5,0,30.5]` (bas du cadre de S02)
- `ruisseau` : `x(z)` (x du lit pour −232 ≤ z ≤ 152), `trace` (60 points de la surface, du nord au sud), `demiLargeur 2.6`, `yAmont −0.125` (à fleur de prairie, z < 58), `yAval −1.125`, `zSeuil 58`, `miseALEau` (berge est de la prairie, ≈ [31.3,0,8.5]), `nage` (milieu du lit au même endroit), `miseALEauSud`
- `barrage` : `centre` (milieu de la crête, ≈ [−27.9,1,92]), `courant` (≈ [−0.41,0.91]) et `travers` (≈ [0.91,0.41]) en (x, z), `bouts`, `longueur 21`, `yCrete 1`, `capAmont` (≈ 156 : lacet d'un personnage sur la crête tourné vers la retenue), `castor` et `castor2` (sur la crête), `mondo` (berge ouest, y = 0), `retenue` (milieu), `ySurface(barrage)` (−1,125 → −0,125), `z 92`
- `arbreARonger` (place libre au bord de l'eau pour l'arbre qui tombe en S10), `sommets()` (cimes des 8 plus hauts sommets), `hauteurSol(x, z)`, `zoneDetail`
- `looks { doree, matin }`, `look(nom, cam)` (recale la brume sur la distance caméra → cible), `ombres(cam)` (props d'ombres du Stage)
- `cameras` :

| Nom | pos → cible, focale | Usage |
|---|---|---|
| `s02Debut` | [−14,92,168] → [4,30,−70], 58° | grand recul : prairie en bas, ruisseau qui serpente, forêt, sommets et ciel dans le quart haut |
| `s02Fin` | [−12,70,142] → [4,22,−70], 58° | la même, descendue et avancée |
| `s10` | [−17,3.6,30] → [6,2.6,−4], 50° | au ras de la prairie, vers le nord-est ; forêt, versant brumeux, ciel |
| `s10Large` | [−22,11,46] → [6,1.5,−6], 52° | plus haut : toute la prairie, le ruisseau à droite |
| `s11Pose` | [3.5,1.5,9.5] → [0,2.6,0], 50° | atterrissage au centre, légère contre-plongée |
| `s11Barrage` | ≈ [−38.9,4.6,105.7] → [−24.6,2.4,85.8], 46° | dernière image : depuis l'aval, barrage au premier plan, retenue, prairie fleurie, forêt |

## 2. ChaletInonde (S03)

```tsx
import { ChaletInonde, REPERES_CHALET as RC } from '../decors/Chalet';
<Stage width={1080} height={1920} cam={RC.cameras.s03} look={RC.look} frame={f} {...RC.ombres}>
  <ChaletInonde niveau={n} f={f} />
  <Castor at={RC.castor} yaw={RC.castorLacet} … />
</Stage>
```
Origine = milieu du seuil de la porte, sol à y = 0. Chalet de rondins : x −3,5…3,5, z −6…0, pignon et porte au sud, cheminée de pierre à l'ouest, tas de bois à l'est, faîte à y ≈ 6,8. Ponton à l'est de la porte (axe x = 6,6, z 1,2 → 13,2, tablier à y = 0,84), clôture à l'ouest. Barrage de castors en arc derrière le chalet (z ≈ −13,5 au milieu, crête à y = 2), hutte dans le lac à l'ouest.

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `niveau` | 0 → 1 | 0 | surface de l'eau de y = 0,25 (les pieds dans l'eau) à y = 0,875 (un cran contre la porte, ponton à fleur d'eau) |
| `f` | image | image courante | balancement des objets flottants |
| `flottants` | booléen | true | tonneau, chaise, seau, planche, deux bûches, barque (ils suivent le niveau) |
| `lointain` | booléen | true | montagnes et nuages |

`REPERES_CHALET` : `porte [0,0,0]` ; `chalet { x0, x1, z0, z1, faite }` ; `yEau(niveau)` ; `castor` (crête dégagée, ≈ [5.5,2,−13.3]), `castorLacet 35`, `castor2` (≈ [8.5,2,−13.1]), `castorTalus` (talus côté lac) ; `habitant [2.6,0,4.6]` (pieds au fond, eau aux mollets puis à mi-cuisse), `habitantProfond [1.5,−1,14.5]` (eau à la taille) ; `etiquette [0,7.9,−3]` ; `barrage { z(x), yCrete, bouts }` ; `hutte` ; `ponton { x, y, debut, bout }` ; `flottants` (x, z de chacun) ; `look` (après-midi d'été, soleil au sud-ouest à 29°) ; `ombres { shadowSize 34, shadowCenter [2,1,−2] }` ; `cameras` : `s03` [11,3.8,27] → [2,3.2,−3], 46° (pignon au soleil, mur est à l'ombre, barrage et castor à droite, sommet et ciel en haut, ponton et eau en bas) ; `s03Fin` [10.2,3.3,24] → [1.9,3,−3], 46° ; `large` [16,9,30] → [0,1.5,−5], 50°.

## 3. CielNuages (S01, S11)

```tsx
import { CielNuages, REPERES_CIEL as RK } from '../decors/Ciel';
<Stage width={1080} height={1920} cam={RK.cameras.s01} look={RK.looks.doree} frame={f} {...RK.ombres}>
  <CielNuages f={f} />
  {/* la caisse du héros à l'origine : c'est le décor qui défile vers le haut */}
</Stage>
```
Le sujet reste à l'origine ([0,0,0] = dessous de la caisse). Contenu, du plus près au plus loin, à sa vraie distance (parallaxe réelle) : 10 lambeaux tout proches sur les côtés (|x| ≥ 5,2 : jamais devant le sujet), 8 cumulus à 30-125 unités, 11 à 170-710, un banc de 9 nuages fixe sur l'horizon, et en bas du cadre le paysage (vallée, ruban du ruisseau, forêt, sommets rocheux en gros blocs de 16).

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `f` | image | image courante | défilement quand `descente` est absente |
| `vitesse` | unités / s | 6 | vitesse de descente |
| `descente` | unités | f / 30 × vitesse | hauteur déjà descendue (prioritaire) : pour figer, ralentir, accélérer |
| `altitude` | unités | 430 | hauteur de la caméra au-dessus du fond de vallée ; la baisser fait monter les sommets dans le cadre |
| `paysage` | booléen | true | paysage du bas du cadre |
| `lambeaux` | booléen | true | lambeaux de nuage proches |

`REPERES_CIEL` : `sujet [0,0,0]` ; `looks { doree, matin }` (ceux de la vallée, brume reculée à 7 000) ; `vitesse 6` ; `parachutes` (3 places libres à l'arrière-plan : [−7.5,3.5,−13], [8.5,−1.5,−19], [4,9,−34]) ; `avion { de [−70,30,−58], a [80,36,−74] }` ; `ombres { shadowSize 12, shadowCenter [0,2,0] }` ; `cameras` : `s01` [1.3,−0.5,7.6] → [0,1,0], 44°, flou 1,2 (une caisse de 1,2 de large fait 38 % de la largeur) ; `s01Haut` [1.6,−1.6,9.5] → [0.6,7.5,−8], 50° (bascule vers l'avion) ; `s11` [−1.6,0.2,11.5] → [0.4,1.6,0], 46° ; `s11Plongee` [−2,5,12] → [0.5,0.2,0], 50°.

## 4. Sentier (S05)

```tsx
import { Sentier, REPERES_SENTIER as RS } from '../decors/Sentier';
<Stage width={1080} height={1920} cam={RS.cameras.large} look={RS.look} frame={f} {...RS.ombres}>
  <Sentier />
  <Mule at={RS.ligne.point(x)} yaw={RS.ligne.cap(x)} … />
</Stage>
```
Sentier de terre battue de 3,4 de large le long de X, à y = 0 ; on marche vers +X (la droite de l'écran). Au nord : talus de 1 à 4 (ressauts de roche, herbe sèche, conifères), épaule, puis le vide, les sommets et le ciel. Au sud (côté caméra) : replat herbeux d'une dizaine d'unités, puis la pente.

Props : `lointain` (défaut true), `semis` (défaut true).

`REPERES_SENTIER` : `ligne { depart, arret, sortie, fuite, point(x, dz?), cap(x), largeur 3.4 }` avec `depart` = point(−13), `arret` = point(0) ≈ [0,0,0.67], `sortie` = point(15), `fuite` = point(30) ; l'axe ondule (z entre −3 et 3), toujours passer par `point(x)` ; `garde` = point(−3,2) ; `hauteurSol(x, z)` ; `look` (plein soleil, soleil à 34° venu de la gauche) ; `ombres { shadowSize 30, shadowCenter [0,1,0] }` ; `cameras` : `large` [2.6,2.7,19.5] → [0.3,2,0], 42° (8 unités de large au niveau du sentier) ; `caisse` [1.4,1.9,6.2] → [0,1.3,0.6], 34°, flou 2,5 ; `fuite` [1.5,2.8,21] → [6,2,0], 44°.

## Lumières
| Look | Soleil (azimut, hauteur) | Usage |
|---|---|---|
| `REPERES_VALLEE.looks.doree` / `REPERES_CIEL.looks.doree` | −58° (ouest-sud-ouest), 17° | S01, S02 : heure dorée, ombres longues vers le nord-est |
| `REPERES_VALLEE.looks.matin` / `REPERES_CIEL.looks.matin` | 55° (sud-est), 16° | S10, S11 : matin frais, brume bleu pâle |
| `REPERES_CHALET.look` | −48°, 29° | S03 |
| `REPERES_SENTIER.look` | −68°, 34° | S05 |

Le relief est bas au sud-est et au sud-ouest pour laisser passer ces soleils rasants : ne pas tourner le soleil vers le nord, l'est ou l'ouest plein (la prairie passerait à l'ombre des crêtes). Feuillage des trembles : vert (look.feuillage = 0).

## Images de contrôle (`out/blocs/parachute/decors-nature/`)
- `visite/f010 … f299.png` : la visite de la composition (S01, S02, S03, S05, S10, S11)
- `v1_…` à `v9_…` : les itérations (v1 à v4 : relief et brume de la vallée ; v5 à v9 : ciel, chalet, sentier, barrage)
- Mode exploration : `npx remotion still src/index.ts ParachuteTestDecorsNature x.png --gl=angle --log=error --props='{"vue":"vallee"|"ciel"|"chalet"|"sentier","cam":{"pos":[…],"target":[…],"fov":50},"look":"doree"|"matin","barrage":1,"niveau":1,"altitude":300,"f":40,"nus":true}'`

## Limites connues
- **Vallee** : au-delà de la zone détaillée, les versants sont en blocs de 5 (raccord visible de près : ne pas poser la caméra hors de x −110…110, z −220…140). Le fond de vallée est en terrasses d'un bloc hors de l'ellipse d'atterrissage. Pas de nappe de brume au sol : la brume est celle de distance du Stage (un essai de nappes translucides a été retiré, il se lisait comme des vitres). `barrage` entre 0,5 et 1 : la retenue monte d'un seul tenant. Quelques touffes de roseaux restent émergées dans la retenue.
- **s10** : le tiers bas est de la prairie (fleurs, touffes) ; y poser une caisse ouverte au premier plan (le banc d'essai en met une en [−11.5,0,22.5]).
- **ChaletInonde** : caméras basses seulement (au-dessus de y ≈ 12 on voit le bord du terrain, 124 × 124). Le castor sur le barrage est petit avec `s03` (≈ 45 px) : resserrer vers `s03Fin` ou plus près pour son geste. Toit en gradins (pas de pente lisse), porte fixe (elle ne s'ouvre pas). À `niveau` 1 le ponton est juste sous la surface.
- **CielNuages** : le paysage est en blocs de 16 (grossier si on baisse `altitude` sous 200) ; pour l'approche finale de S11, couper ou fondre vers `Vallee`. Les nuages ne projettent pas d'ombre. Sous `altitude` 430 et la caméra `s11`, les sommets occupent le bas du cadre jusqu'à y ≈ 1150 : la remonter si le sujet doit se détacher sur le ciel.
- **Sentier** : décor de 128 × 96, pensé pour des caméras au sud qui regardent vers le nord, à moins de 25 unités du sentier ; les sommets du fond sont des colonnes de roche dans la brume. Le sentier est plat (y = 0 partout).
- Les quatre décors n'ont pas été essayés avec Mondo ni avec les vraies briques (castor, garde, mule, caisse) : positions et échelles réglées sur des pavés.
- Coût : une image fixe de `Vallee` se rend en 25 à 35 s, lancement de Remotion compris (non mesuré sur une séquence longue).
