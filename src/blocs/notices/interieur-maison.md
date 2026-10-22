# Notice « intérieur de la maison » (vidéo 14) : `InterieurMaison`, `FenetreCuisine`, `Seau`, `REPERES_INTERIEUR`

Fichiers : `src/blocs/maison/decors/Interieur.tsx` (entrée), `decors/interieur/` (`cotes.ts` repères, `mobilier.tsx`, `effets.tsx` feu/fuite/chaleur/vapeur/air, `vmc.tsx`, `fenetre.tsx` gros plan, buée, moisissure, `cubes.tsx` pavés instanciés). Exports aussi dans `decors/index.ts`. Banc : `MaisonTestInterieur` (`src/blocs/maison/tests/TestInterieur.tsx`, 300 images, 6 plans de 50 ; props `{ plan: 'S06'…'S14', l }` pour une image fixe). Images : `out/blocs/maison/interieur/planche.png` (= `it4/planche.png`), `it4/*.png`, `stills.mjs`.

Aux cotes du CONTRAT (1 u = 1 m) : dessus du sol 0,2, dessous du plafond 2,8, coupe x = 3,7 ; salon-cuisine z ∈ [0, 2,7] (gauche de l'écran depuis +X), salle de bain z ∈ [−2,7, 0] (droite). La cloison z = 0 et sa porte (x 0,2 … 1,0), les murs, le plafond, le grenier, la laine et le toit sont à la brique maison. Moi : sols finis (parquet, carrelage, 2 cm sur la dalle), mobilier, lumières d'appoint, effets.

## `InterieurMaison` (à poser avec `<MaisonTerrain coupe={1} … />` dans le même `<Stage>`)
| prop | défaut | effet |
|---|---|---|
| `f` | — | horloge (flammes, gouttes, volutes, ventilateur) : passer l'image GLOBALE |
| `look` | `'interieur'` | nom du look maison : `'nuitHiver'` pousse les lampes ; `'interieur'`, `'pluie'` ajoutent le jour gris de la fenêtre |
| `poele` | 0 | feu (flammes en cubes derrière la vitre, braises, halos au sol et sur la porte, lumière orange qui vacille) |
| `fuite` | 0 | gouttes du plafond du salon en `fuite` (une toutes les 22 images : perle qui grossit, chute, gerbe), tache brune au plafond qui grandit, seau qui se remplit (`fuite` = niveau), ronds dans l'eau à chaque impact |
| `goutteTete` | — | image (horloge `f`) où une goutte tombe sur la tête de Mondo posé en `mondo.s06` : à caler avec `G.sursauter({ a: goutteTete })` |
| `chaleur` | 0 | densité des cubes orange (72 au plus) qui montent du poêle en panache |
| `isolant` | 0 | 0 : ils traversent plafond, grenier et toit et filent dans le ciel ; 1 : rebond écrasé sous le plafond (y ≈ 2,7), étalement, nappe orange translucide ; entre les deux, part au hasard par cube |
| `vapeur` | 0 | douche (silhouette sombre qui se frotte les cheveux derrière le rideau), casserole, souffle de l'habitant (une bouffée toutes les 46 images, bouche en O) ; nappe de cubes blancs sous le plafond qui s'épaissit ; vitre de la cuisine qui s'embue (gouttes au-delà de 0,4). L'habitant assis (tenue `'chercheur'`, chemise à carreaux, jean, lunettes ; geste `assisRoulis`, roulis 0, `expr` content) n'apparaît que si `vapeur` > 0 |
| `aspiration` | 0 | volutes et nappe tirées vers la bouche la plus proche (cuisine si z > 0, salle de bain sinon) où elles rapetissent ; panache blanc au chapeau du rejet sur le toit ; air neuf bleu clair au-dessus de la fenêtre (× `vmc`) ; vitre de la cuisine désembuée du haut vers le bas |
| `vmc` | 0 | pose en rebond, dans l'ordre : bouches grises à centre sombre (0 → 0,22), conduits souples nervurés (0,15 → 0,55), caisson et ventilateur (0,42 → 0,6, tourne dès 0,6, plus vite avec `aspiration`, témoin vert), rejet et chapeau sur le toit (0,58 → 0,9), grille d'entrée d'air (0,85 → 1) |
| `toit` | `'pente'` | comme `MaisonTerrain` : le tuyau du poêle s'arrête juste au-dessus du toit avec un chapeau (`'pente'` : 4,95 ; `'plat'` ou `'aucun'` : 3,62). Passer `toit="plat"` en S06 |

```tsx
const R = REPERES_INTERIEUR;
<Stage width={1080} height={1920} cam={R.cameras.poele} look={LOOKS_MAISON.nuitHiver} frame={f}>
  <MaisonTerrain f={f} look="nuitHiver" {...ETATS_MAISON.S10} />
  <InterieurMaison f={f} look="nuitHiver" poele={lis(motDe('L10', 'poêle'), +8)} chaleur={…} isolant={0} />
  <MondoGuide … monde={{ at: R.mondo.s10, taille: R.mondo.taille }} />
</Stage>
```

## `FenetreCuisine` (S13-S14, gros plan AUTONOME : sans `MaisonTerrain`, caméra `cameras.fenetre`, look `interieur`)
Props `f`, `buee` (voile blanc givré en pixels de 2,5 cm PAR-DESSUS le dehors, gagne depuis les bords et le bas), `gouttes` (10 coulures verticales qui descendent par à-coups : traînée claire où l'on revoit le dehors, petite perle blanche, film d'eau en bas), `moisissure` (tache noir-verdâtre qui part de l'angle mur-dormant en haut de la fenêtre, x 3,0 / y 2,2 : mur, tableau, linteau et coin du dormant, rayon max ≈ 0,5 m, spores en avant du front ; une seconde au coin bas dès 0,2), `desembue` (grille qui se pose, air neuf bleu clair, la vitre se dégage du haut vers le bas ; à 1 le dehors est net). Décor : mur enduit percé de la fenêtre aux vraies cotes, menuiserie blanche à deux battants, plan de travail ; dehors : jardin enneigé, arbre nu chargé de neige (x 3,55, z 7,6), clôture (z 11), congères, ciel gris et rideau d'arbres lointains, flocons. Aucune vapeur au premier plan.

## `Seau` et autres
- `Seau { at?, remplissage?, f?, impact? }` : seau en zinc, anse relevée en arc vue depuis +X ; haut de l'anse = `at + [0, 0,48, 0]` (`REPERES_INTERIEUR.seau.anse`).
- `impactFuite(f, fuite)` : dernière image d'impact dans le seau (pour le « ploc »).
- `COULEURS_INTERIEUR` : chaleur `#ff7417`, vapeur `#f4f7fa`, air `#9fdcff`, eau `#6fb8f0`.
- Internes réutilisables : `Blocs` / `BlocsFondus` (pavés instanciés, opacité par pavé en 4 paliers), `BueeVitre` (voile de buée shader sur n'importe quelle vitre), `Moisissure`.

## `REPERES_INTERIEUR`
- `cameras` : `salon` (S06 : intérieur + toit plat en haut), `poele` (S10-S11 : poêle en bas, plafond, grenier, toit et ciel), `coupeInterieure` (S12 : les deux pièces entières), `fenetre` (S13-S14 : fenêtre x ≈ 360-1090, y ≈ 450-1180, angle moisi en haut à gauche x ≈ 340, y ≈ 460), `vmc` (S14 : contre-plongée depuis [11 ; 0,6 ; −0,15] : bouches vues de dessous y ≈ 1050, caisson y ≈ 700, rejet y ≈ 575).
- `mondo` : `s06` [3,02 ; 0,68 ; 1,62] (à côté du seau, côté avant), `s10` [2,78 ; 0,68 ; 0,42] (à droite du poêle à l'écran, à pencher vers +Z), `taille` 0,6 (CENTRES du corps).
- `fuite`, `seau { at, anse, rayon, hauteur }`, `poele { at, porte, tuyauHaut, tuyauHautPlat }`, `casserole`, `douche`, `habitant { at, yaw }`, `bouches { cuisine, sdb }`, `caisson` [2,85 ; 3,88 ; 0] (près de la coupe, au-dessus de la laine), `rejet` [2,85 ; ≈ 4,68 ; −1,4], `entreeAir`, `fenetre`, `coinMoisi` [3,0 ; 2,2 ; 2,7].

## Limites connues
- Lumières : mes 4 lampes d'appoint et le remplissage sont faibles ; les deux lampes de la maison (`LUM_INTERIEURE`, y = 2,45, juste sous le plafond) brûlent le plafond en `interieur` : c'est l'essentiel du blanc restant en S12 et S14.
- Conduits à y = 3,75 et caisson à y = 3,88 (laine de 0,42).
- Le passage `isolant` 0 → 1 fait sauter sous le plafond les cubes déjà dans le grenier (au tirage du cycle) : poser la laine vite.
- Après la dernière série d'images, j'ai ajusté sans les revoir la caméra `vmc` (calcul de projection), la couleur des bouches et le noir de la moisissure.
- La vitre de la cuisine vue dans la coupe ne se lit pas (de profil) : le désembuage se montre avec `FenetreCuisine`.
