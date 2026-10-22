# Wombat — `src/blocs/persos/Wombat.tsx` (+ `persos/wombat/`)

Wombat commun en blocs : rond, trapu, court sur pattes, sans queue, museau large à truffe carrée, petites oreilles rondes, pelage brun-gris chaud. Grand visage pixel : yeux noirs brillants EN RELIEF qui font le coin de la tête (ils se lisent de face, de trois quarts et de profil), paupières, sourcils mobiles, joues qui rougissent, mâchoire articulée (langue, incisives), croupe qui roule à part. Tout est fonction pure de l'image locale `f`. Banc d'essai : `WombatTestWombat` (`src/blocs/wombat/tests/TestWombat.tsx`).

## Repère et taille
- Il regarde +Z à `yaw` 0 ; pivot `at` au sol sous le milieu du corps. **+X local = SON flanc gauche** (à droite de l'écran vu de face). `cote: 1` = vers +X, `cote: -1` = vers −X.
- À `taille` 1 : 1,1 du nez (z = +0,55) à la croupe (z = −0,55), dos à 0,70 (oreilles 0,76), 0,6 de large. Assis : 0,95 de haut.

## Composant
```tsx
<Wombat
  f={imageLocale}             // 0 = début de l'action (ou de l'enchaînement)
  action="machonne"           // voir le tableau ; défaut 'repos'
  suite={[[0, 'trottine'], [24, 'piedestal', { piedestal: 0.45, tenue: 14 }]]} // enchaînement : remplace `action`
  at={[x, y, z]} yaw={90} taille={1} graine="wombat"
  cote={1}                    // côté des gestes asymétriques (épaule, tête penchée, demi-tour)
  regard={[x, y]}             // facultatif, −1..1 : impose le regard, tourne un peu la tête
  herbe                       // touffe dans la gueule : par défaut pendant 'machonne' seulement ; true / false l'impose
  cubeSur={0.35}              // hauteur de la surface derrière lui (ne sert qu'au repère `cube`)
  coupe                       // planche en coupe (true, ou 0..1 pour la transition)
  poussiere={[...couleurs]}   // ou false (défaut COULEURS_POUSSIERE_WOMBAT)
  // options des actions (aussi acceptées étape par étape dans `suite`) :
  phase piedestal tenue recule epaule cap hauteur tourne distance enfonce
/>
```
`suite` : `[imageDeDébut, action, options?][]`. Fondu de 5 images entre deux étapes, les déplacements des étapes passées s'additionnent (trot, demi-tour). C'est la façon normale d'enchaîner.

## Actions
| Action | Ce qu'il fait | Options | Repères de temps exportés |
|---|---|---|---|
| `repos` | debout, le poids passe d'un côté à l'autre, se secoue toutes les 104 images, hume l'air, cligne, oreilles | — | — |
| `machonne` | mâche en rond une touffe d'herbe qui raccourcit, joues, oreilles ; replonge chercher une bouchée | `herbe` | `MACHONNE = { cycle: 10, reprise: 96, plonge: 12 }` (plongeon de la tête entre 84 et 96, visage caché : couper avant ou l'assumer) |
| `trottine` | trot dandiné : épaules et croupe roulent en sens contraires, rebond, oreilles ; AVANCE | `phase` | `TROT_CYCLE` 12, `TROT_VITESSE` ≈ 0,0258 unité/image (0,77 unité/s) |
| `piedestal` | se tasse, bondit, pose les pattes avant sur le piédestal, s'y tient (hume l'air, regarde ailleurs : c'est le moment du « pop »), redescend en reculant, air satisfait (yeux en ∧, sourire, se trémousse), puis repos | `piedestal` (hauteur du dessus, 0,35 à 0,45, défaut 0,4), `tenue` (images posé, défaut 24), `recule` (false = reste au pied) | `etapesPiedestal(tenue)` → `{ appel: 5, pose: 13, descend: 13 + tenue, sol: 21 + tenue, duree: 41 + tenue }` ; `PIEDESTAL` (tenue 24) ; `PIEDESTAL_DISTANCE` 0,62 ; `PIEDESTAL_AVANCE` 0,56 ; `cabrePiedestal(h)` |
| `innocent` | nez en l'air, sifflote (croches claires qui montent), se balance ; à `epaule` il se tait, les yeux filent, il pivote et regarde derrière lui par-dessus l'épaule `cote` ; puis revient face, petit sourire | `epaule` (défaut 40 ; `Infinity` = il sifflote sans fin), `cote` | `INNOCENT = { epaule: 40, tourne: 8, tenue: 18, retour: 9 }` : regard arrière de epaule + 8 à epaule + 26, de face à epaule + 35 |
| `camera` | la tête pivote vers la caméra (dépassement), oreilles dressées, clin des yeux, petit sourire | `cap` : angle de la caméra par rapport à son axe (calculé par `capVers`), défaut 30 × cote | tête en place à l'image 8 |
| `renifle` | s'allonge vers un objet devant lui, truffe qui palpite, coups de nez (boucle) | `hauteur` de l'objet : 0 = au sol (défaut), 0,35 à 0,45 = sur une pierre | `RENIFLE_CYCLE` 8 ; nez à ≈ 0,62 devant le pivot |
| `perplexe` | tête penchée du côté `cote`, un sourcil levé, une oreille qui retombe, le regard va de l'objet à nous | `cote` | penché à l'image 9 ; regard alterné toutes les 24 images |
| `gene` | se tasse, joues rouges, tête rentrée et détournée, regard fuyant, oreilles couchées, une patte gratte le sol | `cote` | rouge complet à l'image 11 |
| `applaudit` | s'assoit (poussière), applaudit des pattes avant (éclats), dodeline, yeux de joie | — | `APPLAUDIT = { assis: 9, cycle: 7 }` : frappe à 9 + 7 × n |
| `baille` | inspire, grand bâillement tête renversée (langue, incisives, yeux serrés), s'étire, referme, claque de la langue, œil ensommeillé puis repos | — | `BAILLE = { appel: 6, sommet: 15, ferme: 27, duree: 40 }` |
| `terrier` | jette un œil, se tasse, fait demi-tour (en arc), s'éloigne de dos en se dandinant fort, plonge dans le trou ; AVANCE | `tourne` (défaut 180 × cote), `distance` (défaut 2), `enfonce` (défaut 0,4) | `TERRIER = { appel: 4, tourne: 22 }` ; `arriveeTerrier(options)` = image d'arrivée (≈ 22 + distance / 0,0258 : 100 pour 2 unités) |

Placement du piédestal : son bord proche à `PIEDESTAL_DISTANCE` (0,62) devant le pivot AU DÉBUT de l'action ; le wombat avance de 0,56 pendant la montée, les pattes se posent ≈ 0,1 après le bord, puis il recule au point de départ.

## Fonctions et constantes
```ts
deplacementWombat(action | suite, f, options): { pos: V3; lacet: number }   // dans SON repère (avant yaw et taille) ; <Wombat> l'applique déjà
reperesWombat(propsDeWombat): {
  tete, museau, bouche, dos,   // centre de la tête, bout de la truffe, bouche, milieu du dos (MONDE, pose comprise)
  pattesAvant,                 // entre les deux pattes avant, à hauteur des pieds
  cube,                        // centre du DESSOUS du cube à faire apparaître : CUBE_DERRIERE (0,85) derrière le pivot, à la hauteur at.y + cubeSur
  sol, cap,                    // pivot au sol (déplacement compris), cap réel en degrés (yaw + demi-tour)
  coupe: { bouche, gorge, arriere, ventreMin, ventreMax, ventreCentre, normale, avant }
}
capVers(propsDeWombat, positionCamera): number   // valeur de l'option `cap` pour 'camera'
poseWombat(action | suite, f, graine?, options?): PoseWombat
poussiereWombat(action | suite, f, options?, couleurs?): Cube[]
CubeBoucheTrou({ at, pop, cote = 0.15, yaw })    // cube brun provisoire (origine : centre du dessous ; pop 0 → 1 élastique)
GEOMETRIE_WOMBAT, PAL_WOMBAT, COULEURS_POUSSIERE_WOMBAT, CUBE_DERRIERE, COUPE_WOMBAT
```
Le point `cube` suit le déplacement (trot, piédestal) : l'échantillonner à l'image du « pop » et garder cette valeur. Pour S01 (pierre plate derrière lui) : `cubeSur={0.35}`, pierre centrée à 0,85 derrière le pivot (son bord avant à plus de 0,58, sinon la croupe la touche).

## Planche en coupe (S07)
- `coupe` (true) : le volume est remplacé par une planche de profil dans SON plan médian (x local = 0) : intérieur crème, liseré de pelage, contour brun net, œil, truffe, oreille, pattes du fond plus sombres. Elle cligne, respire et remue une oreille ; elle ne suit ni l'action ni le déplacement (elle reste en `at`). Visible des deux côtés (vue de +X local : nez à gauche de l'écran).
- `coupe={k}` avec k de 0 à 1 : le wombat en volume s'aplatit sur son plan médian (k < 0,6), puis la planche le remplace avec un petit rebond.
- Boîte intérieure : `COUPE_WOMBAT` (repère local, taille 1, plan x = 0) = `bouche { y: 0.305, z: 0.5 }`, `gorge { y: 0.4, z: 0.24 }`, `ventre { yMin: 0.25, yMax: 0.62, zMin: -0.47, zMax: 0.15 }` (0,62 × 0,37 pour replier le serpentin), `arriere { y: 0.3, z: -0.5 }`, `contour` 0,03. Les mêmes points en repère monde : `reperesWombat(props).coupe`, avec `normale` (perpendiculaire à la planche) et `avant` (vers le nez). Dessiner le tube à 1 ou 2 cm devant la planche le long de `normale` (du côté de la caméra), pas dans le même plan.
- Matière : mate, un peu émissive (0,22) pour rester claire ; pas d'ombre portée.

## Exemple (S03 : trot, souche, « pop »)
```tsx
const E = etapesPiedestal(14);
const w: WombatProps = { f: l, at: [x, sol, z], yaw: 90, suite: [[0, 'trottine'], [24, 'piedestal', { piedestal: 0.45, tenue: 14 }]] };
// souche : bord proche à x + TROT_VITESSE * 24 + PIEDESTAL_DISTANCE
const pop = 24 + E.pose + 6;                       // il regarde ailleurs à ce moment-là
const ou = reperesWombat({ ...w, f: pop }).cube;   // où faire surgir le cube
<Wombat {...w} />
// sons : pattes posées à 24 + E.pose, retour au sol à 24 + E.sol
```

## Conseils de cadrage
- Le visage est sur l'AVANT de la tête : trois quarts avant (35 à 50°) ou face. Banc d'essai : `pres` (fov 27 à ≈ 6 unités, wombat ≈ 65 % de la largeur), `trois` (fov 30 à ≈ 8,6 unités, ≈ 25 %).
- Regard par-dessus l'épaule : mettre la caméra du côté `cote` (sinon il tourne la tête dos à nous). Pierre et cubes derrière lui : ils ne se voient qu'à partir de 40° de trois quarts.
- `terrier` : caméra fixe (ne pas suivre `sol`), on le regarde partir de dos, de loin. Jamais de gros plan sur la croupe.
- Nuit : il reste lisible sous une lune à `sunIntensity` ≥ 1,5 et `hemiIntensity` ≈ 0,9 (look `NUIT_CLAIRE` du banc d'essai) ; avec le `NUIT` brut du kit il devient une masse sombre.

## Limites connues
- Pas de genou : pattes d'un seul tenant (elles rentrent un peu dans le corps pour se lever). Sol plat sous lui ; la poussière retombe à la hauteur de `at`.
- Locomotion en ligne droite seulement (`trottine` le long de son +Z, `terrier` après demi-tour). Pour un virage, animer `yaw` soi-même.
- `piedestal` à 0,45 : il se cabre à ≈ 45° (29° à 0,35) ; c'est la limite haute, au-delà il se met debout. Les postérieurs ne font que piétiner pendant l'avancée et le recul.
- Regard par-dessus l'épaule : la tête ne tourne que de 74° (plus 38° d'épaules) ; sa joue entre un peu dans l'épaule.
- Les yeux aux coins de la tête dépassent de 1,4 cm : de plein profil on voit une bande d'œil de 7 cm, sans direction de regard.
- `applaudit` : les éclats partent de la patte +X seulement ; pas de sortie de la pose assise (enchaîner sur une autre action fait un fondu de 5 images).
- `machonne` : entre 84 et 96 (modulo 96) la tête plonge et cache le visage.
- La planche en coupe est plate (un plan) : de trois quarts elle se lit comme un panneau. Elle ne reçoit pas d'ombre propre.
- La poussière dépend de `src/blocs/pyramide/objets/particules.tsx` ; pendant `terrier` elle part dans la direction d'avant le demi-tour.
