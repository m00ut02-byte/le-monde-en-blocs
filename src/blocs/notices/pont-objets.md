# Brique « objets du pont » (vidéo 5, le pont de Londres déménagé dans le désert)

Dossier : `src/blocs/pont/objets/`. Un seul import : `from '../objets/index'` (ou `'../../objets/index'` depuis `chapitres/cn/`).
Test : `src/blocs/pont/tests/TestObjets.tsx` (composition `PontTestObjets`, 300 images : A 0-39 pancartes, B 40-79 valise, C 80-119 cargo, D 120-159 file de camions, E 160-199 pelleteuse, F 200-229 vanne puis bateau, G 230-254 bloc / pinceau / plan / corde, H 255-299 globe).
Tout est fonction pure des props (ni hasard, ni `useFrame`). Unités monde, angles en DEGRÉS (sauf `rotation` du globe, en radians comme dans `geo/`), `V3 = [x, y, z]`. Les props 0…1 sont bornées.
**Convention des véhicules : l'AVANT regarde +X à `lacet` 0 (90 = vers −Z). Origine au sol (ou à la flottaison), sous le milieu.**

## BlocGranit (le bloc numéroté)
`<BlocGranit position rotation taille n peint graine ecrase />` ; `GRANIT` (palette).
Origine = centre de la BASE. `taille` défaut `[2, 1, 1]` (bloc des camions) ; parement du pont : `[1, 0.5, 0.5]`. `n` : numéro blanc (1 à 4 chiffres) sur les 4 flancs et le dessus, le plus gros qui tient (texture de 24 pixels sur la hauteur) ; absent = granit nu. `peint` 0…1 : le numéro se peint de gauche à droite (12 crans). Indépendant de `BlocNumerote` de la brique « pont ».

## Pancarte
`<Pancarte position lacet style mode apparition f enfonce echelle texte />` ; `taillePancarte(style)` → [largeur, hauteur] ; `PANCARTE = { hauteurPiquet 1.0, ficelle 0.32, epaisseur 0.06 }`.
- `style="vendu"` : panneau rouge, lettres blanches « VENDU » (1,48 × 0,6), mode `'plantee'` par défaut : `position` = pied du piquet (dessus du parapet), le milieu du panneau est à 1,0 au-dessus.
- `style="aVendre"` : écriteau crème, lettres rouges « À » / « VENDRE » sur deux lignes (1,72 × 1,04), mode `'accrochee'` par défaut : `position` = le CLOU ; le panneau pend 0,32 dessous.
- `apparition` 0…1 : elle tombe, impact à 0,3 (son), puis vibre (plantée) ou se balance (accrochée) jusqu'à 1. Durée conseillée 24 à 30 images. Le texte regarde +Z à lacet 0 ; dos en bois.
- `texte` : autre texte, lignes séparées par `|` ; police limitée à : chiffres, A D E N R U V À, espace (sinon erreur).

## Valise
`<Valise position lacet rotation ouverture envol duree quantite tremble f sol echelle />` ; `ouvertureValise(t)` (t images depuis le déclic → 0…1 avec rebond, 17 images) ; `VALISE` (0,84 × 0,26 × 0,54), `REPERES_VALISE { bouche, poignee, dessus }`.
Posée à plat, origine = centre du dessous, poignée vers +Z, charnière côté −Z (le couvercle ouvert fait fond derrière les billets : la filmer de face ou de trois quarts avant). `envol` = images écoulées depuis le début de la gerbe (54 billets émis sur 34 images, ils montent à ≈ 1,6, papillonnent, se posent à `sol`, hauteur relative à `position`, défaut −1,2). `tremble` 0…1 + `f` : anticipation.
Exemple : `<Valise tremble={t < 8 ? t / 8 : 0} f={f} ouverture={ouvertureValise(t - 8)} envol={t - 10} />`.

## Cargo et Ocean
`<Cargo position lacet f houle fumee ecume charge premierNumero detail echelle graine />` ; `CARGO { longueur 34, largeur 8, francBord 2.6, tirant 1.4, hauteur 9.6 }`, `REPERES_CARGO { proue, poupe, cheminee, cargaison, passerelle }`, `pointCargo(local, position, lacet, echelle)`, `houleCargo(f, force, graine)` → `{ tangage, roulis, pilonne }`, `BLOCS_CARGO` (nombre de blocs à bord).
Origine à la flottaison, au milieu. `f` : houle, fumée en cubes, écume d'étrave et sillage (dans le repère du navire : le cargo peut rester immobile, l'écume file vers l'arrière). `charge` 0…1 : les blocs numérotés (2 × 1 × 1, numéros à partir de `premierNumero`) se posent un à un ; 1 = plein + sangles. `detail="loin"` : sans hublots, numéros seulement sur les blocs visibles.
`<Ocean position />` : carré d'eau du kit de 128 × 128 (`TAILLE_CARRE_OCEAN`), surface à y = 0, centré sur `position`. Mettre `eau: EAU_OCEAN` dans le look (`{ ...look, eau: EAU_OCEAN }`) et passer l'image globale à `frame` du Stage. Le bord du carré se voit si la caméra regarde loin : cadrer en plongée (caméra du test : `pos [40, 25, 64]`, cible `[-1, 2.5, 0]`, fov 40, cargo à lacet 28) ou accorder `fog` et `horizon` au bleu de l'eau.

## Camion et file
`<Camion position lacet f avance vitesse n bloc couleur cahots poussiere couleurPoussiere graine echelle />` ; `CAMION { longueur 8, largeur 2.4, hauteur 2.6, plateau 1.25, rayonRoue 0.52 }`, `REPERES_CAMION { bloc, numero, cabine, pot, roueArriere }`, `COULEURS_CAMION` (sarcelle, moutarde, rouge brique, bleu), `cahotsCamion(f, force, graine)` → `{ y, tangage, roulis, choc }`, `pointCamion(...)`.
Le composant ne se déplace pas seul : donner `position`. `avance` (distance parcourue) fait tourner les roues (défaut `f × vitesse`) ; `vitesse` (unités par image, défaut 0,2) règle la poussière et la fumée ; `vitesse={0}` = à l'arrêt (moteur qui tremble, sans poussière). `n` = numéro du bloc ; `bloc={false}` = plateau vide.
File : `fileCamions(f, { depart, lacet, nombre = 3, ecart = 11, vitesse = 0.2, debut, premierNumero, echelle })` → props de chaque camion (le premier = tête ; couleurs et graines différentes) : `fileCamions(f, o).map((p, i) => <Camion key={i} {...p} />)`. Caméra du test : `pos [40, 8, 24]`, cible sur le 2e camion, fov 31 (trois quarts avant).

## Pelleteuse
`<Pelleteuse position lacet cycle dureeCycle f avance coteDeverse angleDeverse solDeverse sable couleursSable graine echelle />` ; `PELLETEUSE`, `REPERES_PELLETEUSE { creuse ≈ [3.9, −0.9, −0.3], deverse, cabine, pot }`, `INSTANTS_PELLE { plonge 0.2, racle 0.27, leve 0.34, pivote 0.48, deverse 0.76, retour 0.86 }`, `poseCycle(u)`, `pointeGodet(u, cote, angle)` (repère de la machine), `pointPelleteuse(...)`.
Origine au sol sous l'axe de la tourelle, le bras travaille vers +X. `cycle` : `(f − debut) / dureeCycle`, la partie entière compte les coups (tirages de sable différents) ; redonner la même `dureeCycle` (défaut 60 images ; 40 = vif) pour que le sable tombe à la bonne vitesse. Le godet mord à x ≈ 3,9 et descend à y ≈ −0,9 : placer le bord de la tranchée vers x = 3,5. Elle déverse à 78° sur sa droite (−Z ; `coteDeverse={-1}` pour +Z), les blocs retombent à `solDeverse` puis disparaissent (pas de tas : le décor s'en charge).

## Bateau
`<Bateau position lacet f allure pilote echelle graine />` ; `BATEAU { 3, 1.2, 1.25 }`, `REPERES_BATEAU`, `pointBateau`. Origine à la flottaison. `allure` 0…1 : nez levé, il tape sur l'eau, sillage en V et gerbe d'étrave (repère du bateau : déplacer `position` soi-même, ≈ 0,3 unité par image). Pilote à casquette en pavés (sans visage).

## PlanChantier, Pinceau, Vanne
- `<PlanChantier position rotation f pli echelle />` : feuille bleue 0,6 × 0,4 (`PLAN`), dessin blanc du pont à cinq arches côté +Z, dos clair ; pli central qui respire avec `f`. « À l'envers » = roulis 180 (`rotation={[0, 0, 180]}`). `REPERES_PLAN { mainGauche [-0.3, 0, 0], mainDroite [0.3, 0, 0] }`. En plan moyen, `echelle` 1,5 à 2,2.
- `<Pinceau position rotation peinture echelle />` : axe +Y (poils en haut), 0,46 de long ; `REPERES_PINCEAU { prise [0, 0, 0], pointe [0, 0.31, 0] }` ; `peinture` 0…1 = blanc sur les poils. Pour peindre : `BlocGranit peint={u}` et la pointe du pinceau sur le bord droit du numéro.
- `<Vanne position lacet ouverture largeur f jets echelle />` : `position` = milieu, au niveau du FOND du canal ; elle s'étend le long de X (canal le long de Z), l'eau des jets part vers +Z. `largeur` (défaut 10) fixe le nombre de vantaux (un tous les 3,4 ; 30 → 9). `ouverture` 0…1 : les vantaux (3,4 de haut) se lèvent de 2,9 en décalé, avec un à-coup, volants rouges qui tournent, jets d'eau en cubes par-dessous (`jets={0}` pour les couper). `VANNE`, `REPERES_VANNE { dessusVantail 3.4, portique 7.2, volant 7.75 }` (hauteurs au-dessus du fond).

## TrajetGlobe
`<TrajetGlobe f progres position echelle rotation nuages cargo epingles tirets couleur atmosphere soleilDir />`
`camTrajetGlobe({ position, echelle, recul })` → caméra conseillée (à 600 du centre, fov 18,5 ; en 1080 × 1920 : Londres en haut à droite vers x 950, y 470 ; Panama vers x 440, y 1120 ; Californie à gauche vers x 100, y 730) ; `LOOK_TRAJET` ; `ROTATION_TRAJET` (longitude −72 face à +Z) ; `LIEUX_TRAJET` ; `SEUILS_TRAJET { londres 0, panama ≈ 0.6, californie 1 }` ; `pointTrajetGlobe('londres' | 'panama' | 'californie' | fraction, { rotation, position, echelle, altitude })` → point du MONDE pour une étiquette : `project(cam, pointTrajetGlobe('panama'), W, H)`.
Le globe est celui de `src/blocs/geo/` (non modifié, rayon 60). `progres` 0…1 : 34 tirets lumineux surgissent un à un de Londres à Panama puis jusqu'en Californie ; une épingle carrée (rouge, jaune, orange) surgit à chaque lieu atteint ; un petit cargo fumant mène le tracé (caché à l'arrivée). `nuages` = 0 par défaut (ils masqueraient le tracé).
```tsx
<Stage width={W} height={H} cam={camTrajetGlobe()} look={LOOK_TRAJET} shadowSize={120}>
  <TrajetGlobe f={f} progres={(f - debut) / 36} />
</Stage>
```

## Autres exports
`CordeTendue` = la `Corde` de `pyramide/objets` (suffisante : `points`, `f`, `aCoups`), `longueurCorde`. `Panache` (panache continu de petits cubes : fumée, poussière, écume ; props `f, origine, n, vie, vitesse, disperse, etendue, pesanteur, frein, taille, couleurs, debit, sol, opacite`), `pop(u)`, `vibre(u)`. Police pixel : `objets/pixels.ts` (`ligne57`, `ligne35`, `numeroPourFace`).

## Limites connues
- Rien n'a été essayé avec les vrais décors (Londres, Arizona, Pont) ni avec les humains : bouche-trous seulement ; pancarte, valise, plan et pinceau sont à régler par `echelle` face au personnage (1,9 de haut).
- Granit : gris moyen (`#8d9299`) pour que le numéro blanc tienne en plein soleil du désert ; il peut différer du `BlocNumerote` de la brique « pont » (à comparer en S05 et S07 ; la palette est dans `GRANIT`).
- Pancarte plantée : le piquet ne s'enfonce pas par défaut (`enfonce` 0) ; « À VENDRE » est sur deux lignes.
- Cargo : environ 250 maillages et une texture par face numérotée (premier rendu un peu plus lent) ; coque en gradins, à voir de trois quarts ou de profil. `Ocean` est plat (vagues du shader), sans écume de rive.
- Camion : vitres opaques (pas de chauffeur) ; poussière et fumée dans le repère du camion (elles suivent un virage d'un bloc) ; les cahots ne suivent pas le relief.
- Pelleteuse : vérins approximatifs (ils peuvent traverser la flèche à certaines poses) ; les chenilles ne défilent que par `avance` ; sable déversé sans tas.
- Vanne : aucune eau derrière ni devant (c'est le décor Arizona, prop `eau`) ; les jets supposent un fond plat.
- Globe : le tracé frôle le nord de la Colombie avant Panama (globe en gros blocs) ; épingles sans texte (étiquettes 2D à projeter) ; une caméra proche à grand angle renvoie Londres et la Californie sur le bord du disque : garder la caméra lointaine de `camTrajetGlobe`.
- Contrôle fait sur images fixes seulement (pas de séquence vidéo rendue).

## Images de contrôle (`out/blocs/pont/objets/`)
`planche.png` (12 images clés), `final/*.png` ; itérations `it1/`, `it2/`, `it3/`. Plusieurs images en un empaquetage : `node out/blocs/pont/objets/stills.mjs <dossier> <image> [image…]`.
