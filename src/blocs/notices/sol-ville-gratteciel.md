# Notice « sol-ville » : sol en coupe, radier, pieux et ville du gratte-ciel (vidéo 17)

`npx tsc --noEmit -p .` passe. Banc : `GratteCielTestSol` (`src/blocs/gratteciel/tests/TestSol.tsx`, 300 images : enfoncement + boue, redressement, pieux, radier, orage, coucher ; pavé bouche-trou à la place de la tour). Images fixes groupées : `node out/blocs/gratteciel/sol/stills.mjs <dossier> <image…>` (bundle dans `out/blocs/gratteciel/sol/_bundle`, supprimé à la fin). Planche : `out/blocs/gratteciel/sol/planche.png`.

Fichiers : `decors/SolVille.tsx` (tout s'importe de `…/decors/index`) ; `decors/solville/cotes.ts` (COTES_SOL, îlots, `polygoneTour`, `basTour`), `matieres.ts` (shaders strates / sol de ville / façades / pieux), `sol.tsx` (bloc-diagramme, fosse, boue, radier, pieux, poussière), `ville.tsx` (immeubles, toits, arbres, voitures, passants, nuages), `reperes.ts` (LOOKS_SOL, REPERES_SOL).

## Emploi
```tsx
import { SolVille, LOOKS_SOL, REPERES_SOL as RS, TourGratteCiel } from '../decors/index';
<Stage width={1080} height={1920} cam={RS.cameras.coupe} look={LOOKS_SOL.jour} frame={f} shadowSize={RS.ombres.coupe}>
  <SolVille f={f} pieux={p} radier={r} argileEcrasee={a} look="jour" deformation={etat} />
  <TourGratteCiel f={f} deformation={etat} … />
</Stage>
```
`look` de `SolVille` (nuages, rues mouillées, fenêtres du soir) et `look` du Stage (`LOOKS_SOL[...]`) se choisissent ensemble.

## Props
- `f` : image globale (voitures, passants, dérive des nuages).
- `pieux` 0…1 : 5 pieux de 1,6 m dans la face coupée (x = −18, −9, 0, 9, 18, z ∈ [−0,8 ; 0,8], donc en demi-relief devant la coupe), de gauche à droite ; pieu i sur la fenêtre [0,17 i ; 0,17 i + 0,32] : descente accélérée de −3 jusqu'à −36 (tronçons qui défilent), **contact (clac) à 0,55 de sa fenêtre** (pieux = 0,176 / 0,346 / 0,516 / 0,686 / 0,856), petit rebond, nuage de poussière brun-rouge au bout. Les rangées arrière (z = −9, −18) ne sont pas dessinées (cachées dans le sol).
- `radier` 0…1 : 0 → 0,25 la boue de la fosse descend à −3 (fosse vidée, parois en strates visibles) ; 0,25 → 1 le béton monte de −3 à 0 (sombre et luisant, prend sa teinte gris chaud de 0,8 à 1). Dalle x ∈ [−24, 24], z ∈ [−24, 1] : elle dépasse de 1 m devant la coupe.
- `argileEcrasee` 0…1 : dans la coupe, remblai et argile s'enfoncent sous la tour et se bombent autour ; bourrelet de boue en blocs (jusqu'à ≈ 2,5 m) autour de l'emprise, côtés et arrière ; l'esplanade autour de la tour devient boue.
- `look` : `jour` | `orage` | `coucher`.
- `deformation` (hors contrat, **à passer**) : l'`EtatDeformation` de la tour. La boue de la fosse, le bourrelet, le radier et le haut des pieux s'arrêtent toujours 2 à 10 cm sous la tour déformée (enfonce + penche) : rien ne la traverse. Sans elle, la boue monte jusqu'à 0 et une tour enfoncée la traverserait.
- `ville` (défaut true) : false = sans immeubles, voitures ni nuages (plans serrés sur la coupe).

## Repères (`REPERES_SOL`)
- `cameras` : `coupe` (LA vue conseillée : coupe jusqu'au rocher et bout des pieux en bas, pied de la tour en haut), `pieux` (plus serré), `surface` (trois quarts au ras du sol : bourrelet), `ville` (tour entière), `recul` (final). Toutes avec `near` réglé (précision de profondeur).
- `ombres` : `shadowSize` par caméra. `points` : `pieux`, `boutsPieux`, `radier`, `remblai`, `argile`, `rocher`, `bourrelet` (pour les étiquettes).
- `COTES_SOL` : remblai 0 à −6, argile −6 à −32, rocher dessous jusqu'à −60 ; fosse x, z ∈ [−24, 24], y ∈ [−12, 0] ; rues tous les 70 m (bandes de 12 m à |x| et −z = 34 + 70 k), esplanade |x| < 34, −z < 34.

## Anti-clignotement
La face coupée z = 0 a un trou exact pour la fosse ; la boue de la fosse (colonnes de 25 cm) et la dalle sont en retrait de 3 cm des parois ; pieux et radier dépassent devant la coupe (0,8 et 1 m) au lieu de s'y incruster ; bourrelet posé sur le sol, jamais dans un plan existant. L'intérieur des autres briques en z ≤ −0,05 ne croise rien de cette brique, sauf l'esplanade (y = 0) : rien ne doit être posé à plat à y = 0 dessus.

## Limites connues
- Le bloc-diagramme s'arrête à y = −60 : en plan large on voit son bord inférieur (ciel dessous), effet maquette voulu ; il s'étend à x ∈ [−1500, 1500] (bords dans la brume).
- Pieux et radier en béton gris chaud #9d988e à #a9a49a (tronçons / blocs de 1 m nuancés, arêtes sombres) ; en `jour`, leur pixel le plus clair à l'image reste à 186/255.
- Les passants sont des figurines simples (6 pavés) qui ne se lisent qu'en plan moyen ; voitures qui se croisent aux carrefours sans s'arrêter.
- Fenêtres allumées seulement en `coucher` (aléatoires, fixes).
