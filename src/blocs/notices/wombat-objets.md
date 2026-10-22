# Brique « objets du wombat » (vidéo 4, le wombat et ses cubes)

Dossier : `src/blocs/wombat/objets/`. Un seul import : `from '../objets/index'` (ou `'../../objets/index'` depuis `chapitres/cn/`).
Test : `src/blocs/wombat/tests/TestObjets.tsx` (composition `WombatTestObjets`, 300 images : A 0-69 cubes et boulette, B 70-104 tuyau, C 105-139 tableau, D 140-189 serpentin et autobus, E 190-269 coupe, F 270-299 trophée).
Tout est fonction pure des props (ni hasard, ni `useFrame`). Unités monde, angles en DEGRÉS, `V3 = [x, y, z]`. Toutes les props 0…1 sont bornées : on peut passer `(f - debut) / duree` sans précaution.

Deux échelles : les objets du bush (`Cube`, `PileCubes`, `Boulette`, `Trophee`) sont à l'échelle du monde (cube de 0,15) ; les objets de schéma (`TuyauRond`, `TableauSchema`, `IntestinSerpentin`, `Autobus`, `CoupeIntestin`) sont des MAQUETTES à l'échelle de la `TableStudio` (2 à 3 unités), avec une prop `echelle`.

## 1. Cube, PileCubes
```ts
COTE_CUBE = 0.15 ; DUREE_POP = 13            // images conseillées pour un pop
<Cube position lacet rotation apparition cote graine brillant ecrase ombre />
popCube(u) → { taille, etire, saut }          // la courbe du pop, si on veut l'appliquer à autre chose
<PileCubes position lacet n disposition apparition chevauche cote graine ecart brillant />
placesCubes(n, disposition, cote?, graine?, ecart?) → { p: V3, lacet }[]   // repère de la pile
```
- `Cube` : origine = centre de sa BASE (point de contact). `apparition` 0…1 (défaut 1) = le pop élastique : il surgit de rien en s'étirant, saute de 0,4 côté, se tasse (−26 %), rebondit, se pose ; à 1 il est exactement au repos. `<Cube apparition={(f - imagePop) / DUREE_POP} />`. `rotation` [tangage, lacet, roulis] prime sur `lacet`. `graine` 0…6 varie la texture. `brillant` = vernis (trophée). `ecrase` = étirement vertical à volume constant.
- `PileCubes` : `disposition` `'rangee'` (le long de X, un peu de travers ; défaut) ou `'pile'` (2 : l'un sur l'autre ; 3 : deux + un ; 4 : trois + un ; au-delà pyramide en ligne). `apparition` compte en cubes : 2,5 = deux posés, le troisième à mi-pop ; absent = tous posés. `chevauche` = durée d'un pop en « cubes ». Exemple, un cube toutes les 5 images : `apparition={(f - debut) / 5} chevauche={DUREE_POP / 5}`. Une rangée de 4 fait 0,75 de large.

## 2. Boulette (S04)
```ts
RAYON_BOULETTE = 0.09
<Boulette position roule direction rayon echelle />        // position = son CENTRE
trajectoireBoulette(f, o) → { props, phase: 'pose' | 'roule' | 'tombe' | 'sol', chocs }
instantsBoulette(o) → { depart, decroche, chocs: number[], arret }
type OptionsBoulette = { sommet: V3; sol: number; debut: number; rayonDome?: 0.45; direction?: [x, z]; rayon?; dureeRoule?: 24; angleDecroche?: 58; rebond?: 0.42 }
```
Sphère en petits blocs gris-brun, avec une bande sombre : on lit qu'elle tourne. `sommet` = point de contact au sommet de la pierre bombée ; elle hésite (7 images avant `debut`), roule sur un dôme de rayon `rayonDome`, décroche, tombe sur `sol`, rebondit deux ou trois fois, roule et s'arrête. `<Boulette {...trajectoireBoulette(f, o).props} />`. Pour « disparaît dans l'herbe » : la cacher ou la laisser passer derrière une touffe après le premier choc.

## 3. TuyauRond (S05)
```ts
<TuyauRond position lacet sortie f berceaux echelle />
REPERES_TUYAU = { rayon 0.5, rayonPate 0.35, longueur 2.4, axe 0.74, bouche, dessus, longueurPate 1.25, boutPate(sortie), taille }
pointTuyau(local, position, lacet, echelle) → monde
```
Origine sur la table sous le milieu du tube ; l'axe est Z, la bouche regarde +Z. Mettre `lacet` entre 25 et 40 pour voir le flanc ET le disque de la pâte. `sortie` 0…1 : le boudin brun, droit et net, dépasse jusqu'à 1,25. `f` : léger frémissement pendant que la pâte avance.

## 4. TableauSchema (S06)
```ts
<TableauSchema position lacet rond trace f dessin chevalet echelle />
REPERES_TABLEAU = { largeur 3.4, hauteur 2.25, hauteurTotale 3.29, penche -6, centre, zoneTexte { centre, taille [3.0, 0.5] }, zoneTampon { centre, taille [2.1, 1.0] }, marque { centre, demi 0.27 }, oeil, surArdoise(x, y, z?) }
pointTableau(local, position, lacet, echelle) → monde
```
Tableau vert sur chevalet, origine au pied (milieu), face à +Z, ardoise inclinée de 6° vers l'arrière. Dessin à la craie : wombat de profil regardant à droite, sol en pointillé, petite flèche de « sortie » ; à l'arrière, le repère de 16 tirets : `rond` 0 = CARRÉ pointillé, 1 = ROND (il gonfle pendant la transformation, palpite avec `f`). `trace` 0…1 dessine les tirets un par un. AUCUN texte : « SORTIE CARRÉE ? » va sur `zoneTexte` (bande libre en haut), le tampon « RATÉ » sur `zoneTampon` (il laisse le repère visible à gauche) ; projeter avec `project(cam, pointTableau(REPERES_TABLEAU.zoneTampon.centre, position, lacet, echelle), W, H)`.

## 5. IntestinSerpentin, Autobus (S07)
```ts
<IntestinSerpentin position allume deplie f miroir roulis lacet echelle embouts ombre />
SERPENTIN = { largeur 2.31, hauteur 1.45, longueur 13.44, epaisseur 0.15, rangs 6 }
ECHELLE_SERPENTIN_WOMBAT ≈ 0.26      // replié, il tient dans 0,6 × 0,38 (ventre du wombat de 1,1 × 0,7)
pointSerpentin(u, deplie?, miroir?) → V3 local ; cheminSerpentin(deplie?, n = 80, miroir?) → V3[] ; pointIntestin(local, position, lacet, echelle)
<Autobus position lacet f apparition echelle /> ; AUTOBUS = { longueur 7.6, hauteur 3.56, largeur 2.6 }
```
- Serpentin : dans le plan XY, face à +Z, origine au CENTRE de l'encombrement (replié comme déplié). Début (côté bouche) en haut à gauche, fin en bas à gauche ; `miroir` met le début en haut à droite. `allume` 0…1 : il s'allume du début à la fin (tube éteint rose terne, allumé rose vif qui rayonne, perle claire en tête). `deplie` 0…1 : les virages s'ouvrent en cascade, à longueur constante, jusqu'à une ligne droite le long de X (13,44). Pour la ligne « 10 MÈTRES » : `cheminSerpentin(deplie)` puis `pointIntestin` et `project`.
- Autobus : jaune et crème, court et dodu, l'avant vers +X (profil vu de +Z), origine au sol sous son milieu. `apparition` 0…1 = il surgit avec un rebond ; `f` = il ronronne. Déplié, le tube dépasse l'autobus de 5,8 : les aligner à gauche (`position x = -(SERPENTIN.longueur - AUTOBUS.longueur) / 2`).

## 6. CoupeIntestin (S08, S09)
```ts
<CoupeIntestin position lacet enfonce contraction forme pate sortie cible suivante couleurs f berceau echelle />
SECTEURS_COUPE = [0 droite DUR, 1 haut SOUPLE, 2 gauche DUR, 3 bas SOUPLE]   // { type, angle, demi, nom }
COUPE = { centreY 1.24, centre, rayonPate 0.8, rayonExterieur 1.24, profondeur 1.0, face 0.5, taille }
ANCRES_COUPE = { dur: [{ secteur, pointe, etiquette } × 2], souple: [… × 2], coins: V3[4] }
surfaceSecteur(i, enfonce?, contraction?) → V3 local      // où le curseur appuie, suit l'enfoncement
trajectoireCubeCoupe(sortie, cible?) → { position, rotation, ecrase, phase, pose }
DEMI_COTE_COUPE ≈ 0.709 ; DUREE_SORTIE_COUPE = 30 ; SORTIE_CONTACT_COUPE = 0.72 ; rayonSection(th, forme, rayon?) ; pointCoupe(local, position, lacet, echelle)
<Curseur position roulis appui echelle /> ; roulisCurseur(angle)
```
Tronçon de tube vu de face (plan XY, regarde +Z) sur un berceau ; origine sur la table sous son milieu, centre de la coupe à y = 1,24, diamètre 2,5.
| Prop | Défaut | Rôle |
|---|---|---|
| `couleurs` | 1 | 0 = paroi rose uniforme, 1 = durs sombres et épais, souples clairs et fins (« la paroi se colore ») |
| `enfonce` | `[0,0,0,0]` | appui par secteur : le souple se creuse de 0,3, le dur de 0,02 |
| `pate` | 1 | 0 = tube vide, 1 = pâte en place (elle arrive du fond) |
| `contraction` | 0 | un à-coup : la paroi se resserre sur la pâte et en prend la forme, les mâchoires dures rosissent |
| `forme` | 0 | section de la pâte : 0 ROND, ≈ 0,4 coussin, 1 CARRÉ net (aire constante) |
| `sortie` | 0 | le cube fini glisse vers l'avant, tombe et se pose sur `cible` (défaut : devant le tube, z ≈ 1,5) ; contact à 0,72 |
| `suivante` | 0 | une nouvelle pâte ronde arrive après la sortie |

Mise en scène conseillée (celle du test) : à chaque à-coup, `contraction = bump(f, p, p + 8)` et `forme` monte d'un cran pendant les 4 premières images (0,4 puis 0,72 puis 1) et RESTE quand la paroi relâche ; puis `sortie = (f - debut) / 18…30`. Les coins naissent aux bouts des deux mâchoires dures (qui se referment en « [ ] »), les zones souples s'aplatissent. Curseur : `position` = `pointCoupe(surfaceSecteur(i, e))` reculé le long de l'angle du secteur, `roulis={roulisCurseur(SECTEURS_COUPE[i].angle)}`.

## 7. Trophee (S10)
```ts
<Trophee position lacet rotation f eclat echelle />
REPERES_TROPHEE = { hauteur 0.62, largeur 0.41, prise [0, 0.26, 0], cube, plaque, coteCube 0.19 } ; pointTrophee(…)
```
Socle de bois à plaque dorée (petit cube gravé, aucun texte), gradins, tige à nœud, coupelle à deux anses carrées, cube verni dessus. Origine au sol sous le socle. `f` : une étoile d'éclat tourne et clignote (cycle de 44 images) ; `eclat` 0 la coupe. Tenu en main : placer `prise` dans la main et pencher avec `rotation`.

## Autres exports
`BRUN`, `ROSE` (palettes). Outils internes dans `objets/outils.tsx` (`mat`, `matPure`, `Bloc`, `Tube`, `cles`, `texGrain`, `texPate`, `versMonde`).

## Limites connues
- Rien n'a été essayé avec le vrai bush, le vrai wombat ni Mondo : bouche-trous seulement. `ECHELLE_SERPENTIN_WOMBAT` est calculée sur les cotes du contrat, à vérifier dans la silhouette en coupe.
- Le brun est réglé pour le crépuscule (chocolat chaud) ; en studio sombre il sort plus foncé, surtout les faces à l'ombre : garder la lampe de la table, ou un appoint.
- Les objets ronds (tuyau, coupe, serpentin, boudin) sont de VRAIS ronds lisses à texture pixel, pas des voxels : c'est voulu, pour l'opposition rond / carré.
- Coupe : faite pour être vue de face (±20°). Le cube posé devant cache le bas du tube : donner une `cible` de côté ou reculer la caméra. Pendant la sortie, les coins du cube traversent un instant la paroi qui se rarrondit (caché par la face avant). Les géométries de la paroi et de la pâte sont refaites à chaque changement d'état (petites : quelques milliers de sommets).
- Serpentin : en cours de dépliage les rangs peuvent se croiser ; déplié en format vertical, c'est un trait fin (13,4 de long pour 0,15 d'épaisseur) : lui donner une `echelle` propre ou cadrer en diagonale (`roulis`). Proportions trichées : tube et autobus ne sont pas à la même échelle « réelle ».
- Tableau : le dessin est une texture fixe ; seul le repère pointillé est animé. Sur la `TableStudio`, passer `plan={false}` (sa planche à dessin reste visible derrière).
- Boulette : dôme supposé sphérique et sol plat ; pas de collision avec le décor.
- Autobus : aplats à grain fin, fait pour être vu de profil et de loin. Curseur : sans ombre portée.

## Images de contrôle (`out/blocs/wombat/objets/`)
`final_planche.png` (18 images clés) et `final/*.png` ; itérations `it1/`, `it2/`, `it3/` et leurs planches. Plusieurs images en un empaquetage : `node out/blocs/wombat/objets/stills.mjs <dossier> <image> [image…]`, puis `sh planche.sh <dossier> 6 3` depuis `out/blocs/wombat/objets/`.
