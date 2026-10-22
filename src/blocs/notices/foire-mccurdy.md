# Notice « foire » (vidéo 7, Elmer McCurdy) : foire, légiste, cimetière, accessoires

Fichiers : `src/blocs/mccurdy/decors/Foire.tsx`, `Legiste.tsx`, `Cimetiere.tsx`, `decors/foire/` (`commun.tsx`, `reperes.ts`), `src/blocs/mccurdy/objets/Accessoires.tsx`.
Import : `from '../decors/index'` et `from '../objets/index'`. Test : `McCurdyTestFoire` (`mccurdy/tests/TestFoire.tsx`, 300 images : A 0-39 tente, B 40-79 musée, C 80-119 entrée, D 120-159 atelier, E 160-199 légiste (gros plan pièce 190-199), F 200-259 cimetière, G 260-299 accessoires). Planche : `out/blocs/mccurdy/foire/planche.png`. Images fixes groupées : `node out/blocs/mccurdy/foire/stills.mjs <dossier> <image>…`.
Axes du contrat (sol y = 0, +Z = sud, personnage face à +Z à lacet 0). Chaque lieu est centré sur l'origine. Elmer n'est PAS dans le décor : le poser aux repères.

## Emploi
```tsx
import { Foire, Legiste, Cimetiere, LOOK_FOIRE, LOOK_ATELIER, LOOK_LEGISTE, LOOK_CIMETIERE, REPERES_FOIRE as RF } from '../decors/index';
<Stage width={1080} height={1920} cam={RF.cameras.s09Tente} look={LOOK_FOIRE} frame={f}><Foire lieu="tente" f={f} />{/* Elmer à RF.tente.elmer */}</Stage>
<Stage … cam={RF.cameras.s10} look={LOOK_ATELIER}><Foire lieu="atelier" f={f} /></Stage>
<Stage … cam={RF.cameras.s11} look={LOOK_LEGISTE}><Legiste f={f} pinceSurChariot={false} /></Stage>
<Stage … cam={RF.cameras.s12} look={LOOK_CIMETIERE}><Cimetiere f={f} descente={d} beton={b} truelle={t} /></Stage>
```

## Décors
- `Foire { lieu: 'tente' | 'musee' | 'entree' | 'atelier', f?, foule? = true, lumieres? = 1 }` (looks : `LOOK_FOIRE` pour les trois premiers, `LOOK_ATELIER` pour l'atelier)
  - `tente` : toile rayée rouge et crème, lambrequin, toit conique, mâts, estrade (dessus à y = 0,6) à jupe rouge, bannière « LE BANDIT » à cadre d'ampoules en chenillard, 5 guirlandes, bottes de paille, foule de 10 spectateurs de dos (z 1,3 à 2,4, trou au milieu pour voir Elmer ; ils dodelinent, l'un lève le bras).
  - `musee` : papier peint vert, lambris, damier noir et crème, écriteau « MUSÉE DU CRIME » avec rampe d'ampoules, vitrine centrale vitrée (Elmer dedans, sol à 0,3) et plaque « HORS-LA-LOI », deux petites vitrines (revolver, cruche), affiches « WANTED », cordon rouge.
  - `entree` : façade violette à tours, tête de monstre verte (bouche x −0,5…1,5, y 0…2,3 ; yeux jaunes dont les pupilles bougent), enseigne néon « TRAIN / FANTÔME » sur deux lignes qui grésille, néons violets et verts, voie qui sort de la bouche, deux chauves-souris en carton, ciel étoilé.
  - `atelier` : murs et plancher de planches, taches de peinture, bâche sous Elmer, seau « FLUO » (`RF.atelier.seau`), étagère de pots, établi, châssis peint (lune), échelle, lampe émaillée qui se balance.
- `Legiste { f?, drap? = true, lampe? = 1, pinceSurChariot? = true }` : carrelage blanc-vert à bandeau foncé, table métallique le long de X (dessus y = 0,92, x ±1,05, z −0,95…−0,25), drap du torse (x = −0,5) aux pieds, lampe suspendue au-dessus de la tête (spot avec ombres), armoire à bocaux, évier, chariot d'instruments (une `Pince` posée).
- `Cimetiere { f?, descente? 0…1, beton? 0…1, truelle? 0…1, truelleSeule? = true, cercueil? = true }` : herbe pâle, tombes, arbre nu avec corbeau, grille de fer, tas de terre et pelle, rails verts du descendeur ; fosse 1,2 × 2,4 (long axe Z), fond y = −1,8 ; `Cercueil` (agent ouest) couché tête au nord, qui descend avec ses sangles ; `beton` : la bétonnière bascule, le ruban de béton tombe, éclaboussures, le béton monte bosselé jusqu'au ras du sol (sangles cachées dès 0,35) ; `truelle` : une truelle (seule) lisse du sud au nord, la surface devient lisse et satinée. Conseil : descente sur ≈ 20 images, béton sur ≈ 25, truelle sur ≈ 12.

## `REPERES_FOIRE`
- `tente.elmer` [0, 0.6, −1.9] (sur l'estrade) ; `musee.elmer` [0, 0.3, −2.1] (dans la vitrine) ; `entree.elmer` [−1.55, 0, −0.7] lacet 12 ; `atelier.elmer` [0, 0.02, −1.1], `atelier.seau`, `atelier.mondo` [−1.25, 1.75, −0.7] (place conseillée de Mondo).
- `legiste.table`, `legiste.elmer { tete [−0.82, 1.05, −0.6], bouche [−0.82, 1.17, −0.6], corps }` (couché sur le dos, tête vers −X), `legiste.legiste` [−0.55, 0, −1.35] (debout derrière la table, face à +Z), `legiste.piece` [−0.6, 1.5, −0.45].
- `cimetiere.fosse { demiX 0.6, demiZ 1.2, fond −1.8 }`, `cercueil { haut [0, 0.1, 0], bas [0, −1.78, 0] }` (bas du cercueil), `stele`, `betonniere`, `surface`, `fossoyeur`.

| Caméra | pos → cible, focale | Cadre |
|---|---|---|
| `s09Tente` | [0, 3, 6.2] → [0, 1.55, −1.9], 46 | foule de dos en bas, Elmer au centre sur l'estrade, bannière en haut |
| `s09Musee` | [0.35, 1.75, 4.2] → [0, 1.65, −2.1], 48 | vitrine plein centre, écriteau en haut |
| `s09Entree` | [0.1, 2, 7.4] → [−0.2, 2.75, −1.4], 52 | enseigne en haut, tête au centre, Elmer à gauche |
| `s10` | [0.5, 1.6, 3.6] → [0, 1.25, −1.1], 46 | Elmer au centre, Mondo en haut à gauche, seau à droite |
| `s11` | [0.15, 2, 1.6] → [−0.6, 1.2, −0.8], 50, flou 0,5 | tête d'Elmer, légiste derrière |
| `s11Piece` | [−0.6, 1.51, −0.29] → `legiste.piece`, 24, flou 3 | la pièce de 0,03 occupe ≈ 45 % de la hauteur |
| `s12`, `s12Truelle` | [1.3, 2.8, 4.4] → [0.3, −0.1, −0.6], 50 ; [0.7, 1.35, 2.3] → [0, −0.05, −0.2], 46 | fosse, stèle au fond, bétonnière à droite ; gros plan du lissage |

## Accessoires (`objets/index`)
Pose commune : `position`, `rotation` = [x, y, z] en DEGRÉS (Euler 'YXZ' : le lacet est le 2e nombre), `echelle`.
- `Piece { annee? = 1924, eclat? 0…1, diametre? = 0.03 }` : cuivre, face « 1924 » vers +Z (profil + année), revers « ONE CENT » ; `eclat` = croix lumineuse + petite lueur (pulse sur 0…1). Origine au centre.
- `Cruche { marque? }` : grès brun et crème « XXX », 0,34 de haut, anse vers +X ; `CRUCHE { hauteur, anse, goulot }`.
- `SacButin { f? }` : sac noué « $ », 0,26 de haut, se balance avec `f` ; `REPERE_SAC.prise` (le nœud).
- `Revolver { chien? 0…1 }` : origine = la crosse, canon vers +Z ; `REPERES_REVOLVER { prise, bouche }`.
- `PinceauGeant { peinture? = 1, couleur? = '#ff7a12', f?, gouttes? = true, flexion? 0…1 }` : 1,5 de long, axe +Y, poils plats (0,46 de large) dans le plan XY ; gouttes qui tombent ; `PINCEAU_GEANT { prise, pointe, largeur }`.
- `Pince { serre? 0…1 }` : 0,2 de long, becs vers +Z ; `PINCE { prise, bec }`. Tenir la pièce : la poser à `bec`.
- `Truelle { beton? 0…1 }` : origine au manche, lame plate dessous (y −0,13), pointe vers +Z ; `TRUELLE`.
- `Lanterne { f?, lumiere? = 1, balance? = 1, couleur? }` : origine = l'anneau, elle pend dessous et se balance ; flamme qui vacille et lumière orange ; `LANTERNE { hauteur, anneau, flamme }`. Attention : `decors/index` exporte AUSSI une `Lanterne` (lanternes de shérifs, agent ouest) : importer celle-ci depuis `objets/index`.
- `Eclat { at?, u, taille?, couleur? }` : l'éclat seul.
Outils réutilisables (`decors/index`) : `Guirlande { a, b, mou, n, f, couleurs, taille, graine, chenille, force }`, `AmpouleNue`, `PlaqueTexte { texte, at, h, rot?, o, lueur?, panneau? }`, `texTexte`, `grilleTexte` (police gras 7 px de la marque + « Ô » + petit « c » ; `|` = retour à la ligne).

## Limites connues
- Vérifié sur images fixes avec des pavés bouche-trous (ni le vrai Elmer, ni le vrai légiste) ; aucune séquence vidéo rendue.
- Tente : la foule est en blocs simples sans visage (vue de dos seulement) ; sous la caméra `s09Tente` elle remplit le bas, garder les sous-titres par-dessus.
- Légiste : salle claire, la lampe peut brûler un personnage blanc juste dessous ; le drap suppose un corps de 0,45 de large couché tête à x ≈ −0,82 (le pavé d'essai le traverse).
- Pièce en gros plan : l'éclat reste gros devant une pièce de 3 cm ; doser `eclat` (pic bref) ou le couper.
- Cimetière : le béton lissé reste clair sous le ciel couvert ; la bétonnière est un petit tambour orange (pas un camion) ; la truelle « seule » flotte : passer `truelleSeule={false}` si une main la tient.
- Musée : reflet en biais sur la vitre (voulu), petites affiches coupées par le cadre `s09Musee`.
