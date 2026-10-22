# Notice « plomberie des toilettes » (vidéo 15) : `PlomberieMaison`, `ReservoirCoupe`, `REPERES_PLOMBERIE`

`npx tsc --noEmit -p .` passe. Banc : `ToilettesTestPlomberie` (`src/blocs/toilettes/tests/TestPlomberie.tsx`, 300 images, 7 plans de 43 : S03, S04, S05, S06, S07, S08, S15 ; props `{ plan, l }` pour une image fixe). Images : `node out/blocs/toilettes/plomberie/stills.mjs <dossier> <liste.json>` ; planche `out/blocs/toilettes/plomberie/planche.png` (= `v2/planche.png`).

Fichiers : `src/blocs/toilettes/decors/Plomberie.tsx` (entrée, aussi dans `decors/index.ts`), `decors/plomberie/cotes.ts` (cotes, tracés, caméras), `geo.ts` (tuyaux coupés en long : `echantillons`, `blocsTuyau`, `blocsEauNiveau`, `chemin`/`surChemin` ; réutilisables pour tout tuyau vu en coupe), `maison.tsx`, `reservoir.tsx`.

## Disposition (vue depuis +X, +Z à gauche de l'écran)
- Lavabo de la vidéo 14 inchangé (bonde z −0,27). Son siphon en S est dessiné devant son pied (plan x = 3,02), puis descend contre la cloison et passe sous la dalle.
- **WC tourné vers +Z, dos à la douche** (porcelaine x 3,0…3,4, cuvette z −1,5…−1,02, réservoir z −1,62…−1,46, haut 1,1) : écart choisi pour que lavabo, WC et colonne ne se cachent pas l'un l'autre (le contrat disait z ≈ −0,6).
- **Colonne** x = 3,58, z = −1,72, R 0,075 ; avant la ventilation elle s'arrête à y 0,64 (bouchon) ; avec `ventilation` = 1 elle traverse plafond, laine et toit (tuiles à y ≈ 4,07), chapeau à ≈ 4,5.
- Sous la dalle, tout est dessiné **sur la face coupée** (x = 4,05, devant le béton des fondations) : la colonne descend à −0,7 puis file vers +Z jusqu'à **z = −0,3, y = −0,7** (`points.raccordJardin`) ; l'évacuation du lavabo la rejoint à y −0,35. Ces raccords se lisent bien de face (azimut 90°) ; sous un autre azimut, intérieur et face coupée se décalent un peu.

## `PlomberieMaison` (dans le même `<Stage>` que `<MaisonTerrain coupe={1} {...ETATS_MAISON.S15} />` et `<InterieurMaison />`)
Toutes 0…1, défaut 0. `f` = image GLOBALE.
| prop | effet |
|---|---|
| `cuvette` | le WC tombe et s'écrase (impact à 0,225, rebond jusqu'à 0,5), puis les tuyaux se tracent (0,45 → 1) : siphon, colonne, sous la dalle, lavabo |
| `chasse` | bouton enfoncé (0 → 0,2), tourbillon d'eau dans la cuvette (0,03 → 0,5). Le gros plan, c'est `ReservoirCoupe` |
| `odeurs` | volutes vertes translucides qui remontent du raccord jardin, par la colonne et le siphon, et sortent de la cuvette en panache (front à 0,65) |
| `siphon` | le tuyau droit se plie en S avec dépassement et rebond (clac vers 0,3), le bouchon d'eau bleue monte (0,5 → 0,85) ; dès 0,55 les volutes butent contre lui et s'entassent |
| `devale` | eau gris-brun rayée qui part de la cuvette, passe le siphon, dévale la colonne et file sous le jardin (tête 0 → 0,5, queue 0,35 → 1) |
| `aspiration` | siphon du lavabo : ondulation, bulles qui remontent dans la vasque (0,1 → 0,95), niveau qui tombe au creux (0,12 → 0,8), volute verte qui s'échappe de la bonde (0,68 →) |
| `ventilation` | la colonne monte (bouchon poussé) jusqu'au-dessus du toit (0 → 0,8), chapeau posé en rebond (0,82 → 1) |
| `air` | chevrons bleu clair qui plongent dans le chapeau et petits pavés qui descendent la colonne |
| `rouleau` | pied chromé + rouleau (disque face caméra) posé en rebond devant le WC (x 3,3, z −0,86) |
| `verrou` | plaque chromée sur la cloison (x 3,45, y 1,12) : targette qui glisse et voyant vert → rouge à 0,6-0,75 |

## `ReservoirCoupe` (S04, gros plan AUTONOME : sans la maison, caméra `cameras.reservoir`, look `LOOKS_MAISON.interieur`, `shadowSize` 1)
Props `f`, `chasse` (cycle complet), `at` (défaut [0,0,0]). Faïence derrière, cuvette en bas, réservoir ouvert par l'avant (section beige), eau bleue translucide à surface claire, robinet à flotteur à DROITE de l'écran (bec qui crache un filet quand le flotteur descend), bras doré, flotteur orange, clapet rouge à gauche du centre relié par une chaîne au levier du bouton, trop-plein à gauche. Cycle (`CYCLE_CHASSE`) : appui 0,02 ; clapet ouvert, l'eau file vers la cuvette (filet rayé) ; le flotteur pend et ouvre le robinet ≈ 0,1 ; réservoir vide 0,36 ; clapet refermé 0,44 ; remplissage ; flotteur remonte et coupe 0,92. `niveauChasse(c)` donne le niveau (y local 0,035 → 0,3).

## `REPERES_PLOMBERIE`
- `cameras` (toutes azimut 90°, bande des sous-titres sur le béton sous la dalle) : `salleDeBain` (S03, S15 : salle de bain entière, plafond en haut), `reservoir` (S04), `siphon` (S05-S06 : WC et siphon en gros, colonne sous la dalle), `lavabo` (S07 : lavabo à gauche, WC, colonne à droite), `colonne` (S08 : des siphons au chapeau, toit et grenier). `ombres` (shadowSize par caméra), `centreOmbres`.
- `mondo` : `s07` [2,62 ; 0,68 ; −0,76] (devant le lavabo, le regarder vers +Z), `s15` [2,9 ; 0,68 ; 0,55] (salon, juste sorti), `taille` 0,6 (centres du corps).
- `points` : `cuvette`, `reservoir`, `siphon`, `lavabo` (bonde), `siphonLavabo`, `piedColonne`, `raccordJardin`, `chapeau`, `rouleau`, `verrou`. `colonne { x, z, toit, chapeau }`, `niveaux`, `cycleChasse`.

## Limites connues
- Le WC est en porcelaine pleine (non coupée) : le siphon est dessiné devant son pied, en écorché.
- Les coudes des tuyaux gardent un léger crénelage (pavés) ; densifiés après la dernière série d'images, non revus.
- Le carrelage brillant reflète un peu le bleu du bouchon sous le WC.
- Les chevrons d'air ont été abaissés après la dernière série d'images (non revus) ; en vue `colonne` le chapeau est près du haut du cadre.
- Le verrou est petit à l'écran en vue `salleDeBain` (posé près de la coupe, pas sur la vraie porte, invisible de face).
