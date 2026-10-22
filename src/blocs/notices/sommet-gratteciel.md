# Notice « sommet du gratte-ciel » (vidéo 17) : `BureauSommet`, `Pendule`, `REPERES_SOMMET`

Fichiers : `src/blocs/gratteciel/decors/Sommet.tsx` (entrée, enveloppe `SuitTour`), `decors/sommet/` (`cotes.ts` repères, `bureau.tsx`, `pendule.tsx`, `paves.tsx` pavés). Exports dans `decors/index.ts`. Banc : `GratteCielTestSommet` (300 images : 0-149 bureau qui tangue puis se calme ; 150-299 pendule qui descend puis amortit ; dalles et murs bouche-trous). Images : `out/blocs/gratteciel/sommet/planche.png` (= `it2/planche.png`), `stills.mjs`.

Tout est modélisé AU REPOS aux cotes du CONTRAT et suit la tour par `SuitTour` (bureau : y = 380 ; pendule : y = 356). Rien à z ≥ −0,05 dans le bureau ; moquette de 4n + 0,405 à 4n + 0,42, objets à 4n + 0,44. La sphère (centre z = −1, rayon 2,75) et le cadre dépassent devant le plan de coupe : faces jamais à z = 0.

## `BureauSommet { f, deformation, tangue = 0, calme = 0 }`
- 4 étages 93-96, plateau x ∈ [−19,9 ; 7,95] : 16 postes par étage (bureau bois, écran allumé bleu-vert, clavier, caisson, chaise bleue), plantes, 3 suspensions vertes par étage, armoires au fond, imprimante au premier plan (sauf 94), machine à café sur comptoir (étage 95, x 4,5-7,6, z ≈ −13). Libres : coin de l'évier (étage 95, x < −10, z < −12) et la gaine technique (x −17…−13, z −12…−8, étages 93-95).
- 5 employés (`acheteur` ×2, `chercheur` ×2, `gentleman`, sans chapeau) : 95 (x −4,7 et 1,4), 94 (−7), 93 (−3,2), 96 (−2,4).
- `tangue` (× (1 − `calme`)) : tout part dans le sens de l'inertie sur la période 70 du `balance` (`roulisBureau(f, a, phase)`) : les employés penchent, font des pas de rattrapage, tournent la tête, grimacent (`panique`, `inquiet`, `peur`, `aie` ; deux en `mainsVides`, bras tendus pour l'équilibre) ; chaise à roulettes de l'étage 95 qui roule de ±1,5 m et pivote ; plantes et lampes qui se balancent. La tasse (étage 95, `points.tasse`) bascule entre `tangue` 0,25 et 0,5, flaque brune sur le bureau (0,45-0,9), gouttes au bord, flaque au sol (0,6-1) : elle reste renversée avec `calme` (ne pas redescendre `tangue`).
- Lumières : 3 `pointLight` chaudes sans ombre par étage (+ lampes émissives).

## `Pendule { f, deformation, pose = 1, amortit = 0 }`
- `pose` : cadre qui grandit (0-0,12), sphère qui descend de 8,5 m (0,1-0,65) avec rebond, vérins dont la tige sort (0,65-0,9), **clac vers 0,9**. `pose` = 0 : rien.
- `amortit` : décalage de la sphère par rapport à la tour = −1,35 × `amortit` × `dxFlexion(352)`, plafonné à ±3 m (`decalagePendule(e, amortit)`) ; elle remonte sur son arc, câbles et vérins suivent. Pour que ça se lise : `balance` ≥ 0,6 et une caméra fixe ; puis faire décroître `balance` (la tour se calme).
- 2 `pointLight` chaudes sur la boule.

## `REPERES_SOMMET`
- `cameras` : `bureau` (les 4 étages empilés, x ≈ −8…−1 visibles au premier plan), `pendule` (gros plan, cadre en haut, vérins en bas), `atrium` (atrium + bureau au-dessus).
- `points` : `sphere`, `cadre`, `tasse`, `chaise` (au repos : `deformePoint` pour suivre la tour). `mondo` : pieds conseillés `bureau` (étage 95, x 2,6) et `pendule` (sur le noyau, y 344).

## Défauts connus
- Le contre-temps se lit mais reste modéré à l'image (débattement 2-3 m pour une tour qui bouge de ±2,3 m à cette hauteur) : appuyer avec une caméra fixe et l'étiquette.
- Halos des lampes au plafond encore visibles (non brûlés). Pas d'effet « teint vert » sur les employés.
