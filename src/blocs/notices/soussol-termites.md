# Notice « sous-sol » des termites (vidéo 12) : CoupeSol, PlongeeSol, MacroSol, FeuilleMorte

`npx tsc --noEmit -p .` passe. Banc : `TermitesTestSousSol` (`src/blocs/termites/tests/TestSousSol.tsx`, 300 images : 0-59 S05, 60-119 S06 réseau, 120-169 S06 litière, 170-219 S07 galerie, 220-259 S07 sommet, 260-299 S12 ; props `seg` ('s05' | 's06' | 's06l' | 's07g' | 's07s' | 's12'), `u`, `cam`, `bande`). Images fixes groupées : `node out/blocs/termites/soussol/stills.mjs <dossier> <liste.json>` (liste `[{nom, frame, props}]`). Planche : `out/blocs/termites/soussol/planche.png`.

Tout s'importe de `src/blocs/termites/decors/index` (fichiers : `decors/SousSol.tsx`, `decors/soussol/coupe.tsx`, `macro.tsx`, `feuille.tsx`, `commun.ts`).

## Échelle PAYSAGE (1 u = 1 m)
Monde : surface y = 0 ; la terre est coupée net sur le plan **z = 12,5** (face tournée vers +Z, vers la caméra) ; rien devant la face. Buttes coupées en deux sur la face en x = −20, 0, 20 (Ø 9, 2,5 m). Strates : humus, argile rouille, argile ocre, sable beige, latérite à cailloux, roche (galeries jusqu'à −6 ; la face descend à −24 puis un socle sombre). Trous de surface en x = −30, −10, 10, 30. Derrière : plaine texturée, buttes instanciées (grille hexagonale 20 m, LOD), touffes grises, caatinga clairsemée (10 arbustes, 2 cactus) sur la zone proche.

```tsx
<Stage width={1080} height={1920} cam={REPERES_SOUSSOL.cameras.s06Reseau(u)} look={LOOK_SOUSSOL} frame={f} {...REPERES_SOUSSOL.ombres.coupe}>
  <CoupeSol f={f} reseau={0.12 + 0.88 * u} flux={0.25 + 0.75 * u} />
</Stage>
```
- `CoupeSol` props : `f` (image globale : boulettes, feuilles qui tombent), `reseau` 0…1 (défaut 1 ; les galeries poussent depuis le pied des buttes, bout clair qui avance), `flux` 0…1 (part des boulettes lumineuses ; elles remontent du bout des galeries jusqu'au sommet d'une butte et s'y posent), `look` 'sousSol' | 'crepuscule' (le crépuscule ajoute une lampe chaude devant la coupe), `chute` (feuilles qui tombent, défaut true), `plaine` (défaut true).
- `PlongeeSol` props : `f`, `t` 0…1, `reseau` (0,12), `flux` (0,25). Caméra OBLIGATOIRE : `REPERES_SOUSSOL.cameras.s05(t)`. Ajoute une « peau » de surface devant la coupe (avec la moitié avant de la 1re butte) qui s'efface après la traversée (t 0,66 → 0,9) et un rideau de grains (t 0,34 → 0,64). La traversée du sol est une coupe franche entre t = 0,46 et 0,475.
- Looks : `LOOK_SOUSSOL`, `LOOK_CREPUSCULE_SOUSSOL`.

## Échelle MACRO (1 u = 1 cm)
```tsx
<Stage width={1080} height={1920} cam={REPERES_SOUSSOL.cameras.s07Galerie(u)} look={LOOK_MACRO_SOUSSOL} frame={f} {...REPERES_SOUSSOL.ombres.galerie}>
  <MacroSol vue="galerie" f={f} />
  <FileTermites chemin={CHEMINS_MACRO.galerie} nombre={6} f={lf} porte espacement={1.9} />
</Stage>
```
- `MacroSol` props : `vue` 'litiere' | 'galerie' | 'sommet', `f`, `look` 'dore' | 'sousSol' | 'coucher' | 'crepuscule' (lumières d'appoint, teinte de poussière ; le Look du Stage reste à choisir), `feuilles` (litière, défaut true), `poussiere` (défaut true).
  - 'litiere' : sol de grains (0,17 près, plus gros au loin), trou Ø 0,9 en (0, 0, 0) avec bourrelet de terre fraîche, 7 feuilles posées (`FEUILLES_LITIERE`), cailloux, brindilles. Hauteur du sol : `REPERES_SOUSSOL.macro.solLitiere(x, z)`.
  - 'galerie' : coupe sur z = 0 vue depuis +Z, galerie Ø 0,84 d'axe `axeGalerie(s)` (bas y = −7 → sortie y ≈ 6,2), axe à z = −0,12 ; disque de jour et lampe en haut. Repère du plancher : `REPERES_SOUSSOL.macro.plancherGalerie(s)` → `{ p, haut, avant }`.
  - 'sommet' : dôme de grains (croûte sèche claire), trou de sortie en (0, 0, 0), tas de boulettes fraîches autour, touffes d'herbe sur les côtés, toile de fond de la plaine (floue) vers −Z. Hauteur : `solSommet(x, z)`.
- Looks : `LOOK_MACRO_DORE`, `LOOK_MACRO_SOUSSOL`, `LOOK_MACRO_COUCHER`, `LOOK_MACRO_CREPUSCULE` (brume repoussée à 600-6000 u).
- `FeuilleMorte` props : `position` (= point de prise, bout du pétiole), `lacet` (rad, la feuille s'étend vers +X tourné), `roulis`, `taille` (1 = 4 cm), `pli` 0…1, `f` (frémit), `traine` 0…1 (tirée : bat un peu), `clair` (feuille tirée plus claire, elle se détache du sol). `PRISE_FEUILLE`, `LONGUEUR_FEUILLE` (4,6).
- `CHEMINS_MACRO` : `galerie` (21 points du plancher, bas → sortie), `litiere` (fond du trou → dehors), `litiereFeuille` `{ termite, yaw: 125 }` (Termite 'tireFeuille' posé là ; feuille sur `reperesTermite(props).prise`, `lacet = yaw·π/180 − π/2`), `sommet` (sortie du trou → bord du tas, dépôt au dernier point), `sommetRetour`.

## REPERES_SOUSSOL
`coupe` (`zFace`, `buttesX`, `trousX`, `sommetButte(i)`, `reseau` point d'étiquette), `mondoS05` [−15,6 ; 0 ; 17,6] (pieds de Mondo en S05, sur la peau), `macro` (`trouLitiere`, `trouSommet`, `plancherGalerie`, `solLitiere`, `solSommet`), `reglages` (s05, s06, s12 : valeurs conseillées de `reseau`/`flux`), `cameras` (`s05(t)`, `s06Reseau(u)` qui part exactement de `s05(1)`, `s06Large`, `s06Litiere(u)`, `s07Galerie(u)`, `s07Sommet(u)`, `s12(u)`), `ombres` (`coupe`, `plongee`, `macro`, `galerie`), `looks`.

## Limites connues
- Format vertical : le bloc-diagramme est vu EN BIAIS (face qui fuit vers la droite) pour que le réseau soit lisible ; vu de face, les 3 buttes ne tiennent qu'en tout petit.
- Les galeries de la coupe sont des incrustations sur la face (bord clair + creux sombre), pas un vrai creusement : ne pas filmer la face en rasant.
- S05 : juste avant la traversée (t ≈ 0,4-0,46) la caméra est au ras des blocs de 0,5 m (gros pavés) ; le rideau de grains est fait de gros mottes près de l'objectif. Couper vite ou habiller.
- Litière (retouchée) : sol calme à 3 tons, feuille tirée `clair` ; le termite est vu de 3/4 arrière (il fait face à la feuille).
- Galerie (retouchée) : jour franc d'en haut + deux appoints chauds, paroi lissée par plages ; FileTermites suit le plancher avec cap ±90° et pente (profil vers la caméra).
