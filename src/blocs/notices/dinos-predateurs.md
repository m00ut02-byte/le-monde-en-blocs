# Prédateurs du Crétacé (vidéo 16) : `src/blocs/dinos/persos/Predateurs.tsx` + `persos/predateurs/`

Importer depuis `src/blocs/dinos/persos/index`. 1 unité = 1 m, sol à y = 0. Chaque animal regarde +Z à `yaw` 0, `at` = le sol sous ses hanches (sous le milieu du corps pour le lézard), +X = son flanc gauche. Tout est une fonction pure de `f` (image locale, 0 = début de l'action). Les animaux ne sont jamais figés : respiration, clignements, regards, queue qui ondule en suivi décalé. Poussière en cubes qui rétrécissent (pas de transparence). Aucun blanc pur (#c8c4b8 au plus).

```tsx
<Trex f={l} action="seDresse" at={[0, 0, -4.5]} yaw={0} />            // plan final
<Trex f={l} action="silhouette" at={[-12, 0, -60]} yaw={90} teinte="#4a5660" />
<Raptor f={l} action="bond" at={[-2.5, 0, -1]} yaw={90} distance={4.5} />
<Raptor f={l} action="yeuxNuit" at={[1.6, 0, -6.5]} graine="r2" eclat={0.8} />
<Lezard f={l} action="detale" at={[-0.6, 0.02, 0]} yaw={90} />
```

## Trex (`TrexProps`)
`f`, `action` (`marche` | `idle` | `seDresse` | `rugit` | `silhouette`, défaut `idle`), `at`, `yaw`, `regard` [x, y] −1…1 (pupilles + un peu la tête), `taille`, `duree` (seDresse, défaut 90), `teinte` (silhouette), `effets` (poussière, défaut true).
- `marche` : avance de `TREX.vitesse` = 0,055 m/image sur +Z local (cycle de 44 images, pieds posés au sol en cinématique inverse), choc et écrasement léger à chaque pas, poussière, bras qui gigotent, tête en contre-mouvement.
- `idle` : respiration, poids qui bouge, regards, clignements, mâchoire qui entrouvre.
- `seDresse` : accroupi, tête basse (cachée derrière un massif de 2,5 m) → se redresse lentement sur `duree` images (hanches de 2,25 à 3,9 m, corps relevé à ≈ 30°, jamais vertical) → à partir de ≈ 0,85 × duree la tête s'incline vers le bas devant lui (45 images), puis l'incline sur le côté, curieuse (D+15 … D+80) ; narines qui s'évasent et soufflent de la vapeur toutes les 34 images à partir de D+18 ; clignements à D+6, D+70, D+140. Tête dressée à ≈ 6,5 m.
- `rugit` : recul de la tête (0-14), gueule grande ouverte (dents pixel crème, palais rose, aucun sang) avec secousse 22-58, refermée vers 72 ; yeux féroces, sourcils froncés, vapeur.
- `silhouette` : la marche en teinte unie (sans texture, sans poussière), à poser loin dans la brume.

## Raptor (`RaptorProps`)
`f`, `action` (`idle` | `aguet` | `bond` | `recule` | `yeuxNuit`), `at`, `yaw`, `regard`, `taille`, `graine`, `distance` (bond, défaut 4,5), `eclat` (yeuxNuit 0…1), `effets`.
- `idle` : regards d'oiseau par saccades, tête penchée, respiration, queue raide qui balance.
- `aguet` : accroupi (hanches 0,66), tête basse en avant, crête/collerette/queue hérissées, yeux plissés, gueule qui siffle.
- `bond` : `RAPTOR.bond` = { decolle: 9, recoit: 27, fin: 42 } : se tasse, saute (1,25 m de haut, `distance` de long), ailes déployées, pattes et griffes en avant, réception écrasée + poussière, glisse de 0,45 m, posture basse. Couper avant toute prise.
- `recule` : marche à reculons (0,022 m/image), sursauts aux images 0, 30, 58, 88, 118, 150 (tête rejetée, ailes ouvertes, sifflement), yeux grands. Poser la lumière du feu côté +Z du raptor.
- `yeuxNuit` : seulement deux yeux émissifs ambrés à `RAPTOR.yeuxY` = 0,95 m, écartés de 0,17 m, qui clignent et bougent un peu ; ils brillent avec le bloom du look NUIT. Faire reculer avec `at` (et baisser `eclat`).

## Lezard (`LezardProps`)
`f`, `action` (`idle` | `detale`), `at` (poser à y = 0,02 au-dessus du sol de la forêt), `yaw`, `taille`, `graine`, `effets`. `idle` : pompes toutes les 45 images, tête qui pivote, queue qui s'enroule. `detale` : 0,1 m/image (`LEZARD`), corps qui ondule, petites bouffées de poussière.

## Caméras conseillées
- T-rex qui se dresse : caméra basse (y ≈ 1,1) à ≈ 15 m du T-rex, cible y ≈ 4, fov 40-42, voyageur à 2-3 m devant lui, de dos au T-rex. La tête finit penchée vers le bas, l'œil bien visible ; trois quarts léger (x ≈ 3) plutôt que de face.
- T-rex en gros plan (idle, rugit) : à 9-12 m, trois quarts, cible sur la tête (y ≈ 4,6-5).
- Raptor : trois quarts de profil (yaw 55-70 par rapport à la caméra), à 3 m, cible y ≈ 0,8 ; de face, il se lit mal (une colonne de pavés). Bond : de profil, à 6-7 m.
- Lézard : caméra au ras du sol (y ≈ 0,08), à 0,4-0,6 m.
- Silhouette : à 60-70 m, look avec brume courte (fogFar ≈ 110).

## Limites
- Les pieds sont posés en cinématique inverse sur un sol plat (y = 0) : pas de relief, et ils glissent pendant la glissade du bond.
- T-rex retouché : corps en sections qui s'affinent (poitrail profond → ventre → bassin), cuisses énormes, jambe avant pliée en appui dans `seDresse`, queue épaisse, cou court en S, tête en coin à arcades et petites cornes, crème réservé à la gorge et à une bande étroite sous le ventre, corps à ≈ 26-30° dans `seDresse`. En contre-plongée, les marches du dessous restent visibles. Contrôle : essai `seDresseLarge` (caméra reculée).
- La vapeur et le souffle suivent la tête (ils sont dans son repère).
- La queue turquoise du lézard se lit mal à moins de le filmer au ras du sol.
- Banc d'essai : `DinosTestPredateurs` (300 images, sol et fougères bouche-trous) ; une action : `--props='{"essai":"seDresse","l":120}'` (essais `marche, idle, rugit, seDresse, silhouette, rIdle, aguet, bond, recule, yeuxNuit, lIdle, detale`). Images fixes : `node out/blocs/dinos/predateurs/stills.mjs <dossier> essai:l …` (empaquetage dans son propre dossier, supprimé à la fin) ; planche `out/blocs/dinos/predateurs/planche.png`.
