# Brique « équipements » — vidéo 18 (pas de tir)

Fichiers : `src/blocs/pasdetir/decors/Equipements.tsx` + `decors/equipements/` (`cotes.ts`, `lot.tsx`, `tour.tsx`, `pinces.tsx`, `cierges.tsx`, `paratonnerres.tsx`, `vues.ts`). Import : `…/decors/index` ou `…/decors/Equipements`. Banc : `PasDeTirTestEquipements` (300 images), images dans `out/blocs/pasdetir/equipements/`.

## API
- `<TourOmbilicale f monte? bras? retrait? etat? />` — emprise x 9…17, z −14…−6, 70 m. `monte` 0…1 : 14 niveaux tombent de 14 m un par un avec rebond (défaut 1). `bras` 0…1 : les 3 bras (y 20, 38, 54) pivotent l'un après l'autre (décalage 0,15) depuis la face x = 9 (pivot x = 8,2) et leur capot se cale EXACTEMENT sur `pointFusee(FUSEE.accroches[i], etat)` à `bras` = 1 (petit « clac » en largeur du capot). Repliés, ils sont le long de la face, vers −Z. `retrait` 0…1 : repli (bras du haut d'abord). Passer le MÊME `etat` que la fusée. Grue de tête qui pivote et cabine d'ascenseur qui monte et descend en continu (vivant).
- `<Pinces f ferme? ouvre? etat? />` — 4 mâchoires en (±4,5, 0, −10), (0, 0, −10 ± 4,5), socle dès y = 0,02, bec à 4 cm de la jupe (rayon 3) vers y 2,2…2,85. Repos = entrouvertes (42°) ; `ferme` → serrées avec un tassement ; `ouvre` → 84° avec dépassement. Serrées, elles suivent le tremblement de la fusée.
- `<Cierges f allume? />` — 2 mâts de 4 m en (±6, 0, −13,5) ; ~80 étincelles par cierge (jaune / orange, cubes) en cloche vers le dessous des tuyères (y ≈ 0,25), buse émissive et lumière qui vacille. Déterministe.
- `<Paratonnerres f sortie? frappe? />` — mâts (−40, 0, −50), (40, 0, −50), (0, 0, −85) : 4 tronçons qui sortent du sol en télescope avec « boing » et gerbe de terre, puis câbles en chaînette (flèche 11 m) qui se déroulent (`sortie` 0,9 → 1). `frappe` 0…1 sur le mât (40, 0, −50) : lueur bleutée (pic à 0,06 puis extinction), anneau de courant qui descend, lumière. Les tronçons enterrés sont cachés par le terrain (ne pas les voir en coupe : les mâts sont loin de z = 0).
- `REPERES_EQUIPEMENTS` : `cameras` (`tour`, `bras`, `pinces`, `cierges`, `paratonnerres`, `frappe`), `ombres`, `points` (`pivots`, `sommetTour`, `cibleFoudre` = pointe du mât frappé, `pointes`, `buses`), `hautTour(monte)`, `accroche(i, etat)`, `sommetParatonnerre(i, sortie)`.
- `COTES_EQUIP`, et `Lot` / `barre` / `cadre` (boîtes instanciées) dans `equipements/lot.tsx`.

## Pièges
- Les bras sont télescopiques : ils atteignent l'accroche quel que soit l'état (tremblement compris). Pendant la bascule de S08 l'accroche part très loin : mettre `bras` = 0 ou `retrait` = 1 avant de basculer. Au décollage, `retrait` = 1 avant que `decolle` dépasse ~0,1.
- La caméra regardant depuis +X masque les bras derrière la tour : les filmer de face ou de 3/4 gauche (caméra `bras`).
- Matières partagées au niveau du module (lueurs des cierges et du mât frappé) : un seul exemplaire de chaque composant par scène.
