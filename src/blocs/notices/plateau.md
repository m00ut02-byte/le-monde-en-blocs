# Notice « plateau » : Plateau, Carriere, Labo (vidéo 2, la Grande Pyramide) — version contrôlée

Cette notice remplace la précédente. La brique a été contrôlée puis corrigée avec les VRAIES briques des autres agents (Pyramide, ContourPointille, BlocPierre, Traineau, Corde, Humain en tenue d'ouvrier, FileSilhouettes). `npx tsc --noEmit -p .` passe sans erreur.

## Fichiers
- `src/blocs/pyramide/decors/Plateau.tsx` : `Plateau`, `REPERES_PLATEAU`, type `PropsPlateau`
- `src/blocs/pyramide/decors/Carriere.tsx` : `Carriere`, `REPERES_CARRIERE`, `LOOK_CARRIERE`, `poseNotreBloc`, `versLocal`, types `PropsCarriere`, `CoteDecolle`
- `src/blocs/pyramide/decors/Labo.tsx` : `Labo`, `REPERES_LABO`, `LOOK_LABO`, types `PropsLabo`, `Couloir`
- `src/blocs/pyramide/decors/plateau/terrain.ts` (terrain, fosse, piste, sol lointain) et `plateau/paves.ts` (pavés plus fins qu'un cube)
- `src/blocs/pyramide/tests/TestPlateau.tsx` : composition `PyramideTestPlateau` (300 images), montée comme un réalisateur

Monde : 1 unité = 1 m, Y en haut, +X = est, +Z = sud. Les décors extérieurs sont en coordonnées MONDE (aucune position à donner). Lacets en degrés : 0 = regarde +Z (sud), 90 = est, 180 = nord. `V3 = [x, y, z]`, `Cam` = type du kit.

Dépendances nouvelles (lecture seule) : `Carriere.tsx` importe `BlocPierre` de `../objets` et les constantes `LEVIER`, `LEVIER_APPUI`, `PIC_CIBLE`, `TAILLE_CIBLE`, `POUSSE` de `../../persos/Humain`.

## Exemple d'usage (S07, la révélation en UNE seule scène)

```tsx
import { Plateau, REPERES_PLATEAU as RP } from '../decors/Plateau';
import { Carriere, REPERES_CARRIERE as RC } from '../decors/Carriere';
import { Pyramide, ContourPointille } from '../decors/Pyramide';
const c = RP.cameras;
const cam = camKeys(f, [[debut, c.s07Fond], [question, c.s07Fond2, E.linear], [milieu, c.s07Sortie, E.in], [fin, c.s07Fin, E.out]]);
<Stage width={1080} height={1920} cam={cam} look={RP.lookRecul(journeeDesert(0.7), cam)} {...RP.ombres(cam)}>
  <Plateau />
  <Carriere />
  <Pyramide assises={75} />
  <ContourPointille depuis={75} />
  <Traineau position={RC.departTraineau.at} lacet={180} charge="notre" arrime />
  {/* haleurs : y = RP.hauteurSol(x, z) pour les pieds, RP.piste.hauteur(z) pour le traîneau qui glisse */}
</Stage>
```

## 1. Plateau

`<Plateau creuse={1} lointain />`

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `creuse` | nombre 0 → 1 | 1 | creusement de la fosse (S03). 0 = rocher intact, 1 = fosse finie. 12 couches d'une unité enlevées par tranches de 16 de large ; aucun maillage reconstruit |
| `lointain` | booléen | true | sol lointain (plan jusqu'à ±3000) et vallée ; false pour un plan serré au fond de la fosse |

Contenu : zone détaillée en cubes x −210…210, z 96…346 ; roche claire, sable en longues traînées dans le sens du vent, éclats, dalles rocheuses de +1/+2 qui portent des ombres ; aucune dune, aucun Sphinx, aucune autre pyramide, aucune rampe adossée, ni Nil ni port. Bande vert sombre de vallée à l'EST seulement (x > 560, 16 unités en contrebas). Place de la pyramide libre et plane (carré de 240 centré à l'origine, y = 0, marge de 16).
- **Fosse** : x −170…−14, z 180…280 (bord nord à 60 du pied sud de la pyramide), fond à y = −12, parois en gradins de 2, contreforts sur le mur nord entre x = −118 et −68. Blocs en attente sur le fond (x −61…−54, z 244…246 et x −39…−38, z 242…243).
- **Piste** de sol damé clair : 9 de large, axe x = −45,5, droite, plein nord. Fond de la fosse (z 246 → 238), chaussée de déblais en pente 1 pour 5 (z 238 → 178, marches de 0,2), puis plateau jusqu'au pied sud (z = 121).

`REPERES_PLATEAU` :
- `pyramide` : `{ centre: [0,0,0], cote: 240, piedSud: [0,0,120] }`
- `fosse` : `centre [-92,0,230]`, `fond [-95,-12,236]`, `x0 -170`, `x1 -14`, `z0 180`, `z1 280`, `yFond -12`, `profondeur 12`, `bordNord [-45.5,0,180]` (départ de la ligne « JUSTE À CÔTÉ »), `bordOuest [-170,0,230]`, `frontDeTaille [-137,-10,215]`
- `piste` : `axe -45.5`, `largeur 9`, `depart [-45.5,-12,246]`, `bas [-45.5,-12,238]`, `haut [-45.5,0,178]`, `pied [-45.5,0,121]`, `trace` (ces 4 points), `cap 180`, `penteRampe` (≈ 11,3°), `hauteur(z)` (hauteur LISSE de l'axe : pour faire glisser un traîneau), `point(u)` → `{ at, pente }` (u = 0 départ, 1 pied de la pyramide)
- `hauteurSol(x, z)` : hauteur exacte du dessus des cubes (marches comprises), fosse creusée
- `vallee` : `{ cote: 'est', x: 560 }` ; `zoneDetail` : `{ x0 -210, x1 210, z0 96, z1 346 }` ; `ombresRecul` : 420
- **NOUVEAU `lookRecul(look: Look, cam: Cam): Look`** : recale la brume du look sur la distance caméra → cible (fogNear ≥ 0,55 d, fogFar ≥ 3,4 d). Continu : à appeler à chaque image d'un mouvement de caméra, sans saut ; rend le look tel quel pour un plan rapproché.
- **NOUVEAU `ombres(cam: Cam): { shadowSize, shadowCenter? }`** : props d'ombres du Stage adaptées à la caméra (`{...REPERES_PLATEAU.ombres(cam)}`).
- `cameras` :

| Nom | pos → cible, focale | Usage |
|---|---|---|
| `s03Debut` | [-235,62,410] → [-20,40,40], 72° | S03, début : trois quarts depuis le sud-ouest, la fosse au premier plan |
| `s03Fin` | [-250,70,440] → [-20,58,40], 72° | S03, fin : pyramide finie ≈ 80 % de la largeur, sommet vers y 720 |
| `s03DebutLoin`, `s03FinLoin` | [165,80,610] → [-25,40,40] puis [185,95,665] → [-25,62,40], 54° | variante depuis le sud-est (pyramide à 70 %, fosse en liseré) |
| `s07Fond` | [-33.5,-9.3,248.5] → [-45.8,-10.3,237.2], 52° | S07, départ : au fond de la fosse, traîneau à gauche, haleurs sur la rampe à droite |
| `s07Fond2` (nouveau) | [-33,-9.05,249.1] → même cible, 52° | la même après une lente dérive |
| `s07Sortie` (modifiée) | [-120,22,318] → [-38,18,120], 62° | image de passage : la caméra recule vers le sud-ouest en tournant à droite |
| `s07Fin` (modifiée) | [-255,64,445] → [-20,38,40], 72° | fin : même point de vue que S03 ; fosse et rampe au premier plan, pyramide à mi-hauteur ≈ 78 % (base vers y 1150, terrasse vers y 850, pointe du contour vers y 650) |
| `s07FinLoin` (nouveau) | [-130,115,660] → [-22,32,60], 50° | l'ancienne fin, presque de face ; la fosse n'est qu'une bande mince |
| `s09` (modifiée) | [-38.5,1.6,172] → [-45.6,0.9,163.5], 46°, flou 2, mise au point 10 | option B : haleurs de trois quarts dos (convoi vers z = 166), face sud et arête sud-ouest sur le ciel |
| `s09ContreJour` | [-43,1.7,140] → [-46,1.9,160], 38°, flou 2,5 | option A : caméra vers le sud, vrai contre-jour, pas de pyramide (convoi vers z = 152) |
| `s11Pied` (modifiée) | [-33.5,1.15,129.5] → [-52,4,118.5], 52° | contre-plongée le long du pied sud, ciel du soir à gauche (traîneau vers z = 124) |

## 2. Carriere (emboîtée dans la fosse, mêmes coordonnées monde)

`Carriere` n'ajoute que les détails fins : c'est `Plateau` qui porte gradins, parois, sol et ciel. Il faut toujours les deux.

```tsx
const H = RC.carriers.haut, B = RC.carriers.bas;
const INSTANTS = [imageDuMotBois - debut];           // image locale de l'appui sur les leviers
<Stage width={1080} height={1920} cam={RC.cameras.s05Large} look={LOOK_CARRIERE} {...RC.ombres}>
  <Plateau />
  <Carriere cote="nord" decolle={leveeLevier(l, INSTANTS)} />
  <Humain f={l} action="taille" tenue="ouvrier" at={H.at} yaw={H.lacet} cible={H.cible} cote={H.cote} />
  <Humain f={l} action="pic" tenue="ouvrier" at={B.at} yaw={B.lacet} cible={B.cible} cote={B.cote} />
  {RC.leviersNord.map((lv, n) => <Humain key={n} f={l} action="levier" tenue="ouvrier" at={lv.pieds} yaw={lv.lacet} instants={INSTANTS} />)}
</Stage>
```

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `decolle` | 0 → 1 (jusqu'à 1,3 pour un rebond) | 0 | notre bloc se soulève d'un cran (8°, une fente s'ouvre) |
| `cote` | `'est'` \| `'ouest'` \| `'nord'` | `'est'` | côté qui se soulève. **`'nord'` (nouveau) est le seul compatible avec l'action « levier » de l'ouvrier** |
| `notreBloc` | booléen ou élément React | true | true = `<BlocPierre notreBloc />` (le bloc crème des autres plans) ; false = rien ; élément = rendu à sa place (origine = centre de la BASE) |
| `eclats` | booléen | true | éclats et gravats fixes (poste de taille et bas de la rampe) |
| `cales` (nouveau) | booléen | true | les deux cales de pierre (points d'appui des leviers) au nord de notre bloc |

`LOOK_CARRIERE` : `DESERT_JOUR` avec moins d'ambiance (`hemiIntensity 0.26`). Pour S05 et S06.
`poseNotreBloc(decolle, cote)` → `{ base, centre, rotZ, rotX, pivot }` (`rotX` pour `'nord'`, `rotZ` pour `'est'` et `'ouest'`).
`versLocal(point, at, lacet)` : point du monde → repère d'un personnage (pour une prop `cible` ; avec `cote = +1`, changer le signe de x).

Le poste de taille, d'est en ouest : fond de la fosse → rangée du bas (dont le SECOND BLOC, saignée à mi-hauteur) → tranchée de travail → front de 2 de haut → rangée du haut sur la banquette à y = −10 (dont NOTRE BLOC, saignée de 0,3 au sud, deux encoches dessous côté est, deux rainures et deux cales côté nord) → plate-forme. Au sud, à partir de z = 225, le REDAN : la paroi du fond à l'ombre.

`REPERES_CARRIERE` :
- `niveaux` : `fond -12`, `plateforme -10`, `dessusNotreBloc -9`, `dessusRangeeBas -11`
- `notreBloc` : `taille 1`, `avant { base [-136.5,-10,215.5], centre [-136.5,-9.5,215.5] }`, `apres` (côté est), `pose(decolle, cote)`, `facesLibres ['est','nord','haut']`
- `secondBloc` : `base [-133.5,-12,214.5]`, `centre [-133.5,-11.5,214.5]`
- `carriers` (modifié : `at` recalculé, `cible` et `cote` ajoutés) :
  - `haut` : `at [-137.2,-10,215.64]`, `lacet 75`, `outil [-136.9,-9,216.15]`, `cible [0.42,1,0.42]`, `cote 1` (action « taille »)
  - `bas` : `at [-134.52,-12,214.93]`, `lacet 75`, `outil [-133.7,-11.5,215.15]`, `cible [0,0.5,0.85]`, `cote 1` (action « pic »)
  - `compagnon` : `at [-137.8,-10,214.1]`, `lacet 100`
- `saignees` : `[{ at [-136.5,-9,216.15], axe 'x', largeur 0.3, profondeur 1 }, { at [-133.5,-11,215.15], axe 'x', largeur 0.3, profondeur 0.5 }]`
- **`leviersNord` (nouveau, 2 entrées)** : `{ appui, pieds, lacet, bec }` = `{ [-136.28,-9.86,214.75], [-136.28,-10,213.25], 0, [-136.28,-10,215.03] }` et `{ [-136.73,-9.86,214.75], [-137.09,-10,213.30], 14, … }`
- `leviers` (côté est, inchangé) : `encoche`, `poignee`, `pieds`, `lacet -110`. Géométrie d'un levier dessiné à la main seulement, pas celle de l'ouvrier. `appuisOuest` pour `cote="ouest"`.
- `blocSol` (S06) : `base [-130.5,-12,213.5]`, `centre [-130.5,-11.5,213.5]`, `pousseur { at [-131.5,-12,213.5], lacet 90, sens [1,0,0] }` (corrigé : à 0,5 de la face, comme l'attend « pousseBloc »)
- `departTraineau` (S07) : `{ at [-45.5,-12,241], lacet 180 }` ; `ombres` : `{ shadowSize: 60 }`
- `cameras` : `s05Large` `[-127.2,-9.5,207.6] → [-135.4,-9.2,215.2], 44°` ; `s05Bas` (modifiée) `[-129.6,-10.3,211.9] → [-134.2,-11,215], 36°` ; `s05Haut` (modifiée, en légère plongée) `[-131.4,-8.1,211] → [-136.8,-9,215.9], 32°` ; `s05Bloc` `[-132.3,-9.55,211.7] → [-136.4,-9.6,215.45], 30°` (pour `cote="est"`) ; **`s05Levier` (nouveau)** `[-130,-9.3,213.9] → [-136.4,-9.55,214.4], 42°` (pour `cote="nord"`) ; `s06` `[-123.6,-11.35,204.1] → [-131,-10.55,213.6], 34°, flou 3` ; `s07Depart` (= `REPERES_PLATEAU.cameras.s07Fond`)

## 3. Labo (S08)

```tsx
<Stage width={1080} height={1920} cam={REPERES_LABO.cameras.large} look={LOOK_LABO} {...REPERES_LABO.ombres}>
  <Labo sec={u} bourrelet={b} gouttes={g} mouille={m} humide={v} boutSec={false} />
  <Corde points={[REPERES_LABO.attacheCorde('sec', u), REPERES_LABO.lune('sec', u)]} f={f} epaisseur={0.16} pas={0.3} />
</Stage>
```
Repère propre au labo : dessus de la table à y = 0, bac centré à l'origine, long de 12 le long de X, caméra en +Z, traîneaux tirés vers +X (la droite). Couloir SEC au fond (z = −1,8), HUMIDE devant (z = +1,8).

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `sec`, `humide` | 0 → 1 | 0 | position du mini-traîneau dans chaque couloir (0 = départ à gauche) |
| `bourrelet` | 0 → 1 | 0 | tas de cubes de sable devant les patins du traîneau sec (le nez se cabre) |
| `gouttes` | 0 → 1 | 0 | chute de 4 cubes bleus sur le couloir humide (rien de visible à 0 et à 1) |
| `mouille` | 0 → 1 | 0 | vague de sable mouillé qui part du point d'impact et gagne tout le couloir |
| `traineauSec`, `traineauHumide` | booléen | true | affiche chaque traîneau |
| `boutSec`, `boutHumide` | booléen | true | bout de corde posé devant le traîneau (false quand Mondo tire avec une vraie corde) |
| `sillons`, `studio`, `accessoires` | booléen | true | traces des patins ; table et fond ; bécher et règle |

`REPERES_LABO` : `table`, `bac { x0 -6.45, x1 6.45, z0 -3.75, z1 3.75, yBord 1.3, ySable 1 }`, `couloirs`, `course { depart -4.0, bout 3.6, longueur 3.93, nez 2.13, arriere 1.8 }` (modifié : traîneau agrandi de 15 %), `positionTraineau(couloir, u)`, `attacheCorde(couloir, u)`, `dessusBloc(couloir, u)`, `impact [-0.4,1,1.8]`, `yLacher 6.2`, `mondo { centre [3.2,6.9,-3], taille 3 }`, `lune(couloir, u)` (attache + [2.6, 2.3, 0] ; rester à u ≤ 0,8), `cameras { large [0,30,52] → [0.3,1.6,0] ; sec [-1,29,50] → [-0.4,1.4,-0.6] ; humide [1.2,27.5,50.5] → [0.8,1.6,0.5] }` (30°), `ombres { shadowSize 15, shadowCenter [0,1,0] }`.

## Lumière
- Grands reculs (S03, fin de S07) : `REPERES_PLATEAU.lookRecul(journeeDesert(u), cam)` et `{...REPERES_PLATEAU.ombres(cam)}`. S03 : u de 0,192 à 1. S07 : u = 0,7 à 0,8.
- S05, S06 : `LOOK_CARRIERE`. Avec `DESERT_AUBE` ou `DESERT_SOIR`, le fond de la fosse est presque tout à l'ombre.
- S09, S11 : `DESERT_SOIR`.

## Images de contrôle
- `out/blocs/pyramide/plateau/test_plateau.mp4` (300 images, 1080×1920) et `out/blocs/pyramide/plateau/planche.png`
- `out/blocs/pyramide/plateau/cles/` : `f005 f040 f062 f072` (S03), `f078 f100 f112 f122 f138` (S07), `f141 f145 f148` (S09, S09 contre-jour, S11), `f156 f168 f176 f186` (S05 : large, bas, haut, leviers), `f205` (S06), `f240 f262 f275 f296` (labo)
- `out/blocs/pyramide/plateau/v3/` : essais du contrôle (`e1_a`…`e7_a`, `m1`…`m3`, `planche_i1`, `planche_i2`) ; `v2/` : itérations du premier agent
- Mode exploration : `npx remotion still src/index.ts PyramideTestPlateau x.png --gl=angle --props=fichier.json` avec `{"vue":"carriere"|"plateau"|"labo","cam":{…},"u":0.7,"h":75,"creuse":1,"cote":"nord","decolle":1,"s06":true,"zNotre":166,"l":30}` ; plusieurs essais d'un coup : `{"essais":[…]}` avec `remotion render … dossier --sequence --image-format=png --frames=0-N`.

## Contrôle

**Note : 5,5 / 10 avant, 7 / 10 après.**

Réponses aux questions posées :
- Anachronismes : aucun (ni dune, ni Sphinx, ni autre pyramide, ni rampe adossée, ni Nil ; la vallée verte est noyée dans la brume).
- Fosse et piste : lisibles dans les grands reculs depuis le sud-ouest ; en bande mince depuis le sud.
- Révélation de S07 : fonctionne en une seule scène avec la vraie pyramide et son contour.
- Carrière : du contraste (ciel, paroi à l'ombre, ombres portées), mais l'ensemble reste doré sur doré.
- Notre bloc : se lit (crème sur doré). Ses saignées : mal, elles sont au sud, cachées depuis les caméras.
- Labo : rupture nette ; gouttes, bourrelet et sable qui fonce lisibles.

Ce que j'ai corrigé :
- **Grands reculs** : le sol lointain faisait un motif de camouflage ; les plaques sont devenues de longues traînées dans le sens du vent et l'écart roche / sable est réduit. `lookRecul` et `ombres(cam)` ajoutés : avec l'ancienne brume, la pyramide se noyait et le brouillard sautait pendant la sortie de fosse.
- **Fin de S07** : nouvelle caméra depuis le sud-ouest, la fosse occupe le premier plan au lieu d'une bande de 60 pixels ; l'ancienne reste sous `s07FinLoin`.
- **Départ de S07** : éclats, gravats et trois blocs au premier plan à la place du rocher nu.
- **S09 et S11** : avec la vraie pyramide, les deux caméras donnaient un mur plein cadre ; elles montrent maintenant l'arête et le ciel.
- **Leviers** : les repères `leviers` étaient inutilisables avec l'action « levier » de l'ouvrier. Ajout de `cote="nord"`, `leviersNord`, cales, rainures, caméra `s05Levier`.
- **Carriers** : positions recalculées, `cible` et `cote` fournis ; pousseur de S06 rapproché ; caméras `s05Bas` et `s05Haut` refaites sur les vrais ouvriers.
- **Notre bloc** : c'est maintenant le `BlocPierre notreBloc` des objets (l'ancien cube était plus blanc que dans les autres plans).
- **Labo** : traîneaux, gouttes et bourrelet agrandis, quadrillage de la table adouci, pénombre autour du bac, bac remonté hors de la bande des sous-titres ; grille mémorisée au niveau du module.

Ce qui reste faible, et comment le contourner :
- **Pyramide pâle sur horizon pâle** dans les grands reculs de l'après-midi. Essayer `look={{ ...look, fog: '#d8b07a', brumeCiel: 0.06 }}` après `lookRecul` (essai `v3/e3_a.png`, 3e image), ou u = 0,8.
- **Fin de S07** : pyramide à 78 % de la largeur (60 % demandés) ; la fosse et la ligne « JUSTE À CÔTÉ » tombent dans la bande des sous-titres (y 1180 à 1420). Viser plus bas (cible y ≈ 20) pour remonter la fosse, ou reculer la caméra.
- **`s07Sortie`** : pendant le passage, la face sud remplit brièvement le haut du cadre ; garder ce temps court.
- **Saignées** : pour les montrer, monter la caméra (plongée comme `s05Haut`) et faire partir les `Eclats` de `saignees[n].at`.
- **`s05Levier`** : la tête du carrier du bas dépasse en bas du cadre ; ne pas l'afficher pendant ce temps, ou cadrer plus haut.
- **Départ de S07** : le mur du fond est éclairé de face ; les trois blocs du premier plan touchent le haut de la bande des sous-titres.
- **S11** : le tiers bas est du sol clair assez vide ; y poser les haleurs détaillés.
- `Plateau` sans `Carriere` laisse deux cases creuses d'une unité (sous notre bloc et juste au nord) : invisible de loin, à ne pas filmer de près.
- `creuse` intermédiaire : la fosse se vide par couches horizontales, pas gradin par gradin.
- La rampe se lit comme un escalier fin ; `piste.hauteur(z)` donne la ligne lisse.
- Mondo n'a pas été essayé dans le labo (volume témoin bleu) ; le reste a été vérifié avec les vraies briques.
- Le dossier temporaire de session est partagé entre agents : y préfixer ses fichiers (plusieurs de mes scripts y ont été écrasés par d'autres).
