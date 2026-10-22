# Notice « camp » (vidéo 16) : `Feu`, `Archet`, `Gamelle`, `Plateforme`, `Brochettes`, `Larve`, `Moustiques`

Fichiers : `src/blocs/dinos/objets/Camp.tsx` (entrée, ré-exportée par `objets/index.ts`), `objets/camp/*.tsx`. Tout est fonction pure de `f` (passer l'image GLOBALE). 1 u = 1 m, sol de la forêt à y = 0 : tous mes objets posés commencent à y ≥ 0,02 (aucune face dans le plan du sol). Pavés instanciés repris de la vidéo 14 (`maison/decors/interieur/cubes`, lecture seule).
Banc : `DinosTestCamp` (`tests/TestCamp.tsx`, 300 images, 6 plans de 50 ; props `{ plan: 0…5, l }`). Images : `out/blocs/dinos/camp/planche.png`, `it2/*.png` ; `out/blocs/dinos/camp/stills.mjs` (empaquette dans `out/blocs/dinos/camp/_bundle`, pas dans Temp, que d'autres agents vident en cours de rendu).

`CAMP` = cotes du contrat : `feu` (1,5 ; 0 ; 1,5), `tronc` (5 ; 0 ; −3), `rayonTronc` 0,6, `hauteurPlateforme` 4,5.

## `Feu` — LA lumière de la nuit
| prop | défaut | effet |
|---|---|---|
| `f` | — | horloge |
| `allume` | 1 | 0 bûches froides ; 0 → 0,35 fumée seule (épaisse) ; 0,15 → 0,5 braises ; 0,4 → 0,85 flammes ; 1 feu vif |
| `at` | `CAMP.feu` | centre du foyer au sol (cercle de pierres de rayon ≈ 0,5) |
| `lumiere` | 1 | multiplicateur de la lumière ponctuelle (`#ff9444`, 5 au plus, portée 18, vacille ; réglée le 21/10 pour qu'un visage à 1,5 m garde ses couleurs : ne pas la pousser au-delà de 1,5) |
| `hauteurLumiere` | 0,8 | à monter (1,1-1,2) en gros plan, sinon ce qui est à 30 cm du feu brûle |
| `flammes` | 1 | hauteur des flammes (≈ 0,9 m à 1) ; **0,25 sous la gamelle, 0,4 sous les brochettes** |
| `fumee` | 1 | panache gris chaud translucide (2,5-4 m) ; 0,25 pour un gros plan de cuisson |
| `vent` | [0,25 ; −0,1] | dérive du haut du panache et des étincelles |

`lueurFeu(f)` : le même vacillement (0,7…1) pour une lueur sur un perso (`lueur` de l'humain). Réglages vus (`it4/`) : `lumiere` 1 partout (nuit avec voyageur assis à 1,5 m, gamelle, brochettes). Cœur des flammes jaune-orange, fumée en volutes fines gris-brun.

## `Archet` (S06)
Props `t` (va-et-vient, 1 = un aller-retour, ex. `f / 9`), `f`, `at` (pied de la planchette au sol), `yaw` (deg), `fumee` 0…1 (au pied du foret), `braise` 0…1 (encoche rougeoyante), `planchette` (false = sans). Planchette le long de X local, foret en x = 0,1 qui tourne, arc le long de Z local. `reperesArchet(t, at, yaw)` → `{ poignee, appui, foret }` en monde : la main de l'arc va sur `poignee` (elle bouge avec `t`), l'autre main sur `appui` (y 0,47). Enchaînement conseillé : archet avec `fumee` et `braise` montantes, puis `Feu allume` 0 → 1 à côté.

## `Gamelle` (S06)
Props `f`, `at` (= centre du feu, défaut `CAMP.feu`), `bout` 0…1 (frémit, bulles, bouillons au-delà de 0,55, vapeur gris chaud), `microbes` 0…1 (0 → 0,2 : 5 microbes verts à gros yeux surgissent à la surface avec rebond et nagent ; 0,3 → 1 : chacun est enfermé dans une bulle qui monte et éclate ; à 1 il n'en reste aucun), `pierres` (false = sans). `GAMELLE` = `{ yEau: 0,415, yBord: 0,47, rayon: 0,18 }` (relatifs à `at`). Poser `<Feu flammes={0.25} lumiere={0.35} hauteurLumiere={1.2}>` au même `at`. Caméra vue : à 0,95 m, 1,12 de haut, fov 34.

## `Plateforme` (S07, S08)
Props `f` (échelle qui ondule), `tronc` (pied du tronc, défaut (5 ; 0 ; −3)), `rayonTronc` (0,6), `hauteur` (4,5), `vers` (point vers lequel elle s'ouvre, défaut centre de la clairière), `echelle` (false = sans). Plancher 2,5 × 2 m de 10 rondins (dessus à hauteur + 0,065) qui mord de 15 cm dans le tronc, longerons, jambes de force, ligatures de lianes, garde-corps latéraux, échelle de lianes du bord extérieur jusqu'à y = 0,02. Elle s'accroche à n'importe quel tronc rond (vérifier que l'araucaria de la brique forêt n'a pas de branche dans le plancher). `reperesPlateforme({ tronc?, hauteur?, vers?, rayonTronc? })` → `{ yDessus, centre, assisBord, yawVoyageur, echelleHaut, echelleBas }` (monde) : `assisBord` + `yawVoyageur` = voyageur assis au bord, jambes pendantes vers la clairière (vérifié avec `assisTape`).

## `Brochettes` (S11)
Props `f`, `at` (= centre du feu), `yaw` (0 : bâtons plantés côté −Z, vivres au-dessus du feu vers +Z, à regarder depuis +Z), `cuisson` 0…1 (crème / argent / beige → doré, marques de grill sur le poisson, filets de vapeur, grésillements), `lueur` (reflet chaud du feu sur les vivres, défaut 1 : sans lui, à contre-jour, ils sont noirs). Trois bâtons écartés (bouts à x = −0,45 ; 0 ; +0,45) : 4 grosses larves (taille 1,45), un poisson entier de 0,4 m (tête, œil, nageoires, queue en V), grappe de 9 pignons. Vivres entre 0,6 et 1,05 m. **Cadrer au moins 1,2 m de large** (à 2,3 m, fov 40 coupe les bâtons latéraux : prendre fov ≥ 50 ou reculer).

## `Larve` (S11 : à tenir)
Props `f`, `at` (centre), `rotation` (deg, YXZ), `taille` (1 ≈ 0,12 m), `gigote` 0…1, `cuite` 0…1, `yeux`, `graine`, `lueur`. Axe local +X = queue → tête, ventre −Y. Pour la main : `at` = point de prise du perso, `rotation` pour coucher l'axe dans la main ; `gigote` 0,5 si elle est cuite et croquée (ou 0).

## `Moustiques` (S08)
Props `f`, `at` (centre de l'essaim), `nombre` (6), `rayon` (0,45), `chasse` 0…1 (un à un, ils culbutent et filent vers le haut à l'opposé de `source`, rapetissent, disparaissent), `source` (le feu), `taille` (1 = 4 cm ; **3 en plan moyen**, sinon invisibles).

## Limites connues
- Lumière : un point unique sans ombres portées ; près du feu, le sol sature en orange (voulu la nuit, à doser par `lumiere`).
- Fumée et vapeur prennent la teinte du ciel (bleutées de jour sur ciel bleu) ; les gros pavés de fumée se lisent comme des plaques vues de près.
- Moustiques : l'orientation des pavés est approchée pendant la culbute ; à `taille` 1 ils ne se lisent qu'en très gros plan.
- Larve tenue en plein jour : le reflet du ciel la grisaille encore un peu (crème chaud de près, `lueur` 0,3 aide).
- Pas de vérification en vrai décor (forêt pas encore livrée) ni de raccord main/archet avec le geste `frotteBaton`.
