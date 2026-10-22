# Fond marin et cercle du poisson-globe (vidéo 9)

Échelle : 1 unité = 10 cm, sable au repos à y = 0. Tout s'importe de `src/blocs/poissonglobe/decors/index`.
Banc d'essai : `PoissonGlobeTestFondMarin` (`poissonglobe/tests/TestFondMarin.tsx`, 10 vues de 30 images) ; images `out/blocs/poissonglobe/fondmarin/` (`planche.png`, script `stills.mjs`).

## Fichiers
- `decors/FondMarin.tsx`, `decors/CercleSable.tsx`, `decors/CoupeCourant.tsx`
- `decors/fond/sable.ts` : **sable en colonnes dont la hauteur est calculée dans le shader** (`construireChamp`, `materiauxSable`, `nouveauxUniforms`) — réutilisable pour tout sol qui se creuse, se comble ou s'efface sans remaillage (murs hauts sur la colonne, bas sur la voisine ; ombres portées justes grâce au `customDepthMaterial`).
- `decors/fond/cercle.ts` (profil aux cotes, coquillages, repères), `fond/elements.ts` (rochers, coraux, algues ondulantes, particules, rais), `fond/looks.ts`, `fond/reperes.ts`

## API
```tsx
<Stage cam={REPERES_FOND.cameras.s09} look={mixJourNuit(t)} shadowSize={REPERES_FOND.ombres.s09} frame={f}>
  <FondMarin f={f} nuit={t} cercles={[{ progres: p, deco: 0, efface: 0 }]} />
</Stage>
```
- `FondMarin { f?, cercles?: PropsCercle[] (4 au plus creusent le fond), nuit? 0…1, rais? (défaut 1 − nuit), particules? = true, decor? = true }` : terrain ondulé r < 40 + sable lointain ; rochers, coraux, algues retirés automatiquement sous les cercles.
- `CercleSable { f?, at?, yaw? (deg), progres? = 1, deco? = 0, efface? = 0, echelle? = 1, centre? = 0, caustiques? = 1 }`. `progres` : sillon k (sens trigonométrique depuis +X) creusé du centre vers le bord entre k/28 × 0,84 et (k+1)/28 × 0,84, puis le labyrinthe de 0,84 à 1. `deco` : 168 éclats posés sillon après sillon (petit pop). `efface` : crêtes d'abord, puis tout revient aux petites rides ; les éclats roulent vers +X local et rapetissent après 0,8. `centre` : le labyrinthe s'éclaire (S02). Poser seul (sans FondMarin) ou via `cercles` (préférable : pas de clignotement).
- `reperesCercle({ at, yaw, echelle, progres })` / `reperesDuCercle(props)` → `{ centre, oeufs, cretes[28] (r = 7), bord[28], rayon, sillon: { k, depart, pointe, yaw, u } | null }` (monde). `sillon.pointe` = où mettre le poisson qui laboure, `sillon.yaw` = regarder vers l'extérieur.
- `CoupeCourant { f?, at?, courant? 0…1 }` + `COUPE { oeufs, face, exageration: 3, camera, ombre }`, `LOOK_COUPE`, `profilCoupe(x)`, `vitesseCourant(y0, x)`. Relief ×3, courant de +X vers −X, traits jaunes = ralentis. Les œufs sont à poser par le chapitre (`Oeufs` du poisson) à `COUPE.oeufs`.
- Looks : `LOOK_MER_JOUR`, `LOOK_MER_NUIT`, `LOOK_MER_DORE`, `mixJourNuit(t)` (0 jour → 1 nuit), `LOOK_MER_GEANT` (S07, brume repoussée à 560).
- `REPERES_FOND` : `centre`, `oeufs`, `plongeursS01[2]`, `plongeurS07`, `sillonS08`, `cameras.{s01, s02a→s02b, s03, s07, s08, s09, s15, s16}`, `ombres.{…}` (shadowSize conseillé) ; `CERCLES_S03` (3 cercles à 0, ≈ 40 et ≈ 77 unités), `CERCLE_S07` (`echelle` 15 = 30 m, plongeur de 19 au bord).
- `Crabe`, `crabeAuto` réexportés de `tunnel/decors/Ile` : à cette échelle `ech` ≈ 0,5-0,6.

## Limites
- Cercle en colonnes de 0,18 : marches visibles en très gros plan (S08, S16), c'est le style blocs. Lumière rasante obligatoire : garder le soleil des looks (30°).
- Terrain détaillé jusqu'à r = 40 autour de l'origine ; au-delà sable plat texturé (la brume le cache). Les silhouettes lointaines disparaissent sous un cercle géant (S07 : fond nu dans la brume).
- Particules dans un volume ±36 autour de l'origine ; rais fixes dans le monde (9 rais).
- `CoupeCourant` : vérifié à la 2e itération seulement avant un dernier réglage (caméra plus haute, silhouettes de fond plus petites) ; à regarder dans le chapitre C4.
- Les plongeurs (19 unités) écrasent le cercle s'ils sont près de la caméra : en S01, les garder loin ou sur les côtés.
