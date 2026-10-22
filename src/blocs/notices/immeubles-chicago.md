# Brique « immeubles » de Chicago (vidéo 8) : hôtel Tremont, îlot de Lake Street, vérins à vis

Fichiers : `src/blocs/chicago/objets/Verin.tsx`, `src/blocs/chicago/decors/Hotel.tsx`, `decors/Ilot.tsx`, `decors/immeubles/` (`outils.tsx` textures et mur percé, `Facade.tsx` façade générique, `Dessous.tsx` fente de levage, `look.ts`). Banc d'essai : `ChicagoTestImmeubles` (`src/blocs/chicago/tests/TestImmeubles.tsx`). Planche : `out/blocs/chicago/immeubles/planche.png`.
Import : `import { HotelTremont, REPERES_HOTEL, IlotLakeStreet, REPERES_ILOT, LOOK_MATIN_DORE } from '../decors/index'` et `import { Verin, RangeeVerins, Calage, Poutre, PRISE_BARRE } from '../objets/index'`.

## Vérins, cales, poutres (tout instancié, seules les matrices changent)
- `Verin { position?, lacet? (deg), tour? (rad), sortie? 0→1, barre? }` : origine = centre du dessous de l'embase. Fermé 0,55, vis +0,6 (`hautVerin(sortie)` = dessus de la tête). Barre de 1,4 le long de +X à tour = 0, tourne vers −Z quand tour grandit.
- `PRISE_BARRE = { rayon: 0.65, y0: 0.485, course: 0.6, point(tour, sortie) → V3 }` : main de l'ouvrier, repère du vérin.
- `RangeeVerins { n, pas, tour, sortie, position?, lacet? (deg), barre? }` : `tour` / `sortie` = nombre ou fonction du rang i. `LotVerins { items: ItemVerin[] }` pour des placements libres (garder la même longueur).
- `Calage { position (pied), hauteur, largeur? 0.9, pieces? 3, lacet? (deg), max? 12 }` : lits de 0,15 (`LIT_CALE`) en croix, le dernier lit glisse en place. `Poutre { position (centre du DESSOUS), longueur, lacet? (deg), section? 0.3 }` (tronçons de 2,5 m). `LotBois`, `piecesCalage`, `piecesPoutre` pour tout fusionner.

## `HotelTremont { f, levee 0→1,8, fenetreAllumee? 1, tranchee? true, porte? 0→1, fumee? true }`
Cotes du contrat : façade x −10…10 sur z = 0, fond z = −16, 6 étages (planchers 0,5 / 3,9 / 7,3 / 10,7 / 14,1 / 17,5), corniche 20,9-21,6, cheminées à 24. Tout le bâtiment est un groupe translaté de `levee`. Dessous (`tranchee`) : `DessousLevage` (poutres sous les murs, ~70 vérins sur cales à phases décalées, piles de cales en croix, jour qui passe par l'arrière). Escalier : 5 marches, du trottoir (0,25, z = 1,8) au seuil (0,5 + levee, z = 0), garde-corps en fer. Fenêtre du client : 2e étage, x = −5,1, bas à 4,4 + levee, guillotine sans meneau central, chambre éclairée (papier peint, table nappée, théière, lampe à huile + lumière ponctuelle, chaise, rideaux).
`REPERES_HOTEL` : `seuil(L)`, `porte(L)`, `perron(L)` (où se tient le client), `marches(L)` (5 × `{ nez, centre, hauteur, profondeur }`), `escalier`, `client(L)` → `{ sol, siege, table, theiere, yaw: 0 }` (assis face à la fenêtre, regarde +Z), `fenetreClient(L)`, `verins` (rangées), `ombres`, `cameras.s01Large(L)`, `cameras.s01Fenetre(L)`, `cameras.s10Perron(L)`.

## `IlotLakeStreet { f, levee 0→1,42, boutiques? true, tranchee? true }`
Six boutiques de 8 m (x −24…24) : CHAPEAUX (4 ét.), cordonnier à botte pendue (5), ÉPICERIE (4), IMPRIMERIE (5), horloger à pendule (4), BANQUE en pierre (5). Seuils à 0,4 + levee, vitrines éclairées, auvents rayés, enseignes pixel, pignons visibles. Escaliers de planches (palier devant la porte + marches le long de +X, ils s'allongent avec la montée : `escalierPlanches(L)`).
`REPERES_ILOT` : `seuil(L)`, `boutiques` (nom, x0, x1, étages), `portes(L)`, `escaliers(L)` → `{ palier, marches[], pied, hauteurMarche }` par boutique, `verins`, `ombres`, `cameras.s09`, `cameras.s09Large`.

## `LOOK_MATIN_DORE`
Soleil à 58° (est-sud-est), 15° de haut, brume chaude 45-420. Les façades au sud prennent le soleil de biais.

## Limites
- Pas de sol : la rue (boue y = 0, trottoir 0,25 de z = 0 à 2) vient de `RueBoueuse` (`emplacement`). L'hôtel pose seulement sa terre sous l'emprise (dessus à −0,02).
- `boutiques={false}` ferme les portes et éteint les intérieurs, pas les vitrines.
- Les vérins sous l'immeuble se recalent par sauts de 0,6 (chacun à sa phase) : invisible en plan large, visible en gros plan d'un vérin précis. Pour S07 / S08, poser plutôt `RangeeVerins` + `Poutre` + `Calage` à la main.
- Fenêtres autres que celle du client : vitres peintes (pas d'intérieur). Le client et sa tasse sont à l'agent persos.

- Ajout (assemblage) : prop `enseigne` (true par défaut) ; `enseigne={false}` masque « TREMONT HOUSE » (utilisé en S01, où elle se mêlait au hook).
