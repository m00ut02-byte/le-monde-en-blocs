# Rapport « kit désert » (src/blocs/kit/*) — vidéo 2 « la Grande Pyramide »

Tout est en place et compile (`npx tsc --noEmit -p .` : aucune erreur dans `kit/*` ni dans `tests/TestKit.tsx`). Aucun nom existant n'a été changé ni supprimé. Un point n'est pas tenu à la lettre : la vidéo 1 ne se rend pas AU BIT PRÈS avec l'atlas agrandi (voir « Non-régression »).

## 1. Ce qui a changé dans le kit

| Fichier | Changement |
|---|---|
| `kit/saisons.ts` | les 4 looks `DESERT_*` refaits ; ajouts `U_DESERT`, `soleilDesert`, `journeeDesert`, `brumeDesert` ; `mixLook` fond aussi `brumeCiel` |
| `kit/Stage.tsx` | champ optionnel `Look.brumeCiel` (bande de brume dorée collée à l'horizon du ciel) ; shader du ciel d'origine inchangé quand le champ est absent |
| `kit/World.tsx` | prop `nuance` de `VoxelWorld`, 3e paramètre de `cachedMeshes` ; reflets d'ambiance « désert » (le sol clair renvoie du chaud) quand `brumeCiel > 0` |
| `kit/textures.ts` | atlas 8 × 8 (était 8 × 4) ; tuiles `calcaire`, `calcaireClair`, `sableMouille` redessinées ; 21 tuiles ajoutées ; `tuilePixels`, `tuileCouleur` |
| `kit/voxel.ts` | blocs ajoutés (`B.roche` … `B.cailloutis`), variantes de tuiles pour `B.calcaire` et `B.calcaireClair` ; `tintCalcaire`, `nuanceCalcaire`, `tintDesert`, `nuanceDesert`, `melangePlateau` ; option `nuance` de `buildMeshes` |
| `pyramide/tests/TestKit.tsx` | banc d'essai `PyramideTestKit` (300 images) |

## 2. API exacte

### Looks — `import { … } from '<…>/kit/saisons'`
```ts
DESERT_AUBE, DESERT_JOUR, DESERT_SOIR, DESERT_CREPUSCULE : Look
U_DESERT = { aube: 0, jour: 0.192, soir: 0.89, crepuscule: 1 }
soleilDesert(u: number): V3            // direction du soleil, u de 0 (aube) à 1 (crépuscule)
journeeDesert(u: number): Look         // journée en accéléré, u borné à [0, 1]
brumeDesert(look: Look, distance: number, voile = 0.2, debut = 0.3): Look
mixLook(a, b, t)                       // inchangé, fond aussi brumeCiel
```
Convention respectée : +X = est, +Z = sud, `soleil(azimut, hauteur)` avec azimut 0 = sud, 90 = est. Le soleil passe au sud ; les ombres tombent vers le nord et tournent de l'ouest (matin) vers l'est (soir).

Valeurs finales :

| | AUBE | JOUR | SOIR | CREPUSCULE |
|---|---|---|---|---|
| soleil (azimut, hauteur) | 64°, 12° | 36°, 25° | −66°, 14° | −82°, 5° |
| sunColor / sunIntensity | #ffd6a6 / 4.0 | #ffe8c6 / 3.9 | #ffd3a6 / 3.9 | #ffb296 / 2.7 |
| skyLight / groundLight | #ccd6ea / #d6b384 | #d0d8e8 / #d9b888 | #c6cce6 / #cba274 | #b8b0da / #a88474 |
| hemiIntensity | 0.38 | 0.36 | 0.38 | 0.5 |
| horizon / zenith | #d3dbea / #4f86d8 | #c6d9ee / #2f74d6 | #cfd3e8 / #4169c6 | #e4b8b4 / #434c9a |
| fog (near / far) | #f1cf9b (25 / 650) | #ecd9b4 (40 / 900) | #efbf8a (25 / 650) | #dea69a (20 / 550) |
| brumeCiel | 0.085 | 0.05 | 0.09 | 0.11 |
| exposure / bloom / vignette | 0.82 / 0.3 / 0.36 | 0.76 / 0.26 / 0.36 | 0.82 / 0.34 / 0.4 | 0.98 / 0.42 / 0.44 |
| saturation / contrast | 0.12 / 0.13 | 0.14 / 0.14 | 0.1 / 0.13 | 0.06 / 0.1 |
| etoiles | 0 | 0 | 0 | 0.1 |

- `soleilDesert(u)` : azimut = 64 − 146·u (vitesse constante), hauteur = 12 + 82,45·u − 89,45·u² (31° au plus haut, vers le sud). Les 4 looks sont 4 instants de cette course.
- `journeeDesert(u)` : couleurs fondues par `mixLook` entre les deux looks voisins, soleil sur `soleilDesert(u)`. Renvoie exactement le look (même référence) à u = 0, 0,192, 0,89 et 1.
- `brumeDesert` : la brume par défaut des looks convient à un sujet situé entre 5 et 150 blocs. Au-delà, la pyramide se noie : recaler. `voile` = part de brume posée sur le sujet ; la brume commence à `debut × distance`.

### Blocs et tuiles — `import { B, … } from '<…>/kit/voxel'`
| Bloc | Usage | Tuiles (dessus / côtés) |
|---|---|---|
| `B.calcaire` (25) | pierre de taille beige du cœur | `calcaire`, `calcaireB`, `calcaireC`, `calcaireD` tirées par position |
| `B.calcaireClair` (26) | parement brut blanc cassé | `calcaireClair`, `calcaireClairB`, `calcaireClairC` |
| `B.sableMouille` (27) | sable humide | `sableMouille` |
| `B.roche` (28) | roche nue du plateau | dessus `roche`, `rocheB`, `rocheFissure` (sans joint) ; côtés `rocheStrate`, `rocheStrateB` (lits continus d'un bloc à l'autre) |
| `B.eclats` (29) | roche jonchée d'éclats clairs | `eclats`, `eclatsB` ; côtés de roche |
| `B.sableDesert` (30) | sable en plaques, doré pâle | `sableFin`, `sableFinB`, `sableCailloux` |
| `B.calcaireMoyen` (31) | beige « un ton plus clair » | `calcaireMoyen`, `calcaireMoyenB` |
| `B.piste` (32) | sol damé clair | `piste`, `pisteB` |
| `B.cailloutis` (33) | gravier clair de calcaire | `cailloutis`, `cailloutisB` ; côtés de roche |

Luminance moyenne des tuiles (linéaire) : calcaireClair 0,68 · piste 0,62 · calcaireMoyen 0,56 · sableFin 0,59 · calcaire 0,47 · roche 0,39 · cailloutis 0,27 · sableMouille 0,25 (sable sec 0,54 à 0,59 ; saturation 55 % contre 34 %).

Pierre de taille : un joint d'un pixel sur les quatre bords, plus marqué en haut et en bas que sur les côtés (sur un mur on lit des assises, pas un carrelage). Deux pierres voisines donnent un joint de deux pixels.

```ts
tintCalcaire(x, y, z, relief = 1): number            // 0,78 à 1,10, moyenne 0,95 ; une nuance par pierre, par lots
nuanceCalcaire(x, y, z, force = 1): [r, v, b]        // teinte rosée ou grise par pierre, ±4 %, sans effet sur la luminosité
tintDesert(x, y, z, id): number                      // à passer tel quel à VoxelWorld : pierres, sols, reste
nuanceDesert(x, y, z, id): [r, v, b]                 // à passer à la prop nuance : les pierres seulement
melangePlateau(x, y, z, surface = true, sable = 1): number   // id de bloc
```
- `tintCalcaire` : coordonnées entières du bloc, négatives admises. `relief` = part « pierre par pierre » : 1 de près, 0,4 pour un maillage vu de très loin (blocs de 2 ou 3 pixels).
- `tintDesert` : aucun écart bloc par bloc sur les sols (le quadrillage ne doit pas s'y lire), grandes plages de 10 à 40 blocs.
- `melangePlateau` : roche 46 %, sable en plaques allongées par le vent 33 % (15 à 25 blocs de large, 40 à 100 de long), éclats 16 %, cailloutis 5 %. Ne donne que la matière, jamais de relief. `sable` : 0 = roche nue, 2 = très ensablé. Il renvoie `B.cailloutis` et non `B.gravel` : le gravier gris d'origine faisait des trous noirs sur la roche claire.

`<VoxelWorld grid position? tint? nuance? />` et `buildMeshes(grid, { tint, nuance })` : `nuance` est facultatif, références stables comme `tint`.

### Textures — `import { … } from '<…>/kit/textures'`
```ts
tuilePixels(name: TileName): [number, number, number][]   // les 256 pixels d'une tuile, ligne par ligne
tuileCouleur(name: TileName): string                      // couleur moyenne '#rrggbb'
ATLAS_ROWS = 8 ; ATLAS_H = 256                            // étaient 4 et 128 ; tileUV et getAtlas inchangés
```

### Exemple
```tsx
import { Stage } from '../../kit/Stage';
import { VoxelWorld } from '../../kit/World';
import { B, Grid, melangePlateau, tintDesert, nuanceDesert } from '../../kit/voxel';
import { DESERT_JOUR, brumeDesert, journeeDesert } from '../../kit/saisons';

const sol = new Grid(200, 8, 200);                        // au niveau du module : une seule instance
for (let z = 0; z < 200; z++) for (let x = 0; x < 200; x++) sol.set(x, 0, z, melangePlateau(x, 0, z));
sol.fill(90, 1, 90, 110, 1, 110, B.calcaireClair);        // rang de parement
sol.fill(91, 1, 91, 109, 1, 109, B.calcaire);             // cœur beige
const LOOK_RECUL = brumeDesert(DESERT_JOUR, 1200, 0.2);   // grand recul : sujet à 1 200 blocs

<Stage width={W} height={H} cam={cam} look={accelere ? brumeDesert(journeeDesert(u), 1200) : LOOK_RECUL}>
  <VoxelWorld grid={sol} tint={tintDesert} nuance={nuanceDesert} />
</Stage>
```

## 3. Ce que j'ai vérifié (banc d'essai, 5 tours de réglage)

Mesures sur `final_pres_*.png`, luminance sur 255 :

| Zone | AUBE | JOUR | SOIR | CREPUSCULE |
|---|---|---|---|---|
| parement au soleil | 199 | 219 (2 % des pixels au-dessus de 236) | 217 | 201 |
| parement à l'ombre | 153 | 146 | 189 (face peu éclairée) | 153 |
| calcaire beige au soleil | 163 | 185 | 152 | 115 |
| ombre portée au sol | 112 | 95 | 127 | 93 |
| ciel en haut (R V B) | 159 179 214 | 133 166 213 | 150 162 204 | 174 145 173 |

- Rien de brûlé sur la pierre : le parement au soleil garde son grain (écart-type 9 à 12 dans la zone). Moins de 0,5 % de pixels sous 16.
- Le beige reste beige : calcaire au soleil en JOUR = 214 182 131. À l'aube et le soir il devient ambré (saturation 49 à 53 %), au crépuscule brun-rose.
- Fondu : `test_kit.mp4`, écart moyen entre deux images. Trois `mixLook` enchaînés vus de près : 1,9 en moyenne, 4,0 au plus. `journeeDesert` vu de loin : 1,0 en moyenne, 3,1 au plus, une seule inversion de sens de la luminance. Ni saut ni stroboscope. Avec trois `mixLook` bruts, la luminosité fait une bosse douce de 9 niveaux entre JOUR et SOIR (le soleil monte à 34° au milieu de la corde) ; `journeeDesert` n'en montre pas dans la vue de loin.
- Trois distances (`final_3_distances.png`) : à 3 blocs le joint se lit sans dureté ; à 30 blocs on lit des assises ; à 300 blocs pas de moirage, le quadrillage est à peine visible.

## 4. Non-régression de la vidéo 1 (BarrageLong, images 100, 600, 1000)

Le rendu n'est pas déterministe au bit près : deux rendus du même code diffèrent de 1 niveau sur 15 à 1 204 pixels. C'est le plancher de bruit.

| Image | Bruit (même code) | Kit actuel, atlas 8 lignes | Kit actuel, `--props='{"atlasLignes":4}'` |
|---|---|---|---|
| 100 (vue satellite) | max 1, 1 204 px | max 34, 4 497 px dont 1 105 au-delà de 1 | max 3, 3 236 px dont 52 au-delà de 1 |
| 600 | max 1, 205 px | max 1, 1 375 px | max 1, 320 px |
| 1000 | max 1, 15 px | max 4, 2 061 px dont 369 au-delà de 1 | max 1, 2 px |

- Avec l'atlas à 8 lignes, la vidéo 1 est identique à l'œil mais pas au bit : 0,05 % de pixels isolés au pire (texels arrondis autrement par la carte graphique sur une texture plus haute). Les 32 premières cases et leurs coordonnées n'ont pas bougé.
- Pour un rendu fidèle d'une ancienne vidéo, j'ai ajouté la prop d'entrée `atlasLignes: 4` (lue dans `textures.ts`) : images 600 et 1000 au niveau du bruit. Il reste 52 pixels à 2 ou 3 niveaux près sur l'image 100, cause non isolée (d'autres agents ont modifié `persos/` et `marque/` entre mes deux séries de rendus).
- Je n'ai pas pu refaire ce contrôle sur le tout dernier état du code : BarrageLong ne se rend plus à cause de `src/blocs/pyramide/habillage/` (`largeurEcrit is not a function`, `usePolicesHabillage` introuvable). Ce n'est pas un fichier du kit. Depuis le dernier contrôle réussi, je n'ai changé que la palette de la roche, des commentaires et une garde `typeof window`.
- Je n'ai pas réduit l'atlas : les agents plateau, carrière et objets utilisent déjà `B.roche`, `melangePlateau` et les nouvelles tuiles.

## 5. Conseils d'emploi

Quel look pour quel plan :
- S01, S02 (assise à l'aube) : `DESERT_AUBE`. Soleil à l'est-sud-est : caméra tournée vers le nord pour l'avoir « rasant à droite ».
- S03 (accéléré) : `brumeDesert(journeeDesert(u), distance)`, u de 0 à 1 une seule fois.
- S04, S05, S06, S07 : `DESERT_JOUR`. Vue du sud, la face sud est en plein soleil et la face ouest à l'ombre ; `brumeDesert` dès que le sujet est à plus de 150 blocs.
- S09, S10, S11 : `DESERT_SOIR`. Contre-jour doré en regardant vers l'ouest-sud-ouest ; vers le nord, la face ouest est éclairée.
- `DESERT_CREPUSCULE` : pour le passage de l'accéléré seulement. Il rosit fortement la pierre et sature les peaux.

Contre le beige sur beige :
- Sol en `melangePlateau` et murs en pierre de taille, toujours avec `tint={tintDesert}` : la roche nue n'a pas de joint, la pyramide en a, c'est ce qui les sépare à valeur égale.
- Cadrer une face au soleil ET une face à l'ombre : l'écart est de 70 niveaux en JOUR. Avec la caméra au sud-est en JOUR, les deux faces visibles sont éclairées et l'image s'aplatit.
- Garder du ciel dans le cadre : c'est la seule grande plage froide de l'image.
- Parement = `B.calcaireClair` (0,68), cœur = `B.calcaire` (0,47), sol = `B.roche` (0,39) : trois valeurs distinctes. « Notre bloc » : `B.calcaireMoyen` (0,56) si l'on suit la note du conseiller (rester dans les beiges), `B.calcaireClair` si l'on suit le contrat.
- Accents sombres disponibles : `B.sableMouille`, `B.cailloutis`, le bois, les ombres portées.

## 6. Limites connues

- Les looks sont réglés pour la pierre claire : exposition basse. Un blanc pur brûle en plein soleil (le pagne `#efe7d6` de mon témoin dépasse 250) : rester sous `#ddd5c4`. Les peaux brunes sortent sombres et très saturées le soir.
- Mondo n'a pas été essayé sous ces looks (risque de bleu qui vire au violet sous le soleil chaud).
- Brume linéaire, sans effet de hauteur : pas de « brume au pied » à proprement parler, seulement la bande à l'horizon et le voile de distance.
- Ne jamais glisser un plan de sol juste sous une grille : à 300 blocs la profondeur ne les départage plus et le sol clignote par moments (vu sur le banc d'essai, corrigé). Poser le sol lointain autour de la grille, au même niveau (voir `TestKit.tsx`).
- Lecture des pixels d'une tuile : préférer `tuilePixels(nom)` à `getAtlas().image` ; l'atlas fait maintenant 256 × 256.
- Les joints verticaux sont alignés d'une assise à l'autre (grille de cubes) : pas de pose en quinconce.
- `rocheStrate` : un ressaut à la même hauteur dans chaque bloc. Sur une falaise de plus de 6 blocs de haut, les lits se lisent comme des rayures régulières.
- Ombres : au crépuscule (soleil à 5°) elles sont onze fois plus longues que les objets et sortent de la zone d'ombres du Stage ; régler `shadowSize` et `shadowCenter` par plan.

## 7. Images de contrôle (`out/blocs/pyramide/kit/`)

- `final_pres_4looks.png`, `final_loin_4looks.png`, `final_3_distances.png` : les planches à regarder d'abord.
- `final_pres_*.png`, `final_loin_*.png`, `final_macro_*.png`, `final_moyen_*.png` : images pleine taille par look.
- `test_kit.mp4` et `test_kit_planche.png` : les 300 images du banc d'essai.
- `apercu_tuiles.png`, `apercu_mur.png`, `apercu_sol_moyen.png`, `apercu_plateau384.png` : tuiles et sol hors rendu.
- `avant_*.png`, `avant2_*.png`, `apres_*.png`, `apres_atlas4_*.png` : non-régression de BarrageLong.

Images fixes du banc : `npx remotion still src/index.ts PyramideTestKit <sortie>.png --frame=0 --gl=angle --log=error --props='{"vue":"pres","look":"JOUR"}'` (`vue` : macro, pres, moyen, loin ; `look` : AUBE, JOUR, SOIR, CREPUSCULE ; ou `"u":0.5` ; `"regle":{…}` pour essayer un réglage ; `"brut":true` sans teinte).

## Ajouts hors vidéo 2, à connaître
- Réglages de l'eau (vidéo 1, pas décrits plus haut) : `Look.eau?: Partial<EauStyle>` (couleurs peu profond / profond, `profondeur`, `reflet`, `refletTeinte`, `vagues`, `scintille`, `pixel`, écume, glace…), valeurs par défaut `EAU_DEFAUT` dans `kit/matieres.ts` ; `<Stage>` appelle `reglerMatieres(look, frame)`. Exemples d'usage : `chicago/decors/VueLac.tsx`, `pont/decors/Londres.tsx`.
- Aucune vidéo après la 2 n'a modifié les fichiers de `kit/` (contrôlé le 16/10/2026 sur les dates des fichiers).
