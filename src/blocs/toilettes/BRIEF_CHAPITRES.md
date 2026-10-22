# Vidéo 15 (toilettes) — brief commun des 4 chapitres

À lire après `CONTRAT.md` et `STORYBOARD.md`. Les règles de vitesse de `src/blocs/PROCESS.md` s'appliquent : une passe, pas de retouche évitable.

## Briques
- **Maison** réutilisée telle quelle : `MaisonTerrain`, `InterieurMaison`, `ETATS_MAISON`, `REPERES_MAISON`, `LOOKS_MAISON` (`src/blocs/maison/decors/index`, notices `maison.md`, `interieur-maison.md`). État de base `ETATS_MAISON.S15`, maison ouverte (`coupe` = 1) pour les plans d'intérieur. Look `printemps` partout sauf S02 (`hiver`). Modèle de code de chapitre : `src/blocs/maison/chapitres/` (ex. `c3/S12.tsx` pour un intérieur resserré : exposition 0,86, contraste et saturation +0,16).
- **Jardin** : `SousJardin`, `REPERES_JARDIN`, `ecranJardin` (`src/blocs/toilettes/decors/index`, notice `jardin-toilettes.md`, planche `out/blocs/toilettes/jardin/planche.png`). En retouche, API figée : la cuve qui tombe et les cadrages `fosse`, `tuyauCoupe`, `drains` s'améliorent ; dérive tes propres caméras si besoin.
- **Plomberie** : `PlomberieMaison`, `ReservoirCoupe`, `REPERES_PLOMBERIE` (même index, notice `plomberie-toilettes.md`). Si elle n'est pas encore livrée quand tu commences, lis sa notice dès qu'elle existe.
- **Habillage** (déjà fait, ne pas modifier) : `src/blocs/toilettes/Habillage.tsx`, section « Vidéo 15 » de `notices/habillage.md`. Plaques en haut (y ≈ 340) : garde le haut libre en S06 (SIPHON), S10 (1 À 3 CM / M), S11 (FOSSE SEPTIQUE). Vérifie avec `ToilettesCnHabille`.
- **Sons** : `src/blocs/toilettes/sons.json` (`repere_s`), section « Vidéo 15 » de `notices/sons.md`. Image du repère = événement − round(repere_s × 30). La musique est déjà calée : tes `CUES_Cn` = bruitages et ambiances.

## Règles qui évitent les retouches (vues sur la vidéo 14)
- Chaque pièce se pose PILE sur son mot (`motDe`) avec un « clac » ; coupes franches ; caméra qui avance doucement ; varier large / moyen / serré.
- Le sujet du plan remplit le cadre : au moins 50 % de la largeur, entre y ≈ 450 et 1150. Le bas en terre coupée est un fond, mais pas plus d'un tiers de roche unie.
- Intérieurs : look resserré dès le premier rendu (jamais délavé).
- Rien de répugnant : eau gris-brun stylisée, cubes discrets, jamais de gros plan dans la cuvette.
- Mondo (S02, S07, S15) : jamais dans la bande des sous-titres pendant la voix (`zonesTouchees`), au moins 150 px de large.
- **Dernière image (C4)** : tout le circuit visible ET grand (maison + tuyau + fosse + drains + nappe sur au moins 80 % de la largeur), plongée douce, aucun vide blanc, Mondo d'au moins 150 px.

## Par chapitre
- **C1 (S01-S04)** : S01 le trou se creuse sur « creuses », la cabane se pose avant « toilettes » (le hook couvre le haut). S02 odeurs et mouches sur « fort », bascule hiver sur « hiver », Mondo devant la cabane qui se pince le nez avec sa lune et grelotte. S03 maison ouverte, cuvette sur « cuvette », le tuyau file sous le jardin sur « tuyau » (caméra qui suit ou recule). S04 `ReservoirCoupe` : chasse sur « eau », réservoir qui se remplit, flotteur sur « flotteur ».
- **C2 (S05-S08)** : S05 volutes qui remontent sur « remontent ». S06 le tuyau se tord sur « tords », bouchon d'eau sur « bouche ». S07 la chasse sur « chasse », l'eau dévale, le siphon du lavabo est aspiré sur « aspire », glouglou sur « glouglou » ; Mondo penché sur le lavabo sursaute. S08 la colonne monte et sort du toit sur « toit », l'air entre sur « air ».
- **C3 (S09-S12)** : S09 à plat sur « plat » (stagne), puis très penché sur « penché », l'eau file et abandonne les cubes sur « abandonne ». S10 pente douce sur « penches », tout glisse ensemble, plaque sur « centimètres ». S11 débordement sur « déborder », la cuve tombe et se pose sur « cuve », plaque sur « fosse ». S12 couches sur « lourd », « gras », bactéries sur « bactéries ». Positions écran pour les plaques : tu peux exporter `POSITION_PENTE_C3` / `POSITION_FOSSE_C3` (fonctions `(f) => { x, y }`) pour `positionPente` / `positionFosse` de l'habillage, l'assemblage les branchera.
- **C4 (S13-S15)** : S13 tranchées et drains sur « drains », gravier sur « gravier », suintement. S14 filtration jusqu'à la nappe sur « nappe ». S15 rouleau sur « rouleau », verrou sur « verrou » (plan de salle de bain), puis recul sur tout le circuit sur « Félicitations » ; Mondo sort de la salle de bain, content, reste jusqu'à la fin.
