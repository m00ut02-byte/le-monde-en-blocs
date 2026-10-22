# Deinosuchus, tricératops, troupeau, globe du T-rex (vidéo 16)

```tsx
import { Deinosuchus, reperesDeinosuchus, JAILLIT, JAILLIT_DUREE, Triceratops, Troupeau, positionsTroupeau, MARCHE_VITESSE, MARCHE_FOULEE } from '<…>/dinos/persos/index';
import { GlobeTrex, camGlobeTrex, ROTATION_TREX, LOOK_GLOBE_TREX, ZONE_TREX } from '<…>/dinos/objets/index';
```
Fichiers : `dinos/persos/Herbivores.tsx` (réexports), `persos/croco/Deinosuchus.tsx`, `persos/croco/peau.tsx` (pavés à peau pixel, partagés), `persos/trice/Triceratops.tsx`, `dinos/objets/GlobeTrex.tsx`. Banc d'essai : `DinosTestHerbivores` (0 affût, 60 jaillit, 120 idle, 160 broute, 200 marche, 240 troupeau, 270 globe). Images : `out/blocs/dinos/herbivores/planche.png` (+ `v1/`, `v2/`, `stills.mjs` qui empaquette dans son propre dossier et le supprime).

## Deinosuchus
```tsx
<Deinosuchus f={l} at={[x, -0.4, -15]} yaw={0} action="affut" | "jaillit" | "surface"
  t={0…1}            // jaillit : progression (alias `progres`) ; absent = f / JAILLIT_DUREE (54)
  duree={54}         // durée réelle du jaillit en images (vitesse des gouttes / rides)
  regard={[x, y]} graine="croco" eau={true} taille={1} />
```
- **`at` = point de la SURFACE de l'eau à l'aplomb des yeux** (niveau de la rivière : y = −0,4). Il regarde +Z à yaw 0 ; le corps s'étend sur ≈ 10 m vers −Z (museau à +1,15, bout de la queue à −9).
- `affut` : yeux 12 cm et narines 6 cm au-dessus de l'eau, crâne 7 cm dessous, dos ≥ 15 cm dessous (jamais coplanaire avec l'eau). Respire (±1,2 cm), regard qui glisse (pupille fendue), clignements lents, sourcil lourd, bulles qui crèvent, rides lentes. Le corps se devine sous l'eau si elle n'est pas opaque (alpha ≥ 0,93 conseillé).
- `jaillit` : `JAILLIT = { sortie: 0.16, ouverte: 0.3, claque: 0.57, plonge: 0.62, affut: 0.88 }` (fractions de `t`). Bouillonnement, puis surgit nez en l'air (≈ 25°), gueule ouverte 58° (palais crème, langue, dents claires, gorge sombre, aucun sang), pattes avant écartées, gerbe de gouttes cubiques + nappe, tient, retombe en claquant la mâchoire (son à `claque`), seconde gerbe, rides, revient à l'affût. Tête au plus haut ≈ 2 m au-dessus de l'eau, ≈ 1 m en avant de `at`.
- `surface` : flotte, dos et écailles 5 cm au-dessus de l'eau.
- `reperesDeinosuchus(props)` → `{ yeux, museau, dos }` en monde (pour l'étiquette « 10 M », Mondo qui pointe, la caméra).
- Effets d'eau dessinés à y = `at.y` + 1,8 cm (polygonOffset) : à couper avec `eau={false}` si la rivière en fournit.

Caméras conseillées : affût = très bas au ras de l'eau, 4 à 5 m devant, fov 34 (`[1.4, 0.35, z+4.2]` → `[0, -0.25, z]`) ; jaillit = trois quarts, 7 m, un peu au-dessus de l'eau (`[6.5, 1.4, z+6.5]` → `[0, 0.9, z]`, fov 42) ; face à la caméra on voit surtout le ventre jaune.

## Triceratops
```tsx
<Triceratops f={l} at={[x, 0, z]} yaw={90} action="marche" | "broute" | "idle"
  taille={1} variante={0|1|2|3} graine="trice" avance={m} regard={[x, y]} fougere />
```
- 8 m, 3 m au garrot, pivot au sol sous le milieu du corps, regarde +Z. Pieds 2 cm au-dessus de `at.y`.
- Variantes : 0 ardoise / collerette orange-bleu, 1 terre cuite / jaune-prune, 2 sable rayé / bleu-orange, 3 gris / rouge-or.
- `marche` : pas lourds en séquence latérale, roulis, tête qui balance, queue. **N'avance pas** : déplacer `at` soi-même à `MARCHE_VITESSE × taille` (0,05 m/image) ; `avance` (m parcourus) cale les pattes si on avance à une autre vitesse.
- `broute` : tête au sol qui mâche une fronde ; toutes les 120 images il relève la tête et fixe le vide en mâchant (le moment comique). `idle` : respire, mâchonne, regard placide, paupières lourdes, clignements.

## Troupeau
```tsx
<Troupeau f={l} progres={0…1} z={14} de={-60} a={60} nombre={6} sol={0} poussiere fougeres={[-25, 25]} />
```
- `progres` place la TÊTE du troupeau de `de` à `a` (sens +X) ; les autres suivent tous les ≈ 10,5 m, décalés en z de ±1,8, tailles 0,68 à 1,05 (deux petits). Sans `progres` : avance à 0,05 m/image depuis `de`.
- Poussière cubique translucide à chaque pas posé. Fougères (instanciées, bande de 6,8 m de large sur `fougeres`) qui se couchent et s'assombrissent au passage d'une bête ; `fougeres={false}` si la forêt s'en charge (`fougeresEcrasees`).
- `positionsTroupeau(props)` → positions des bêtes (caméra, sons de pas).
- Cadrage S07 : depuis la plateforme (y 4,5) en plongée vers z = 14, fov 45 ; ou au ras du sentier, 12 m de côté.

## GlobeTrex
```tsx
<Stage look={LOOK_GLOBE_TREX} cam={camGlobeTrex(recul = 1)}>
  <GlobeTrex f={l} zone={0…1} rotation={ROTATION_TREX} position echelle nuages={0.55} />
</Stage>
```
- Globe de `geo/` non modifié + coque pixel 6,5 blocs au-dessus de la mer (au-dessus du relief et des nuages) : zone rouge en damier qui pulse, liseré vif, onde « radar » qui part du centre (46° N, 110° O). `zone` la fait pousser depuis le centre.
- `camGlobeTrex(recul)` : 1 = globe entier dans la largeur, zone dans le tiers haut ; 0 = serré sur la zone. Bande des sous-titres libre.

## Limites connues
- Croco : pas de marche sur la berge ; queue et pattes simplement pendulaires ; sur l'eau du kit les rides sont des anneaux lisses (pas pixel). Gerbe : cubes d'eau brun-vert translucides (`opacite` 0,6) coiffés d'écume claire.
- Tricératops : pas de contact pied-sol réel (les pieds glissent un peu pendant le balancement) ; collerette = bouclier central + deux ailes recourbées vers l'avant, relevé à 52°, festonné, tranches peintes : lisible de profil et de trois quarts ; de face elle domine l'image (très large). Aucun virage (animer `yaw`).
- Troupeau : sentier droit le long de X seulement ; la poussière s'estompe en distance parcourue, pas en temps.
- Globe : contour de la zone dessiné à la main (approximation de Laramidia sur la géographie actuelle).
