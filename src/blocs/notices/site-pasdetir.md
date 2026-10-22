# Notice « site » : terrain du pas de tir en coupe, dalle, tranchée, déflecteur, cratère, plage et océan (vidéo 18)

`npx tsc --noEmit -p .` passe. Banc : `PasDeTirTestSite` (`pasdetir/tests/TestSite.tsx`, 300 images : large ; dalle + cratère puis rembobinage ; écorché, tranchée, déflecteur, eau ; plage ; orage ; coucher ; fusée bouche-trou 6 × 62 m). Images fixes : `node out/blocs/pasdetir/site/stills.mjs <dossier> <image…>` (bundle `out/blocs/pasdetir/site/_bundle`, supprimé à la fin). Planche : `out/blocs/pasdetir/site/planche.png`.

Fichiers : `decors/Site.tsx` (importer de `…/decors/index`) ; `decors/site/cotes.ts` (COTES_SITE, grille), `matieres.ts` (terrain/strates, béton et acier en panneaux, section de mer), `sol.tsx` (blocs fixes + grille de colonnes 1 × 1 m animées), `environs.tsx` (océan, végétation, clôture, nuages), `reperes.ts` (LOOKS_SITE, MER_SITE, REPERES_SITE).

## Emploi
```tsx
import { SolPasDeTir, LOOKS_SITE, REPERES_SITE as RS } from '../decors/index';
<Stage width={1080} height={1920} cam={RS.cameras.coupe} look={LOOKS_SITE.jour} frame={f} shadowSize={RS.ombres.coupe}>
  <SolPasDeTir f={f} tranchee={1} ecorche={1} deflecteur={d} look="jour" />
</Stage>
```
Le `look` de `SolPasDeTir` (nuages, sol mouillé, reflet du soleil sur la mer) et celui du Stage (`LOOKS_SITE[...]`) se choisissent ensemble. `frame={f}` = image GLOBALE.

## Props
- `tranchee` 0…1 : creusement de x = −85 (fossé) vers x = 8, par colonnes et paliers de 0,5 m (0,04 → 0,72) ; piliers dessinés dès > 0 (dégagés par le creusement) ; table teintée plus sombre 0,62 → 0,78 ; trou de la table : les blocs tombent 0,82 → 0,97. La tranchée x ∈ [−55, 8] est COUVERTE (dalle, ou 2 m de terre pour x < −30) : on ne la voit que par l'écorché ; le fossé x ∈ [−85, −55] est ouvert (escalier de 0 à −14).
- `ecorche` 0…1 : la bande z ∈ [−3, 0], x ∈ [−55, 8], y ∈ [−14, 0] bascule vers la caméra et tombe, colonne par colonne de x = 8 vers −55. **Choix** : le contrat dit z ∈ [−2,5, 0], mais la paroi de la tranchée est à z = −3 ; on ouvre jusqu'à −3 pour voir dedans (la table perd son mètre avant).
- `deflecteur` 0…1 : le coin glisse depuis −X (0 → 0,75), clac à 0,75 (dépassement 0,6 m, léger écrasement, retour à 1). Profil (4, −2,5) → (−10, −14), z ∈ [−16,97 ; −3,03].
- `cratere` 0…1 (ignoré si `tranchee` > 0) : fissures 0,04-0,16 ; blocs de béton qui sautent et rétrécissent du centre vers le bord 0,16-0,5 (rayon 8,5 m autour de (0, −10)) ; cratère en gradins −2,5 / −3,5 / −5, terre brûlée ; béton noirci autour (`uBrule`) ; fumée grise en blocs dès 0,38. La fusée reste posée par-dessus (rien ne la porte : c'est voulu). Les débris volants = brique effets.
- `eauTranchee` 0…1 : nappe bleu-gris translucide au fond, jusqu'à 1,6 m.
- `look` : `jour` | `orage` | `coucher` ; `sansOcean` : sans la mer (plans serrés, plus rapide).

## Repères
- `REPERES_SITE.cameras` : `large` (3/4 sud-ouest, fusée entière, océan à droite), `dalle` (plongée : cratère lisible), `coupe` (fusée entière en haut, tranchée de profil en bas, x ≈ −48 … 8), `tranchee` (gros plan table/piliers/déflecteur), `plage`, `final` (coucher, ciel au-dessus pour le décollage). `ombres` : shadowSize par caméra. `points` : déflecteur, table, trou, tranchée, sortie, piliers, cratère, nappe, plage.
- Cotes : `COTES_SITE` (strates sable 0/−4, calcaire coquillier −4/−13, argile verte −13/−21, nappe dessous jusqu'à −30 ; mer à y = −1,5, rivage x ≈ 60,6).
- Laissés vides : emprise de la tour x ∈ [9, 17], z ∈ [−14, −6] (dalle nue), 7 m autour des 3 paratonnerres, tout z > −1,5 (hors la mer, plate).

## Océan
Réutilise TEL QUEL `materiauOcean()` et `MER_U` de la mer de la vidéo 11 (`chaloupe/decors/mer/ocean.ts`), sur un maillage rectangulaire propre à la brique (x ≥ 56, z ∈ [−3200, 900], non coupé) ; couleurs par `LOOKS_SITE[…].eau`, reflet du soleil et houle par `MER_SITE`. La brique Mer n'a pas été modifiée. Ne pas mettre `<Mer>` dans la même scène (uniforms partagés).

## Anti-clignotement
Terrain = blocs et colonnes qui ne se recouvrent jamais (faces communes dos à dos) ; couleurs calculées en position monde, donc sans couture. Section de mer à z = −0,1 derrière la plage ; déflecteur et eau en retrait de 3 cm des parois ; piliers 1 cm au-dessus du fond et 3 cm sous la table.

## Limites connues
- Bloc coupé à y = −30 : sous lui, le ciel (effet maquette) ; les caméras du repère le cadrent hors champ.
- Écume de rivage claire mais sous #e4e0d8 (vérifié : aucun pixel > 228 sur les plans jour).
- Les colonnes qui tombent (écorché) gardent la texture monde (glissement invisible à vitesse normale).
- Pas de route du crawler ni de rampe d'accès sur le site.
