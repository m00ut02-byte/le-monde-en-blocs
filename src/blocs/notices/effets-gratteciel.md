# Brique « effets » de la vidéo 17 (gratte-ciel)

Code : `src/blocs/gratteciel/objets/Effets.tsx` + `objets/effets/`. Import : `from '../objets'` (ou `'../../objets'` depuis `chapitres/cn/`).
Test : `GratteCielTestEffets` (`tests/TestEffets.tsx`, 300 images, 6 plans de 50, autour d'un pavé bouche-trou 40 × 400 × 40 m déformé par `deformation.ts`). Planche : `out/blocs/gratteciel/effets/planche.png` (images 30, 75, 105, 140, 160, 166, 225, 240, 270, 290).
Tout est une fonction pure de `f` (ou `t`). `etat: EtatDeformation` = le même objet que celui passé à la tour : les effets suivent la tour (flexion, tremblement, penche, enfoncement). `hauteur` défaut 400, `at` = décalage global.

| Export | Props principales | Rôle |
|---|---|---|
| `Vent` | `f`, `force` 0…1, `etat`, `epaisseur` (4 m ; 1 en gros plan), `nombre` (16), `vitesse` (6 m/image), `rayon` (31), `xDebut`/`xFin` (−190/200), `profondeur` (50) | rubans bleu clair translucides + flèches « > » venant de −X, contournent la tour (écoulement autour d'un cylindre), passent par-dessus le toit |
| `Tourbillons` | `f`, `force`, `brise` 0…1, `etat`, `vue` `'cote'` (spirales face caméra) / `'dessus'` (plan horizontal, pour la plongée) / `'deux'`, `periode` (TREMBLE_PERIODE), `vitesse` (2,6), `ecart` (30), `niveaux` | allée alternée devant/derrière (z ±30), qui dérive vers +X ; un détachement par demi-secousse ; `brise` → petits remous faibles |
| `Eclair` | `t` 0…1, `cible` (défaut [0, 424, 0], repère au repos), `etat`, `depart`, `epaisseur` (3), `lumiere` | zigzag violet-bleu + halo + 2 branches + étincelles + lumière ponctuelle. 0-0,1 descend, 0,1-0,45 frappe (2 scintillements), éteint à 0,58. `flashEclair(t)` 0…1 pour éclaircir un ciel |
| `Poussiere` | props de la poussière pyramide (`f`, `depart`, `origine`, `etendue`, `direction`, `pesanteur`…) + `echelle` (10), `voile`, `etat` | poussière de béton gris chaud + voile translucide |
| `Fissures` | `t` 0…1, `face` `'coupe'` (z = 0) / `'avant'` / `'gauche'` / `'droite'`, `y0`/`y1` (0/48), `u0`/`u1`, `nombre` (8), `longueur` (14), `epaisseur` (0,45), `etat` | lézardes sombres qui s'allongent, dessinées 0,05-0,35 m devant la face |
| `EtoilesMalDeMer` | `f`, `at` (sommet de la tête, monde), `intensite` 0…1 (pop avec rebond), `taille` (1 = humain 1,9 m) | 3 petites spirales vertes en ronde au-dessus de la tête |
| `Blocs`, `decalageTour` | outils | couche de blocs instanciés ; décalage de la tour à une hauteur |

Anti-clignotement : effets d'air en matière sans ombrage, translucides, `depthWrite` faux, `renderOrder` 5 (tourbillons), 6-7 (vent), 8 (halo d'éclair) ; ils ignorent le brouillard (lisibles en plan large). Pas de blanc : #9ad4f4, #62b3ea, #8ea9c3, #c4b8ff.
Pour `EtoilesMalDeMer` accrochée à un perso au sommet : `at = deformePoint([x, yTête, z], etat)`.
Défauts connus : rubans de vent fins devant les flèches en plan très large (monter `epaisseur`) ; les spirales « côté » sont des disques plats face caméra (vue de 3/4 : elles s'aplatissent) ; l'éclair vient de la gauche hors champ (`depart` pour changer).
