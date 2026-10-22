# Notice « jardin des toilettes » : cabane, tuyau, fosse, épandage, nappe en coupe (vidéo 15)

`npx tsc --noEmit -p .` passe. Banc : `ToilettesTestJardin` (`src/blocs/toilettes/tests/TestJardin.tsx`, 300 images : S01, S02, S09 plat, S09 penché, S10, S11, S12, S13, S14, S15 avec leur caméra ; `ETAPES_JARDIN`, `etatJardin(f)` ; cube bleu = Mondo en S02, point rouge = étiquette). Images fixes : `node out/blocs/toilettes/jardin/stills.mjs <dossier> <liste.json>`. Planche : `out/blocs/toilettes/jardin/planche.png`.

Fichiers : `src/blocs/toilettes/decors/Jardin.tsx` (tout s'importe de `…/toilettes/decors/index`) ; `decors/jardin/outils.tsx` (cotes `CJ`, `Blocs`, `collecteur`, `surX`/`surZ`, couleurs), `cabane.tsx`, `coupe.ts`.

## Emploi
```tsx
import { MaisonTerrain, LOOKS_MAISON, ETATS_MAISON } from '../../maison/decors/index';
import { SousJardin, REPERES_JARDIN as RJ } from '../decors/index';
<Stage width={1080} height={1920} cam={RJ.cameras.fosse} look={LOOKS_MAISON.printemps} frame={f} shadowSize={RJ.ombres.fosse}>
  <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} />
  <SousJardin f={f} tuyau={1} fosse={1} couches={c} bacteries={b} />
</Stage>
```
S02 : `look="hiver"` sur les deux + `neige={1}` sur `MaisonTerrain` ET `SousJardin` (neige du toit de la cabane).

## Props (0…1, défaut 0)
`f` (image globale) · `trou` (se creuse 0-0,6, tas de terre, mottes qui volent tant que < 0,95) · `cabane` (chute, impact à 0,45, rebond, poussière) · `odeursCabane` · `mouches` · `neige` · `porteCabane` (s'entrouvre) · `tuyau` (sous la maison depuis le raccord de la plomberie 0-0,55, sous le jardin 0,55-1) · `pente` (−1 trop plat, 0 pente douce, 1 trop penché ; animable, la partie jardin pivote à la sortie de la semelle z = 3,12) · `ecoulement` (UNE chasse qui traverse : à −1 l'eau avance et stagne avec les cubes, à 0 tout glisse ensemble et sort, à 1 l'eau file avant 0,35 et les cubes restent en route ; rejouer 0 → 1 pour chaque cas) · `deborde` (le tuyau se remplit 0,25-1, flaque gris-brun autour de la cabane 0,35-1) · `fosse` (cabane, trou, tas et flaque disparaissent 0,02-0,16 ; la cuve tombe du ciel 0,15 → impact 0,4 ; la coupe apparaît avec rebond 0,4-0,6, regards sur la pelouse ; la cuve se remplit 0,62-1, filet d'arrivée) · `couches` (dépôt 0-0,4 : les cubes coulent ; eau qui s'éclaircit 0,2-0,7 ; gras qui monte, croûte 0,55-0,95) · `bacteries` (7 bactéries pixel apparaissent une à une 0-0,55, croquent ; dépôt et croûte baissent 0,3-1) · `drains` (gravier des 3 tranchées, l'une après l'autre ; tuyaux percés qui tombent 0,42-0,96 ; peigne de gravier sur la pelouse) · `suintement` (gravier mouillé, eau dans les tuyaux, gouttes sous les trous) · `filtration` (nappe bleue qui monte 0-0,25, rubans gris → bleu et gouttes qui descendent 0,12-0,8 ; ronds dans la nappe ensuite).

## Repères (`REPERES_JARDIN`)
- `cameras` : `jardin` (S01-S02, et S11 : flaque, cabane qui part, cuve qui tombe), `tuyauCoupe` (S09-S10, plongée douce), `fosse` (fin de S11, S12 : la fosse fait ≈ 50 % de la largeur, y ≈ 460-1150 ; la cabane est hors cadre), `drains` (S13-S14, plongée douce), `circuit` (S15) ; `ombres` : shadowSize conseillé.
- `points` : `pente`, `fosse`, `cabane`, `trou`, `drains`, `nappe`, `departTuyau` ; `milieuTuyau(pente)` suit le tuyau ; `ecranJardin(cam, nomOuPoint)` → pixels.
- `mondo.s02` = [2,95 ; 0,07 ; 8,05] (devant la porte, sur la neige), `s02Rotation` 0,65, taille 0,7.
- `cotes` (`CJ`).

## Choix (écarts au contrat)
- Le souterrain est dessiné EN INCRUSTATION (quelques mm devant les faces), comme le tuyau de gouttière de la vidéo 14 : aucune face percée, rien ne clignote. Le tuyau (x ≈ 3,4 en vrai) se dessine dans la face x = +4, y compris sous la maison devant la semelle (circuit complet en S15).
- Dessus de la fosse à y = −0,6 (et non −0,3) pour passer sous le tuyau de gouttière (y −0,5…−0,3) ; cuve x 1,5…3,95, z 6,1…7,5, fond −2,15. Trou centré (2,85 ; 6,8), cabane dessus, porte vers +Z.
- Tranchées à z 7,78 / 8,3 / 8,82, de x = −8 jusqu'à la face x = +4 (sections visibles à côté de la fosse) ; la dernière est coupée en long par la face z = +9. Sur la pelouse, la dent du milieu s'arrête à x = 0,95 (sous la rigole de la gouttière).

## Limites connues
- Le trou ne se voit que d'en haut (texture peinte) ; dans la coupe, le tuyau finit en terre à z = 6,3 (le trou est derrière).
- `tuyauCoupe` et `drains` : sous le sujet il reste de la roche (environ 20 % et 40 % du bas de l'image).
- La cuve qui tombe (béton gris, arêtes, ceintures, couvercle, deux tampons, entrée et sortie) n'est visible qu'au-dessus de la pelouse.
- Le tuyau part du raccord de la plomberie `REPERES_PLOMBERIE.points.raccordJardin` [4,05 ; −0,7 ; −0,3], dessiné dans le même plan (x ≈ 4,05) sous la maison ; plus de remontée verticale (c'est la plomberie qui la fait).
- Derniers réglages de teinte (eau moins brillante, eau de fosse plus sombre, cuve plus foncée) faits après la 2e série d'images : non revus à l'image.
