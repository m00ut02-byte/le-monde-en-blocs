# Notice « chantier » : le dessus du barrage en colonnes et la coupe de colonne (vidéo 10, Hoover)

`npx tsc --noEmit -p .` passe. Banc : `HooverTestChantier` (`src/blocs/hoover/tests/TestChantier.tsx`, 300 images : 0-59 s09, 60-109 s06, 110-149 s15, 150-234 s10 (froid), 235-299 s13 (remplissage) ; props d'entrée `vue`, `coulee`, `fumee`, `chaleur`, `froid`, `remplissage`, `cam`, `regle`, `nu`). Témoins : un `Humain` existant (tenue `ouvrier1860`, en attendant `ouvrier1931`). Images fixes groupées : `node out/blocs/hoover/chantier/stills.mjs <dossier> <liste.json>`. Planche : `out/blocs/hoover/chantier/planche.png`.

## Fichiers
- `src/blocs/hoover/decors/Chantier.tsx` : `Chantier`, `LOOK_CHANTIER_CHALEUR`, `REPERES_CHANTIER`, `dessusCouche`, `dessusColonne`, type `PropsChantier`
- `src/blocs/hoover/decors/ColonneCoupe.tsx` : `ColonneCoupe`, `LOOK_STUDIO_COUPE`, `REPERES_COUPE_COLONNE`, `chaleurCouche`, type `PropsColonneCoupe`
- `decors/chantier/beton.ts` (béton sec en blocs de 0,5 m, béton frais, `couleurChaleur(h)`, `lueurChaleur(h)`), `chantier/vapeur.tsx` (`Vapeur` : bouffées en cubes, réutilisable), `chantier/falaise.ts` (paroi de roche rouille en blocs de 2 m)
- Tout est importable par `src/blocs/hoover/decors/index`.

## Chantier (S06, S09, S15)
```tsx
const R = REPERES_CHANTIER;
<Stage width={1080} height={1920} cam={R.cameras.s09} look={LOOK_CHANTIER_CHALEUR} frame={f} {...R.ombres}>
  <Chantier f={f} coulee={c} fumee={1} />
  <Humain … at={R.ouvriers.coffrage.at} yaw={R.ouvriers.coffrage.yaw} />
</Stage>
```
Props : `f` (vapeur, benne qui se balance), `coulee` 0…1 (la couche fraîche gris foncé luisant monte de 0 à 1,47 dans le coffrage ; un tas de béton apparaît au début et s'étale vers la fin ; les tuyaux du serpentin sont recouverts), `fumee` 0…1 (vapeur fine : `VapeurFine`, ≈ 420 petits cubes de 0,1 à 0,25 m instanciés, opacité par cube, qui montent en ondulant et s'effacent ; plus dense près du béton), `chaleur` 0…1 (lueur orange dans les creux et en points de surface, carte émissive `texLueur`, sur béton gris foncé ; défaut 0 ; vérifié à 0,5 et 1, jamais rose), `falaises`, `benne`, `coffrage` (booléens, défaut true), `benneX` (défaut 22).
Monde : 1 unité = 1 m. Colonne en cours centrée sur l'origine, 15 × 15 m, **dessus à y = 0** ; colonnes voisines au pas de 15 (joint de 0,10), dessus à multiples de 1,50 (`dessusColonne(ix, iz)` : sud (0,1) = 0, sud-est = 1,5, est = 1,5, ouest = 3, nord = 3, nord-ouest = 4,5, nord-est = 6, sud-ouest = −1,5) ; coffrage de 5 planches (1,50 m, face intérieure à 7,41, montants dans les joints là où le voisin est bas) ; serpentin de 12 passes le long de X sur y = 0, deux colonnes montantes aux angles nord ; falaises est et ouest (x ≈ ±76 à hauteur du chantier, qui reculent en montant) ; câble à y ≈ 57-64, z = −12, benne pendue 26 m dessous.
`REPERES_CHANTIER` : `dessus`, `dessusCouche(coulee)`, `dessusColonne`, `coffrage` {demi, hauteur, couche, colonne}, `ouvriers` (`coffrage` {at [2,8 ; 0 ; 8,6], yaw}, `pietine(coulee)` → {at, yaw} dans la couche, `haut` {at [10,2 ; 1,5 ; 10,4], yaw}), `s06Ouvrier` (sur la couche pleine), `s15` (`debout` [1,25 ; 0 ; 5,9], `enjambe` [1,25 ; 0 ; 8,7] sur la colonne sud, `planche` = dessus du coffrage à franchir, `coulee` 0,5), `regle150` {bas, haut} (face extérieure du coffrage sud, x = 4,25), `tas` (point de déversement), `cameras` {s06, s09, s15}, `ombres`.

## ColonneCoupe (S10, S13)
```tsx
const K = REPERES_COUPE_COLONNE;
<Stage width={1080} height={1920} cam={K.cameras.s10} look={LOOK_STUDIO_COUPE} frame={f} {...K.ombres}>
  <ColonneCoupe f={f} froid={u} />            // S13 : froid={1} remplissage={r}
</Stage>
```
Props : `froid` 0…1 (0 → 0,09 l'eau descend le collecteur d'arrivée ; 0,07 → 0,21 elle remplit les 7 serpentins ; tirets lumineux qui défilent dans le sens du courant ; la couche k refroidit de 0,2 + 0,085·k sur 0,26 : rouge → orange → gris, du bas vers le haut, `chaleurCouche(k, froid)` ; vapeur au-dessus tant que la couche du haut est chaude), `remplissage` 0…1 (coulis gris : arrivée en 0,06, puis serpentin k de 0,06 + 0,13·k pendant 0,11, du bas vers le haut ; la manivelle tourne, la trémie baisse), `f`, `studio`.
Cotes : 7 couches de 1,50 (y 0 → 10,5), 12 m de large (x ±6), coupe sur z = 0, profondeur 5 ; tubes Ø 0,30 (exagérés) qui affleurent sur la coupe ; collecteurs à droite (arrivée x 6,45 derrière, retour x 6,95 devant) ; pompe sur le dessus (`K.pompe` [3,4 ; 10,5 ; −0,9]).
`REPERES_COUPE_COLONNE` : `couches`, `hauteur`, `couche(k)` (centre sur la coupe), `serpentin(k)` (coude gauche), `regle150(k)` {bas, haut} (bord gauche), `pompe`, `ouvrier` {at [1,2 ; 10,5 ; −1,1], yaw} (pouce levé), `chaleurCouche`, `cameras` {s10 (colonne entre y ≈ 510 et 1150 à l'écran), s13 (plus serré, pompe et ouvrier vers y ≈ 450)}, `ombres`.

## Limites connues
- « Air qui tremble » : non fait en 3D (pas de passe de réfraction) ; poser l'`AirChaud` 2D de l'agent objets au-dessus de la couche.
- `VapeurFine` : de loin (s09), les cubes posés sur le béton peuvent faire penser à du gravier ; opacité baissée après la dernière planche (non revu).
- s09 : peu de ciel (falaises et colonnes nord remplissent le haut) ; la benne n'est pas dans le cadre de s09 (elle sert pour un plan plus large).
- s15 : à `coulee` 0,62 la tenue `ouvrier1931` n'a plus que la tête et le haut du torse hors du béton (bras dedans) : `coulee` passé à 0,5 (non revu en image). Le coffrage sud (1,50) se franchit à x = 1,25 (pas de montant).
- Coupe : l'ouvrier et la pompe sont petits en s10 (≈ 90 px) ; c'est s13 qui les montre. Le bas de l'image (sous y ≈ 1150) est la table sombre : place des sous-titres.
- `chaleur` : la lueur sur un béton gris tourne vite au rose ; le fil rouge « chaleur » se joue surtout par le thermomètre, la vapeur et la coupe.
