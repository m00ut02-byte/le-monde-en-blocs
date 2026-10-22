# Objets de la vidéo 10 (barrage Hoover) — usine à glace, glace, effets

Fichiers : `src/blocs/hoover/objets/UsineGlace.tsx`, `objets/Effets.tsx`, `objets/glace/` (`outils.tsx` : textures pixel + `VapeurFroide` ; `PainGlace.tsx`). Import unique : `from '../objets/index'` (depuis `chapitres/` : `'../objets/index'`, depuis `chapitres/cn/` : `'../../objets/index'`). Banc d'essai `HooverTestObjets` (`tests/TestObjets.tsx`, 300 images) ; planche `out/blocs/hoover/objets/planche.png`, vidéo `objets.mp4`, images fixes groupées : `node out/blocs/hoover/objets/stills.mjs <dossier> <image>…`. Tout est fonction pure de `f` (ou de `t`).

## UsineGlace (S11)
`<UsineGlace f debit=1 vapeur=1 position=[0,0,0] lacet=0 sol=true painJoue=true halos=true />` dans un `<Stage look={LOOK_USINE} cam={CAM_USINE.s11} shadowSize={22} shadowCenter={[1, 0, 6]}>`.
- Repère LOCAL : origine au sol au centre du bâtiment, façade vers +Z. Bâtiment x −6…6, z −4…4 : brique jusqu'à 3 m, tôle ondulée de 3 à 6 m, toit à deux pans (faîtage à 8 m le long de X, 3 aérateurs), pignons en escalier. Grande porte basse ouverte (x −3,9…−1,1, intérieur bleu froid, pains en réserve), porte haute (x 1,7…3,3, seuil 3 m). Cuves verticales à gauche (x ≈ −8,7), condenseur couché à droite (x ≈ 8,4), tuyau givré le long de la façade.
- Pains : sortent de la porte haute, dévalent la rampe (axe x = 2,5, de z 4,15 à 10, 15°), traversent le quai (dessus à 1,40, jusqu'à z = 12,2) et tombent dans la charrette (z ≈ 13,5, ridelles à 1,30) avec bouffée blanche et éclats bleus. `debit` 0…1 : période `periodePains(debit)` = 82 → 30 images (garder `debit` CONSTANT dans un plan ; 0 = aucun pain). `DUREE_PAIN` ≈ 3,5 s de la porte à la charrette. `chutesPains(f0, f1, debit)` → images des chutes (sons « tchac »).
- `vapeur` 0…1 : nappes de vapeur froide qui sortent des deux portes, retombent et roulent au sol.
- `sol` : `SolDesert` (sol voxel 72 × 72 m du kit, piste damée devant, cailloux et talus au loin, plaine sans fin, mesas brumeuses). Rien n'est posé dans x −16…14, z > −6 (champ des caméras). `SolDesert` est aussi exporté seul.
- `REPERES_USINE` (local) : `ySol`, `batiment`, `porte`, `porteHaute`, `rampe { haut, bas, pente }`, `quai { centre, bord }`, `charrette`, **`ouvrier { pied: [0.9, 0, 8.6], lacet: 90 }`** (tourné vers +X), **`painJoue` [1.6, 1.0, 8.6]** (centre du pain debout sur caisse, à côté de la rampe), **`joue` [1.45, 1.42, 8.6]** (point de contact de la joue), `ciel` (place libre pour Mondo). `pointUsine(local, position, lacet)` → monde.
- `CAM_USINE` : `s11` → `s11Fin` (poussée lente, bâtiment + rampe + pain debout + avant de la charrette), `large`, `ouvrier` (gros plan joue contre la glace, bokeh). `LOOK_USINE` = `DESERT_JOUR` avec soleil haut au sud-ouest (−38°, 52°).

## PainGlace
`<PainGlace f position rotation=[0,0,0] echelle=1 debout=false fume=1 gouttes=false sol? hauteur=1 lueur=1 graine=0 />`
- `position` = CENTRE ; rotation en degrés (YXZ). Couché : `DIM_PAIN` = [0,56, 0,28, 1,10] ; `debout` : `DIM_PAIN_DEBOUT` = [0,56, 1,10, 0,28] (grande face vers ±Z ; `rotation={[0, 90, 0]}` pour la tourner vers ±X).
- Coque bleu lumineux translucide (liseré clair, bulles), cœur laiteux, fumée de froid qui coule de ses bords (`fume`), gouttes (`gouttes`, au sol `sol`), `hauteur` = écrasement à volume constant (0,85 à un impact), `lueur` 0…1.

## VapeurFroide
`<VapeurFroide f origine etendue=[0.5,0.2,0.1] vitesse=[0,-0.2,0.8] n=18 vie=70 taille=[0.15,0.9] sol=0 debit=1 opacite=0.42 couleur graine />` : gros cubes blancs translucides qui sortent, retombent, s'étalent au sol, gonflent et s'effacent (portes, glace, tuyaux givrés, charrette).

## Explosion (S04)
`<Explosion t position normale=[0,0,1] echelle=1 sol? rochers=8 graine couleursPoussiere couleursRochers />`
- `t` 0…1 sur `DUREE_EXPLOSION` = 3 s (à 30 i/s : `t = (f − f0) / 90`). Petit éclair blanc (3 images, aucune flamme), bouffée de poussière en cubes qui jaillit selon `normale`, gonfle et monte, voile translucide qui traîne, graviers, rochers qui tombent, rebondissent sur `sol` et roulent en soulevant de petites bouffées. Sans `sol`, ils tombent hors champ (paroi haute). `echelle` 1 = nuage de 6 m environ ; en vue large de falaise, 2 à 4.
- Couleurs par défaut `COULEURS_POUSSIERE_ROCHE` (beige gris) et `COULEURS_ROCHERS` (brun rouille) : passer celles de la roche du canyon si besoin.

## Etincelles (S16)
`<Etincelles f centre etendue=[2,2,0.05] n=12 force=1 taille=0.35 vie=14 couleur='#fff4d0' graine />` : petites étoiles en croix (lutins additifs, elles bloomment) qui s'allument au hasard dans la boîte `centre ± etendue`. Sur un barrage vu de loin : `taille` 3 à 6, `etendue` sur la façade.

## AirChaud (calque 2D)
`<AirChaud f force zone?={{ x, y, largeur, hauteur }} fondu=90 vitesse=140 finesse=1>{<Stage …/>}</AirChaud>` : à mettre AUTOUR du `<Stage>` (pas dedans). Filtre SVG : turbulence étirée qui MONTE (deux couches fondues, pas de saut), décalage de 5 px environ à `force` 1, limité à `zone` (pixels écran, défaut tout l'écran) à bords fondus. `force` 0 = rendu intact. Exemple : `zone={{ x: 0, y: 1100, largeur: 1080, hauteur: 600 }}` pour l'air au-dessus du sol ou du béton.

## Thermometre (vidéo 6, réutilisé tel quel, non modifié)
Réexporté : `Thermometre`, `SEUIL_ECLAT`, `PropsThermometre` (notice `notices/terre-coupe.md`). Pour S06 (« monte au rouge » sans casser) : garder `u` ≤ 0,75 (le rouge monte jusqu'à 0,7, il tremble et gonfle dès 0,55) ; il éclate à 0,8.

## Limites
- Vapeur et voile de poussière = cubes translucides : de très près on lit des boîtes ; ils n'écrivent pas la profondeur.
- Dans `s11`, la charrette est coupée au bord droit, le haut du ciel est vide (place pour Mondo / compteur) et le tiers bas est du sable : cadrer selon l'habillage.
- Les pains de la rampe ne se heurtent pas : `debit` maximal 1 (un par seconde).
- La glace est une coque translucide : deux pains qui se touchent peuvent se dessiner dans le mauvais ordre (invisible sur la planche).
- `AirChaud` déforme TOUT ce qui est dans la zone, calques compris s'ils sont enfants : n'y mettre que le Stage. Il coûte un peu de temps de rendu (deux turbulences par image).
- Explosion : la paroi n'est pas creusée, rien n'est cassé dans le décor ; les rochers ne heurtent que le plan `sol`.
