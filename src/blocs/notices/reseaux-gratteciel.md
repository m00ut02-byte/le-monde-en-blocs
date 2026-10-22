# Notice « réseaux du gratte-ciel » (vidéo 17) : `ReseauEau`, `Ascenseurs`, `REPERES_RESEAUX`

Fichiers : `src/blocs/gratteciel/decors/Reseaux.tsx` (entrée, aussi dans `decors/index.ts`), `decors/reseaux/cotes.ts` (cotes, caméras, `camSuitTour`), `pieces.tsx` (`Pieces`, `pave`), `eau.tsx`, `ascenseurs.tsx`. Banc : `GratteCielTestReseaux` (6 plans de 50 images : eau, pompe, robinet, cable, ascenseurs, palier ; bouche-trous de tour, tour qui balance). Images : `node out/blocs/gratteciel/reseaux/stills.mjs <dossier> <images…>` ; planche `out/blocs/gratteciel/reseaux/v2/planche.png`.

## Principe
Tout est modélisé au repos (cotes du contrat) en pavés instanciés (`Pieces`) : chaque pavé est transformé comme `<SuitTour y={a}>` (ancrage = son centre ou `a`), les pavés hauts découpés étage par étage. Aucune déformation propre. À poser dans le même `<Stage>` que la tour, avec le même `EtatDeformation`. `f` = image GLOBALE.

## `ReseauEau` (`f`, `deformation`, `pompes` 0…1, `robinet` 0…1)
- Colonne montante x −15, z −10, 1,6 m de large, ouverte vers +Z (fond sombre, parois acier, eau bleue lumineuse avec rayures claires qui montent quand les pompes tournent). Fond de gaine en béton sombre, ouvert aux étages techniques.
- `pompes` : 4 tranches de 0,25 (étages 20, 40, 60, 80). Dans chaque tranche : voyant qui clignote puis reste vert, volant rouge qui tourne, moteur qui vibre (0 → 0,12) ; l'eau monte depuis le palier précédent (au départ elle stagne à y 56, étage 14) ; dérivation qui se remplit ; le bec verse et le réservoir monte à 80 %. Dernière tranche : l'eau file jusqu'au 95e (arrivée à `pompes` = 1). `etatEau(pompes)` donne tête, niveaux, `arrivee`.
- **Choix** : réservoirs décalés à x ∈ [−19,7 ; −15,9] (centre −17,8 au lieu de −15) pour ne pas être cachés par la colonne ; pompe « en ligne » sur la colonne (corps vert), moteur à droite.
- `robinet` : 0,02-0,1 la manette tourne ; 0,1-0,55 crachote (gouttes, petits souffles d'air translucides, robinet secoué) ; 0,55-0,62 l'eau arrive ; puis filet franc, éclaboussures, cuve qui se remplit. Indépendant de `pompes` (au chapitre de les enchaîner : crachote avec `pompes` 0, coule après `pompes` 1).

## `Ascenseurs` (`f`, `deformation`, `etat` 'unique' | 'relais', `cableEtire`, `cabine`, `relais`)
- Gaine x [10, 14], z [−10, −6], ouverte vers +Z, rails, cabine laiton à portes acier, treuil sur la dalle du 98e.
- `unique` : `cabine` 0 → 1 = rez-de-chaussée → 97e. `cableEtire` : câble qui s'amincit (−60 %), rougit, torons qui s'espacent, cabine qui descend de 3 m si elle est en l'air ; 0,78-0,84 une fibre lâche à y 386 (étincelles jaunes, deux brins clairs qui s'enroulent et vibrent).
- `relais` (défaut 1) : 0-0,15 le long câble remonte ; 0,15-0,45 la moitié haute (au-dessus de y 204) glisse à x [6, 10] avec rebond (**choix** : gaine haute décalée en X, sinon les deux cabines seraient l'une sur l'autre) ; treuil du bas sur la dalle du 51e ; 0,3-0,62 carrelage du palier en vague, banc, plante ; 0,5-0,8 cabine haute qui descend au 50e ; 0,62-0,7 flèches vertes sur les linteaux et chevrons au sol qui défilent.
- `cabine` en relais : 0 → 0,38 cabine basse jusqu'au 50e ; portes ; 0,43 → 0,57 l'employé (`acheteur`) sort, traverse, entre dans la cabine haute et se retourne ; 0,62 → 1 cabine haute jusqu'au 97e. `etatAscenseurs(...)` donne les y des cabines.

## `REPERES_RESEAUX`
`cameras` : `eau` (gaine sur les 4 pompes), `pompe` (étage 40), `robinet`, `ascenseurs` (palier au centre), `palier`, `cable` (haut de la gaine unique). Au repos : pour les gros plans, passer par `camSuitTour(cam, etat)`. `points` : `robinet`, `pompes[4]`, `reservoirs[4]`, `palier` (étiquette SKY LOBBY), `rupture`.

## Limites connues
- Plans larges (`eau`, `ascenseurs`) : la tour de 400 m en vertical rend la colonne fine (≈ 10 px) ; l'eau bleue se lit, pompes et réservoirs restent petits (points verts). Privilégier `pompe` pour expliquer.
- Les dalles de la vraie tour traversent la colonne et les gaines (pas de trémie) : bandes grises tous les 4 m.
- `camSuitTour` suit la translation, pas la rotation de la tour ; plan `cable` : le treuil est hors champ, la fibre petite (resserrer si besoin).
- Raccords de la dérivation et du bec du réservoir en profondeur (invisibles de face).
