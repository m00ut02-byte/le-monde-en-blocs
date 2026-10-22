# Termite ouvrier (vidéo 12) : `src/blocs/termites/persos/Termite.tsx` + `persos/termite/`

Importer depuis `src/blocs/termites/persos/index` (index partagé). Échelle MACRO : **1 unité = 1 cm**, corps de 1,2 (mandibules comprises), axe du corps à y ≈ 0,21, boulette de 0,15. **`at` = le sol sous le milieu du corps** ; il regarde +Z, +X = son flanc gauche. Fonction pure de `f` (image locale). Mignon, jamais grouillant : grosse tête ronde brun-orangé soutenu (`PAL_TERMITE.tete` #c8642a…), corps CRÈME pâle (thorax #e8d2a8…, abdomen ivoire #f0e2c4… à bandes #c9a878, retouche vidéo 12 pour se détacher de la terre rousse), ombre de contact nette sous le corps, mandibules brun-rouge en deux pinces écartées, à grands yeux pixel, mandibules, antennes perlées qui s'arquent et ondulent (suivi décalé), thorax en 3 pièces, abdomen annelé brun-roux, 6 pattes en trépied.

```tsx
<Termite f={l} action="porte" at={[x, 0, z]} yaw={90} pente={20} />
<Termite f={l} suite={[[0, 'porte'], [40, 'depose'], [100, 'fier']]} />          // fondu 6 i., déplacements cumulés
<Termite f={l} action="regardeCamera" cap={capVersTermite(props, cam.pos)} />
<FileTermites chemin={CHEMINS_MACRO.galerie} nombre={8} f={f} porte />
<Boulette at={[x, 0.075, z]} ecrase={0.3} />
```

**Props** : `f`, `action` | `suite` ([image, action, options ?][]), `at`, `yaw`, `pente` (degrés, > 0 = il monte vers l'avant), `taille`, `graine`, `porte` (force la boulette dans les mandibules), `regard` [x, y] −1…1, `depot` (dessiner la boulette posée par `depose`, défaut true) ; options `vitesse`, `cap`, `distance` (cycle de pattes imposé), `effets` (grains, poussière ; false pour couper).

**Actions** (vie permanente partout : clignements, regards, antennes, respiration de l'abdomen) :
- `repos` : poids qui passe d'une patte à l'autre, une patte qui se lève de temps en temps.
- `marche` : trépied, rebond, roulis, écrasement, tête en suivi décalé ; avance `VITESSE_TERMITE.marche` 0,04 u/i (foulée 0,26).
- `creuse` : sur place, coups de mandibules toutes les `CREUSE.periode` 16 i. (coup à 8) : anticipation, plongée, grains de terre qui volent en arrière et retombent, petit nuage ; air d'effort.
- `porte` : boulette dans les mandibules, marche chargée 0,028 u/i, tête basse, air appliqué.
- `depose` : approche qui ralentit (arrêt à `DEPOSE.arrivee` 12, 0,18 parcouru), baisse la tête, lâche à 21 (nuage), tasse à 30 et 40 (la boulette s'aplatit, grains), bond de joie à 50, yeux rieurs, joues. La boulette posée est dessinée (repère `depot`) et reste.
- `tireFeuille` : recule par à-coups (`TIRE.periode` 18, 0,022 u/i en moyenne), cabré, effort ; **la feuille n'est pas dessinée** : poser la `FeuilleMorte` (agent sous-sol) à `reperesTermite(props).prise`, orientée sur `cap` (elle s'étend vers +Z du termite).
- `fier` : appel accroupi (0 → 6), se dresse avec rebond (pic à ≈ 14), pattes avant levées, antennes hautes, pronotum bombé, yeux rieurs puis rouverts à 34, sourire et joues ; reste.
- `regardeCamera` : pivote vers `cap` (corps 35 %, tête 65 %, borné à 55°) avec rebond, petits pas, clignement lent à 16, sourire, coucou de l'antenne gauche (24 → 62).

**Outils** : `reperesTermite(props)` → `{ sol, tete, prise, depot, avant, cap }` (repère du parent) ; `capVersTermite(props, point)` ; `pointChemin(chemin, s)`, `longueurChemin(chemin)`. Constantes : `GEOMETRIE_TERMITE` (GT), `VITESSE_TERMITE`, `CREUSE`, `DEPOSE`, `FIER`, `TIRE`, `ACTIONS_TERMITE`, `PAL_TERMITE`, `COULEURS_TERRE`, `poseTermite`, `deplacementTermite`.

**FileTermites** : `chemin` (V3[], le SOL sous les termites), `nombre` (8), `f`, `vitesse` (0,028 chargés / 0,04 à vide), `porte` (true), `espacement` (1,7 : jamais serrés ; ±17 % de désordre), `depart`, `boucle` (true : la file tourne en boucle, **cacher les deux bouts hors champ** ; false : chacun s'arrête au bout en `repos`), `taille`, `graine`, `effets`. Cap et pente pris sur le chemin (lissés sur ±0,3), chacun décalé d'un temps (pas, regards, clignements, taille ±4 %). Géométrie (un seul cube unité) et matières partagées.

**Banc** : `TermitesTestPersos` (300 i. : chaque action en gros plan sur un sol macro témoin, la file, le chercheur qui mesure) ; une action : `--props='{"essai":"fier","l":30,"az":20}'` ; planche `out/blocs/termites/persos/planche.png`, images fixes groupées : `node out/blocs/termites/persos/stills.mjs <dossier> <liste.json>`.

**Conseils** : en macro, caméra à 4-5 unités, `fov` 30, `bokeh` 6-7 (le flou d'arrière-plan vend l'échelle) ; vu de face, le visage se lit le mieux (az 0-40°) ; de profil, la tête reste un pavé arrondi.

**Limites** : pieds approchés (cinématique directe, ils peuvent glisser de quelques millimètres en virage ou sur une pente) ; sur un chemin très sinueux la file coupe les angles (cap lissé) ; `pente` incline tout le corps (pas de pattes qui épousent un relief) ; la boulette portée est la même pour tous (pas de variation de forme) ; le fondu de `suite` ne mélange pas les grains de l'action précédente au bon endroit si elle s'est déplacée.
