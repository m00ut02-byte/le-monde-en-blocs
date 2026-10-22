# Notice « persos McCurdy » — Elmer (vivant, embaumé, fluo) et les gens de la vidéo 7

Extension de l'humain en blocs. Rien d'existant n'a été renommé ; tout est facultatif (vidéos 1 à 6 inchangées : seuls des ajouts dans `Humain.tsx`, `textures.ts`, `ouvrier.ts`).

## Fichiers
- **Toujours importer depuis `src/blocs/persos/Humain.tsx`** (`Humain`, `BrasElmer`, constantes, `priseHumain`, `repereHumain`, `mainsHumain`).
- `humain/mccurdy.ts` (20 gestes), `humain/mccurdyTextures.ts` (habits, visages, `fluo()`), `humain/mccurdyTenue.tsx` (coiffes, foulard, basques, jupe, corde, `BrasElmer`, `LueurFluo`, montre, mouchoir).
- Test : `src/blocs/mccurdy/tests/TestPersos.tsx` (`McCurdyTestPersos`, 300 images ; un essai seul : props `{"essai":"suspendu"}`, noms : elmer, gens, fanfaron, wagon, decu, suspendu, montre, rend, pleurs, porte, tape, legiste, curieux, cinema). Planche : `out/blocs/mccurdy/persos/planche.png` ; `stills.mjs` à côté.

## Tenues (`tenue=…`) — 1,9 de haut, regarde +Z, +X = sa main GAUCHE
| tenue | allure | props |
|---|---|---|
| `'elmer'` | `etat='vivant'` (défaut) : chapeau marron cabossé, foulard rouge, grosse moustache, gilet, chemise claire, cartouchière. `'embaume'` : costume sombre, peau de cire pâle, yeux fermés, bouche entrouverte, aucune respiration (forcé quel que soit le geste). `'fluo'` : tout orange fluo, légèrement émissif | `etat`, `sansBrasDroit` (manche vide propre à l'épaule), `cercueil` (gabarit resserré `GABARIT_CERCUEIL`, automatique avec `porte`), `lueur` (0…1, défaut 0,32) |
| `'croqueMort'` | haut-de-forme, redingote à basques, gilet gris, pantalon rayé, longue figure pâle (tête étirée automatiquement) | |
| `'forain'` | canotier, gilet rayé rouge, nœud papillon, fine moustache cirée | `variante="b"` = le jumeau (ruban et nœud verts, pointes de moustache plus hautes) |
| `'technicien'` | casquette 1976, chemise à carreaux, jean, baskets, gros favoris | |
| `'legiste'` | blouse blanche à basques, cravate, lunettes (par défaut ; `lunettes={false}`) | |
| `'curieux'` / `'curieuse'` | homme : costume brun 1910, canotier, moustache. Femme : robe longue bleue (jupe jusqu'au sol), col de dentelle, chignon, chapeau à fleurs et plume | |
| `'spectateur'` | pull uni ; 4 variantes (peau, cheveux, couleur) tirées de la graine, ou `variante="0"…"3"` | |
`chapeau={false}` : tête nue. Visages : `expr`, `bouche` comme d'habitude (sauf Elmer embaumé/fluo).

## Gestes (`action=…`, images LOCALES, enchaînables par `sequence`) — options : `cles`, `cote`, `cible`, `tourne`, `effets={false}`
| action | ce qu'il fait | clés / constantes | prises (`priseHumain(nom, q)` → `{at, rot}` monde) et repères |
|---|---|---|---|
| `marcheFanfaron` | bombe le torse, épaules qui roulent, pouce dans la ceinture, regards caméra ; **avance** | `FANFARON_VITESSE` (0,029/img) | |
| `monteWagon` | monte marchepied puis plancher (y 1,2) en tenant le montant, lève le revolver au ciel, crie de joie. Monte tout seul (fin à `MONTE_WAGON.arrivee` = [0, 1,2, 1,0] du départ) | `MONTE_CLES {pas 6, monte 20, leve 28, crie 34}`, `cote` = main du revolver (−1) | `revolver` (+Y de l'objet = canon) |
| `ressortDecu` | cruches serrées sous les bras, soupèse le sac, soupir, épaules qui tombent ; `cles.marche` = il repart en traînant (avance `DECU_VITESSE`) | `DECU_CLES {regarde 8, soupir 30, marche ∞}` | `sac` (sous la main), `crucheG`, `crucheD` |
| `raide` | droit comme un piquet, bras le long du corps, immobile | `RAIDE_CLES {incline 0, balance 0}` (degrés) | |
| `suspendu` | pendu par une corde passée SOUS LES BRAS (corde dessinée jusqu'au-dessus de la tête), jambes pendantes ; balancement autour de la poutre. `at` = sous ses pieds (y = `SUSPENDU.pieds` 0,5 → poutre à 2,9) | `SUSPENDU_CLES {tire, detache, amplitude 2,5}` ; `penduleSuspendu(f, cles)` | repères `corde` (haut de la corde : y tirer la corde du décor jusqu'à la poutre), `epauleD`, `mainD` |
| `porte` | couché sur le dos, raide, tête vers −Z ; `periode` = cahots. `at` = milieu du fond (cercueil, charrette) | `PORTE_AXE` 0,17 | |
| `attendMontre` | sort sa montre de gousset (dessinée), la lit agacé, tape du pied, la range | `MONTRE_GOUSSET_CLES {sort 6, lit 14, tape 22, range 64}` | `montre` |
| `soupire` | inspire (gonfle), souffle (buée), s'affaisse | `SOUPIRE_CLES {inspire 4, expire 16, fin 40}` | |
| `rendCercueil` | main sur le cercueil, paume « il est à vous », courbette main sur le cœur | `REND_CLES {pose 6, presente 20, salue 36}`, `cible` (défaut `REND_CIBLE(cote)`) | |
| `frotteMains` | (vidéo 5) se frotte les mains | | |
| `fauxPleurs` | mouchoir (dessiné) aux yeux, sanglots, larmes, coup d'œil sournois côté `cote` | `PLEURS_CLES {pleure 4, coupDoeil 34, reprend 46}` | `mouchoir` |
| `porteCercueil` | porte à deux mains la poignée du cercueil posé à son côté `cote` (+1 = à gauche) ; **avance** ; `cles.charge` = s'arrête et le hisse à hauteur de plateau (dessous à 1,0) | `PORTE_C_VITESSE`, `PORTE_C_ECART` 0,84 (porteur ↔ axe du cercueil), `PORTE_C_MAINS` | `poignee` |
| `tapeMain` | se tapent dans la main droite (bond, étincelles) | `TAPE_CLES {arme 6, tape 13}`, `placeTape(centre, yaw)` → 2 places à `TAPE_DISTANCE` 0,9 | repère `claque` |
| `court` | (vidéo 3) filer | | |
| `tireMannequin` | saisit le bras à deux mains, trois coups en arrière | `TIRE_M_CLES {saisit 7, tire 16}`, `cible` (défaut `TIRE_CIBLE`) | `prise` |
| `figeBras` | f = 0 au détachement : titube en arrière (`FIGE_RECUL` −0,28), se fige bras tendu, tremble, yeux ronds, regarde le bras | `FIGE_CLES {fige 9, regarde 28}` | `brasElmer` (à donner à `<BrasElmer at rot />`) |
| `lacheRecule` | lâche (le bras tombe, rebondit, reste au sol, fixe dans le monde), recule à petits pas mains levées, crie ; **avance négative** jusqu'à `RECULE_DISTANCE` 1,3 | `LACHE_CLES {lache 8, recule 14}`, `avanceRecule` | `brasElmer` |
| `examinePiece` | se penche, pince la pièce (`cible`), la lève devant ses yeux, sourcils levés | `EXAMINE_CLES {penche 8, saisit 22, leve 34, lit 48}`, `EXAMINE_CIBLE`, `PINCE_LONGUEUR` 0,22 | `pince` (à la main, +Y vers les mors), `piece` (au bout des mors) |
| `faitLaQueue` | en boucle : mains jointes, se hausse sur la pointe des pieds pour voir (côté `cote`), piétine | `QUEUE_PERIODE` 96 | |
| `glissePiece` | un pas, glisse la pièce dans la bouche (`cible`), frisson, rire, revient | `GLISSE_CLES {avance 0, tend 12, glisse 22, recule 32}`, `GLISSE_CIBLE` | `piece` (dans les doigts, puis reste à `cible`) |
| `assisCinema` | assis, regarde l'écran ; `humeur` 1 = cramponné, inquiet | `SIEGE {y 0,3, z −0,22, accoudoir 0,6}` : `at` = sol sous le bord avant de l'assise | |
| `sursaute` | bondit dans son fauteuil, bras en l'air, pop-corn qui vole, puis se cache les yeux en tremblant | `SURSAUTE_CLES {saut 6, cache 22}` | |

Tous les gestes donnent les repères `mainG`, `mainD` et **`bouche`** (centre de la bouche, `repereHumain('bouche', q)`) ; `mainsHumain(q)` marche partout. Pour la pièce de S07 : `cible = repereHumain('bouche', { f, action: 'raide', at, yaw, ...GABARIT_CERCUEIL })` (voir le test).

## Pièces seules
- `<BrasElmer at rot taille etat="fluo"|"embaume" lueur />` : le bras droit, origine = **le poignet**, main au-dessus (+Y), bras qui pend vers −Y, os blanc net au bout (`BRAS_ELMER.os` = [0, −0,6, 0]).
- `<LueurFluo intensite>` : rend émissifs les matériaux texturés de ses enfants (n'y mettre que de l'orange fluo).
- Coiffes : `ChapeauElmer`, `HautDeForme`, `Canotier ruban`, `Casquette76`, `ChapeauDame` (origine : dessous du bord), `COIFFES_MCCURDY`.

## Exemple (S02)
```tsx
const E: V3 = [0, SUSPENDU.pieds, 0];
const suite: Etape[] = [{ de: 0, action: 'tireMannequin', cible }, { de: tDet, action: 'figeBras', fondu: 2 }, { de: tLache, action: 'lacheRecule', fondu: 2 }];
const q = { f: l, sequence: suite, at: T, yaw: 180, graine: 'tech' };
const bras = l >= tDet ? priseHumain('brasElmer', q) : null;
<Humain f={l} tenue="elmer" etat="fluo" action="suspendu" at={E} cles={{ tire: 4, detache: tDet }} sansBrasDroit={l >= tDet} />
<Humain {...q} tenue="technicien" />
{bras ? <BrasElmer at={bras.at} rot={bras.rot} /> : null}
```
Placer le technicien pour que sa main droite tombe sur le poignet droit d'Elmer : voir le cas `suspendu` du test (`repereHumain('mainD', …)`).

## Limites connues
- Revolver, sac, cruches, pièce, pince : objets de l'agent foire ; les prises donnent leur place, l'axe exact de l'objet est à accorder (+Y = canon / mors).
- Grosse tête : debout dans le cercueil, la tête dépasse de 0,1 devant ; couché (`porte`), le visage dépasse du bord (voulu). Sans `cercueil`, Elmer fait 0,94 de large.
- Au détachement le bras saute de ~0,2 de la prise de `tireMannequin` à la main de `figeBras` (masqué par la titubade, fondu 2).
- Bras courts : revolver « au ciel » = main à hauteur d'oreille ; `tapeMain` : paumes qui se touchent à peine.
- La jupe longue traverse un peu les pieds en marche ; `porteCercueil` en ligne droite seulement.
- La lueur fluo n'éclaire pas les voisins : ajouter une petite lumière orange dans la scène si besoin.
- Contrôlé sur images fixes (deux passes), pas en mouvement continu.
