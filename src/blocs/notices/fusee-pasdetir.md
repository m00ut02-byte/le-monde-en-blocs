# Notice — brique « fusee » (vidéo 18, pas de tir)

Fichiers : `src/blocs/pasdetir/decors/fusee/Fusee.tsx` (composant), `fusee/modele.ts` (grille de blocs, réservoirs, détails), `fusee/voxels.ts` (mailleur), `fusee/vues.ts` (caméras). Banc : `tests/TestFusee.tsx` (`PasDeTirTestFusee`). Planche : `out/blocs/pasdetir/fusee/planche.png`.

**Attention au nom** : le contrat demandait `decors/Fusee.tsx`, impossible sous Windows (`Fusee` et `fusee.ts` se confondent, tsc TS1149 et import qui tombe sur `fusee.ts`). Importer `{ Fusee, REPERES_FUSEE } from '../decors/index'` (l'index exporte `./fusee/Fusee`).

## API
```tsx
<Fusee f={f} etat={etat} boulons? coupe? remplissage? moteurs? givre? />   // tout 0…1, défaut 0
```
- `etat: EtatFusee` (pose, tremble, bascule, decolle) : appliqué en interne par `SuitFusee`. Ne pas re-envelopper la fusée dans `SuitFusee`.
- `boulons` : ~40 plaques de la jupe (y 1,5-3) et ~20 boulons de la bande sombre (y 3-4,5) partent en balistique déterministe, départs étalés de 0,1 à 0,6, et restent posés au sol (y = 0 du repère fusée).
- `coupe` : la moitié avant (z > axe, y ≥ 3) part en 7 tranches, du haut vers le bas, vers +X/haut ; à 1 elles ont disparu. Jupe, tuyères et ailerons ±X restent entiers.
- `remplissage` : niveau commun aux deux réservoirs. Oxygène bleu pâle y 37-50, hydrogène vert d'eau y 5-30 (`RESERVOIRS_FUSEE`). Surface qui ondule, bulles qui montent sur le plan de coupe. Le liquide et les bulles ne s'affichent que si `coupe` > 0,05 (et les bulles si `coupe` > 0,4).
- `moteurs` : doublure des tuyères émissive orange + `pointLight` sous la fusée (intensité 260 × moteurs, portée 22 m). La flamme n'est PAS ici (brique effets).
- `givre` : bandes horizontales ondulées de plaques gris-bleu pâle (pas de blanc) sur les réservoirs, hors marques de roulis, seulement sous le niveau du liquide : il faut `remplissage` > 0.

## Caméras (`REPERES_FUSEE.cameras`, fusée en (0, 0, −10))
`pied` (jupe, boulons, humain à l'échelle), `entiere` (3/4, 62 m dans le cadre), `coupe` (face, réservoirs), `tuyeres` (au ras de la dalle). `REPERES_FUSEE.ombres` = shadowSize conseillés ; `points` (sommet, jupe, oxygene, hydrogene, mondoPied) dans le repère fusée, à passer à `pointFusee`.

## Aspect
Blocs de 0,5 m (cercle de 12 blocs en paliers), tuyères en blocs de 0,25 m. Gris clair chaud #bab5a8, bandes sombres #3b3a38 (y 3-4, 36-37, 51,5-52,5), oranges (14-15, interétage 30-36 à raidisseurs, 47-48), marques de roulis = 2 anneaux à quartiers alternés y 23-28, coiffe en gradins 52-62 à pointe sombre, 3 hublots à y 53,6, 2 conduits (+Z et +X), rivets aux bords des bandes, 4 ailerons à 3 gradins (y 3,2-7,8, jusqu'à 4,55 m de l'axe), jupe de rayon 3,3 (y 1,5-3). Détails décalés de 2 à 4 cm des faces (anti-clignotement).

## Limites
- Les tuyères vues au ras du sol laissent voir quelques blocs de doublure lumineux en damier (coque en paliers) : préférer `pied` ou `entiere` pour la lueur.
- Le givre en bandes ondulées rappelle un peu un zébrage de près.
- Les pièces de `boulons` tombent sur y = 0 du repère fusée : si la fusée est suspendue (`pose` < 1), elles s'arrêtent en l'air.
- Les ailerons et la jupe ne s'ouvrent pas à la coupe ; les pinces (brique equipements) serrent la jupe à r = 3,3.
