# Notice « tour » : la tour de 100 étages en coupe (vidéo 17)

`npx tsc --noEmit -p .` passe. Banc : `GratteCielTestTour` (`src/blocs/gratteciel/tests/TestTour.tsx`, 300 images, un état par étape avec sa caméra, sol neutre, humain de 1,9 m). Images fixes groupées : `node out/blocs/gratteciel/tour/stills.mjs <sous-dossier> <image…>` (bundle dans `out/blocs/gratteciel/tour/_bundle`, supprimé à la fin). Planche : `out/blocs/gratteciel/tour/planche.png`. Une image : ≈ 5 s.

Fichiers : `gratteciel/decors/Tour.tsx` (export via `decors/index`) ; `decors/tour/cotes.ts` (COTES_TOUR, emprise, gaines, poteaux), `construction.ts` (boîtes instanciées par matière, recalculées à chaque image), `matieres.ts` (shader : grain de blocs, fissures, mur-rideau, lumières), `vues.ts` (REPERES_TOUR).

## Emploi
```tsx
import { TourGratteCiel, REPERES_TOUR as RT, SuitTour } from '../decors/index';
<TourGratteCiel f={f} deformation={etat} beton={1} acier={a} noyau={1} forme={1} vitres={1} paratonnerre={1} coupe={1} lumieres={l} />
```
Props (0…1 ; défauts : `etages` 1, tout le reste 0) : `f` · `deformation` (EtatDeformation partagée, défaut `{ f }`) · `etages` (chaque étage tombe de 40 m, impact, écrasement-rebond, poussière ; fenêtre de 0,04 par étage) · `beton` (≥ 0,5 = béton plein ; < 0,5 = ossature d'acier directement, `acier` ignoré) · `ecrase` (12 étages du bas : fissures en zigzag, gonflement, tassement jusqu'à ≈ 15 m, poussière ; annulé étage par étage quand l'acier passe) · `acier` (de bas en haut, fenêtre 0,15 par étage : le béton s'effrite, poteaux en I qui tombent (étincelles = clang), poutres, dalle qui s'ouvre avec rebond) · `noyau` (monte jusqu'à y = 344 avec coffrage orange au sommet) · `forme` (angles arrondis en escalier r 5 m, 7 m dès l'étage 80 ; façade AVANT en gradins z 16/13/10/7 aux étages 80/87/93/97 ; couronne 97-99 large de 34/28/22 m ; le dos et les côtés restent à ±20 jusqu'à l'étage 96 pour le bureau et les gaines) · `vitres` (mur-rideau étage par étage, glisse de 3,5 m ; seulement sur les étages en acier) · `paratonnerre` (socle + mât de 16 m qui jaillit) · `coupe` (rideau : une ligne descend du sommet (0) au pied (1) ; chaque étage avant glisse de quelques mètres vers +Z puis s’efface, sans pièce orpheline) · `lumieres` (fenêtres orange de plus en plus nombreuses, 45 % au plus ; façade, dalles et acier foncent avec `lumieres`).

## Cotes (celles du contrat)
Dalle de y = 4n + 0,02 à 4n + 0,4 ; toit 400 → 400,4. Face coupée : moitié arrière jusqu'à z = −0,02 (poteaux et poutres du plan de coupe à −0,03), noyau jusqu'à +0,03 ; moitié avant à partir de −0,01. Vides laissés dans les dalles : gaine d'eau (étages 0-95), gaines d'ascenseurs (0-97), atrium [−6, 6]² (étages 87-92). Pas de poteau dans le noyau, le palier de l'étage 50 (x 4-18), le plateau du bureau 93-96 (x < 8,7) ni le coin de l'évier (étage 95). `COTES_TOUR` exporte tout.

## Repères (`REPERES_TOUR`)
- `cameras` : `ville`, `base`, `facade`, `coupeBas`, `coupeHaut`, `sommet`, `coupeTour` (coupe entière), `recul` ; `ombres` (shadowSize par caméra).
- `points` : `toit`, `paratonnerre` (pointe, au repos, x 0 z −1,5, y ≈ 417,9), `noyauHaut`, `mondoToit` ; passer par `RT.suit(point, etat)` (= deformePoint) pour la position déformée.
- `hautPile(etages)` : hauteur du haut de la pile (caméra qui monte avec les étages en S01).

## Limites connues
- Le tassement de `ecrase` déplace la tour SANS passer par deformation.ts : n'y accrocher rien pendant S04.
- `beton` est un interrupteur (≥ 0,5), pas un fondu.
- Les étages sont rigides (transformation de SuitTour à mi-étage) : en flexion forte, joints de quelques centimètres aux angles, invisibles.
- Gradins du sommet seulement à l'avant et sur la couronne (contrainte du bureau à x = −20) : ils se lisent de 3/4 ou en coupe, peu de face.
- Le soir, la tour au soleil rasant reste claire : régler l'exposition du look du plan. Fissures et grain sont dans le shader (rien à suivre en 2D).
