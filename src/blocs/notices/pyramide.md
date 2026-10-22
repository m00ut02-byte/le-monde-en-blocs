# Brique « pyramide » — notice (version contrôlée du 12/10/2026)

État : contrôlée, corrigée, compile (`npx tsc --noEmit -p .` sans erreur). Tout s'importe depuis UN fichier : `C:/Users/Shadow/Documents/Projet video animation/src/blocs/pyramide/decors/Pyramide.tsx`. Cette notice remplace la précédente. Aucun export n'a été renommé ; les nouveautés sont des props facultatives et une fonction (`lookAssise`). Trois valeurs par défaut ont changé (voir « Contrôle »).

## 1. Fichiers

- `src/blocs/pyramide/decors/Pyramide.tsx` : point d'entrée (ré-exporte tout).
- `src/blocs/pyramide/decors/pyramide/` : `gabarit.ts` (GABARIT, fonctions, loi de montée), `Gradins.tsx` (`Pyramide`), `Contour.tsx` (`ContourPointille`), `Assise.tsx` (`AssiseTravail`, `REPERES_ASSISE`), `chantier.ts`, `PlateauLointain.tsx`, `looks.ts`, `matieres.ts`, `geometries.ts`, `feuilles.ts`, `blocs.ts`.
- `src/blocs/pyramide/tests/TestPyramide.tsx` : composition `PyramideTestPyramide` (300 images), écrite comme un réalisateur : elle monte S03, S04, S07, S09, S11 et S01, S02 avec le vrai `Plateau`, le `Traineau` et `PoseDuBloc` des objets.

## 2. Ce qu'il faut savoir avant de s'en servir

1. **Le sommet est à y = 150, pas 153,6.** Pente 5 pour 4, assises d'une unité : `GABARIT.hauteur = 150` (0,625 × côté, 51,3°, 150 assises). Utiliser toujours `GABARIT.hauteur`.
2. **L'assise de travail a deux côtés miroirs.** La rangée en cours longe le bord NORD, près du coin nord-est (`cote="est"`, le matin, `DESERT_AUBE`) ou du coin nord-ouest (`cote="ouest"`, le soir, `DESERT_SOIR`). S11 utilise `cote="ouest"` et `reperesAssise('ouest')`.
3. **Les traîneaux longent la rangée, vers le coin proche** (vers le soleil). Le bloc est d'abord un cube et demi AVANT son logement (`approche`), s'arrête en face (`arret`), puis glisse de 1,45 vers le nord dans son logement (`sol`). Haleurs devant (côté coin), leviers derrière.
4. **Pour remplir un logement, on le laisse dans `vides`** et on y laisse le `BlocPierre` / `PoseDuBloc` des objets une fois calé : il a le même grain que ses voisins (vérifié, image 254). Retirer le numéro de `vides` fait apparaître le bloc fixe du décor à la place (utile hors champ ou après une coupe).
5. **Deux looks à passer au Stage, selon le plan :**
   - plans tournés SUR le chantier (S01, S02, arrivée de S11) : `lookAssise(DESERT_AUBE)` ou `lookAssise(DESERT_SOIR)`. Un seul look du gros plan au recul : le plateau reste lisible en contrebas, avec la grande ombre de la pyramide ;
   - grands reculs (S03, S04, S07) : `brumeDesert(look, distance)` du kit, ou `lookGrandRecul(look, distance)` d'ici. Sans cela la pyramide disparaît dans la brume.
6. **Le contour pointillé n'entre pas dans le cadrage serré final de S11** : les arêtes montent vers le centre de la pyramide, donc derrière la caméra quand on regarde la rangée. Il se voit au passage du coin (`s11AreteHaut`, avec `pas={5}`), juste avant l'arrivée. C'est la solution conseillée.
7. **Le premier haleur est à 3,4 unités du centre du bloc** (`zoneHaleurs`). Plus près, il se trouve exactement devant le logement à l'image 0 et le cache.

## 3. API

```ts
import {
  GABARIT, Pyramide, ContourPointille, AssiseTravail, REPERES_ASSISE, reperesAssise,
  loiMontee, assisesAuTemps, tempsDeHauteur, lookGrandRecul, lookAssise, PlateauLointain,
  yAssise, yTerrasse, demiCoteAssise, demiCoteA, blocsParCote, assiseA,
  pointArete, nezGradin, pointFace, centreFace, normaleFace, blocDuPourtour, blocEcorche,
  popAssise, LONGUEUR_ARETE, PAS_TIRET, LONGUEUR_TIRET, ASSISE_EN_COURS, SIGNES_COIN, DIR_FACE,
} from '../decors/Pyramide';        // depuis src/blocs/pyramide/chapitres/
// types : Coin, Face, PropsPyramide, PropsContour, PropsAssiseTravail, CoteAssise, Logement, ReperesAssise, PropsPlateauLointain
```

Monde : 1 bloc = 1 unité ; +X = est, +Z = sud, nord = −Z ; pyramide centrée à l'origine, base à y = 0. `V3 = [x, y, z]`, `Cam` et `Look` = types du kit.

### 3.1 GABARIT et fonctions

`GABARIT = { cote: 240, demiCote: 120, assises: 150, hauteurAssise: 1, retrait: 0.8, hauteur: 150, rapport: 0.625, pente: 1.25, penteDeg: 51.34, sommet: [0, 150, 0] }`

| Fonction | Résultat |
|---|---|
| `yAssise(i)` | y du dessous de l'assise i (0 à 149) ; son dessus est à +1 |
| `yTerrasse(n)` | y du dessus du chantier quand n assises sont posées (= n) |
| `demiCoteAssise(i)` | demi-côté de l'assise i : 120 − 0,8 i |
| `demiCoteA(y)` | demi-côté de la pyramide LISSE (faces ravalées, contour) à la hauteur y |
| `blocsParCote(i)` | nombre de blocs le long d'un côté de l'assise i |
| `assiseA(y)` | indice de l'assise qui contient la hauteur y |
| `pointArete(coin, y, debord = 0)` | point d'une arête lisse ; coin = `'NE' \| 'NO' \| 'SE' \| 'SO'` |
| `nezGradin(coin, i)` | coin extérieur haut du gradin i sur une arête |
| `pointFace(face, y, u = 0, debord = 0)` | point d'une face lisse ; face = `'N' \| 'S' \| 'E' \| 'O'` ; u de −1 à +1 (N, S : vers l'est ; E, O : vers le sud) |
| `centreFace(face, y = 75, debord = 0)` | milieu d'une face à la hauteur y |
| `normaleFace(face)` | normale unitaire sortante |
| `blocDuPourtour(face, i, k)` | centre du DESSUS du k-ième bloc de parement de l'assise i |
| `blocEcorche(face, i, k)` | `{ centre, devant, dessus }` du k-ième bloc du CŒUR visible en vue écorchée (pour le cadre de visée de S04) |
| `loiMontee(t)` | hauteur relative 1 − (1 − t)^(1/3) ; t = 0,5 → 0,206 ; t = 0,875 → 0,5 |
| `tempsDeHauteur(h)` | inverse de loiMontee |
| `assisesAuTemps(t, depart = 0)` | nombre d'assises FRACTIONNAIRE au temps t (0 → 1) ; `depart = 1` pour partir d'une assise sur le rocher |
| `lookGrandRecul(look, distance)` | le look avec la brume repoussée (fogNear ≥ 0,75 d, fogFar ≥ 3,6 d) |
| `lookAssise(look)` | NOUVEAU. Le look pour les plans tournés sur le chantier (fogNear ≥ 300, fogFar ≥ 1 900) |

### 3.2 `<Pyramide>`

| Prop | Type, défaut | Effet |
|---|---|---|
| `assises` | nombre 0 à 150, défaut 150 | assises posées ; FRACTIONNAIRE : la partie décimale pilote le « pop » de l'assise en cours (jaillit à 114 %, se tasse) |
| `ravalement` | 0 → 1, défaut 0 | front qui DESCEND du sommet ; au-dessus : 4 faces lisses blanc cassé à joints fins ; 1 = pyramide achevée, sans pointe dorée |
| `ecorche` | booléen, défaut false | vue écorchée : cœur beige en gradins visible sous un parement fantôme ; le même `ravalement` devient la vague qui referme le parement |
| `fantome` | défaut 0.2 | opacité du parement fantôme (plus dense près des arêtes) |
| `lueur` | défaut 1 | force de la lueur du front (teinte PAR ASSISE ; s'éteint toute seule à 0 et à 1) |
| `lueurLargeur` | défaut 6 (assises) | étalement de la lueur sous le front |
| `lueurCouleur` | défaut `'#fff1c4'` | |
| `dessus` | défaut true | dessus beige de la dernière assise |
| `teinte` | `'#rrggbb'`, défaut blanc | teinte multiplicative de la pierre |
| `ombres` | défaut true | |
| `brumeBasse` | densité, défaut 0 | nappe de brume au pied (0,0004 pour un grand recul au sol) |
| `brumeHauteur` | défaut 45 | dessus de la nappe (y) |
| `modele` | 0 → 1, défaut 0.6 | NOUVEAU. De LOIN, la face qui tourne le dos au soleil du look est assombrie et refroidie d'un bloc (toujours une face au soleil et une face à l'ombre). Sans effet de près (bloc de plus de 30 pixels) ni sur le parement ravalé. 0 = aucun |

Chantier : flancs en gradins de parement BRUT blanc cassé (tuile `B.calcaireClair`), dessus beige (`B.calcaire`) bordé d'un rang blanc. Aucune rampe, aucune pointe. Rien n'est recalculé d'une image à l'autre (géométries en cache : paquets de 10 assises + assises isolées).

### 3.3 `<ContourPointille>`

Quatre arêtes jusqu'au sommet, tirets blancs à bord sombre, fixes dans le monde ; épaisseur bornée en pixels ; ni brume ni étalonnage ; cachés par ce qui est construit devant (corrigé : ils ne se voient plus à travers la pyramide).

| Prop | Défaut | Effet |
|---|---|---|
| `depuis` | 0 | hauteur (y) où commence le contour : passer le nombre d'assises posées |
| `jusqua` | 150 | hauteur où il s'arrête |
| `trace` | 1 | tracé progressif de `depuis` (0) au sommet (1) |
| `pied` | false | ajoute le carré en tirets à la hauteur `depuis` |
| `largeur` | 1.4 | largeur des tirets en unités… |
| `pxMin`, `pxMax` | 9, 26 | … bornée en pixels (pour 1080 de large) |
| `bord` | 3 | bord sombre (pixels) |
| `couleur`, `couleurBord` | `'#fff8e6'`, `'#2b1d12'` | |
| `eclat` | 1.7 | luminosité des tirets |
| `opacite` | 1 | |
| `pas` | 14 (= `PAS_TIRET`) | NOUVEAU. Pas des tirets (unités). Passer 5 pour un plan tourné sur le chantier (S11) : une file de tirets monte dans le ciel au lieu d'un seul. Valeur FIXE pendant un plan |
| `tiret` | 8.5 au pas de 14, sinon 0,6 × pas | NOUVEAU. Longueur d'un tiret |

Constantes : `LONGUEUR_ARETE` (226,5), `PAS_TIRET` (14), `LONGUEUR_TIRET` (8,5). À poser dans le `<Stage>`.

### 3.4 `<AssiseTravail>` et `REPERES_ASSISE`

| Prop | Défaut | Effet |
|---|---|---|
| `cote` | `'est'` | `'est'` (matin) ou `'ouest'` (soir, miroir en x) |
| `vides` | `[4]` | numéros des logements VIDES (0 à 8) ; les autres portent un bloc posé |
| `plateau` | true | dessine le plateau lointain en contrebas, avec l'ombre portée de la pyramide |
| `brumeBasse` | 0.0008 | nappe de brume au ras du plateau (0 = aucune) |
| `ombres` | true | |

Contenu : la pyramide en gradins jusqu'à l'assise en cours (le recul de S01 la révèle sans changer de décor), la terrasse à y = 75 (une dalle par case, joints inégaux), l'assise suivante en cours (rang de parement blanc + rang de cœur sur tout le pourtour), LA RANGÉE (z de −58 à −57, dessus à y = 76) et ses 9 logements, blocs en attente, éclats, mortier gris-rosé au pied de la rangée, plateau lointain (roche claire, sable en plaques, vallée verte très loin à l'EST seulement). Le logement vide est la zone la plus sombre de l'image (parois et fond assombris).

`REPERES_ASSISE` (côté est) ; `reperesAssise('ouest')` donne le miroir (tous les x changent de signe).

| Champ | Valeur côté est |
|---|---|
| `assises`, `yTerrasse`, `yRangee` | 75, 75, 76 |
| `demiCote` | 60,8 (bord de la terrasse) |
| `axeRangee`, `zRangee`, `zFaceRangee` | [1, 0, 0], −57,5, −57 |
| `versVide`, `versTerrasse`, `versCoin` | [0, 0, −1], [0, 0, 1], [1, 0, 0] |
| `bordNord`, `bordLateral`, `coin` | −60,8, 60,8, [60,8, 75, −60,8] |
| `signe` | +1 (−1 à l'ouest) |
| `logements[k]` (k = 0 à 8) | x = 14,5 + 4 k (14,5 … 46,5) ; `centre` [x, 75,5, −57,5] ; `sol` [x, 75, −57,5] ; `arret` [x, 75, −56,05] ; `approche` [x − 1,5, 75, −56,05] |
| `central`, `logementCentral`, `pasLogement` | 4, logements[4] (x = 30,5), 4 |
| `couloir` | `{ zMin: −56,95, zMax: −54,6, zAxe: −56,05, sens: [1, 0, 0] }` |
| `zoneHaleurs(k)` | `{ de: [x + 3,4, 75, −56,05], a: [x + 11,5, 75, −56,05], ecartFiles: 0,9 }` (MODIFIÉ : était x + 1,9 … x + 10) |
| `zoneLeviers(k)` | `{ arriere: [[x − 3,3, 75, −56,45], [x − 3,3, 75, −55,65]], sud: [[x − 0,4, 75, −54,8], [x + 0,4, 75, −54,8]] }` |
| `zoneAutresEquipes` | x de 8 à 50, z de −54 à −40 (terrasse libre) |
| `blocsEnAttente` | obstacles [x, z] : [4,8, −48,3], [54,2, −45,3], [39, −37,3], [22,8, −35,3], [−13, −46,5] |
| `brumeBasse` | 0,0008 |

`arret` et `approche` sont au niveau de la terrasse : ajouter `HAUTEUR_TRAINEAU` (0,3125) pour la base du bloc sur son traîneau. Cellule d'aspect du bloc du logement k : `[14 + 4 k, 75, −58]`.

Caméras conseillées `REPERES_ASSISE.cameras` (type `Cam`, côté est ; `reperesAssise('ouest').cameras` pour S11). Toutes revues, cinq modifiées.

| Nom | pos → cible, focale | Usage |
|---|---|---|
| `s01Image0` | [36,2, 76,55, −46,4] → [30,1, 75,8, −56,6], 38°, flou 2,2 | image 0 : le bloc sur son traîneau à gauche (8 à 40 % de la largeur, y 830-1130), le logement sombre à droite du centre (55 à 72 %), le premier haleur au bord droit, ciel sur les 45 % du haut |
| `s01Avant` | [35,7, 76,5, −47,5] → [30,2, 75,78, −56,7], 38° | fin du lent travelling avant |
| `s01Recul` | [118, 102, −30] → [32, 79, −63], 50° | fin du recul : la terrasse et ses équipes, le coin, l'arête nord-est et le flanc est en gradins au soleil, le plateau et la grande ombre de la pyramide en contrebas, l'horizon et 30 % de ciel |
| `s02Debut`, `s02Fin` | [13, 76,75, −44,5] → [13, 76,05, −57,5] puis x = 40, 32°, flou 1,2 | travelling latéral du logement 0 au logement 6 (têtes vers y 680, dessus de la rangée vers y 960) |
| `s11AreteBas` | [118, 16, −30] → [84, 45, −84], 40° | le long du flanc au soleil, marches en profil sur le ciel |
| `s11AreteMilieu` | [90, 50, −50] → [66, 68, −66], 40° | |
| `s11AreteHaut` | [70, 82, −49] → [44, 77,5, −57], 50° | passage du coin : la rangée et son logement en enfilade, les tirets du contour dans le ciel (avec `pas={5}`) |
| `s11Arrivee` | [34,4, 77,3, −50] → [30,5, 75,5, −57,3], 30°, flou 1,6 | logement vide au centre gauche, y 700-1160 (au-dessus des sous-titres), 30 % de ciel pour le « ? » et Mondo |
| `s11ArriveeContour` | [18,5, 77,6, −55,2] → [30,5, 76,2, −57,2], 40° | variante avec une arête du contour en haut du cadre ; le logement n'y est qu'une entaille (moins lisible) |

### 3.5 `<PlateauLointain>`

Fond seulement (disque de rayon 3600 à y = 0). Props : `rayon`, `y`, `vallee` (true), `valleeX` (620), `ombres`, `brumeBasse` (0), `brumeHauteur` (45), et NOUVEAU `ombrePyramide` (nombre d'assises du volume qui projette l'ombre ; 0 = aucune, défaut) et `ombreForce` (0 → 1, défaut 1). L'ombre est calculée d'après le soleil du look, sans carte d'ombres : elle a toute sa longueur quelle que soit la zone d'ombres du Stage. `AssiseTravail` s'en sert toute seule. Pour un plan au sol ou un grand recul, utiliser le vrai `Plateau`.

### 3.6 Exemples d'usage (tirés de la composition de test, vérifiés à l'image)

```tsx
// S03 : montée accélérée dans son contour, puis ravalement, sur le vrai plateau
const t = (f - debut) / (ding - debut);                       // 0 → 1 sur les « vingt ans »
const n = assisesAuTemps(t, 1);                               // 1 → 150, fractionnaire
const cam = camKeys(f, [[debut, REPERES_PLATEAU.cameras.s03Debut], [ding, REPERES_PLATEAU.cameras.s03Fin, E.inOut]]);
const look = brumeDesert(journeeDesert(u /* 0,04 → 0,86 → 0,97 */), dist(cam.pos, [0, 40, 0]));
<Stage width={1080} height={1920} cam={cam} look={look} shadowSize={REPERES_PLATEAU.ombresRecul} shadowCenter={[0, 0, 60]}>
  <Plateau creuse={0.15 + 0.85 * t} />
  <Pyramide assises={n} ravalement={r /* 0 → 1 après le ding */} brumeBasse={0.0004} />
  <ContourPointille depuis={n} trace={trace /* 0 → 1 dès la coupe */} opacite={o /* 1 → 0 au ding */} />
</Stage>
// S04 : <Pyramide ecorche ravalement={vague} /> + <ContourPointille pied jusqua={150 * (1 - vague)} largeur={0.9} pxMin={5} pxMax={14} bord={2} />
// S07, S09 : <Pyramide assises={75} /> + <ContourPointille depuis={75} />

// S01 (matin) : le logement central est vide, d'autres équipes aux logements 1 et 7
const R = REPERES_ASSISE, L = R.logementCentral, C = R.cameras;
const POSE = { depart: [L.arret[0], R.yTerrasse + HAUTEUR_TRAINEAU, L.arret[2]] as V3, logement: L.sol, impact: I };
const cam = shake(camKeys(f, [[0, C.s01Image0], [I, C.s01Avant, E.linear], [I + 4, C.s01Avant], [fin, C.s01Recul, E.inOut]]), f, I, 0.07, 10, 8);
<Stage width={1080} height={1920} cam={cam} look={lookAssise(DESERT_AUBE)} shadowSize={Math.max(11, Math.min(80, dist(cam.pos, cam.target) * 1.1))}>
  <AssiseTravail cote="est" vides={[4, 1, 7]} />
  <Traineau position={[xTraineau /* de L.approche[0] à L.arret[0] */, 75, L.arret[2]]} lacet={90} charge={charge ? 'calcaire' : false} celluleBloc={[30, 75, -58]} />
  {charge ? null : <PoseDuBloc f={f} {...POSE} cellule={[30, 75, -58]} />}
</Stage>
// S02 : <AssiseTravail vides={[0, 3, 6]} /> + trois PoseDuBloc (trois « toc »), caméra s02Debut → s02Fin
// S11 : const R = reperesAssise('ouest'); <AssiseTravail cote="ouest" vides={[4]} /> + <ContourPointille depuis={R.yRangee} pas={5} pxMax={40} />,
//       look lookAssise(DESERT_SOIR), caméras s11AreteBas → s11AreteMilieu → s11AreteHaut → s11Arrivee
```

## 4. Images de contrôle

Dossier `C:/Users/Shadow/Documents/Projet video animation/out/blocs/pyramide/pyramide/`.

- `planche_cles_v2_1.png`, `planche_cles_v2_2.png`, `planche_cles_v2_3.png` : les 34 images clés, état final.
- `cles_v2/NN_imageXXX_<partie>.png` : les mêmes en 1080×1920. À regarder en premier : `20_image172_D_S01.png` (image 0), `24_image221_D_S01.png` (fin du recul de S01), `17_image152_G_S07.png` (pyramide en chantier vue de la carrière), `03_image032_A_S03_montee.png`, `08_image083_B_S03_ravalement.png`, `14_image132_C_S04_ecorche.png`, `28_image258_F_S11.png` (arête), `30_image280_F_S11.png` (passage du coin, contour), `32_image293_F_S11.png` (logement vide).
- `test_pyramide.mp4` (300 images, demi-format) et `test_pyramide_planche.png`.
- `controle/` : mes itérations (`c1_planche_*.png` = état reçu, `c2_…`, `c3_…` = état final) et mes essais de caméras (`e5`, `e6`, `e7`).
- PÉRIMÉS (ancienne composition, anciens cadrages) : `planche_cles_a.png`, `planche_cles_b.png`, `cles/`, `v1_*`, `v2_*`, `recul_montee_70.png`, `essais/`.

Découpage de la composition : A 0-70 S03 montée ; B 70-92 ravalement ; C 92-150 S04 écorché et vague ; G 150-172 la pyramide à 75 assises vue de la carrière (S07), du haut de la rampe (S09), du pied sud (S11) ; D 172-222 S01 ; E 222-256 S02 ; F 256-300 S11 côté ouest. Les pavés orange sont des mannequins d'échelle.

Temps de rendu mesurés (1080×1920, `--gl=angle`) : les 34 images clés en 33 s à concurrence 2 ; 20 images de S03 sur le vrai plateau en 39 s à concurrence 1, préparation comprise ; 20 images de S01 en 32 s ; les 300 images en demi-format en 65 s. Je n'ai pas isolé le temps par image de la préparation : compter moins d'une seconde par image.

## 5. Limites connues

- Les flancs sont de grandes faces à joints peints : pas de relief bloc par bloc. De très près (moins de 3 unités), une contremarche est plane.
- `<Pyramide assises={75}>` a une terrasse nue : bien de loin (S07, S09) ; pour un plan sur la terrasse, c'est `AssiseTravail`.
- L'assise de travail n'existe qu'à l'assise 75. Le logement 8 n'a que 10 unités devant lui avant le rang du bord : y mettre une équipe courte ou immobile.
- Le front du ravalement avance assise par assise (150 crans) : invisible en mouvement.
- Le « pop » dépend de la partie décimale d'`assises` : à plus d'une assise par image (fin de S03), on ne le voit plus, la pyramide file.
- Le contour pointillé ignore brume et étalonnage (il reste blanc au crépuscule) ; un tiret qui traverse le plan de la caméra n'est pas dessiné.
- L'ombre calculée n'existe que sur `PlateauLointain`. Sur le vrai `Plateau`, l'ombre de la pyramide vient de la zone d'ombres du Stage : passer `shadowSize={REPERES_PLATEAU.ombresRecul}`.
- Chaque `<Pyramide>` crée 4 matières : en monter une ou deux par scène.
- Option du storyboard non faite : la vague qui traverse la masse en coupe (S04).
- Les textures relisent les tuiles `calcaire`, `calcaireClair` et `sand` dans l'atlas du kit : si le kit les affine, la pyramide suit.

## 6. Contrôle

**Note : 6 / 10 à la réception, 7,5 / 10 après corrections.** Deux itérations complètes de la planche (c2, c3) et trois séries d'essais de caméras.

### Vérifié et conforme

- Justesse : flancs en gradins blanc cassé bruts, dessus beige, aucune rampe, aucune pointe dorée, ravalement du sommet vers la base, faces lisses à joints fins à la fin, vallée verte à l'est seulement. Rien d'interdit à l'image.
- De très loin : aucun moirage, aucune moquette, silhouette juste (51,3°).
- Exports imposés présents sous leurs noms (`GABARIT`, `Pyramide`, `ContourPointille`, `AssiseTravail`, `REPERES_ASSISE`, `loiMontee`). Compilation sans erreur. Aucun `Math.random`, `Date` ni `useFrame`. Géométries en cache, rien n'est remaillé d'une image à l'autre.
- Les logements se pilotent un par un (`vides`), et un bloc des objets calé dans un logement ne se distingue pas de ses voisins.
- La brique s'emboîte avec le vrai `Plateau` (pas de conflit au pied) et avec `Traineau` / `PoseDuBloc`.

### Corrigé

1. **Shader cassé laissé par le contrôleur interrompu** : `PlateauLointain` ne compilait plus (trois uniformes non déclarés). Tout plan avec `AssiseTravail` ou `PlateauLointain` échouait au rendu. Réparé, et son idée (l'ombre calculée de la pyramide) est terminée et branchée.
2. **Fin du recul de S01** : l'ancienne caméra montrait une dalle en biais sous un aplat jaune, sans ciel ni horizon. Nouvelle caméra `s01Recul`, brume repoussée (`lookAssise`), brume basse allégée (0,0035 → 0,0008), ombre de la pyramide sur le plateau : on lit la hauteur et le vide.
3. **Image 0** : le logement était coupé par le bord droit et le premier haleur se trouvait pile devant lui. Nouveau cadrage `s01Image0` / `s01Avant`, haleurs reculés à 3,4 du bloc.
4. **Logement pas assez sombre, fond bleu** : parois et fond assombris, fond réchauffé. C'est maintenant la zone la plus sombre dans S01 comme dans S11.
5. **Contour visible à travers la pyramide** dans les grands reculs (décalage de profondeur mal dimensionné) : corrigé, les arêtes arrière sont cachées.
6. **Beige sur beige de loin** : les deux faces visibles avaient presque le même ton. Ajout du `modele` (défaut 0,6) : une face au soleil, une face à l'ombre (voir `17_image152_G_S07.png`).
7. **Écorché de près** : des traits en biais (joints du parement fantôme) barraient les blocs. Ils se fondent maintenant à moins de 60 unités.
8. **Contour sur le chantier (S11)** : on ne voyait qu'un tiret isolé. Prop `pas` : avec 5, une file de tirets monte dans le ciel au passage du coin.
9. **Arrivée de S11** : le logement descendait dans la bande des sous-titres. `s11Arrivee` recadrée (logement à y 700-1160).
10. Blocs des flancs vus de près : tons plus variés (un bloc sur six plus sombre et plus chaud), bancs de pierre un peu plus marqués de loin.

Valeurs par défaut changées (les chapitres n'étant pas encore écrits, personne n'en dépendait) : `AssiseTravail brumeBasse` 0,0035 → 0,0008 ; `zoneHaleurs` x + 1,9 → x + 3,4 ; `Pyramide modele` 0,6 (nouveau).

### Ce qui reste faible, et comment le contourner

- **Le contour n'est pas dans le cadre final de S11.** Le montrer au passage du coin (`s11AreteHaut`, `pas={5}`, `pxMax={40}`), puis arriver sur le logement. De près les tirets restent des barres fines : c'est lisible, pas élégant.
- **La face au soleil, de loin, est un blanc cassé presque uni** (fins lits horizontaux, patine discrète). Choisir un côté de caméra qui montre aussi la face à l'ombre (sud-ouest le matin, sud-est le soir) et garder du ciel et l'ombre au sol dans le cadre.
- **Au pied (caméra `s11Pied` du plateau), la face sud remplit tout le cadre** : un mur de blocs sans ciel. Monter la cible de la caméra pour avoir l'arête et un tiers de ciel, ou partir plus loin du premier gradin.
- **La terrasse est une grille de dalles grises à joints sombres** : correcte mais froide ; elle occupe 37 % du bas de l'image 0. Ce sont les ombres longues des haleurs et les éclats qui doivent la faire vivre : placer les équipes de façon que leurs ombres la traversent.
- **Le `modele` est une stylisation** : vu exactement de dessus, les faces à l'ombre sont nettement bleutées. Passer `modele={0}` pour une vue zénithale.
- **Le plateau lointain vu de très haut** montre des lignes de ressaut sinueuses un peu répétitives ; sans gravité dans le recul de S01, à éviter en vue plongeante prolongée.
- **De S11 pied à l'arête** : le bloc arrive au pied SUD, les caméras d'arête longent le flanc OUEST près du coin nord-ouest. Prévoir une coupe ou un mouvement rapide autour du coin sud-ouest ; je n'ai pas écrit de caméras pour l'arête sud-ouest.
- Je n'ai pas testé la brique avec les vrais ouvriers ni avec Mondo : les positions (`zoneHaleurs`, `zoneLeviers`) sont vérifiées avec des mannequins de 1,9 de haut seulement.
