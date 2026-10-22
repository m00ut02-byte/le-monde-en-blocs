# Gros plans de la vidéo 13 (Gibraltar) : jetée, coupe du fond marin, falaise du bassin

Fichiers : `src/blocs/gibraltar/decors/GrosPlans.tsx` (exports), `decors/grosplans/` (`commun.tsx`, `jetee.tsx`, `coupe.tsx`, `falaise.tsx`, `reperes.ts`). Importer depuis `…/gibraltar/decors/index` ou `…/decors/GrosPlans`. Banc : `GibraltarTestFondMarin` (`tests/TestFondMarin.tsx`, props `seg` 's04' | 's08' | 's11', `u` 0…1, `cam`, `bande`). Images : `out/blocs/gibraltar/grosplans/planche.png` ; stills groupés : `node out/blocs/gibraltar/grosplans/stills.mjs <dossier> <liste.json>`.

Échelle GROS PLANS : 1 unité = 1 m (la coupe S08 a une verticale compressée sous le bateau). Tout est fonction pure de `f` ; grilles et lots de cubes construits une fois (module), l'eau monte ou descend par la position de la nappe du kit.

## API
```tsx
<JeteePort f niveau barque? />          // niveau en m : 0 → −8 ; barque (défaut true)
<CoupeFondMarin f forage carotte geologue? clesGeologue? />
<FalaiseBassin f niveau />              // niveau 0 → 1 = eau de FALAISE.yBas (−2,5) à FALAISE.yHaut (28)
<Carotte centre bout echelle? />        // carotte de sel seule (cylindre blanc)
```
- **JeteePort** : mur de quai en pierre de taille (face z = 0, bassin vers +z), quai à y = 1,5, 7 maisons colorées à volets et toits de tuiles, échelle de fer rouillée (x = 1,4), règle de marée graduée peinte (x = 2,5 : mètres blanc / jaune, traits noirs tous les 20 cm, trait rouge par mètre, sans chiffres), bittes, filets, caisses, lampadaire. Sous la ligne d'eau : pierre mouillée verdâtre, moules, balanes, coquillages, étoiles de mer, oursins ; ~170 algues qui ondulent sous l'eau et RETOMBENT contre le mur une fois découvertes (gouttes qui tombent pendant 3 m) ; clapot d'écume à la ligne d'eau ; enrochement au pied (−6,5) avec 4 flaques. Barque « pointu » amarrée à la bitte (`JETEE.bitte`) par 4,4 m de corde : elle flotte jusqu'à ≈ −2,4, puis la corde se tend, elle se cabre et finit pendue par le nez en s'égouttant (`poseBarque(niveau, f)`). Constantes `JETEE`.
- **CoupeFondMarin** : bloc-diagramme coupé (face z = 4, côté droit x = 45 aussi coupé) : eau en dégradé bleu par paliers pixel avec rais de lumière (shader), vase brune (−14 → −20), SEL blanc (−20 → −54 : lits gris d'anhydrite, bande rosée, ~540 cristaux cubiques en relief, éclats qui scintillent), roche brune jusqu'à −124 ; nappe d'eau du kit derrière jusqu'à l'horizon. Bateau-foreuse (44 m, grille de 0,5 m) : coque rouge / marine, château et passerelle à la proue, hélipad vert à anneau jaune, cheminée, racks de tiges, grue jaune, porte-à-faux et derrick en treillis de 21 m (axe `COUPE.tige` = x 0, z 4,35, devant la face). `forage` 0 → 1 : le train de tiges descend dans le sel (`fondForage(forage)`), la couronne tourne, gerbes de vase puis d'éclats de sel, fente sombre du trou sur la face. `carotte` 0 → 0,8 : carotte lumineuse (avec lumière ponctuelle) qui remonte dans le train de tiges ; 0,8 → 1 : la carotte apparaît sur la table à tréteaux du pont, ou dans les mains du géologue. `geologue` = image LOCALE du geste : le décor pose lui-même le géologue (`Humain` tenue `chercheurTerrain`, action `souleveCarotte`, `GEOLOGUE.at` = [−7,2, 3, 2,7], `yaw` 0, regard vers +z) et dessine la carotte à ses repères. Garde-corps ouvert devant lui.
- **FalaiseBassin** : paroi de 40 m en 11 strates (`STRATES` : gypse blanc au pied, marnes grises, grès ocre, argiles rouges, calcaires crème ; bancs durs en saillie jusqu'à 2,2 m, tendres en retrait), plateau à buissons secs, fond salé blanc et éboulis. Eau qui monte (`niveauFalaise(niveau)`), écume qui bat le pied (vagues), embruns, plaques d'écume qui filent vers +x.

## Repères, caméras, looks (`REPERES_GROSPLANS`)
- `cameras.s04(u)` (descend avec l'eau, échelle et règle au centre), `cameras.s08(u)` (large → envol logarithmique vers le pont → géologue ; bascule entre `TEMPS_S08.bascule` = [0,56, 0,74]), `cameras.s08Coupe(u)`, `cameras.s08Pont(u)` (flou d'arrière-plan, derrick derrière lui), `cameras.s11(u)` (monte avec l'eau, ligne d'eau dans le tiers bas).
- `pilotage` : `niveauS04(u)` (0 → −8, adouci), `forageS08(u)`, `carotteS08(u)`, `niveauS11(u)`. `TEMPS_S08` = { forage [0,03, 0,42], carotte [0,4, 0,78], bascule [0,56, 0,74], geste 0,72 } (fractions du plan ; geste : `geologue = (u − 0,72) × durée`).
- `ombres.s04`, `ombres.s08Coupe`, `ombres.s08Pont`, `ombres.s11` : `{...R.ombres.s04}` sur le `Stage`.
- `geologue` (= `GEOLOGUE`), `sel.haut` / `sel.bas` (points monde du haut et du bas de la couche de sel sur la face, à projeter pour la ligne « + DE 1 KM »), `jetee`, `coupe`, `falaise`.
- Looks : `LOOK_GROSPLANS_SOLEIL` (S04), `LOOK_GROSPLANS_SOUSMER` (S08), `LOOK_GROSPLANS_ANCIEN` (S11).

Exemple (chapitre C3) : `<Stage cam={R.cameras.s08(u)} look={LOOK_GROSPLANS_SOUSMER} frame={f} {...(u > 0.66 ? R.ombres.s08Pont : R.ombres.s08Coupe)}><CoupeFondMarin f={f} forage={R.pilotage.forageS08(u)} carotte={R.pilotage.carotteS08(u)} geologue={u >= TEMPS_S08.geste ? (u - TEMPS_S08.geste) * duree : undefined} /></Stage>`.

## Limites connues
- S04 au départ : la moitié basse est de l'eau (reflets, pas de sujet) ; le chapitre peut démarrer à u ≈ 0,15.
- S08 large (caméra 3/4, passe 2) : bateau ≈ 40 % de la largeur, sel au centre (≈ 550-1250 px), roche ≈ 22 % ; le haut du derrick sort du cadre. Dernier recadrage (cible relevée de 5,5 m) fait sans nouveau rendu. Dans le mouvement d'envol, une image intermédiaire passe près de la coque : prévoir un flou de bougé ou couper franchement à `s08Pont`.
- S08 : le géologue n'est vu qu'en plan rapproché ; la carotte lumineuse qui remonte et celle du pont ne sont pas le même objet (raccord par la bascule de caméra). Le pavois bleu nuit occupe le bas du cadre au pont.
- S11 : look ancien très chaud (strates orangées) ; la nappe reste assez sombre dans le tiers bas (plaques d'écume claires pour la casser). Écume au pied posée d'après la face de la paroi à la hauteur de l'eau.
- Derniers réglages faits sans nouveau rendu (budget) : ouverture du garde-corps devant le géologue, couleur de l'eau et plaques d'écume de S11.
