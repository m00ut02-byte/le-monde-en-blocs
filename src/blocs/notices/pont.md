# Brique « pont » — le pont de Londres de 1831 en blocs de granit numérotés (vidéo 5)

Tout s'importe depuis UN fichier : `src/blocs/pont/decors/Pont.tsx`. Code dans `src/blocs/pont/decors/pont/` (`gabarit.ts`, `Ouvrage.tsx`, `Blocs.tsx`, `matiere.ts`, `Lampadaire.tsx`). Banc d'essai : `src/blocs/pont/tests/TestPont.tsx` (composition `PontTestPont`, 300 images). Planche : `out/blocs/pont/pont/planche.png`.

```ts
import { Pont, BLOC, BlocNumerote, PileBlocs, REPERES_PONT, positionBloc, tempsBloc, progresPourBloc, casesPile, blocsPont, Lampadaire } from '../decors/Pont';
```

## 1. Ce que c'est

- Un pont de **4 199 vrais blocs** (3 191 au-dessus de y = 0, 1 008 de fondations), dessinés par **un seul maillage instancié**. D'une image à l'autre on ne réécrit que les matrices des blocs en mouvement : aucune géométrie n'est reconstruite.
- Cotes du contrat, exactes : x de −20 à +20, tablier z de −2,5 à +2,5, **chaussée à y = 6**, parapets pleins 0,6 × 0,4 (dessus à y = 6,6), **pied des piles à y = 0**, fondations jusqu'à **y = −3**.
- Cinq arches en anse de panier (ouvertures 5, 6, 7, 6, 5 ; flèches 2,0 / 2,2 / 2,4 ; naissances à y = 2,5), claveaux tournés le long de la voûte avec une clé plus forte, 4 piles de 2 de large à becs pointus en gradins, pilastres, corniche, chaussée pavée sombre (z de −1,5 à +1,5), trottoirs clairs, 12 lampadaires de fonte.
- **Saillies hors des 5 de large** (à connaître pour poser le décor autour) : corniche z = ±2,6 ; claveaux ±2,58 ; pilastres ±2,75 ; consoles sous les lampadaires ±2,85 ; **becs des piles jusqu'à z = ±3,5** (de y = −3 à y = 2,5).
- Chaque bloc porte un **numéro** (1 à 4 199) = son rang de pose : assise par assise en montant ; dans une assise, d'abord le parement sud d'ouest en est, puis rangée par rangée vers le nord. Les fondations portent les derniers numéros (3 192 et plus).

## 2. `<Pont>`

| Prop | Défaut | Effet |
|---|---|---|
| `progres` | 1 | 0 = rien, 1 = pont entier. Les blocs tombent à leur place dans l'ordre des numéros (étirement, écrasement de 18 %, détente). Jouer 1 → 0 le démonte de haut en bas : les blocs se tassent, se soulèvent et s'envolent |
| `numeros` | 0 | numéros blancs, vague qui part du bloc vedette : 0 = aucun ; **0,02 = le bloc vedette seul** ; 1 = tous |
| `numerosEfface` | 0 | seconde vague qui efface les numéros derrière la première (pour « un instant ») |
| `origineNumeros` | bloc vedette | point de départ de la vague (repère du pont) |
| `eclatNumeros` | 1 | éclat lumineux des numéros au passage du front (0 = aucun) |
| `vides` | — | numéros des blocs laissés vides quel que soit `progres` (ex. `[7]`) |
| `noyau` | false | noyau de béton : les blocs du cœur sont toujours là, en béton lisse ; seul le parement se pose |
| `fondations` | `'auto'` | `'auto'` : chaque fondation apparaît quand le bloc du pied est posé dessus ; `'toujours'` (Londres : les piles restent sous l'eau) ; `'jamais'` |
| `fenetre` | 0,12 | part de la progression que dure le mouvement d'un bloc. Durée d'un vol = fenetre ÷ (1 + fenetre) × durée du plan : pour 100 images, 0,12 donne 11 images. Plus grand = plus de blocs en l'air à la fois |
| `envol` | 2,4 | hauteur de vol |
| `lampadaires` | true | chacun jaillit quand son socle est posé |
| `lampes` | 0 | lanternes allumées, 0 → 1 |
| `poussiere`, `couleurPoussiere` | 1, `'#d8d2c6'` | bouffées à la pose et au départ des blocs du parement (0 = aucune) |
| `teinte` | `'#ffffff'` | teinte multiplicative de la pierre |
| `patine` | 0,5 | grandes plages et coulures sombres sous la corniche (suie de Londres) |
| `maree` | 0,6 | pied des piles sombre et verdi (0,2 en Arizona, 0 pour un pont tout propre) |
| `ombres` | true | |

Pas de prop de position : envelopper dans `<group position={[0, -0.6, 0]}>` pour l'enfoncer d'un cran (S02).

```tsx
// S05 (Londres) : démontage, numéros visibles, les piles restent dans l'eau
<Pont progres={kf(f, [[debut, 1], [fin, 0, E.inOut]])} numeros={1} fondations="toujours" />
// S07 (Arizona) : remontage, logement du bloc 7 laissé vide, puis le bloc vient s'y caler
const B7 = REPERES_PONT.bloc7;
<Pont progres={p} numeros={1} vides={cale ? [] : [7]} maree={0.2} />
{cale ? null : <BlocNumerote n={7} position={[B7.depart[0], 0, B7.depart[2] + (B7.base[2] - B7.depart[2]) * g]} />}
// S11 : le bloc vedette seul, puis la vague
<Pont numeros={kf(f, [[debut, 0.02], [recul, 0.02], [fin, 1]])} maree={0.2} />
```

## 3. `<BlocNumerote>` et `<PileBlocs>`

`BlocNumerote` : un bloc isolé. Origine = centre de la BASE ; la grande face regarde +Z. Numéro sur les deux grandes faces (±Z) et sur le dessus, pas sur les bouts.

| Prop | Défaut | |
|---|---|---|
| `n` | (obligatoire) | numéro, 1 à 9 999 (0 = bloc nu) |
| `position`, `rotation` | origine, 0 | rotation en degrés, ordre YXZ |
| `taille` | `[1, 0.5, 0.5]` | camion : `[2, 1, 1]` (le numéro grandit avec le bloc) |
| `hauteur` / `echelle` | 1 | écrasement à volume constant (0,85) ou échelle libre, pivot à la base |
| `numero` | 1 | opacité du numéro (au-delà de 1 : il brille) |
| `trace` | 1 | 0 → 1 : le numéro se peint de gauche à droite (pinceau de S05) |
| `dessus`, `graine`, `teinte`, `ombre` | true, 0, 1, true | |

`PileBlocs` : piles rangées, un seul maillage. `position` = coin bas (−X, −Z) de la première pile.

| Prop | Défaut | |
|---|---|---|
| `colonnes`, `rangs`, `etages` | 3, 2, 3 | piles le long de X, rangs le long de Z, blocs par pile |
| `inegal` | 0,5 | piles de hauteurs inégales |
| `premier`, `pas`, `numeros` | 1, 1, — | numérotation (ou liste explicite) |
| `progres` | 1 | 0 → 1 : les blocs se posent un à un avec un pop |
| `taille`, `ecart`, `desordre`, `lacet`, `numero`, `graine`, `ombre` | bloc, 0,28, 0,5, 0, 1, 0, true | |

`casesPile(props)` rend les cases (`{ n, base, lacet, pile, etage }`, repère local) pour poser un ouvrier ou un bloc qui arrive.

## 4. Repères : `REPERES_PONT`

| Champ | Valeur |
|---|---|
| `centreTablier`, `entreeOuest`, `entreeEst` | [0, 6, 0], [−20, 6, 0], [20, 6, 0] |
| `chaussee`, `trottoirs` | z de −1,5 à 1,5 ; trottoirs jusqu'à ±2,1 ; y = 6 |
| `parapets` | hauteur 0,6, épaisseur 0,4, `yDessus` 6,6 ; sud : faces z = 2,1 (côté chaussée) et 2,5 ; nord : −2,1 et −2,5 |
| `piles[0..3]` | cx = −12,5 / −4,5 / 4,5 / 12,5 ; `becSud` [cx, 0, 3,5], `chaperonSud` [cx, 2,5, 2,75] (et Nord) |
| `arches[0..4]` | cx = −16 / −8,5 / 0 / 8,5 / 16 ; `demi`, `fleche` ; `cle` [cx, 4,5 / 4,7 / 4,9, 0] ; `cleSud`, `cleNord` |
| `culees` | x de −20 à −18,5 et de 18,5 à 20 |
| `lampadaires[0..11]` | x = ±19,25, ±12,5, ±4,5 ; z = ±2,3 ; `pied` y = 6,85, `lanterne` y = 8,63, `sommet` y = 9,05, `socle` (numéro du bloc) |
| `blocVedette` | **n = 3118**, bloc du parapet sud au-dessus de la clé centrale : centre [0, 6,3, 2,3], `faceSud` [0, 6,3, 2,5], `faceNord` [0, 6,3, 2,1] (numéro peint des deux côtés) |
| `bloc7` | **le bloc n° 7 = la pointe du bec sud de la deuxième pile** : centre [−4,5, 0,25, 3,25], `base` [−4,5, 0, 3,25], taille 1 × 0,5 × 0,5, `glisse` [0, 0, −1] (il se cale du sud vers le nord), `depart` [−4,5, 0, 4,85], `face` [−4,5, 0,25, 3,5]. Voisins : n° 6 et n° 8 derrière lui, n° 172 au-dessus |
| `ombres` | `{ shadowSize: 30, shadowCenter: [0, 3, 0] }` à passer au Stage pour le pont entier |
| `cameras` | `troisQuarts`, `troisQuartsHaut`, `enfilade` (sur le tablier), `enfiladeArches` (au ras de l'eau), `profil`, `chantier`, `s07Bloc7`, `s11Gros`, `s11Recul` |
| `nombreBlocs`, `nombreVisibles` | 4 199, 3 191 |

Fonctions : `positionBloc(n)` → `{ n, centre, base, taille, angle (degrés), genre, cote, assise }` ; `tempsBloc(n, progres, fenetre?)` → temps local du bloc (0 absent, 0,8 = il touche sa place, 1 = posé) pour caler un son ; `progresPourBloc(n, fenetre?)` → progression où le bloc n est tout juste posé ; `blocsPont()` → la liste complète.

## 5. Limites connues

- Les numéros sont lisibles quand un bloc fait plus de 55 pixels de long environ ; en dessous ils deviennent un trait clair, puis rien (pas de fourmillement). Dans un grand recul avec `numeros={1}`, on voit donc des traits, pas des chiffres.
- Le bloc vedette porte un numéro à quatre chiffres (3118) : en très gros plan, cadrer à 5 unités au moins (`s11Gros`) pour qu'il tienne dans la largeur du cadre vertical.
- Le bloc n° 7 est au ras du sol (y de 0 à 0,5) : l'ouvrier qui le cale est à genoux ou penché. Sa fondation reste en place quand il est dans `vides`.
- `progres` avance en nombre de blocs : les assises du tablier (400 blocs) durent plus longtemps que celles des piles (150).
- Les fondations n'ont pas d'animation (elles apparaissent d'un coup, sous le sol ou sous l'eau). À Londres, passer `fondations="toujours"`.
- La poussière intégrée est sommaire (petits cubes translucides) ; pour un gros plan de pose, ajouter `Poussiere` des objets.
- Les claveaux sont des pavés droits : de très près on voit un petit vide en coin entre deux claveaux, côté extrados.
- Chaque `<Pont>` crée sa matière : un seul par scène (deux au plus).
- Non testé avec le vrai décor de Londres ni celui d'Arizona (bouche-trous dans le banc d'essai), ni avec les personnages.
