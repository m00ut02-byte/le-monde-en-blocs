# Notice « arizona » : le désert de Lake Havasu (vidéo 5, le pont de Londres)

UN seul décor pour S06c à S11 : sable et roche rouge-orangé, mesas et buttes à l'horizon, saguaros, buissons secs, cailloux, un lézard à collier animé, une route goudronnée droite, un chantier ; puis le canal qu'on creuse sous le pont, la vague qui arrive, et la carte postale (eau turquoise, gazon, promenade, palmiers, maisons à colombages, couchant). `npx tsc --noEmit -p .` passe. Vérifié sur images fixes et sur une visite de 300 images, avec un PONT BOUCHE-TROU (cotes de `decors/pont/gabarit.ts`) et des pavés pour camions, piles de blocs et personnages : pas avec les vraies briques.

**Le pont n'est pas dessiné** : poser `<Pont>` dans la même scène.

## Fichiers
- `src/blocs/pont/decors/Arizona.tsx` : `Arizona`, `LOOK_ARIZONA`, `LOOK_CARTE_POSTALE`, `REPERES_ARIZONA`, type `PropsArizona`
- `src/blocs/pont/decors/arizona/textures.ts` : atlas de tuiles propre au décor (le kit n'est pas modifié)
- `src/blocs/pont/decors/arizona/mailleur.ts` : `Tampon`, `champ` (champ de hauteurs en colonnes, hauteurs libres), `pave` (pavé texturé), `matiereArizona()`, `matiereVague()`
- `src/blocs/pont/decors/arizona/terrain.ts` : relief, matières, mesas, semis, bouchons du canal, remblais, carte postale (`getTerrainArizona()`, construit une fois par onglet)
- `src/blocs/pont/decors/arizona/vegetal.ts` : `saguaro`, `buisson`, `caillou`, `palmier`, `maison`
- `src/blocs/pont/decors/arizona/eau.tsx` : `EauCanal`, `zFront`, `eauAuFront`, `niveauEau`, `surfaceEau`, `PASSAGE`
- `src/blocs/pont/decors/arizona/Lezard.tsx` : `Lezard`, `traverseeLezard`
- `src/blocs/pont/tests/TestArizona.tsx` : composition `PontTestArizona` (300 images)

## Emploi
```tsx
import { Arizona, REPERES_ARIZONA as RA } from '../decors/Arizona';
const cam = RA.cameras.s09;
<Stage width={1080} height={1920} cam={cam} look={RA.look('jour', cam)} frame={f} {...RA.ombres(cam)}>
  <Arizona creuse={c} eau={e} f={f} />
  <Pont progres={1} />
</Stage>
// carte postale : <Arizona cartePostale f={f} /> avec look={RA.look('cartePostale', cam)}
```
Monde : 1 unité = 1 m, Y en haut, +X = est, +Z = sud. Le décor se pose tel quel. Pont le long de X centré à l'origine, sable à y = 0. **Le canal fait 30 de large (x de −15 à +15) et file le long de Z**, de z = −100 (une digue de roche de 3 à 7 de haut ferme le bout nord : c'est là qu'est la vanne) à z = +100 ; fond à y = −2,5 ; plein, l'eau est à y = −0,5. Les deux piles extérieures du pont et ses culées restent sur les berges ; les 4 piles sont dans le canal.

| Prop de `Arizona` | Type | Défaut | Rôle |
|---|---|---|---|
| `creuse` | 0 → 1 | 0 (1 en carte postale) | 25 tronçons de 8 m (3 bouchons de 10 m de large chacun) s'enfoncent par crans d'un demi-bloc, du pont vers les deux bouts ; des tas de déblais sortent sur les berges. Le tronçon sous le pont a disparu à `RA.creuse.sousLePont` (≈ 0,15). Aucun maillage reconstruit |
| `eau` | 0 → 1 | 0 (1 en carte postale) | de 0 à 0,6 : la VAGUE (front d'écume en blocs, crête au-dessus des berges, blocs qui sautent) file de z = −100 à +100, eau basse derrière (y = −1,8) ; gerbes contre les piles au passage. De 0,6 à 1 : le niveau monte jusqu'à −0,5. Le front passe sous le pont à `RA.eau.sousLePont` (≈ 0,28). **Mettre `creuse` à 1 avant** |
| `cartePostale` | booléen | false | gazon, promenade dallée, palmiers, lauriers-roses, 4 maisons à colombages ; plus de déblais, de lézard ni de semis sur les berges ; canal creusé et plein, remblais d'accès. À rendre avec `LOOK_CARTE_POSTALE` |
| `f` | image | image courante | lézard, bouillonnement de la vague |
| `lezard` | nombre 0 → 1 ou `false` | boucle de 150 images | avancée de sa traversée devant le pont (trois élans, deux arrêts avec « pompes ») ; il disparaît dès que `creuse` > 0 |
| `lezardEch` | nombre | 1,6 | échelle du lézard (≈ 1,2 m de long à 1,6) |
| `cactusVedette` | booléen | true | le saguaro sous l'arche centrale ; il s'enfonce avec le premier tronçon |
| `remblais` | booléen | = `cartePostale` | rampes de terre de x = ±20 (y = 6) à x = ±58 (y = 0). Sans elles le sol est plat partout |
| `piles` | nombres | [−12,5, −4,5, 4,5, 12,5] | x des piles, pour les gerbes et les moustaches d'écume |
| `lointain`, `semis`, `nuages` | booléens | true | mesas et sol lointain ; saguaros, buissons, cailloux ; cumulus |

## `REPERES_ARIZONA`
- `ySol` 0 ; `hauteurSol(x, z)` (canal creusé) ; `zoneDetail` (x −96…96, z −132…108)
- `canal` : `demiLargeur 15`, `zNord −100`, `zSud 100`, `yFond −2.5`, `yPlein −0.5`, `yVague −1.8`, `troncon 8`
- `creuse` : `sousLePont`, `enfoncement(creuse, d, j)` (0 intact → 1 disparu ; d = rang depuis le pont, j = 0 ouest, 1 milieu, 2 est), `rang(z)`, `pelleteuses` (2 places sur le sable)
- `eau` : `passage 0.6`, `sousLePont`, `auFront(z)` (valeur de `eau` quand le front atteint z), `front(eau)` (z du front), `niveau(eau)` (y de la surface), `surface(eau, z)` (y ou null), `bateau` (trajet sous l'arche centrale)
- `vanne` [0, −2.5, −100] (elle regarde +Z)
- `route` : goudron de 7 de large le long de Z, `axe −45.5`, `voieSud −47.2` (camions vers +Z, lacet 0), `voieNord`, `point(z)`, `depart`, `arrivee`
- `chantier` : sol damé plat au sud-est du pont (x 2…31, z 5…27), `centre`, `piles` (7 places de piles de blocs), `ouvriers` (4 places), `chef`, `piste`
- `cactusVedette { pied, hauteur }`, `saguaros`, `lezard { depart, arrivee, boucle, trajet(u) }`, `remblais`, `rives { promenadeEst 15.8, promenadeOuest, yPromenade 0.18, yGazon 0.1, touristes, palmiers() }`
- `looks { jour, cartePostale }`, `look(nom, cam)` (brume reculée en grand recul), `ombres(cam)`

| Caméra | pos → cible, focale | Cadre |
|---|---|---|
| `s06`, `s06Fin` | [−40.2, 2.3, 28] → [−46.6, 1.9, 4], 40° | la file de camions descend la route vers nous, mesas et saguaros derrière |
| `s07` | [31, 5, 25] → [−1, 3.4, 0], 46° | remontage de trois quarts, chantier au premier plan |
| `s07Chantier` | [22, 2.6, 26] → [13, 1.6, 12], 40° | plan rapproché du chantier (non regardé en image) |
| `s08Large` | [−24, 1.5, 21] → [0, 4, 0], 52° | contre-plongée depuis le sud-ouest, le pont sur le sable |
| `s08Arche` | [3.6, 1.5, 14] → [0.4, 2.3, 0], 40° | le saguaro dans l'arche centrale, le lézard devant, mesas au fond |
| `s09Creuse` | [8, 5.5, 31] → [0, 1.2, 0], 52° | légère plongée, la tranchée s'ouvre vers nous |
| `s09` | [1.5, −0.6, 24] → [0, 2.6, 0], 52° | caméra DANS le canal creusé : la vague arrive sous l'arche centrale |
| `s09Fin` | [2.5, 1.5, 27] → [0, 2.6, 0], 52° | au-dessus de l'eau qui monte |
| `s10` | [12.5, 0.5, 31] → [−4, 4.4, −2], 44° | carte postale au ras de l'eau turquoise |
| `s10Large` | [26, 5, 50] → [−2, 3.2, −4], 50° | tout le pont, promenade, palmier, touristes |
| `s11Pres` | [6.4, 6.9, 5.4] → [5.6, 6.3, 2.5], 30° | parapet sud (à recaler sur le bloc vedette de `REPERES_PONT`) |
| `s11Recul` | [9, 7, 46] → [0, 3.2, 0], 46° | fin du recul, au-dessus de l'eau |

## Lumières
- `LOOK_ARIZONA` : soleil au sud-est (azimut 36°, hauteur 27°), ciel bleu franc, eau bleu vif. Les faces sud et est sont éclairées : filmer depuis le sud.
- `LOOK_CARTE_POSTALE` : couchant, soleil à l'ouest-sud-ouest (azimut −60°, hauteur 13°), bande dorée à l'horizon, eau turquoise. Filmer depuis le sud-est (face sud du pont dorée, ombres des palmiers dessus).
- La couleur de l'eau vient du look (`look.eau`) : avec un autre look, l'eau prend ses couleurs à lui.

## Conseils pour S09
- Creuser avec `s09Creuse` (0 → 1 en 40 images se lit bien), descendre vers `s09`, puis faire venir l'eau : `eau` de 0,08 à 0,42 en une quarantaine d'images (le front fait alors ≈ 3 m par image) ; de 0 à 0,6 en une seconde, c'est trop rapide. Le front atteint la caméra `s09` (z = 24) à `RA.eau.auFront(24)` ≈ 0,35 : remonter vers `s09Fin` à ce moment, sinon la crête (y jusqu'à +1,5) passe sur l'objectif.

## Images de contrôle (`out/blocs/pont/arizona/`)
- `planche.png` : S06, S07, S08 large, S08 arche, creusement à 0,12 / 0,45 / 0,9, vague à 0,2 / 0,29 puis eau à 0,8, carte postale (`s10`, `s10Large`). `f_*.png` : les mêmes en pleine taille ; `visite.mp4`, `visite_planche.png` ; `v1_…` à `v6_…` : les itérations.
- Mode exploration : `npx remotion still src/index.ts PontTestArizona x.png --frame=20 --gl=angle --log=error --props=fichier.json` avec `{"vue":"s09","creuse":1,"eau":0.3,"carte":false,"cam":{…},"f":30,"nus":true,"sansPont":true,"remblais":true,"lezard":0.5}`.

## Limites connues
- Pas de reflet du pont dans l'eau (l'eau du kit ne reflète que le ciel) : scintillement et vagues seulement.
- L'eau n'est pas découpée par le creusement : avec `creuse` < 1 et `eau` > 0, la nappe traverse les bouchons restants.
- Le bout sud du canal (z = 100) est un cul-de-sac et le canal ne continue pas dans le lointain : garder les caméras au sud du pont tournées vers le nord, à z < 60.
- Les bouchons descendent d'un bloc entier (cran de 0,5) : pas de godet ni de sable qui vole, c'est le rôle de `Pelleteuse`.
- Le ciel du couchant est mauve pâle au-dessus de la bande dorée ; le goudron tire sur le bleu (reflet du ciel).
- Mesas en colonnes de 6 m : à ne pas approcher à moins de 150 m. Zone détaillée 192 × 240 ; au-delà, sol en cases de 6 m.
- `s07Chantier` et `s11Pres` n'ont été réglées que sur le pont bouche-trou ; Mondo n'a pas été essayé sous ces looks.
- Le lézard est petit en plan large (`s08Large`) : monter `lezardEch` ou le montrer avec `s08Arche`.
- Coût : une image fixe en 35 à 45 s, lancement compris.
