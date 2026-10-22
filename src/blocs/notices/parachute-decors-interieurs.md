# Notice « décors intérieurs » de la vidéo 3 (castors parachutés) : Hangar, TerrainAviation, MaquetteRoute, TableStudio

Quatre décors, tous des CONTENUS DE SCÈNE à poser dans un `<Stage>` du kit avec leur look. Tout est construit une fois par onglet (géométries et textures mémorisées au niveau du module) ; les props ne font que bouger, montrer ou mettre à l'échelle. `npx tsc --noEmit -p .` passe.

## Fichiers
- `src/blocs/parachute/decors/Hangar.tsx` : `Hangar`, `REPERES_HANGAR`, `LOOK_HANGAR`, type `PropsHangar`
- `src/blocs/parachute/decors/Terrain.tsx` : `TerrainAviation`, `REPERES_TERRAIN`, `LOOK_TERRAIN`, type `PropsTerrain`
- `src/blocs/parachute/decors/Maquette.tsx` : `MaquetteRoute`, `REPERES_MAQUETTE`, `LOOK_MAQUETTE_ROUTE`, type `PropsMaquette`
- `src/blocs/parachute/decors/TableStudio.tsx` : `TableStudio`, `REPERES_TABLE`, `LOOK_TABLE`, type `PropsTableStudio`
- `src/blocs/parachute/decors/interieurs/outils.tsx` : outils réutilisables (voir la fin)
- `src/blocs/parachute/tests/TestDecorsInterieurs.tsx` : composition `ParachuteTestDecorsInterieurs` (300 images, bouche-trous à la place des personnages et objets)

Conventions : 1 unité = 1 m, Y en haut, la caméra est toujours du côté +Z et regarde vers −Z ; un personnage à lacet 0 regarde la caméra. `V3 = [x, y, z]`, `Cam` = type du kit.

## 1. Hangar (S06)
```tsx
<Stage width={1080} height={1920} cam={REPERES_HANGAR.cameras.plan} look={LOOK_HANGAR} {...REPERES_HANGAR.ombres}>
  <Hangar f={f} porte={p} />
  <TasParachutes position={REPERES_HANGAR.tas.centre} />
  <Humain at={REPERES_HANGAR.garde.embrasure} yaw={REPERES_HANGAR.garde.lacet} tenue="garde" />
</Stage>
```
| Prop | Défaut | Rôle |
|---|---|---|
| `f` | 0 | image courante : la poussière dérive dans les rais |
| `porte` | 0 | 0 (fermée) → 1 (ouverte de 104° vers le dehors, charnière à droite). La lumière entre avec elle : vraie tache de soleil au sol (ombres portées), nappes de lumière, lueur de rebond |
| `rais` | 1 | force des rais et de la poussière (0 = aucun) |
| `accessoires` | true | caisses, bidons, rayonnage de sacs, échelle, cocarde, lanterne |
| `dehors` | true | paysage surexposé vu par la porte |
| `appoint` | true | trois lampes d'appoint ; sans elles l'intérieur est presque noir |

Sol à y = 0. Salle : x −8 … 8, mur du fond à z = −7, ouverte derrière la caméra (z = 14), murs de 5,5, faîte à 8,5. Le soleil est DERRIÈRE le mur du fond (azimut −172°, hauteur 22°) : il passe par les fentes entre les planches, par la lucarne du pignon et par la porte.

`REPERES_HANGAR` :
- `salle` `{ x0 -8, x1 8, zFond -7, zAvant 14, hMur 5.5, hFaite 8.5 }`
- `tas` `{ centre [-1.5, 0, -4.4], rayon 2.1, hauteur 3.6, versPorte [0.86, 0, -0.5], etiquette [-1.5, 2.4, -2.4] }` : place LIBRE (rien du décor dans ce rayon)
- `porte` `{ x0 0.4, x1 3.2, hauteur 3.8, z -7, seuil [1.8, 0, -7], charniere [3.2, 0, -7], angleMax 104, pose(porte) → { angle, poignee } }`
- `garde` `{ dehors [1.5, 0, -8.2], embrasure [1.7, 0, -6.6], enseveli [0.9, 0, -5.4], lacet 0 }` ; `ampoule [0.9, 3.0, -5.4]`
- `lucarne`, `fentes` (x des fentes éclairées), `soleil`, `tacheSoleil { debut, fin }`
- `cameras` : `plan` `[0.5, 2.3, 9.6] → [0.3, 2.75, -7]`, 40° (LE plan fixe : tas à gauche, porte à droite, charpente en haut, tache de soleil en bas) ; `serre` `[1.0, 2.0, 3.6] → [0.7, 2.25, -7]`, 38° ; `large` `[0.8, 2.6, 13.4] → [0.2, 3.2, -7]`, 50°
- `ombres` `{ shadowSize 12, shadowCenter [0, 2.5, 1] }` (à garder : les fentes de 4 à 11 cm restent nettes)

## 2. TerrainAviation (S08, S09)
```tsx
const cam = REPERES_TERRAIN.cameras.s08Large;
<Stage width={1080} height={1920} cam={cam} look={LOOK_TERRAIN} {...REPERES_TERRAIN.ombres(cam)}>
  <TerrainAviation f={f} />
</Stage>
```
| Prop | Défaut | Rôle |
|---|---|---|
| `f` | 0 | manche à air, touffes du premier plan, dérive des nuages |
| `vent` | 0.7 | 0 (la manche pend) → 1 (tendue) |
| `croix` | true | croix de toile blanche du point de chute |
| `herbe` | true | brins d'herbe en blocs (instances) et touffes animées du premier plan |
| `nuages`, `montagnes` | true | nuages en blocs à trois profondeurs ; chaîne lointaine |

Le POINT DE CHUTE est à l'origine, l'herbe à y = 0 sur tout le terrain. Au fond (−Z) : piste (z −19 … −11), hangar rouge (centre [13, 0, −40]), clôture (z = −46), forêt, montagnes. Look : après-midi d'été, soleil de trois quarts à gauche (azimut −62°, hauteur 34°).

`REPERES_TERRAIN` : `chute [0,0,0]`, `ySol 0`, `yLacher 9`, `rayonLibre 2.6`, `garde { s08 [3.1,0,-1.3], s09Depart [3.4,0,-0.6], s09Fin [1.75,0,0.1], lacet -35 }`, `castor { sortie [-0.3,0,0.9], arret [-1.3,0,1.5] }`, `manche { pied [-6.2,0,-8.5], haut [-6.2,5.4,-8.5] }`, `hangar`, `cloture`, `piste`, `zone { x0 -40, x1 40, z0 -44, z1 30 }` (plat, utilisable), `ombres(cam)`.
Caméras :
- `s08Large` `[0.9, 1.25, 11.8] → [0.15, 0.6, 0]`, 52° : croix vers y ≈ 1050, horizon vers y ≈ 880, la caisse entre par le haut
- `s08Serre` `[0.6, 1.25, 7.6] → [-0.1, 0.85, 0]`, 44°, flou 1,2
- `s09Ras` `[1.2, 0.8, 5.0] → [0.05, 0.55, 0]`, 30°, flou 4,5 : touffes au premier plan (tiers bas), caisse au centre, fond flou
- `s09Fin` `[0.9, 0.78, 4.4] → [0, 0.6, 0]`, 27°, flou 5

## 3. MaquetteRoute (S04)
```tsx
const m = REPERES_MAQUETTE.montagnesPour(u);
<Stage width={1080} height={1920} cam={REPERES_MAQUETTE.camera(u, m)} look={LOOK_MAQUETTE_ROUTE} {...REPERES_MAQUETTE.ombres}>
  <MaquetteRoute f={f} pointille={u} montagnes={m} />
</Stage>
```
| Prop | Défaut | Rôle |
|---|---|---|
| `f` | 0 | pulsation de la tête du pointillé |
| `pointille` | 1 | 0 → 1 : tracé de tirets rouges (chaque tiret naît avec un bond) ; il suit la route jusqu'à u ≈ 0,27 puis survole les montagnes jusqu'au fanion jaune de la vallée |
| `montagnes` | 1 | 0 (plaine) → 1 (dressées) : 6 tronçons qui poussent d'ouest en est avec dépassement ; le tracé reste toujours au-dessus du relief du moment |
| `table` | true | table de bois de `geo` sous la maquette |
| `tete` | true | cube lumineux au bout du tracé |

Table à y = 0, sol de la maquette à y = 3 ; x de 0 (lac) à 132 (vallée), z de −30 à 30. Lac centré en [13, 3, −2], chalet en [25, 3, 4], fin de route et barrière rayée en x ≈ 50, montagnes de x = 52 à 100 (jusqu'à 15 de haut), vallée au-delà.

`REPERES_MAQUETTE` : `emprise`, `lac`, `chalet { centre, faite }`, `finRoute [50, 3, -0.8]`, `panneau [51.1, 6.2, -0.8]`, `etiquette [61, 16, -6]` (ancrage conseillé de « AUCUNE ROUTE »), `montagnes { x0, x1, hauteur, sommet }`, `vallee { but, centre }`, `trace { longueur ≈ 92, uFinRoute ≈ 0.27, uEntreeMonts 0.3, uSortieMonts 0.82 }`, `tete(u, montagnes = 1) → V3`, `montagnesPour(u)` (pousse conseillée : commence un peu avant le panneau), `camera(u, montagnes?) → Cam` (lac et chalet plein cadre à u = 0, puis elle prend la tête en chasse, se rapproche sur les montagnes, s'arrête sur la vallée ; projeter `tete(u)` avec `project` pour un calque 2D), `cameras { debut, fin, ensemble }`, `ombres { shadowSize 56 }`.

## 4. TableStudio (S07)
```tsx
<Stage width={1080} height={1920} cam={REPERES_TABLE.cameras.plan} look={LOOK_TABLE} {...REPERES_TABLE.ombres}>
  <TableStudio f={f} />
  <CaisseParachute position={[0, y, 0]} />   {/* y de REPERES_TABLE.yDepart à 0 */}
</Stage>
```
| Prop | Défaut | Rôle |
|---|---|---|
| `f` | 0 | frémissement de l'ampoule |
| `outils` | true | marteau, scie, mètre pliant, équerre, charnières, sangle, copeaux |
| `plan` | true | plan bleu et note punaisés sur la planche à dessin |
| `studio` | true | halo du fond |
| `lampe` | 1 | lampe d'atelier, 0 → 1 |

Dessus de l'établi à y = 0, POINT DE CONTACT à l'origine ; établi x −4 … 4, z −2,2 … 2,2 ; sol du studio à y = −4,3 ; planche à dessin derrière (z = −3,5, plan bleu sans texte lisible).

`REPERES_TABLE` : `contact [0,0,0]`, `yPlateau 0`, `plateau`, `ySol -4.3`, `rayonLibre 1.7` (aucun outil dans ce rayon), `yDepart 5.2`, `planPunaise`, `lampe`, `ombres { shadowSize 9, shadowCenter [0, 0.5, 0] }`.
Caméras : `plan` `[0.5, 4.3, 15.5] → [0, 0.35, 0]`, 30° (caisse posée vers y ≈ 900-1050, plan bleu derrière) ; `serre` `[0.4, 3.2, 11.2] → [0, 0.35, 0]`, 28°, flou 1,2 ; `haut` `[0.6, 5.4, 17] → [0, 1.5, 0]`, 31° (début de la descente).

## Outils réutilisables (`decors/interieurs/outils.tsx`)
- `construireBoites(boites: Boite[]) → LotBoites` + `<Boites lot ombre? />` : fusionne des pavés (`{ at, size, c, grain?: 'bois' | 'uni', fil?, rot?, pivot?, ecart?, pied? }`) en deux géométries, grain en pixels (16 px par unité), couleur par sommet. À appeler dans un `memo(() => …)`.
- `caisse(out, at, l, h, p, graine, militaire?, lacet?)`, `fut(out, at, teinte, graine?)`, `jerrican(out, at, lacet?, teinte?)` : accessoires d'époque à ajouter à une liste de pavés.
- `construireNappes(nappes, vers, sol?, longueurMax?)` + `matRais(teinte, force)` : rais de lumière additifs partant de fentes.
- `memo`, `clamp`, `lerp`, `lisse`, `texHalo`, `matLumiere`, `cube`.

## Vérifier
- Images de contrôle : `out/blocs/parachute/decors_interieurs/` (`p1_*`, `p2_*`, `p3_*` : trois itérations ; `planche_a.png`, `planche_b.png` et `cles/f030 … f290.png` : la visite finale).
- Plusieurs images fixes en un seul empaquetage : `node out/blocs/parachute/decors_interieurs/stills.mjs <liste.json> [dossier]` (exemples `i1.json` … `i4.json`). Props du banc : `{ "vue": "hangar" | "maquette" | "table" | "terrain", "camNom", "cam": {…}, "porte", "u", "m", "y", "ouvre", "l", "nu": true }`.

## Limites connues
- Rien n'a été essayé avec les VRAIES briques (tas, caisse, garde, castor, Mondo) : seulement des bouche-trous. Les places et caméras sont à ajuster par les chapitres.
- Hangar : fait pour être vu depuis +Z vers le mur du fond. Pas de mur derrière la caméra ; les rais sont des nappes plates (vus de côté ils s'amincissent). Le dehors est un décor plat sans brume, surexposé exprès. Un personnage clair dans l'embrasure est délavé par le contre-jour : c'est voulu, mais prévoir de le faire entrer d'un pas pour lire son visage.
- Terrain : en plan large, le tiers bas reste de l'herbe (brins en blocs, croix, fleurs) ; y faire passer l'ombre de la caisse et du parachute. Les brins ne couvrent que x ±17, z −13 … 12,5 autour de la croix. La grille s'arrête à x = ±90 et z = 42 : ne pas tourner la caméra vers le sud. Mondo n'a pas été essayé sous ce look.
- Maquette : au départ (u < 0,1) le bas du cadre est de l'herbe unie ; les versants montrent du gris moucheté (tuile de pierre du kit). Pendant la pousse, les textures des côtés s'étirent (une demi-seconde). `ombres` convient à `camera(u)` ; pour `cameras.ensemble`, passer `shadowSize` à 110.
- Table : la lampe est en bord de cadre gauche dans `plan`. Le plan bleu montre une caisse schématique qui ne copie pas la vraie caisse de l'agent « objets ».
