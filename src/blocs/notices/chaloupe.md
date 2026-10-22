# Chaloupe, canot et objets de bord (vidéo 11)

Code : `src/blocs/chaloupe/decors/Chaloupe.tsx` (+ `decors/chaloupe/` : `coque.ts`, `places.ts`, `pose.ts`, `cubes.tsx`), `src/blocs/chaloupe/objets/Bord.tsx`. Importer par `…/decors/index` et `…/objets/index`. Banc d'essai : `ChaloupeTestChaloupe` (`tests/TestChaloupe.tsx`), planche `out/blocs/chaloupe/chaloupe/final/planche.png`.

## Repère et cotes
1 unité = 1 m. Repère de la chaloupe : plancher à y = 0, proue +X, milieu x = 0. Coque 9 × 2,6 m, plat-bord à 1,0 m au milieu (la tonture le remonte de 0,16 m aux deux bouts), 7 bancs (dessus à 0,45 m) en x = −3,3 … +3,3, assise de poupe en x = −3,88 et de proue en x = +3,88 (même hauteur). `charge` : franc-bord = 0,6 − 0,52·charge (0,08 m à 1).

## API
```tsx
<Chaloupe f force charge x? z? lacet? suivi? eauDedans? fuite? vague? lisere? masque?>
  {/* enfants dans le repère de la chaloupe : FouleChaloupe, Lanterne, Chale, Ecope… */}
</Chaloupe>
```
- `f` (image), `force` 0…1 (la même que la `Mer`), `x`, `z` (m), `lacet` (degrés, 0 = proue vers +X), `suivi` (1 = suit la houle, 0 = immobile).
- `eauDedans` 0…1 (nappe sombre et brillante, 1 ≈ 0,42 m, à hauteur des bancs ; clapote à 45 % contre le roulis) ; `fuite` 0…1 (filet d'eau bâbord en `REPERES_CHALOUPE.fuite`, trace mouillée, éclaboussures) ; `vague` 0…1 (nappe + écume qui passent par-dessus le plat-bord TRIBORD vers x ≈ 0,4 ; rien à 0 et à 1, ≈ 1 s conseillé) ; `lisere` 0…1 (lueur froide de la lisse, 1 la nuit, 0,3 à l'aube) ; `masque` (défaut true).
- `REPERES_CHALOUPE` : `fuite`, `vague`, `centre` (têtes assises), `poupe`, `proue`.
- `poseBateau(reglage, gabarit?)` / `poseChaloupe(reglage)` → `{ position, rotation (ordre 'YZX'), matrice, francBord }` ; `pointMonde(p, pose)` ; `placeMonde(place, pose)` → `{ position, rotation, tete }` (pour caméras et calques 2D).
- `type Place = { x, z, y, yaw, pose: 'assis' | 'accroupi' | 'debout' }` : `y` = hauteur de l'APPUI (dessus du banc 0,45 ou plancher 0) ; `yaw` en radians pour un personnage qui regarde +Z à 0 (+π/2 = vers la proue, −π/2 = vers la poupe).
- `PLACES_CHALOUPE` (41) : 0 le second DEBOUT sur l'assise de poupe (y = 0,45), 1 Holmes (poupe, tribord, regarde la proue), 2 Frank (banc x = −1,1, extérieur tribord), 3 et 4 ses sœurs (banc x = 0, tribord, extérieur puis intérieur), 5 marin (poupe bâbord), 6 marin (assise de proue), 7 → 31 les autres places des bancs (regardent la poupe, petit écart fixe), 32 → 40 accroupis au fond entre les bancs. Places des bancs : z = ±0,28 et ±0,84, resserrées vers la proue.
- `PLACES_VIDEES` = `[2, 3, 4, 7, 10, 11, 14, 15, 18, 20, 23, 24, 27, 31]` (indices calculés : places EXTÉRIEURES contre le plat-bord ; les 11 autres que Frank et ses sœurs sont des HOMMES : les habiller en émigrants).
- `Canot` (4,5 × 1,6 m, plat-bord 0,72 m, `charge` 0,55 par défaut) : mêmes props de pose + `rame` 0…1 (0 = avirons rangés le long du bord, 1 = nage) ; `PLACES_CANOT` (0 capitaine à la barre, 1 et 2 rameurs, 3 marin à la proue) ; `phaseRame(f)` 0…1 (0 = pelles qui attaquent l'eau) pour caler les rameurs.
- Générateur : `GABARIT_CHALOUPE`, `GABARIT_CANOT`, type `GabaritCoque` (coque clinquée de n'importe quelle taille).

Objets (`objets/Bord.tsx`) :
- `<Lanterne f position? tremble? eteinte? intensite? portee? balance? ombres?>` : origine = HAUT DE L'ANNEAU (point de prise de la main), la lanterne pend dessous (`LANTERNE.hauteur` 0,42, flamme en `LANTERNE.flamme`). Vraie `pointLight` chaude (#ffa654, portée 7 m), vitres qui luisent, flamme en deux cubes qui s'étirent, halo additif, balancement de pendule ; `vacille(f, tremble)` pour caler un autre éclairage sur la flamme. `ombres` coûteux (6 rendus).
- `<Plouf t position f? force? taille?>` : `t` 0…1 (≈ 1,5 s), gerbe + colonne + écume + 3 cercles de remous en cubes ; avec `f`, l'impact suit la houle. Aucun personnage.
- `<Ecope t position direction? portee? quantite?>` : giclée en arc (`direction` en radians autour de Y, 0 = vers +Z du parent ; ≈ 0,7 s).
- `<Chale position yaw? couleur? f?>` : châle plié en tartan, pan et frange qui pendent par-dessus le bord du banc (couleur par défaut bleu #3f5f8f, celle d'une sœur).

## La mer ne traverse pas la coque
1. Un couvercle invisible (profondeur seule, `renderOrder` = `ORDRE_MASQUE_CHALOUPE` = 100) ferme l'ouverture à 0,97 m : toute eau TRANSPARENTE (kit, `materiauOcean`) est cachée dedans, vue d'au-dessus du plat-bord.
2. Pour une caméra DANS la chaloupe (gros plans), il faut découper la mer : `brancherMasqueChaloupe(materiau)` (une fois, après le shader d'eau) lit `MASQUE_CHALOUPE` (matrice monde → chaloupe, mise à jour par `<Chaloupe>` à chaque image). La `Mer` a aussi ses propres masques (`MER_U.uMerMasqueA/B`) : l'un ou l'autre suffit.

## Exemple
```tsx
<Stage cam={cam} look={LOOK_MER_NUIT} frame={f}>
  <Mer f={f} force={0.6} look="nuit" />
  <Chaloupe f={f} force={0.6} charge={1} vague={cl((f - a) / 30)}>
    <FouleChaloupe places={PLACES_CHALOUPE} f={f} vides={[]} />
    <Lanterne f={f} position={[-3.7, 2.4, 0.2]} tremble={0.3} />
  </Chaloupe>
  <Plouf t={cl((f - b) / 45)} position={pointMonde([0, 0, 2.2], poseChaloupe({ f, force: 0.6, charge: 1 }))} f={f} force={0.6} />
</Stage>
```

## Limites connues
- La nuit, la coque reste sombre hors de la lanterne : le liseré de la lisse et les reflets la découpent ; garder la lanterne dans le cadre ou près de la chaloupe pour les visages.
- Les objets transparents posés DANS la chaloupe sous 0,97 m (buée, fumée) sont cachés par le couvercle : les poser au-dessus du plat-bord, ou passer `masque={false}` et compter sur la découpe de la mer.
- `fuite` : jet clair et flaque brillante lisibles à 2 m ; invisibles en plan large.
- Testé : `brancherMasqueChaloupe` sur la mer provisoire du banc d'essai découpe bien la mer dans la coque, caméra dans la chaloupe comprise ; sans lui, à charge 1, une crête plus haute que le plat-bord voile l'intérieur.
- Places de la proue : coque étroite, les passagers extérieurs du banc x = 3,3 frôlent le bordé.
- Une seule chaloupe masquée à la fois (uniforms partagés).
