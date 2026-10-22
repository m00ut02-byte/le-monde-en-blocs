# Habillage 2D de la vidéo « la Grande Pyramide » — notice (après contrôle)

État : CONTRÔLÉ ET CORRIGÉ. `npx tsc --noEmit -p .` passe, le contrôle chiffré répond « TOUT EST BON ». Aucun paquet installé, rien téléchargé. Cette notice remplace la précédente.

## Fichiers
- `src/blocs/pyramide/Habillage.tsx` : calque global (hook, pastille, sous-titres, filigrane).
- `src/blocs/pyramide/habillage/ui.tsx` : les calques que les CHAPITRES posent (le seul fichier à importer dans un chapitre).
- `src/blocs/pyramide/habillage/sousTitres.tsx` : sous-titres mot par mot.
- `src/blocs/pyramide/habillage/texte.tsx` : l'écriture de tous les textes (`Lettres`).
- `src/blocs/pyramide/tests/TestHabillage.tsx` : composition `PyramideTestHabillage`.
- Outils : `out/blocs/pyramide/habillage/rendre.mjs`, `controle.mts`, `sans_css.cjs`.

Tout est une fonction pure de `f` = image GLOBALE (aucun `Math.random`, `Date`, `useFrame`, ni état). Aucun numéro d'image en dur : tout vient de `timing.ts`. Aucun maillage : tout est du HTML / SVG.

## Repères d'écran (px, écran 1080 × 1920)
- `SAFE = { haut: 120, bas: 350, droite: 140, gauche: 56 }`, `CX_UTILE = 498` (centre de la zone utile, PAS 540), `BANDE_SOUS_TITRES = { haut: 1180, bas: 1420 }`.
- Pastille « CHANTIERS » : x 56-399, y 134-195 pendant S01 ; rangée à l'échelle 0,78 à partir de `SHOTS.S02.from + 12` (x 56-325).
- Hook (S01 seulement) : x 167-825, y 292-711 (mesuré sur l'image 0). Mondo (y 760-960) et le bloc (y 850-1150) restent libres.
- Filigrane : x 714-940, y 135-195, à partir de `SHOTS.S02.from` (135). Ne rien poser dans ce coin.
- Sous-titres : centrés sur x = 498, y = 1300 ; un rang ≤ 840 px de large, y 1238-1333 ; deux rangs y 1215-1390.

## 1) Calque global : `Habillage`
```ts
import { Habillage } from '../Habillage'; // src/blocs/pyramide/Habillage.tsx
type HabillageProps = {
  f: number;                       // image GLOBALE (0 … DURATION − 1)
  impact?: number;                 // image du « toc » de S01 : le hook et la pastille sursautent (défaut IMPACT_HOOK_DEFAUT = motDe('L01','posé') + 5 = 75)
  filigrane?: boolean;             // défaut true : l'assemblage n'a RIEN d'autre à poser
  eclipses?: [number, number][];   // intervalles (images globales) où un visage traverse le coin du filigrane : il s'efface
  sousTitres?: boolean;            // défaut true
  sousTitreAccroche?: boolean;     // NOUVEAU, défaut true : le paquet « LA GRANDE PYRAMIDE / C'EST » (images 3 à 47)
};
```
Ce qu'il dessine :
- **Hook** (S01) : petit « ENVIRON » sur plaque sombre + « 1 BLOC » (capitales de 112 px) / « TOUTES LES » / « 2 MINUTES » (jaune). Complet et posé à l'image 0, pas de « ≈ ». Karaoké sur L01 : ENVIRON@42, 1@54, BLOC@59, TOUTES@89, LES@97, 2@107, MINUTES@111 (`HOOK_ALLUMAGES`). Sursaut à `impact`. Sortie en cascade de 127 à 133 : rien du hook à la coupe S01 → S02 (135).
- **Pastille « CHANTIERS »** : orange `#F0762B`, icône de trois gradins en pixels.
- **Sous-titres** : 37 paquets (`PAQUETS`). L02 → L11 en entier (36 paquets de 2 à 4 mots, table éditoriale `DECOUPE`, vérifiée contre `voix.json`) ; NOUVEAU : pour L01, un seul paquet d'accroche « LA GRANDE PYRAMIDE / C'EST » (images 3 à 47, marqué `accroche: true`), qui se referme quand le hook prend le relais sur « environ ». Il n'est pas à l'image 0. Capitales de 56 px, mot dit en jaune qui saute (NOUVEAU : nombres compris), contour sombre + halo. Jamais à cheval sur une coupe, rien à partir de `FIN_MARQUE.from`. « 2,3 » est un seul mot ; « 20 » + « 000 » = « 20 000 » (un seul nombre, espace fine).
- **Filigrane** de la chaîne, de `FILIGRANE_DEBUT` (135) à `HABILLAGE_FIN` (= `FIN_MARQUE.from` = 1233).
- À partir de `FIN_MARQUE.from` : `null` (vérifié sur les images 1232 et 1233).

Constantes exportées par `Habillage.tsx` : `IMPACT_HOOK_DEFAUT`, `HOOK_HAUT` (300), `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PAQUETS` (`{ ligne, plan, rangs, a, b, fondu, px, accroche? }`), `SOUS_Y` (1300), `AVANCE_MOT` (2), `AVANCE_PAQUET` (3). NOUVEAU : `Habillage.tsx` réexporte aussi `CompteurBlocs`, `CadreVisee`, `EtiquetteDouble`, `BadgeTexte` (et leurs types de props) : les quatre noms imposés par le contrat s'importent indifféremment de `'../Habillage'` ou de `'../habillage/ui'`.

Assemblage et compositions `PyramideCnHabille` : `<Cn f={f} />` puis `<Habillage f={f} impact={imageDuToc} />` par-dessus. C1 donne l'image exacte de son « toc » dans `impact`.

## 2) Calques des chapitres : `src/blocs/pyramide/habillage/ui.tsx`
Import : `import { … } from '../habillage/ui';` (depuis `chapitres/`). Chaque composant est un calque plein écran (`AbsoluteFill`), à poser APRÈS le `<Stage>`. Positions en px écran ; un point 3D se projette avec `project(cam, p, W, H)` du kit (`src/blocs/kit/camera`).

**Textes exacts** : `TEXTES` (ne jamais les retaper) : `TEXTES.notreBloc` = « NOTRE BLOC », `TEXTES.S02` { surtitre « HYPOTHÈSE DE CALCUL », ligne « 10 H PAR JOUR · TOUS LES JOURS » }, `TEXTES.S03` { surtitre « SELON LA TRADITION », unite « ANS », de 0, a 20 }, `TEXTES.S04` { total 2 300 000, affiche « ≈ 2 300 000 » }, `TEXTES.S05.lignes` [« IL Y A PLUS DE », « 4 500 ANS »], `TEXTES.S06` { surtitre « EN MOYENNE », texte « 2 À 3 TONNES » }, `TEXTES.S07` { surtitre « LA CARRIÈRE », texte « JUSTE À CÔTÉ » }, `TEXTES.S08` { surtitre « EN LABORATOIRE », ligne « EFFORT ÷ 2 », complement « ENVIRON », seconde « SUR LE CHANTIER : PAS PROUVÉ » }, `TEXTES.S09` { surtitre « ESTIMATION », lignes [« QUELQUES MILLIERS », « À 20 000 HOMMES »] }. Tous les composants ont ces textes par défaut.

### BadgeTexte (S02)
`{ f; debut; fin?; x? = 498; y? = 335; surtitre?; ligne?; px? = 7; largeurMax? = 760; accent? }`
- `debut` : le badge arrive ; il se plaque à `debut + BADGE_PLAQUE` (4) : image du son. `fin` : début de la sortie (8 images). `accent` : image où le second rang (« TOUS LES JOURS ») sursaute et passe au jaune.
- La ligne passe sur deux rangs, coupée AU « · » (MODIFIÉ : le point médian disparaît au retour à la ligne, il ne traîne plus en bout de rang). Sur un seul rang (`px` plus petit ou `largeurMax` plus grand), le « · » est écrit.
- Encombrement mesuré : x 150-844, y 204-461.

### CompteurAns (S03)
`{ f; debut; roule? = debut + 6; fin; de? = 0; a? = 20; valeur?; surtitre?; surtitreDebut? = debut; unite? = 'ANS'; sortie?; x? = 498; y? = 370; px? = 12 }`
- `valeur` : valeur CONTINUE imposée par le chapitre (l'année qui correspond à la hauteur de la pyramide) ; sans elle, loi de la vidéo 1. À `fin` il claque « 20 ANS » en jaune (éclats, flash) : image du « ding ».
- `surtitreDebut` : le bandeau « SELON LA TRADITION » n'apparaît qu'à cette image (sa place est réservée). Pour suivre le conseiller historique : `surtitreDebut = fin`.
- Encombrement mesuré : x 239-756, y 236-502.

### CompteurBlocs (S04)
`{ f; debut; paliers?: { image: number; valeur: number }[]; deroule; fin; total? = 2_300_000; sortie?; x? = 498; y? = 372; px? = 9; icone? = true }`
- À `debut` : pop, affiche « 1 ». À chaque palier (un par bond de caméra) : saut en 5 images (`SAUT_PALIER`) vers `valeur`, sursaut et éclats. Défaut `paliersBlocsDefaut(debut, deroule)` : 200 à 40 % du trajet, 30 000 à 75 %. De `deroule` à `fin` : déroulé rapide (le chiffre de tête reste lisible). À `fin` : blocage sur « ≈ 2 300 000 » en jaune, choc, halo doré, deux losanges d'onde, éclats, flash plein écran de 8 images.
- MODIFIÉ : chiffres resserrés dans un groupe, groupes de milliers nettement séparés. Jauge de 7 cases sous le nombre. Indépendant de tout modèle 3D.
- `ticsBlocs({ debut, paliers, deroule, fin })` → images des tics pour le son (le dernier = le blocage). `valeurBlocs(f, loi)` → valeur affichée.
- Encombrement final : x 126-876, y 291-459.

### CadreVisee (S04, S05, S06, S07, S09, S10, S11)
`{ f; x; y; taille? = 170; visible? = true; debut; fin?; verrouillage? = true; vide? = false; clignote?: [number, number] | [number, number][]; etiquette?; etiquetteDebut?; etiquetteFin?; etiquetteCote? = 'haut'; etiquettePx? = 5; couleur? }`
- `viser(cam, p, cote = 1, marge = 1.35)` → `{ x, y, taille, visible }` : projette le centre d'un cube et donne le côté du cadre. Usage : `<CadreVisee f={f} {...viser(cam, centreDuBloc)} debut={…} />`. Vérifié avec de vraies caméras du kit (fov 30 à 40, de 7 à 330 unités de recul) : le cadre entoure le cube à chaque image, bonds de caméra compris.
- `verrouillage` : arrive grand et tourné, se verrouille à `debut + CADRE_VERROU` (6) : image du « tic ». `verrouillage={false}` : déjà en place à `debut` (raccord après une coupe).
- `vide` : tirets qui défilent, sans coins pleins (le logement vide de S11). `clignote` : 3 images allumé, 3 éteint. `fin` : sortie en 4 images.
- `etiquette={TEXTES.notreBloc}` : onglet blanc collé au cadre, borné à la zone utile.
- Sous `CADRE_MINI` (30 px) : un point clair pulsant (le signe « celui-là » des grands reculs).

### TamponTexte (S05)
`{ f; debut; fin?; x? = 498; y? = 335; lignes? = TEXTES.S05.lignes; px? = 11 }`
- Planche de bois qui tombe ; impact à `debut + TAMPON_CHUTE` (6) : image du son. `fin` : début de la sortie (8 images). Encombrement : x 162-828, y 204-450.

### EtiquettePosee (S06, S07, S09)
`{ f; x; y; debut; fin?; lignes: string | readonly string[]; surtitre?; px? = 7; largeurMax? = 760; couleur?; poussiere? = true; borne? = true }`
- (x, y) = point d'appui : le milieu du BAS du panneau s'y pose (ex. le dessus du bloc projeté). Chute de 5 images : impact à `debut + ETIQUETTE_CHUTE`, donc `debut = motDe(…) − ETIQUETTE_CHUTE`. `poussiere={false}` si elle ne se pose sur rien.
- NOUVEAU `borne` (défaut true) : le panneau est ramené dans la zone utile (x 56-940, haut ≥ `ETIQUETTE_HAUT_MIN` = 205) s'il en sort. `borne={false}` : (x, y) tels quels.
- `boiteEtiquettePosee({ lignes, surtitre })` → `{ largeur, hauteur }` : S06 589 × 164, S07 582 × 171, S09 799 × 238 (deux rangs).

### LignePointillee (S07, sans chiffre)
`{ f; points: { x: number; y: number }[]; debut; fin; sortie?; pas? = 30; couleur? }`
- `points` : tracé en px écran (≥ 2 points projetés par le chapitre, à CHAQUE image si la caméra bouge). Se trace de `debut` à `fin` ; à `fin` : flash au bout (« ding »), puis une lueur parcourt la ligne. `sortie` : image où tout a disparu.

### EtiquetteDouble (S08)
`{ f; debut; ligneDebut; complementDebut?; secondeDebut?; fin?; x? = 56; y? = 210; surtitre?; ligne?; complement?; seconde?; px? = 7 }`
- (x, y) = coin HAUT-GAUCHE. `debut` : l'onglet « EN LABORATOIRE » claque et reste tout le plan. `ligneDebut` : « EFFORT ÷ 2 » se déroule (ding à `ligneDebut + 3`). `complementDebut` : « EFFORT ÷ 2 ENVIRON ». `secondeDebut` : la bande « SUR LE CHANTIER : PAS PROUVÉ » (verdict en orangé).
- La réserve PEUT arriver avant la ligne principale (dès « mouillant », comme le demande le conseiller historique puisque la voix est figée) : vérifié, « EFFORT ÷ 2 » s'intercale ensuite proprement entre l'onglet et elle. C'est l'ordre que montre le test ; la variante du storyboard se voit avec `{"reserveTard":true}`.
- MODIFIÉ : `ETIQUETTE_DOUBLE_POS.y` passe de 224 à 210. `boiteEtiquetteDouble()` → 848 × 233 : elle occupe x 56-904, y 210-443 (Mondo, y 460-760 en S08, reste dégagé).

### Repris de la vidéo 1 (réexportés par `ui.tsx`)
- `Interrogation` `{ f; x; y; debut; fin?; px? = 18; couleur? }` : le grand « ? » de S11 (dans le test : `px={26}`, environ 230 px de haut).
- `Etiquette`, `TamponDate`, `CompteurAnnees`, `LigneMesure`, `BadgeRecord`, `Glyphes` : disponibles mais écrits en Silkscreen (M et N lus « H ») : utiliser les versions ci-dessus.
- Style commun : `SAFE`, `CX_UTILE`, `BANDE_SOUS_TITRES`, `COULEURS`, `TEINTES`, `coinsPixel`, `clamp`, `clamp01`.
- Texte libre : `Lettres` `{ texte; px; couleur?; contour?; relief?; … }` avec `traitImage(px, couleur)` (texte posé sur l'image), `traitPanneau(px, couleur)`, `traitEncre(px)` ; `largeurLettres(texte, px)`, `pxQuiTient(texte, px, largeur)`, `haloSombre(px)` (à mettre en `filter`). Une capitale fait 7 × px de haut.

### Exemple (un chapitre, plans S04 et S06)
```tsx
import { H, SHOTS, W, motDe } from '../timing';
import { project } from '../../kit/camera';
import { CADRE_VERROU, CadreVisee, CompteurBlocs, ETIQUETTE_CHUTE, EtiquettePosee, TEXTES, viser } from '../habillage/ui';

const bonds = [motDe('L04', 'Fais') + 2, motDe('L04', 'compte') - 1]; // un tic par bond de caméra
// … S04, après <Stage cam={cam}> … </Stage> :
<CadreVisee f={f} {...viser(cam, CUBE_VISE)} debut={SHOTS.S04.from + 1} />
<CompteurBlocs f={f} debut={SHOTS.S04.from + 1 + CADRE_VERROU} deroule={motDe('L04', '2,3')} fin={motDe('L04', 'millions')}
  paliers={[{ image: bonds[0], valeur: 200 }, { image: bonds[1], valeur: 30_000 }]} />
// … S06 : l'étiquette s'abat sur le DESSUS du bloc, pile sur « tonnes »
const dessus = project(cam, [BLOC[0], BLOC[1] + 0.5, BLOC[2]], W, H);
<EtiquettePosee f={f} x={dessus.x} y={dessus.y} lignes={TEXTES.S06.texte} surtitre={TEXTES.S06.surtitre}
  debut={motDe('L06', 'tonnes') - ETIQUETTE_CHUTE} fin={SHOTS.S06.to - 8} />
```
`src/blocs/pyramide/tests/TestHabillage.tsx` (composant `Demo`) montre un appel calé sur la voix pour CHAQUE plan, S02 à S11, avec une caméra du kit (`camKeys`) et des points du monde.

## 3) Lisibilité
- Tout est écrit dans le lettrage de la chaîne (SVG, aucune police à charger) : C ouvert de 3 pixels, M à vrai V, N à diagonale.
- Lettres redessinées dans `texte.tsx` : « V » (reprise précédente), et au contrôle « Q » (celui de la chaîne ne diffère du « O » que de deux pixels : « QUELQUES » se lisait « OUELOUES », « QUI » « OUI » ; il a maintenant une barre en escalier et une queue qui sort à droite) et « D » (côté droit arrondi, pour ne plus se confondre avec « O » dans les petits surtitres).
- Signes dessinés dans `texte.tsx` : « ÷ », « ≈ », « · », « , », « Ô », espace fine des milliers. « É », « È », « Ê », « À », apostrophe, « ? », « : », chiffres viennent du lettrage.
- Paires qui restent proches, levées par le contexte : « 0 » et « O » (même dessin), « 5 » et « S ».
- À signaler à qui tient `src/blocs/marque/c/lettres.tsx` (pas à moi, non modifié) : ses « V », « Q » et « D » ont ces défauts ; le filigrane et la fin de marque n'en contiennent pas.

## Test et images de contrôle
Composition `PyramideTestHabillage` (1275 images). Props : `{"cles":[…]}` (planche de 9 images à 360 × 640 = taille téléphone), `{"fond":"beige"|"ciel"|"ombre"|"blanc"|"sable"|"transparent"}`, `{"zones":true}`, `{"nu":true}`, `{"planche":0|1}` (lisibilité), NOUVEAU `{"propre":true}` (sans les marques du test ; avec le fond transparent : calque seul à superposer sur une vraie image 3D), `{"reserveTard":true}` (S08, variante du storyboard).

Dans `out/blocs/pyramide/habillage/` (jeu `final_*` re-rendu après les corrections) :
- `final_hook.png`, `final_image0.png` (image 0 pleine taille) ;
- `final_S02_S03.png`, `final_S04.png`, `final_S05.png`, `final_S06_S07.png`, `final_S08.png`, `final_S08_storyboard.png`, `final_S09_S10.png`, `final_S11_fin.png` ;
- `final_sur_vraie_3d.png` : l'habillage superposé à neuf vraies images 3D des briques pyramide et plateau (contraste réel) ;
- `final_lisibilite0.png`, `final_lisibilite1.png` : tous les textes, l'alphabet, les chiffres, trois styles, trois fonds ;
- `final_zones.png` (zones sûres), `final_fond_blanc.png` (pire contraste), `final_coupes.png` (images 133-135, 214-216, 1231-1233) ;
- `final_seq_Badge.png`, `final_seq_Cadre.png`, `final_seq_Blocs.png`, `final_seq_Tampon.png`, `final_seq_Etq.png`, `final_seq_Ans.png`, `final_seq_Interro.png`, `final_seq_Double.png` : chaque animation image par image ;
- `test_habillage_demi.mp4` (540 × 960, 42,5 s, avec la voix) et `final_video_planche.png` (2 images par seconde) ;
- `ctrl/` : mes itérations (`c1_*` état reçu, `c2_*` à `c4_*` corrections, `reel_*` superpositions) et mes outils de mesure (`attaques.py`, `enveloppe.py`, `reperes.mts`). Les `i1_*` à `i5_*` datent d'avant le contrôle et ne reflètent plus le code.

Refaire un contrôle : `node out/blocs/pyramide/habillage/rendre.mjs <prefixe> nom='{"cles":[0,75]}'` et `npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/pyramide/habillage/controle.mts` (paquets, coupes, hook, accroche, exports imposés, encombrements).

## Contrôle
**Note : 7 / 10 à la réception, 8,5 / 10 après corrections.**

Ce qui était déjà bon (vérifié, pas cru sur parole) : hook complet et lisible à l'image 0 ; textes conformes au contrat (jamais « 7 J / 7 », pas de date unique, pas de « ≈ » dans le hook, « 20 000 » en un seul nombre, « 2,3 » en un mot) ; coupes propres (rien du hook à 135, rien à 1233) ; filigrane seul dans son coin ; chaque composant a une entrée, un impact calé par props et une sortie.

Synchro : vérifiée sur images précises (JOUR jaune à 176 pour un mot à 174, TOUS à 196 pour 194, TONNES à 592 pour 592, « 20 000 » à 953 pour 951, DÉBAT à 1194 pour 1192) et contre l'enveloppe sonore des fichiers voix : les débuts de mots de `voix.json` tombent à ± 2 images des attaques mesurées pour la plupart des mots ; cinq mots s'en écartent d'environ 3 images, sans que je puisse dire si c'est le minutage ou ma mesure. C'est dans la précision annoncée (± 0,1 s), pas mieux.

Ce que j'ai corrigé :
1. « Q » lu « O » (l'étiquette de S09 et trois sous-titres) et « D » trop proche de « O » : redessinés.
2. Sous-titres : les nombres n'étaient jamais allumés (« 2 À 3 TONNES » restait blanc 22 images, ce qui se lisait comme une panne de karaoké) : le mot dit est toujours jaune.
3. Le sujet n'était écrit nulle part pendant L01 : ajout du paquet « LA GRANDE PYRAMIDE / C'EST » (images 3 à 47), coupable par `sousTitreAccroche={false}`.
4. Badge S02 : point médian orphelin en bout de premier rang, supprimé au retour à la ligne.
5. Compteur de blocs : chiffres resserrés, milliers mieux séparés.
6. `EtiquettePosee` : bornée à la zone utile par défaut (un bloc suivi par `project` près d'un bord coupait le texte).
7. `EtiquetteDouble` : remontée de 14 px pour dégager Mondo en S08.
8. Les quatre noms imposés sont réexportés par `Habillage.tsx`.
9. Test réécrit « comme un réalisateur » (vraies caméras, `viser`, `project`) : l'API suffit à tous les plans du storyboard, rien d'autre ne manquait. Contrôle chiffré étendu.

Changements de comportement à connaître si tu utilisais déjà la brique : `PAQUETS` compte 37 entrées (la première est l'accroche de L01) ; `ETIQUETTE_DOUBLE_POS.y` = 210 ; `EtiquettePosee` borne sa position ; le badge S02 n'affiche plus le « · » sur deux rangs. Aucun export renommé ni supprimé.

Ce qui reste faible, et comment le contourner :
- **Jamais vu sur les vrais chapitres** (ils n'existent pas encore) : seulement sur neuf images fixes d'autres briques. Sur ces images tout se lit, mais le placement dépend de ton cadrage : rends `PyramideCnHabille` et regarde. Les défauts en haut (badge, tampon, compteurs, y 200-500) supposent un haut d'image dégagé ; sinon déplace avec `x`, `y`, `px`.
- **Bande des sous-titres** : sur les images de test des briques pyramide et plateau, le sujet passe souvent dans y 1180-1420. C'est au chapitre de cadrer entre y 500 et 1150.
- **« SUR LE CHANTIER : PAS PROUVÉ »** est le plus petit texte (capitales d'environ 31 px, soit 10 px sur téléphone) : lisible, à ne pas réduire. Si S08 est chargé, donne-lui du temps (`secondeDebut` tôt) plutôt que de la taille.
- **Déroulé du compteur de blocs** (1 s) : seuls le chiffre de tête et le nombre de chiffres se lisent. Voulu ; le blocage final tient 38 images dans le test.
- **Paquets brefs** : « PENDANT UNE » (12 images) et « EN COMPTANT » (15 images) ; la voix va vite, rien à faire sans toucher `timing.ts`.
- **Hook** : il ne nomme pas le sujet à l'image 0 (texte fixé par le contrat) ; c'est l'image de S01 qui doit dire « pyramide » pendant les trois premières images.
- **Texte du storyboard contradictoire pour S09** : son résumé de chapitre C4 parle encore de « ≈ 20 000 PERSONNES · TOUT LE PROJET » ; `TEXTES.S09` suit le contrat (« QUELQUES MILLIERS / À 20 000 HOMMES », surtitre « ESTIMATION »). Les variantes du conseiller historique (« ESTIMATION · JAMAIS COMPTÉS », « LA CARRIÈRE DU CŒUR »…) ne sont pas appliquées ; tous les composants acceptent d'autres textes en props.
- Si `voix.json` change, `DECOUPE` doit suivre ; sinon un découpage automatique prend le relais (le test affiche « DÉCOUPE AUTO ! », le contrôle chiffré le signale).
- Pendant le contrôle, `tsc` a montré une fois des erreurs dans `src/blocs/pyramide/tests/TestPlateau.tsx` (fichier d'un autre agent, en cours d'édition) ; elles avaient disparu une minute plus tard.

---

# Vidéo 3 « les castors parachutés » — habillage (série ANIMAUX)

État : construit et contrôlé sur images (trois itérations). `npx tsc --noEmit -p .` ne signale rien dans ces fichiers ; le contrôle chiffré répond « TOUT EST BON ». Aucun fichier des vidéos 1 et 2 n'est modifié.

## Fichiers
- `src/blocs/parachute/Habillage.tsx` : calque global (hook, pastille « ANIMAUX », sous-titres, filigrane).
- `src/blocs/parachute/habillage/index.ts` : LE fichier à importer dans un chapitre. **Écrire `'../habillage/index'`, jamais `'../habillage'`** : sous Windows ce chemin désigne `Habillage.tsx` (même nom à la casse près) et `tsc` refuse.
- `habillage/calques.tsx` (calques des chapitres), `habillage/sousTitres.tsx`, `habillage/entete.tsx` (hook + pastille), `habillage/texte.tsx` (lettrage étendu).
- `src/blocs/parachute/tests/TestHabillage.tsx` : composition `ParachuteTestHabillage` (1259 images).
- `out/blocs/parachute/habillage/controle.mts` : contrôle chiffré.

## Ce qui est devenu RÉUTILISABLE sans copie (à prendre tel quel pour la vidéo 4)
Le hook, la pastille et les sous-titres de la vidéo 2 importaient en dur le minutage et les textes de la pyramide. Ils existent maintenant en version paramétrée, sans aucun import de `timing` :

```ts
import { creerSousTitres, HookKaraoke, PastilleSerie, SERIE_ANIMAUX, sortieHook } from '../parachute/habillage/index';

// sous-titres : une fois, au niveau du module
const SOUS = creerSousTitres(
  { fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from },
  { decoupe: DECOUPE, partielles: ['L01'] },   // + sans?, y? = 1300, cx? = 498, largeur? = 840, px? = 8, pxMin? = 6, avanceMot? = 2, avancePaquet? = 3, tenue? = 12
);
// → { PAQUETS, DECOUPE_SUIVIE, SousTitres: React.FC<{ f; accroche? }>, Y, AVANCE_MOT, AVANCE_PAQUET }

<HookKaraoke f={f} lignes={HOOK} sortie={sortieHook(HOOK.length, SHOTS.S01.to, ligne('L01').to)} coupe={SHOTS.S01.to} impact={…} eteint={…} haut={300} cx={498} />
// LigneHook = { mots: { texte; allume?: image }[]; px; rot?; cle?; plaque?; retard? } ; le mot allumé est le dernier DIT (l'ordre de la voix peut différer de celui du hook)
<PastilleSerie f={f} {...SERIE_ANIMAUX} impact={…} range={SHOTS.S02.from + 12} />
// PastilleSerieProps = { f; texte; icone: string[] ('#', 'o', '.'); fond; clair; sombre; demiTeinte?; impact?; range }
```
- `partielles` : phrases dont la table `decoupe` ne cite QU'UNE PARTIE des mots (ceux que le hook n'écrit pas) ; leurs paquets sont marqués `accroche` et se coupent avec `<SousTitres accroche={false} />`.
- `DECOUPE_SUIVIE[id] === false` : la table ne correspond plus à `voix.json` (découpage automatique de secours ; le test affiche « DÉCOUPE AUTO ! »).
- Autres aides : `derniereImageHook(n, sortie)`, `largeursHook(lignes)`, `ICONE_PATTE`, `afficheMot`.
- Lettrage : `Lettres`, `unites`, `largeurLettres`, `pxQuiTient`, `aUnAccent` de `habillage/texte.tsx` = ceux de la vidéo 2 + cinq signes : « Â », « Ù », « Û », « ° » et le petit « c » (seule minuscule admise : `'McCALL'`). Ajouter un signe = une entrée dans `EXTRAS`. Les calques de la vidéo 2 (`EtiquettePosee`, `TamponTexte`…) écrivent avec l'ancien lettrage : un de ces cinq signes y devient « ? ».

## Calque global : `Habillage`
```ts
import { Habillage } from '../Habillage';
type HabillageProps = {
  f: number;                     // image GLOBALE
  impact?: number;               // choc de S01 : hook et pastille sursautent (défaut IMPACT_HOOK_DEFAUT = motDe('L01','1948') = 8, le tampon)
  filigrane?: boolean;           // défaut true
  eclipses?: [number, number][]; // un visage traverse le coin du filigrane
  sousTitres?: boolean;          // défaut true
  sousTitreAccroche?: boolean;   // défaut true : « L'IDAHO » et « DEPUIS UN AVION » pendant le hook
};
```
- **Hook** (S01) : « 1948 : » (capitales de 119 px) / « DES CASTORS » (77 px) / « EN PARACHUTE » (70 px, jaune). Complet à l'image 0. Occupe x ≈ 85-915, y ≈ 300-665. Karaoké : 1948@6, PARACHUTE@61 (la voix dit « parachuté » avant « des castors »), DES@76, CASTORS@87 ; plus rien d'allumé à 103 (« depuis un avion » : le sous-titre prend le relais). Sortie en cascade à 135, dernière image 140, coupe à 142.
- **Pastille « ANIMAUX »** : verte, patte en pixels, x 56-275, y 134-196 ; rangée à l'échelle 0,78 à partir de 154.
- **Sous-titres** : 34 paquets, y 1215-1390, centrés sur x = 498. L01 : seulement « L'IDAHO » (41-71) et « DEPUIS UN AVION » (102-142) ; L02 → L11 en entier. Table `DECOUPE` dans `Habillage.tsx`. Le paquet le plus court dure 18 images (« BILAN »).
- **Filigrane** : de `FILIGRANE_DEBUT` (142) à `HABILLAGE_FIN` (1217) ; x 714-940, y 135-195.
- À partir de `FIN_MARQUE.from` (1217) : `null`.

Constantes exportées : `IMPACT_HOOK_DEFAUT`, `HOOK_HAUT`, `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_ETEINT`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`. `Habillage.tsx` réexporte aussi `CompteurCastors`, `CompteurEssais`, `EtiquetteSurtitre`, `Fleche`, `Fleches`, `TamponAnnee`, `TamponEncre`, `TamponSurplus`, `TEXTES`.

## Calques des chapitres (`import { … } from '../habillage/index'`)
Chacun est un calque plein écran à poser APRÈS le `<Stage>` ; positions en px écran (projeter avec `project(cam, p, W, H)` du kit) ; images données par le chapitre (`motDe`, `SHOTS`).

**`TEXTES`** (ne jamais retaper) : `hook`, `serie` « ANIMAUX », `S01.annee` « 1948 », `S02.total` 76, `S03.texte` « McCALL, IDAHO », `S04.texte` « AUCUNE ROUTE », `S06.texte` « SURPLUS · 1945 », `S07.lignes` [« S'OUVRE À », « L'ATTERRISSAGE »], `S08.nom` « GERONIMO », `S08.essai` « ESSAI N° », `S10` { texte « 75 SUR 76 », surtitre « ARRIVÉS VIVANTS » }.

### EtiquetteSurtitre (S03, S04, S07, S08, S10)
`{ f; x; y; debut; fin?; lignes: string | readonly string[]; surtitre?; px? = 7; largeurMax? = 760; couleur? = jaune; entree? = 'chute' | 'pop'; pointe? = false; poussiere?; borne? = true }`
- (x, y) = point d'appui : le milieu du BAS du panneau (le bout de la pointe si `pointe`) ; il peut bouger à chaque image. Impact à `debut + ETIQUETTE_IMPACT` (5) : `debut = motDe(…) − ETIQUETTE_IMPACT`. `fin` : sortie de 8 images.
- `entree='chute'` : tombe de `ETIQUETTE_CHUTE_PX` (140 px) ; `'pop'` : jaillit du point d'appui. `pointe` : petite pointe en escalier (26 px) qui reste sur (x, y) même quand le panneau est ramené dans la zone utile ; l'étiquette se balance légèrement. « GERONIMO accrochée à lui » = `entree="pop" pointe` avec (x, y) = le dessus de sa tête projeté à chaque image.
- `borne` : panneau ramené dans x 56-940 et haut ≥ 205.
- `boiteEtiquette({ lignes, surtitre, px, largeurMax, pointe })` → `{ largeur, hauteur }`. Mesures : « McCALL, IDAHO » et « AUCUNE ROUTE » 617 × 105 (+ 26 avec la pointe) ; « S'OUVRE À / L'ATTERRISSAGE » 666 × 189 ; « GERONIMO » en px 6 avec pointe 375 × 117 ; « ARRIVÉS VIVANTS / 75 SUR 76 » en px 11 : 714 × 249.

### TamponEncre, TamponAnnee, TamponSurplus (S01, S06)
`TamponEncre { f; debut; fin?; x; y; texte; px? = 12; largeurMax? = 700; variante? = 'date' | 'pochoir'; rot? = -6 }` : (x, y) = centre ; claque à `debut + TAMPON_CLAQUE` (5). `'date'` : plaque crème, encre rouge, double filet ; `'pochoir'` : plaque kaki, lettres crème.
- `TamponAnnee { f; debut; fin?; x? = 748; y? = 800; px? = 10; texte? = '1948'; rot? }` : occupe x ≈ 560-935, y ≈ 715-885. Pour claquer sur le mot : `debut = Math.max(0, motDe('L01','1948') − TAMPON_CLAQUE)`.
- `TamponSurplus { f; debut; fin?; x? = 498; y? = 420; px? = 8; texte? = 'SURPLUS · 1945'; rot? = -4 }` : environ 740 × 130 ; à poser sur le tas projeté.

### CompteurCastors (S02)
`{ f; debut; fin; total? = 76; de? = 0; valeur?; sortie?; x? = 498; y? = 400; px? = 16; icone? = 'parachute' | 'castor' }`
- Pop à `debut`, monte jusqu'à `total`, CLAQUE à `fin` (jaune, halo, losange, éclats, flash plein écran de 8 images) : image du « ding ». Pour « ding sur seize » : `fin = motDe('L02','76') + 11` (« 76 » est un seul mot de voix.json ; « seize » commence environ 11 images plus tard).
- `valeur` : valeur continue imposée (ex. le nombre de parachutes ouverts) ; sinon `valeurCastors(f, debut, fin, total, de)`. Jauge de 19 cases. Encombrement : x ≈ 265-730, y ≈ 275-530.

### CompteurEssais (S08)
`{ f; essais: number[]; debut? = essais[0] − 3; fin?; x? = 56; y? = 222; px? = 7; libelle? = 'ESSAI N°' }`
- (x, y) = coin HAUT-GAUCHE. Le numéro claque à chaque image de `essais` (plaqué 3 images plus tard : liseré jaune, coup de tête du panneau, éclats, un bâton de comptage de plus). Dans le test : `[motDe('L08','largué'), motDe('L08','encore'), motDe('L08','encore', 1)]` = 828, 845, 872.
- `boiteCompteurEssais()` → `{ largeur, hauteur }` ; 494 × 146 : il occupe x 56-550, y 222-368 (+ bâtons de comptage jusqu'à y ≈ 410). Mondo (en haut à droite) reste dégagé.

### Fleche, Fleches (S07)
`Fleche { f; de: {x,y}; vers: {x,y}; debut; fin?; couleur? = jaune; epaisseur? = 18; marge? = 14; graine? }` : jaillit de `de`, touche à `debut + FLECHE_TOUCHE` (5), puis tape doucement vers la cible. `Fleches { f; fleches: { de; vers }[]; debut; decalage? = 4; fin?; … }` : la i-ème part à `debut + i × decalage`.

### Repris de la vidéo 2 (réexportés par `index.ts`)
`EtiquettePosee`, `TamponTexte`, `Interrogation`, `LignePointillee`, `boiteEtiquettePosee`, `ETIQUETTE_CHUTE`, `TAMPON_CHUTE`, `SAFE`, `CX_UTILE`, `BANDE_SOUS_TITRES`, `COULEURS`, `coinsPixel`, `clamp`, `clamp01`.

### Exemple (C1, plan S02 ; C4, plan S08)
```tsx
import { SHOTS, motDe, W, H } from '../timing';
import { project } from '../../kit/camera';
import { CompteurCastors, CompteurEssais, ETIQUETTE_IMPACT, EtiquetteSurtitre, TEXTES } from '../habillage/index';

<CompteurCastors f={f} debut={SHOTS.S02.from + 2} fin={motDe('L02', '76') + 11} />

const tete = project(cam, [g.x, g.y + 1.1, g.z], W, H); // le dessus de la tête de Geronimo, à chaque image
<EtiquetteSurtitre f={f} x={tete.x} y={tete.y} lignes={TEXTES.S08.nom} px={6} entree="pop" pointe debut={motDe('L08', 'Geronimo') - ETIQUETTE_IMPACT} />
<CompteurEssais f={f} essais={[motDe('L08', 'largué'), motDe('L08', 'encore'), motDe('L08', 'encore', 1)]} />
```

## Test et images de contrôle
`ParachuteTestHabillage`, props : `{"cles":[…]}` (planche de 9 images à 360 × 640), `{"fond":"ciel"|"prairie"|"bois"|"studio"|"blanc"|"transparent"}`, `{"zones":true}`, `{"nu":true}`, `{"propre":true}`, `{"planche":0|1|2}` (lisibilité). Calage du test : tampon sur « 1948 », compteur dès la coupe S02, « McCALL, IDAHO » sur « Près », « AUCUNE ROUTE » sur « aucune », pochoir à `S06.from + 5`, étiquette de S07 sur « s'ouvre » et flèches sur « seule », « GERONIMO » sur son nom, « 75 SUR 76 » sur « seul ».

Dans `out/blocs/parachute/habillage/` : `final_image0.png` (image 0 pleine taille), `final_hook.png`, `final_S02_S04.png`, `final_S06_S08.png`, `final_S08_S11.png`, `final_S07_pleine.png`, `final_S08_pleine.png`, `final_coupes.png` (140-142, 249-250, 1205-1240), `final_blanc_zones.png` (pire contraste + zones sûres), `final_lisibilite0.png` (textes des calques, alphabet, signes), `final_lisibilite1.png` et `final_lisibilite2.png` (tous les sous-titres) ; `i3_*.png` : itération précédente.
Contrôle chiffré : `npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/parachute/habillage/controle.mts`.

## Limites
- Jamais vu sur les vrais plans 3D (ils n'existent pas encore) : seulement sur des fonds de test. Les positions par défaut supposent un haut d'image dégagé ; rendre `ParachuteCnHabille` et déplacer avec `x`, `y`, `px`.
- Le tampon « 1948 » par défaut (x 560-935, y 715-885) mord sur le coin haut-droit de la zone du castor (35 % de la largeur au centre) : à C1 de le placer selon son cadrage. Il répète l'année du hook, écrite 100 px plus haut.
- S08 : le sous-titre « GERONIMO » et l'étiquette « GERONIMO » sont à l'écran en même temps (21 images).
- « 75 SUR 76 » : le storyboard ne dit pas sur quel mot ; le test le pose sur « seul » (67 images de lecture). Sur « 76 » il ne resterait que 36 images.
- Le compteur de castors monte en 20 images environ : on lit le mouvement et le « 76 » final, pas les valeurs intermédiaires.
- Pastille rangée : capitales de 22 px (7 px sur téléphone), comme dans la vidéo 2.
- « Û » est dessiné mais n'apparaît dans aucun texte de cette vidéo (vu seulement sur la planche de lisibilité).
- Aucun rendu vidéo du test (images fixes seulement, d'autres agents rendaient en même temps) : la synchro du karaoké est vérifiée par les numéros d'image, pas à l'oreille.

---

# Vidéo 4 « le wombat et ses cubes » — habillage (série ANIMAUX)

État : construit et contrôlé sur images (deux itérations). `npx tsc --noEmit -p .` ne signale rien ; le contrôle chiffré répond « TOUT EST BON ». Aucun fichier des vidéos 1 à 3 n'est modifié : le hook, la pastille, le découpage des sous-titres, les étiquettes, le tampon et les flèches sont ceux de la vidéo 3, importés.

## Fichiers
- `src/blocs/wombat/Habillage.tsx` : calque global (réglages seulement : lignes du hook, table `DECOUPE`).
- `src/blocs/wombat/habillage/index.ts` : LE fichier à importer dans un chapitre (`'../habillage/index'`, jamais `'../habillage'`).
- `habillage/calques.tsx` (calques neufs), `habillage/texte.tsx` (lettrage + « Ç » et « → »), `habillage/sousTitres.tsx` (dessin des sous-titres avec ce lettrage).
- `src/blocs/wombat/tests/TestHabillage.tsx` : composition `WombatTestHabillage` (1236 images).
- `out/blocs/wombat/habillage/controle.mts` : contrôle chiffré (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/wombat/habillage/controle.mts`).

## Calque global : `Habillage`
```ts
import { Habillage } from '../Habillage';
type HabillageProps = {
  f: number;                     // image GLOBALE
  impact?: number;               // choc de S01 : hook et pastille sursautent (défaut IMPACT_HOOK_DEFAUT = motDe('L01','cubes') = 109, le « pop »)
  filigrane?: boolean;           // défaut true
  eclipses?: [number, number][]; // un visage traverse le coin du filigrane
  sousTitres?: boolean;          // défaut true
};
```
- **Hook** (S01), trois lignes : « CET ANIMAL » (capitales de 84 px) / « FAIT DES » (77 px) / « CUBES » (140 px, jaune). Complet à l'image 0. Occupe x ≈ 100-895, y ≈ 300-705. Allumages : CET ANIMAL@9 (« wombat »), FAIT@76 (« fait »), DES + CUBES@107 (« cubes »). Sortie en cascade à 121, dernière image 126, coupe à 128.
- **Pastille « ANIMAUX »** : x 56-275, y 134-196 ; rangée à l'échelle 0,78 à partir de 140.
- **Sous-titres** : 36 paquets, y ≈ 1215-1390, centrés sur x = 498, tous à 56 px de capitale. L01 en entier (« LE WOMBAT », « EST LE SEUL / ANIMAL AU MONDE », « QUI FAIT / DES CROTTES », « EN CUBES »). La voix est rapide : la plupart des paquets sont sur deux rangs ; le plus court dure 19 images (« LE SECRET »).
- **Filigrane** : de `FILIGRANE_DEBUT` (128) à `HABILLAGE_FIN` (1194) ; x 714-940, y 135-195.
- À partir de `FIN_MARQUE.from` (1194) : `null`.

Constantes exportées : `IMPACT_HOOK_DEFAUT`, `HOOK_HAUT`, `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`. `Habillage.tsx` réexporte aussi `TEXTES` et tous les calques ci-dessous.

## Nouveautés réutilisables
### Lettrage : « Ç » et « → » (`habillage/texte.tsx`)
`Lettres`, `unites`, `largeurLettres`, `pxQuiTient`, `aUnSigneWombat` : le lettrage de la vidéo 3 + deux signes. La cédille descend de 2 pixels sous la ligne de base sans décaler la ligne. Ajouter un signe = une entrée dans `SIGNES` (`{ lignes, dessous }`).
**Piège** : les calques de la vidéo 3 (`EtiquetteSurtitre`, `TamponEncre`, le `SousTitres` de `creerSousTitres`) écrivent « ? » à la place de « Ç » et de « → ». D'où :
### Sous-titres avec cédille (`habillage/sousTitres.tsx`)
```ts
const SOUS = creerSousTitres({ fps: FPS, voix: VOIX, plans: Object.values(SHOTS), fin: FIN_MARQUE.from }, { decoupe: DECOUPE });
const SousTitres = creerRenduSousTitres(SOUS, { fin: FIN_MARQUE.from });  // + y?, cx?, largeur? ; → React.FC<{ f; accroche? }>
```
Le découpage reste celui de la vidéo 3 ; seul le dessin est refait à l'identique avec le lettrage étendu. `textePaquet(p)` → le texte affiché d'un paquet, rang par rang. Dans la table `DECOUPE`, une ponctuation isolée fait partie de son mot (`'De vrais cubes :'`, `'tuyau rond ?'`), comme dans `voix.json`.

## Calques des chapitres (`import { … } from '../habillage/index'`)
Calques plein écran à poser APRÈS le `<Stage>` ; positions en px écran (`project(cam, p, W, H)`) ; images données par le chapitre.

**`TEXTES`** (ne jamais retaper) : `hook` [« CET ANIMAL », « FAIT DES », « CUBES »], `serie`, `S02` { regle « 2 CM », total 100, mention « PAR JOUR » }, `S03` { pierre, souche }, `S04` { texte « NE ROULE PAS », lignes [« NE ROULE », « PAS »] }, `S06` { texte « SORTIE CARRÉE ? », tampon « RATÉ » }, `S07.texte` « 10 MÈTRES », `S08` { dur, souple }, `S09` { gauche « CONTRACTION », droite « COIN », texte }.

### CompteurCubes (S02)
`{ f; debut; fin; total? = 100; de? = 0; valeur?; approx? = true; mention? = 'PAR JOUR'; mentionDebut? = fin; sortie?; x? = 498; y? = 400; px? = 14 }`
- Pop à `debut`, monte jusqu'à `total`, CLAQUE à `fin` (jaune, halo, losange, éclats, flash de 8 images) : image du « ding ». Petit cube brun à gauche (il rebondit à chaque cube compté), signe « ≈ », jauge de 20 cases ; à `mentionDebut` la mention se plaque par-dessus la jauge (bandeau crème, encre, capitales de 49 px).
- `valeur` : valeur continue imposée (ex. le nombre de cubes visibles). `boiteCompteurCubes()` → 667 × 277 : il occupe x ≈ 165-832, y ≈ 262-538. `ICONE_CUBE` est exportée.
- Calage du test : `debut = motDe('L02','près') − 2` (170), `fin = motDe('L02','100') + 3` (191), `mentionDebut = motDe('L02','par')` (195).

### RegleCm (S02)
`{ f; x; y; debut; fin?; longueur? = 420; orientation? = 'horizontale' | 'verticale'; ecart? = 24; texte? = '2 CM'; cm? = 2; px? = 8; epaisseur? = 50 }`
- (x, y) = MILIEU de l'arête mesurée ; `longueur` = sa longueur à l'écran (la règle fait exactement cette longueur). Elle se déroule en `REGLE_POSEE` (7) images, graduée au millimètre (au demi-centimètre sous 12 px par millimètre), reliée à l'arête par deux taquets ; l'étiquette jaillit à `debut + 5`.
- `'horizontale'` : règle sous l'arête, étiquette dessous (le tout descend d'environ 200 px sous l'arête). `'verticale'` : règle à droite de l'arête ; étiquette à droite si elle tient avant x = 940, sinon au-dessus du bout haut de la règle. Sortie de 6 images à `fin`.

### LigneMetres (S07)
`{ f; points: {x,y}[]; debut; fin; sortie?; texte? = '10 MÈTRES'; etiquette?: {x,y}; px? = 9; couleur? = jaune; epaisseur? = 12; graduations? }`
- `points` : 2 points (ligne droite) ou plus (le serpentin projeté). La ligne se déroule de `debut` à `fin` derrière une tête qui tourne, une graduation par mètre, butées aux deux bouts. L'étiquette compte de « 0 MÈTRES » à « 10 MÈTRES » (le nombre en tête du texte) et CLAQUE à `fin` (jaune, éclats) : image du son.
- `etiquette` = milieu du BAS du panneau (défaut : centrée, 54 px au-dessus du tracé) ; panneau de 573 × 137 environ, ramené dans x 56-940. Calage du test : `debut = motDe('L07','intestin')` (686), `fin = motDe('L07','10') + 4` (708).

### EtiquetteFleche (S09)
`{ f; x; y; debut; suite?; fin?; gauche? = 'CONTRACTION'; droite? = 'COIN'; px? = 6; largeurMax? = 800; borne? = true }`
- (x, y) = milieu du BAS. Tombe à `debut` (impact à `debut + ETIQUETTE_FLECHE_IMPACT` = 5) avec le seul mot de gauche (blanc) ; à `suite` le panneau s'élargit et « → COIN » (jaune) claque, la flèche pousse ensuite doucement. Sans `suite` : tout arrive à l'impact.
- `boiteEtiquetteFleche()` → 743 × 91 (capitales de 42 px). Calage du test : `debut = motDe('L09','contraction') − 5`, `suite = motDe('L09','coins')` (925).

### SeparateurMoities (S04)
`{ f; debut; fin?; x? = 540; haut? = 0; bas? = 1920; largeur? = 14; couleur? = crème }`
- Barre verticale (âme crème de 14 px, liseré d'encre de 7 px) qui tombe du haut en `SEPARATEUR_CLAQUE` (6) images, vibre, puis un reflet la parcourt. x = 540 : le milieu de l'ÉCRAN (pas de la zone utile). Elle passe sous les sous-titres (le calque global est posé après). `fin` : elle remonte en 6 images.

### TamponRate (S06), GrandInterrogation (S05)
- `TamponRate { f; debut; fin?; x; y; texte? = 'RATÉ'; px? = 17; rot? = -9; largeurMax? }` : le tampon dateur de la vidéo 3 (plaque crème, encre rouge) ; claque à `debut + TAMPON_CLAQUE` (5) ; environ 590 × 245 à plat. Dans le test il s'abat SUR l'étiquette « SORTIE CARRÉE ? ».
- `GrandInterrogation { f; x; y; debut; fin?; px? = 34; couleur? }` : le « ? » des vidéos précédentes en grand (204 × 306 px), (x, y) = centre.

### Étiquettes simples : `EtiquetteSurtitre` de la vidéo 3 (réexportée)
| Texte | Appel du test | Boîte |
|---|---|---|
| « PIERRE », « SOUCHE » | `px={7} entree="pop" pointe`, sur « pierres » (275) et « souches » (289) | 309 × 131 et 344 × 131 |
| « NE ROULE PAS » | `lignes={TEXTES.S04.lignes} px={7} largeurMax={340} entree="pop" pointe` (deux rangs, capitales de 45 px : tient dans la demi-image droite, x 566-936), sur « roule » (396) | 370 × 190 environ ; sur un rang : 589 × 105 |
| « SORTIE CARRÉE ? » | défauts (chute), sur « sortie » (568) | 701 × 116 |
| « DUR », « SOUPLE » | `px={8} entree="pop" pointe`, sur « dures » (797) et « souples » (819) | 232 × 144 et 384 × 144 |

Aussi réexportés : `Fleche`, `Fleches`, `TamponEncre`, `Interrogation`, `LignePointillee`, `boiteEtiquette`, `ETIQUETTE_IMPACT`, `TAMPON_CLAQUE`, `FLECHE_TOUCHE`, `HookKaraoke`, `PastilleSerie`, `SERIE_ANIMAUX`, `creerSousTitres`, `sortieHook`, `traitImage`, `traitPanneau`, `traitEncre`, `haloSombre`, `SAFE`, `CX_UTILE`, `BANDE_SOUS_TITRES`, `COULEURS`, `coinsPixel`, `clamp`, `clamp01`.

### Exemple (C1, plan S02)
```tsx
import { SHOTS, motDe, W, H } from '../timing';
import { project } from '../../kit/camera';
import { CompteurCubes, RegleCm, TEXTES } from '../habillage/index';

const a = project(cam, [cx - COTE_CUBE / 2, y0, z], W, H), b = project(cam, [cx + COTE_CUBE / 2, y0, z], W, H); // l'arête basse du cube
<RegleCm f={f} x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} longueur={Math.abs(b.x - a.x)} debut={SHOTS.S02.from + 4} fin={motDe('L02', 'près') - 4} />
<CompteurCubes f={f} debut={motDe('L02', 'près') - 2} fin={motDe('L02', '100') + 3} mentionDebut={motDe('L02', 'par')} />
```

## Recette : l'habillage d'une nouvelle vidéo en cinq lignes
1. Copier `src/blocs/wombat/Habillage.tsx` et `src/blocs/wombat/habillage/index.ts` dans le dossier de la vidéo ; y changer l'import de `./timing` (rien d'autre n'a de minutage en dur) et faire pointer les réexports de `./calques`, `./texte`, `./sousTitres` vers `../../wombat/habillage/…`.
2. Dans `index.ts`, réécrire `TEXTES` (les textes exacts du storyboard) ; un calque neuf va dans un `habillage/calques.tsx` local, un signe manquant dans `SIGNES` de `wombat/habillage/texte.tsx`.
3. Dans `Habillage.tsx`, décrire `HOOK` (lignes, `px`, image d'allumage de chaque mot avec `motDe`), `IMPACT_HOOK_DEFAUT`, et choisir la série (`SERIE_ANIMAUX` ou une autre : couleurs + icône).
4. Écrire la table `DECOUPE` (mots de `voix.json` dans l'ordre, « / » = second rang, paquets d'au moins 18 images), avec `partielles: ['L01']` si le hook écrit déjà une partie de la phrase.
5. Copier `tests/TestHabillage.tsx` et `out/…/habillage/controle.mts`, lancer le contrôle chiffré (« TOUT EST BON », `DECOUPE_SUIVIE` partout à true), puis regarder la planche de lisibilité (`{"planche":0}`) et les planches d'images clés (`{"cles":[…]}`).

## Test et images de contrôle
`WombatTestHabillage`, props : `{"cles":[…]}` (planche de 9 images à 360 × 640), `{"fond":"crepuscule"|"nuit"|"studio"|"aube"|"ciel"|"blanc"|"transparent"}`, `{"zones":true}`, `{"nu":true}`, `{"propre":true}`, `{"vertical":true}` (règle à droite du cube), `{"planche":0|1|2}` (lisibilité).
Dans `out/blocs/wombat/habillage/` : `final_image0.png` (image 0, zones sûres), `final_S01_S04.png`, `final_S05_S11.png` (images clés en taille téléphone), `final_S02_compteur.png`, `final_regle_verticale.png`, `final_S07_ligne.png` (pleine taille), `final_lisibilite1.png`, `final_lisibilite2.png` (tous les sous-titres), `i1_lis0.png` (textes des calques, alphabet, signes « Ç → ≈ É È ? »), `i2_coupes.png` (126-128, 221-222, 1192-1200), `i2_blanc.png` (pire contraste + zones) ; `i1_*`, `i2_*` : itérations précédentes.

## Limites
- Jamais vu sur les vrais plans 3D (ils n'existent pas encore) : seulement sur des fonds de test. Rendre `WombatCnHabille` et déplacer avec `x`, `y`, `px`.
- Le hook est sur trois lignes (« CUBES » seul, en très gros) alors que le storyboard l'écrit en une phrase ; son bas arrive à y ≈ 705.
- S02 : « PAR JOUR » est à l'écran deux fois pendant une seconde (mention du compteur + sous-titre). Le compteur monte en 21 images : on lit le mouvement et le « ≈ 100 » final.
- S02 : la règle horizontale et son étiquette descendent d'environ 200 px sous l'arête ; si le bas du cube est sous y ≈ 980, elles touchent la bande des sous-titres : utiliser `orientation="verticale"`.
- S04 : le séparateur traverse la bande des sous-titres (le texte passe devant). « NE ROULE PAS » sur un rang (589 px) ne tient pas dans une demi-image.
- S06 : le tampon « RATÉ » recouvre presque toute l'étiquette « SORTIE CARRÉE ? » (voulu : il s'abat dessus) ; le sous-titre « RATÉ » est à l'écran en même temps.
- Les éclats des étiquettes « pop » de la vidéo 3 passent devant les lettres pendant une douzaine d'images.
- Le signe « ≈ » (dessin de la vidéo 2) reste le glyphe le moins net en taille téléphone.
- Aucun rendu vidéo du test (images fixes seulement, d'autres agents rendaient en même temps) : la synchro est vérifiée par les numéros d'image, pas à l'oreille.

---

# Vidéo 5 « le pont de Londres déménagé dans le désert » — habillage (série CHANTIERS)

État : construit et contrôlé sur images (deux itérations). Le contrôle chiffré répond « TOUT EST BON ». Aucun fichier des vidéos 1 à 4 n'est modifié : c'est la recette de la vidéo 4 appliquée (réglages), plus un compteur à grands nombres et l'étiquette « 0 GOUTTE ».

## Fichiers
- `src/blocs/pont/Habillage.tsx` : calque global (lignes du hook, table `DECOUPE`, série CHANTIERS).
- `src/blocs/pont/habillage/index.ts` : LE fichier à importer dans un chapitre (`'../habillage/index'`, jamais `'../habillage'`).
- `habillage/textes.ts` (`TEXTES`), `habillage/calques.tsx` (compteurs, étiquette « 0 GOUTTE », réglages), `habillage/texte.tsx` (lettrage de la vidéo 4 + « $ »).
- `src/blocs/pont/tests/TestHabillage.tsx` : composition `PontTestHabillage` (1298 images).
- `out/blocs/pont/habillage/controle.mts` : `npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/pont/habillage/controle.mts`.

## Calque global : `Habillage`
`{ f; impact? = IMPACT_HOOK_DEFAUT (motDe('L01','acheté') = 73); filigrane? = true; eclipses?: [number, number][]; sousTitres? = true; sousTitreAccroche? = true }`
- **Hook** (S01) : « IL A ACHETÉ » (capitales de 77 px) / « LE PONT » (133 px, jaune) / « DE LONDRES » (88 px). Complet à l'image 0, x ≈ 55-925, y ≈ 270-710. Karaoké mot pour mot sur la fin de L01 : IL + A@66, ACHETÉ@71, LE@89, PONT@100, DE@107, LONDRES@112. Sortie en cascade à 128, dernière image 133, coupe à 137.
- **Pastille « CHANTIERS »** : `SERIE_CHANTIERS` (orange `#F0762B`, gradins de la vidéo 2) passée à `PastilleSerie` ; x 56-399, y 134-196 ; rangée à 0,78 à partir de 149.
- **Sous-titres** : 31 paquets, tous à 56 px de capitale sauf un (52 px). L01 est PARTIELLE (`partielles: ['L01']`) : « EN 1968 » (3-41) et « UN AMÉRICAIN » (41-80), puis le hook porte la suite ; `sousTitreAccroche={false}` les coupe. L02 → L11 en entier. Paquet le plus court : 19 images (« ET FAIT VENIR »).
- **Filigrane** : de `FILIGRANE_DEBUT` (137) à `HABILLAGE_FIN` (1256). À partir de 1256 : `null`.
- Constantes exportées : les mêmes que la vidéo 4 (`HOOK_*`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`). `Habillage.tsx` réexporte `TEXTES` et les calques ci-dessous.

## Calques des chapitres (`import { … } from '../habillage/index'`)
**`TEXTES`** : `hook`, `serie` « CHANTIERS », `S01` { annee « 1968 », pancarte « VENDU » }, `S02.pancarte` « À VENDRE », `S03` { total 2 460 000, devise « $ », affiche }, `S04` { ligne « 283 M », metres 283 }, `S05` { total 10 000, mention « BLOCS » }, `S06` { londres, panama, californie }, `S08.texte` « 0 GOUTTE », `S10` { annee « 1971 », gauche « LONDRES », droite « ARIZONA », texte }.

| Calque | Props | Notes |
|---|---|---|
| `TamponAnnee` | `{ f; debut; fin?; x? = 748; y? = 800; px? = 10; texte? = '1968'; rot? }` | tampon dateur de la vidéo 3 ; claque à `debut + TAMPON_CLAQUE` (5) ; S10 : `texte={TEXTES.S10.annee}` |
| `CompteurDollars` | `{ f; debut; fin; total? = 2_460_000; de? = 0; valeur?; sortie?; x? = 498; y? = 400; px? = 10 }` | billet vert, milliers séparés, « $ » ; CLAQUE à `fin` (jaune, halo, losange, éclats, flash) = le ding. 841 × 168 (`boiteCompteurDollars()`) |
| `CompteurBlocs` | idem + `{ total? = 10_000; mention? = 'BLOCS'; mentionDebut? = fin; px? = 13 }` | bloc de granit ; « BLOCS » se plaque sur la jauge à `mentionDebut`. 688 × 263 (`boiteCompteurBlocs()`) |
| `LigneMetres` | celles de la vidéo 4 ; défauts `texte = '283 M'`, `graduations = 10`, `px = 11` | l'étiquette compte de « 0 M » à « 283 M » et claque à `fin` |
| `GrandInterrogation` | `{ f; x; y; debut; fin?; px? = 34 }` | inchangé (vidéo 4) |
| `EtiquetteGoutte` | `{ f; x; y; debut; fin?; texte? = '0 GOUTTE'; px? = 10; borne? = true }` | (x, y) = milieu du BAS ; goutte barrée de rouge + « 0 » blanc + « GOUTTE » jaune ; impact à `debut + 5` ; boîte : `boiteEtiquetteGoutte()` |
| `EtiquetteTrajet` | celles d'`EtiquetteFleche` ; défauts `gauche = 'LONDRES'`, `droite = 'ARIZONA'`, `px = 7` | « LONDRES » tombe à `debut`, « → ARIZONA » se déplie à `suite`. 825 × 105 |
| `EtiquetteLieu` | `{ f; x; y; debut; fin?; texte; px? = 6; … }` | `EtiquetteSurtitre` en `entree="pop" pointe` : LONDRES 339 × 117, PANAMA 321 × 117, CALIFORNIE 411 × 117 |

Aussi exportés : `valeurCompteur(f, debut, fin, total, de)` (valeur affichée, pour des tics sonores), `ICONE_BILLET`, `ICONE_GRADINS`, `SERIE_CHANTIERS`, `COMPTEUR_POS`, le lettrage (`Lettres`, `unites`, `largeurLettres`, `pxQuiTient`, `aUnSignePont`) et tout ce que réexportait la vidéo 4 (`EtiquetteSurtitre`, `TamponEncre`, `Fleche`, `ETIQUETTE_IMPACT`, `TAMPON_CLAQUE`…).

Calage du test : tampon « 1968 » sur le mot (image 5) ; dollars `debut = motDe('L03','deux') − 2`, `fin = motDe('L03','dollars') + 3` ; ligne de `motDe('L04','pont')` à `motDe('L04','300') + 4`, « ? » sur « mètres » ; blocs `debut = motDe('L05','dix') − 2`, `fin = motDe('L05','mille') + 4`, `mentionDebut = motDe('L05','blocs')` ; lieux du globe entre « le » et « puis » ; « 0 GOUTTE » sur « goutte » ; « 1971 » sur « tard », « LONDRES » sur « Londres », « → ARIZONA » sur « d'Arizona ».

## Lettrage
Tous les caractères de la vidéo existent : É È À Ç, « → », chiffres, espace fine des milliers, « ? », « : », apostrophe. Seul « $ » manquait : ajouté dans `pont/habillage/texte.tsx` (seul `CompteurDollars` l'écrit ; `EtiquetteSurtitre`, `TamponEncre` et les sous-titres ne le connaissent pas).

## Images de contrôle (`out/blocs/pont/habillage/`)
`planche.png` (18 images en taille téléphone : image 0, un sous-titre par phrase, chaque calque), `final_image0.png`, `final_coupes.png` (132-137, 228-229, 1234-1257, fond blanc + zones), `final_lisibilite0.png` (textes des calques, alphabet, signes), `final_lisibilite1.png`, `final_lisibilite2.png` (tous les sous-titres).

## Limites
- Jamais vu sur les vrais plans 3D : positions par défaut à ajuster (`x`, `y`, `px`) en rendant `PontCnHabille`.
- Le tampon « 1968 » par défaut (x ≈ 560-935, y ≈ 715-885) est sous le hook, sur le coin haut-droit du sujet : à C1 de le placer.
- « 0 » et « O » ont le même dessin : « 0 GOUTTE » tient par la goutte barrée et les deux couleurs ; « 10 000 » et « 2 460 000 » par le contexte.
- Les compteurs montent en une seconde environ : on lit le mouvement et le nombre final, pas les valeurs intermédiaires.
- S10 porte deux calques (tampon + étiquette), comme le storyboard ; S08 affiche « GOUTTE » deux fois (étiquette + sous-titre).
- Aucun rendu vidéo du test : la synchro est vérifiée par les numéros d'image, pas à l'oreille.

---

# Vidéo 6 « et si on creusait un trou à travers la Terre ? » — habillage (série ET SI… ?)

État : construit et contrôlé sur images (une itération) ; le contrôle chiffré répond « TOUT EST BON ». Aucun fichier des vidéos 1 à 5 n'est modifié : réglages de la vidéo 5, plus un compteur de vitesse piloté et une ligne de mesure à grand nombre.

## Fichiers
- `src/blocs/tunnel/Habillage.tsx` : calque global (lignes du hook, table `DECOUPE`, série ET SI… ?).
- `src/blocs/tunnel/habillage/index.ts` : LE fichier à importer dans un chapitre (`'../habillage/index'`, jamais `'../habillage'`).
- `habillage/textes.ts` (`TEXTES`), `habillage/calques.tsx`, `habillage/texte.tsx` (lettrage de la vidéo 5 + « / » et « … »).
- `src/blocs/tunnel/tests/TestHabillage.tsx` : composition `TunnelTestHabillage` (props `auto`, `cles`, `fond`, `zones`, `nu`, `propre`, `planche`).
- `out/blocs/tunnel/habillage/controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/tunnel/habillage/controle.mts`) et `stills.mjs` (toutes les images de contrôle en UN empaquetage : `node out/blocs/tunnel/habillage/stills.mjs [image…]`).

## Calque global : `Habillage`
`{ f; impact? = IMPACT_HOOK_DEFAUT (motDe('L01','trou') = 36); filigrane? = true; eclipses?: [number, number][]; sousTitres? = true }`
- **Hook** (S01) : « ET SI ON » (capitales de 77 px) / « TRAVERSAIT » (77 px) / « LA TERRE ? » (105 px, jaune, 852 px de large). Complet à l'image 0, y ≈ 290-660. Allumages : ET@8, SI@9, ON@13, TRAVERSAIT@82 (sur « à travers »), LA@97, TERRE + ?@102. Sortie en cascade à 116, dernière image 121, coupe à 127.
- **Pastille « ET SI… ? »** : `SERIE_ET_SI` (violet `#8B3FE0`, icône « ? » blanc sur bloc violet nuit `ICONE_QUESTION`) passée à `PastilleSerie` ; même gabarit que ANIMAUX et CHANTIERS (x 56 →, y 134-196) ; rangée à 0,78 à partir de 139. Le nom est écrit « ET SI... ? » avec trois points (`TEXTES.serie`) : la pastille des vidéos 3-5 ne connaît pas « … ».
- **Sous-titres** : 34 paquets, tous à 56 px de capitale, L01 à L11 EN ENTIER (L01 aussi : le hook ne reprend pas la phrase). Paquet le plus court : 20 images (« VINGT-HUIT / MILLE »).
- **Filigrane** : de `FILIGRANE_DEBUT` (127) à `HABILLAGE_FIN` (1214). À partir de 1214 : `null`.
- Constantes exportées : `HOOK_HAUT`, `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `IMPACT_HOOK_DEFAUT`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`. `Habillage.tsx` réexporte `TEXTES` et les calques ci-dessous.

## Calques des chapitres (`import { … } from '../habillage/index'`)
**`TEXTES`** : `hook`, `serie` « ET SI... ? », `serieExact` « ET SI… ? », `S02` { ligne « 12 742 KM », km 12 742 }, `S03.texte` « RECORD : 12 KM », `S04.texte` « ≈ 5 500 °C », `S06` { max 28 000, unite « KM/H », affiche }, `S07` { texte « 0 KG », surtitre « POIDS » }, `S10.chrono` « 42:00 », `S11` { paris, tokyo, duree « 42 MIN », court « 42 » }.

| Calque | Props | Notes |
|---|---|---|
| `LigneKm` | `{ f; points: {x,y}[]; debut; fin; sortie?; etiquette?: {x,y}; km? = 12742; unite? = 'KM'; graduations? = 13; px? = 10; couleur?; epaisseur? }` | le tracé de la vidéo 4 + un panneau de largeur FIXE qui compte de « 0 KM » à « 12 742 KM » et CLAQUE à `fin`. `etiquette` = milieu du BAS du panneau (défaut : centré au-dessus du tracé). 601 × 137 (`boiteLigneKm()`) |
| `EtiquetteRecord` | celles d'`EtiquetteSurtitre` sans `lignes` + `texte? = 'RECORD : 12 KM'` ; défauts `px = 7`, `entree = 'pop'`, `pointe = true` | (x, y) = le forage projeté (bout de la pointe) ; impact à `debut + ETIQUETTE_IMPACT` (5). 638 × 131 |
| `EtiquetteTemperature` | idem, `texte? = '≈ 5 500 °C'`, `px = 10` | 677 × 171 |
| `CompteurVitesse` | `{ f; valeur; max? = 28000; debut?; claque?; sortie?; x? = 498; y? = 400; px? = 12 }` | `valeur` PILOTÉE à chaque image (monte en S06, redescend en S08), milliers séparés, « KM/H », jauge de 20 cases qui suit. `debut` = pop (absent = déjà là, pour la suite en S08) ; à `valeur ≥ max` panneau jaune ; `claque` = image où le maximum est atteint (sursaut, losange, éclats, flash = le son). 819 × 195 (`boiteCompteurVitesse()`) |
| `EtiquettePoids` | celles d'`EtiquetteSurtitre` sans `lignes` + `texte? = '0 KG'`, `surtitre? = 'POIDS'` (`null` = sans) ; défauts `px = 12`, `entree = 'pop'`, blanche | (x, y) = milieu du BAS. 390 × 283 |
| `EtiquetteLieu` | `{ f; x; y; debut; fin?; texte; px? = 6; … }` (vidéo 5, inchangée) | `texte={TEXTES.S11.paris}` 237 × 117, `TEXTES.S11.tokyo` 261 × 117 ; pointe sur (x, y) |
| `Pastille42` | celles d'`EtiquetteSurtitre` sans `lignes` + `texte? = '42 MIN'` ; défauts `px = 6`, `entree = 'pop'`, `pointe = true` | à poser plusieurs fois (une par tunnel, `debut` décalés). 279 × 117 ; `texte={TEXTES.S11.court}` pour « 42 » |
| `GrandInterrogation` | `{ f; x; y; debut; fin?; px? = 34 }` | inchangé (vidéo 4) |

Aussi exportés : `milliers(n)`, `SERIE_ET_SI`, `ICONE_QUESTION`, `COMPTEUR_VITESSE_POS`, le lettrage (`Lettres`, `unites`, `largeurLettres`, `pxQuiTient`, `aUnSigneTunnel`) et tout ce que réexportait la vidéo 5 (`EtiquetteSurtitre`, `EtiquetteFleche`, `TamponEncre`, `Fleche`, `ETIQUETTE_IMPACT`, `boiteEtiquette`, `COULEURS`, `SAFE`…). Pas de `Chrono2D` (facultatif au contrat) : le chronomètre « 42:00 » est l'objet 3D de la brique « terre ».

Exemple (C3, plans S06 et S08) :
```tsx
<CompteurVitesse f={f} valeur={vitesse(f)} debut={SHOTS.S06.from + 4} claque={motDe('L06', 'mille') + 4} />   // S06
<CompteurVitesse f={f} valeur={vitesse(f)} sortie={SHOTS.S08.to - 8} />                                       // S08
```
Calage du test : ligne de `motDe('L02','creuser')` à `motDe('L02','mille') + 4` ; « RECORD » sur « 12 » ; « ≈ 5 500 °C » sur « surface » ; « 0 KG » de « pèses » à « Mais » ; « PARIS » / « TOKYO » sur « Paris-Tokyo », premier « 42 MIN » sur « 42 », les autres après « aussi ».

## Lettrage
Tous les caractères de la vidéo existent : « ≈ » (vidéo 2), « ° » (vidéo 3), « ? ! : ' - . , », É È À Ê Ô, chiffres, espace fine des milliers. Ajoutés dans `tunnel/habillage/texte.tsx` : « / » et « … » (seul `CompteurVitesse` écrit « / » ; `EtiquetteSurtitre`, `PastilleSerie` et les sous-titres ne les connaissent pas).

## Images de contrôle (`out/blocs/tunnel/habillage/`)
`planche.png` (18 images en taille téléphone : image 0, un sous-titre par phrase, chaque calque, la fin de marque), `image0.png`, `lisibilite0.png` (textes des calques, alphabet, signes), `lisibilite1.png`, `lisibilite2.png` (tous les sous-titres), `f617.png`, `f200.png`.

## Limites
- Jamais vu sur les vrais plans 3D : positions par défaut à ajuster (`x`, `y`, `px`) en rendant `TunnelCnHabille`.
- `CompteurVitesse` ne devine pas l'image du maximum : sans `claque`, il passe au jaune sans coup.
- Entre « on » (13) et « à travers » (82), « ON » reste allumé dans le hook : la voix dit autre chose, portée par les sous-titres.
- « 0 » et « O » ont le même dessin : « 0 KG » tient par le surtitre « POIDS ». Le « W » du lettrage se lit mal (aucun W dans cette vidéo).
- `LigneKm` : le compteur monte en une seconde environ, on lit le mouvement et le nombre final.
- Aucun rendu vidéo du test : la synchro est vérifiée par les numéros d'image, pas à l'oreille.

---

# Vidéo 7 « le mannequin du train fantôme » (Elmer McCurdy) — habillage (série HISTOIRES VRAIES)

État : construit et contrôlé sur images (deux itérations) et en chiffres (`controle.mts`). Aucun fichier des vidéos 1 à 6 n'est modifié : réglages des vidéos 5 et 6, plus deux dessins neufs (étiquette « MANNEQUIN », affiche « SHE FREAK »).

## Fichiers
- `src/blocs/mccurdy/Habillage.tsx` : calque global (hook, table `DECOUPE`, série HISTOIRES VRAIES).
- `src/blocs/mccurdy/habillage/index.ts` : LE fichier à importer (`'../habillage/index'`) ; il réexporte aussi tout `tunnel/habillage/index`.
- `habillage/textes.ts` (`TEXTES`), `habillage/calques.tsx`.
- `src/blocs/mccurdy/tests/TestHabillage.tsx` : `McCurdyTestHabillage` (props `auto` 0|1, `cles`, `fond` neon|sepia|pale|blanc, `planche` 0|1|2, `affiche`).
- `out/blocs/mccurdy/habillage/stills.mjs` (images en UN empaquetage) et `controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/mccurdy/habillage/controle.mts`).

## Calque global : `Habillage`
`{ f; impact? = IMPACT_HOOK_DEFAUT (motDe('L01','fantôme') = 116); filigrane? = true; eclipses?: [number, number][]; sousTitres? = true }`
- **Hook** (S01) : « LE MANNEQUIN » (px 11, 851 px) / « DU » (petite plaque sombre, px 7) / « TRAIN FANTÔME » (px 10,5, jaune, 876 px). Complet à l'image 0, y ≈ 300-600. L01 ne dit pas « mannequin » : seuls TRAIN@109 et FANTÔME@114 s'allument. Sortie 159, dernière image 164, coupe 173.
- **Pastille** : `SERIE_HISTOIRES_VRAIES` (orange `#FF7A1A`, icône crâne `ICONE_CRANE`) → `PastilleSerie` ; rangée à 0,78 à partir de 185.
- **Sous-titres** : 49 paquets, tous à px 8, L01 → L13 en entier, années et nombres en chiffres (1976, 1911, 46, 60, 1924, 1977, 1967). « … » et « : » de fin de rang effacés (« BUTIN »). Paquet le plus court : 14 images.
- **Filigrane** : de `FILIGRANE_DEBUT` (173) à `HABILLAGE_FIN` (1781 = FIN_MARQUE.from) ; ensuite `null`.
- Constantes : `HOOK_HAUT`, `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `IMPACT_HOOK_DEFAUT`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`.

## Calques des chapitres (`import { … } from '../habillage/index'`)
**`TEXTES`** : `hook`, `serie` « HISTOIRES VRAIES », `annees` { S01 « 1976 », S04 « 1911 », S12 « 1977 », S09 [« 1916 », « 1933 », « 1967 », « 1976 »] }, `S05` { total 46, affiche « 46 $ » }, `S10.etiquette` « MANNEQUIN », `S11.piece` « 1924 », `S13` { titre [« SHE », « FREAK »], annee « 1967 » }.

| Calque | Props | Notes |
|---|---|---|
| `TamponAnnee` | `{ f; debut; fin?; x? = 748; y? = 800; px? = 10; texte? = '1976'; rot?; largeurMax? }` | tampon de la vidéo 3 ; claque à `debut + TAMPON_CLAQUE` (5). `texte={TEXTES.annees.S04}` / `S12` |
| `SuiteTampons` | `{ f; debuts: number[]; annees? = 1916…1976; fin?; x? = 700; y? = 560; dx? = −46; dy? = 112; px? = 9 }` | S09 : chaque tampon claque sur son mot et s'EMPILE en escalier (les anciens pâlissent à 62 %). Pile ≈ x 400-890, y 480-990 |
| `Compteur46` | `CompteurDollars` de la vidéo 5 : `{ f; debut; fin; total? = 46; de?; valeur?; sortie?; x? = 498; y? = 400; px? = 12 }` | billet vert, « 46 $ », CLAQUE à `fin` (ding). `boiteCompteur46()` |
| `EtiquetteMannequin` | `{ f; debut; fin?; x? = 498; y? = 820; px? = 9; rot? = −9; texte? = 'MANNEQUIN' }` | papier crème bordé de kraft, encre rouge, deux bouts d'adhésif ; arrive de face et se PLAQUE à `debut + ETIQUETTE_COLLE` (5) = son ; ≈ 600 × 150 ; sortie 6 images |
| `AfficheSheFreak` | `{ largeur? = 600; lueur? = 1 (0…1); f?; style? }` | affiche INVENTÉE 2D, hauteur = 1,5 × largeur (`hauteurAffiche(l)`), coin haut-gauche au parent. Ciel violet-magenta à rayons, silhouette aux yeux verts dans un projecteur, chapiteau rayé, cadre d'ampoules (chenillard si `f`), « SHE » vert acide / « FREAK » jaune relief rouge, ruban « 1967 », petite silhouette orange IMMOBILE en bas à gauche. `lueur` = luminosité + halo orangé |

Aussi exportés : `ORANGE_HALLOWEEN`, `ICONE_CRANE`, `ETIQUETTE_COLLE`, `valeurCompteur`, et tout `tunnel/habillage/index` (`Lettres`, `EtiquetteSurtitre`, `TAMPON_CLAQUE`, `COULEURS`, `SAFE`…).

Exemple (C4, S13 : l'affiche sur l'écran du cinéma, projetée par le chapitre) :
```tsx
<div style={{ position: 'absolute', left: ecran.x - 230, top: ecran.y - hauteurAffiche(460) / 2 }}><AfficheSheFreak largeur={460} lueur={0.85 + 0.15 * Math.sin(f / 3)} f={f} /></div>
```
Calage du test : 1976 / 1911 / 1977 claquent sur leur mot (`motDe(id, 'année') − TAMPON_CLAQUE`) ; 46 $ de `motDe('L05','46') − 4` à `motDe('L05','dollars') + 2`, sortie `motDe('L05','police') − 8` ; suite S09 sur « Fêtes », « musées », « trains », « pendant » ; étiquette `motDe('L10','personne') − 5`.

## Lettrage
Tout est vérifié en taille téléphone (`lisibilite0-2.png`) : Ô (FANTÔME), Ê É È À, « $ », apostrophes (L'ABAT, QU'IL, D'HORREUR), chiffres. « McCurdy » s'écrit « MCCURDY » (le lettrage n'a pas de minuscules).

## Images de contrôle (`out/blocs/mccurdy/habillage/`)
`planche.png` (18 images en taille téléphone), `auto0.png`, `auto1.png`, `affiche.png` (affiche à 900 px), `lisibilite0-2.png`.

## Limites
- Jamais vu sur les vrais plans 3D : positions par défaut à ajuster en rendant `McCurdyCnHabille`. Le tampon 1976 par défaut (y ≈ 715-885) est sous le hook.
- Le « W » du lettrage se lit moyennement (« WHISKY » tient par le contexte). « BUTIN : » s'affiche « BUTIN ».
- La silhouette de l'affiche a la tête qui touche le bas de « FREAK » ; la petite silhouette orange fait ≈ 5 % de la hauteur de l'affiche (lisible si l'affiche fait ≥ 400 px de large).
- Aucun rendu vidéo du test : synchro vérifiée par les numéros d'image.


---

# Vidéo 8 « Chicago a soulevé ses immeubles » — habillage (série CHANTIERS)

État : construit et contrôlé sur images (deux itérations) et en chiffres (`controle.mts` : « TOUT EST BON »). Aucun fichier des vidéos 1 à 7 n'est modifié : réglages des vidéos 5 et 6, plus des dessins neufs (compteur à icône, ligne verticale à virgule, compteur de jours, flèche ↑).

## Fichiers
- `src/blocs/chicago/Habillage.tsx` : calque global (hook, table `DECOUPE`, `SERIE_CHANTIERS`).
- `src/blocs/chicago/habillage/index.ts` : LE fichier à importer (`'../habillage/index'`) ; il réexporte aussi tout `tunnel/habillage/index` et `SERIE_CHANTIERS`, `valeurCompteur` de la vidéo 5.
- `habillage/textes.ts` (`TEXTES`), `habillage/calques.tsx`.
- `src/blocs/chicago/tests/TestHabillage.tsx` : `ChicagoTestHabillage` (props `auto` 0|1, `cles`, `fond` dore|lac|boue|miasme|studio|apresmidi|penombre|blanc, `planche` 0|1|2).
- `out/blocs/chicago/habillage/stills.mjs` (`node out/blocs/chicago/habillage/stills.mjs <dossier> [image…]` : planches, lisibilité, image 0 en UN empaquetage, puis `planche.png` ; les props passent par `selectComposition`) et `controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/chicago/habillage/controle.mts`).

## Calque global : `Habillage`
`{ f; impact? = IMPACT_HOOK_DEFAUT (« Chicago » − 2 = 40); filigrane? = true; eclipses?: [number, number][]; sousTitres? = true }`
- **Hook** (S01) : « ILS ONT » (px 12, 473 px) / « SOULEVÉ » (px 14, 644 px) / « CHICAGO » (px 18, jaune, 792 px). Complet à l'image 0, y ≈ 290-720. Allumages : CHICAGO@40, SOULEVÉ@73 (« soulève »). Sortie 164, dernière image 169, coupe 173.
- **Pastille** : `SERIE_CHANTIERS` de la vidéo 5 ; rangée à 0,78 à partir de 185.
- **Sous-titres** : 39 paquets (px 8, un à px 7), L01 → L10 en entier, nombres en chiffres (1861, 600, 1,40 m, 5). Les guillemets de L03 n'existent pas dans le lettrage : ils sont retirés des mots avant le découpage (« PAS DE FOND » seul en paquet). Paquet le plus court : 18 images (« ON LES FAIT / ROULER »).
- **Filigrane** : de `FILIGRANE_DEBUT` (173) à `HABILLAGE_FIN` (1354 = FIN_MARQUE.from) ; ensuite `null`.
- Constantes : `HOOK_HAUT`, `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `IMPACT_HOOK_DEFAUT`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`.

## Calques des chapitres (`import { … } from '../habillage/index'`)
**`TEXTES`** : `hook`, `serie`, `S01.annee` « 1861 », `S04.tampon` « CHOLÉRA », `S05` { egout « ÉGOUT », ancienne « ANCIENNE RUE », nouvelle « NOUVELLE RUE » }, `S07` { total 6000, mention « VÉRINS » }, `S08` { total 600, mention « OUVRIERS » }, `S09` { metres 1.4, unite « M », ligne « 1,40 M », jours 5, jour « JOUR » }.

| Calque | Props | Notes |
|---|---|---|
| `TamponAnnee` | `{ f; debut; fin?; x? = 748; y? = 800; px? = 10; texte? = '1861'; rot?; largeurMax? }` | tampon de la vidéo 3 ; claque à `debut + TAMPON_CLAQUE` (5) |
| `TamponCholera` | `{ f; debut; fin?; x? = CX_UTILE; y? = 760; px? = 15; rot? = −12; largeurMax? = 800; texte? }` | même tampon, gros et de travers ; ≈ 700 × 240 |
| `CompteurVerins` | `{ f; debut; fin; total? = 6000; de? = 0; valeur?; mention? = 'VÉRINS'; mentionDebut? = fin; sortie?; x? = CX_UTILE; y? = 400; px? = 13 }` | vérin en pixels qui sautille, chiffres en cases, espace des milliers, jauge de 20 cases ; CLAQUE à `fin` (ding) ; la mention se plaque à `mentionDebut`. 615 × 269 (`boiteCompteur()`) |
| `CompteurOuvriers` | idem, `total? = 600`, `mention? = 'OUVRIERS'` | tête d'ouvrier à casquette. 469 × 269 (`boiteCompteur({ type: 'ouvriers' })`) |
| `LigneMetres` | `{ f; bas: {x,y}; haut: {x,y}; debut; fin; sortie?; valeur? (m, piloté); total? = 1.4; unite? = 'M'; decimales? = 2; cote? = 'gauche'; ecart? = 34; px? = 9; couleur?; epaisseur? = 12; pas? = 0.2 }` | DESSIN NEUF (≠ vidéo 5, qui aurait compté « 0,40 M » → « 1,40 M ») : `bas` = ancien niveau, `haut` = nouveau niveau (bas + 1,40 m, projetés). La ligne MONTE de bas vers haut (pointillés + butée fantôme = la cible, une graduation tous les 20 cm, flèche en tête) ; l'étiquette monte avec la tête et compte « 0,00 M » → « 1,40 M » (`virgule()`), puis CLAQUE à `fin`. Sans `valeur` : montée régulière de debut à fin |
| `CompteurJours` | `{ f; valeur: number ou (image) => number; total? = 5; debut; sortie?; x? = CX_UTILE; y? = 400; px? = 14; libelle? = 'JOUR' }` | « JOUR n » (partie entière, bornée 1…5) + frise 1 2 3 4 5 (passés jaunes, courant blanc, à venir gris). Passer une FONCTION de l'image : le chiffre tombe et claque à chaque nouveau jour ; au jour 5, panneau chaud + ding. ≈ 430 × 250 |
| `EtiquetteCoupe` | celles d'`EtiquetteSurtitre` sans `lignes` + `texte` ; défauts `px = 6`, `entree = 'pop'`, `pointe = true` | (x, y) = le repère projeté (bout de la pointe, panneau AU-DESSUS) ; impact à `debut + ETIQUETTE_IMPACT` (5) ; `couleur` = couleur du texte (jaune par défaut). « NOUVELLE RUE » fait ≈ 520 px de large |
| `FlecheHaut` | `{ f; x; y; debut; fin?; hauteur? = 300; couleur? = jaune; poussees?: number[]; periode? = 22 }` | (x, y) = milieu du BAS. Jaillit à `debut`, puis POUSSE à chaque image de `poussees` (anticipation, étirement de 20 %, traits de vitesse, retour amorti) ; sans `poussees` : une poussée toutes les `periode` images |

Aussi exportés : `ICONE_VERIN`, `ICONE_OUVRIER`, `COMPTEUR_POS`, `virgule`, `boiteCompteur`, `SERIE_CHANTIERS`, `valeurCompteur`, et tout `tunnel/habillage/index` (`Lettres`, `EtiquetteSurtitre`, `TAMPON_CLAQUE`, `ETIQUETTE_IMPACT`, `COULEURS`, `SAFE`, `clamp01`…).

Exemple (C4, S09 : l'îlot monte, la ligne et les jours suivent la levée) :
```tsx
const d = motDe('L09', 'monte'), fJ = motDe('L09', 'jours') + 4;
const jour = (img: number) => 1 + 4 * clamp01((img - d) / (fJ - d));
const b = project(cam, [26, 0.25, 0.5], W, H), h = project(cam, [26, 0.25 + 1.42, 0.5], W, H); // trottoir et nouveau niveau
<CompteurJours f={f} valeur={jour} debut={d - 4} />
<LigneMetres f={f} bas={b} haut={h} debut={d} fin={fJ} valeur={levee(f)} />
```
Calage du test : 1861 sur le mot (debut 3) ; CHOLÉRA `motDe('L04','choléra') − 5` ; ÉGOUT sur « égouts » − 5 (sortie quand NOUVELLE RUE arrive), ANCIENNE RUE sur « rues » − 5, NOUVELLE RUE sur « terre » + 4, flèche sur « remonter » (poussées à + 0 et + 20) ; vérins de `S07.from + 8` à « vérins » + 4 (mention sur « vérins ») ; ouvriers de « 600 » − 4 à « ouvriers » + 2 ; ligne et jours de « monte » à « jours » + 4.

## Lettrage
Vérifié en taille téléphone (`it1/lisibilite0-2.png`) : É È Ê Â Ô, la virgule de « 1,40 », « → », apostrophes, espace des milliers (cases séparées), « ? ». C, O, G, Q, D, E se distinguent (« CHICAGO », « CHOLÉRA ») ; « 0 » et « O » restent identiques (lus par le contexte). La mention accentuée des compteurs (« VÉRINS ») a sa bande agrandie pour l'accent.

## Images de contrôle (`out/blocs/chicago/habillage/`)
`planche.png` (18 images en taille téléphone, version finale), `final/` (planches `auto0/1`, lisibilité, image 0, `verins_zoom.png`), `it2/quatre.png` (S05, S07, S09 en demi-taille), `it1/` (itération 1).

## Limites
- Jamais vu sur les vrais plans 3D : positions par défaut à ajuster en rendant `ChicagoCnHabille`.
- S05 : trois étiquettes + la flèche + Mondo dans le même plan ; « NOUVELLE RUE » est large (≈ 520 px) : faire sortir ÉGOUT (`fin`) quand la terre le recouvre, sinon elles se chevauchent.
- S09 : deux calques (ligne + jours), comme le storyboard ; calés sur la même fin, ils claquent ensemble.
- `EtiquetteCoupe` n'a qu'une pointe vers le BAS (panneau au-dessus du repère).
- La flèche de tête de `LigneMetres` est petite (≈ 63 px) ; les chiffres de la frise des jours font 29 px de capitale.
- Aucun rendu vidéo du test : synchro vérifiée par les numéros d'image.

---

# Vidéo 9 « le poisson-globe qui dessine des cercles » — habillage (série ANIMAUX)

État : construit et contrôlé sur images (deux itérations) et en chiffres (`controle.mts` : « TOUT EST BON »). Aucun fichier des vidéos 1 à 8 n'est modifié : réglages des vidéos 4, 7, 8 et trois dessins neufs.

## Fichiers
- `src/blocs/poissonglobe/Habillage.tsx` : calque global (hook, table `DECOUPE`, `SERIE_ANIMAUX`).
- `src/blocs/poissonglobe/habillage/index.ts` : LE fichier à importer (`'../habillage/index'`) ; réexporte tout `tunnel/habillage/index` et `SERIE_ANIMAUX`.
- `habillage/textes.ts` (`TEXTES`), `habillage/calques.tsx`.
- `src/blocs/poissonglobe/tests/TestHabillage.tsx` : `PoissonGlobeTestHabillage` (props `auto` 0|1, `cles`, `fond` jour|nuit|dore|clair, `planche` 0|1|2).
- `out/blocs/poissonglobe/habillage/stills.mjs` (`node … <dossier> [image…]`) et `controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/poissonglobe/habillage/controle.mts`).

## Calque global : `Habillage`
`{ f; impact? = IMPACT_HOOK_DEFAUT (« cercle » − 2 = 78); filigrane? = true; eclipses?: [number, number][]; sousTitres? = true }`
- **Hook** (S01) : « LE MYSTÈRE » (px 11, 686 px) / « DES » (plaque, px 7) / « CERCLES » (px 16, jaune, 720 px) / « SOUS LA MER » (px 10,5, 701 px). Complet à l'image 0, y ≈ 280-740. Seul CERCLES s'allume (@78). Sortie en cascade, dernière image 156, `HOOK_COUPE` = `SHOTS.S02.from` (158).
- **Pastille** `SERIE_ANIMAUX`, rangée à 0,78 à partir de `PASTILLE_RANGE` (170). **Filigrane** de 158 à `HABILLAGE_FIN` (1895) ; ensuite `null`.
- **Sous-titres** : 54 paquets (px 8, « EXTRATERRESTRES ? » à 7,5), L01 → L16, nombres en chiffres (2, 15, 2011, 12, 30). Paquet le plus court : 17 images. « Œ » (L'ŒUVRE, ŒUFS, CHEF-D'ŒUVRE), « Ç », « Â » vérifiés.
- Constantes : `HOOK_HAUT`, `HOOK_COUPE`, `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `IMPACT_HOOK_DEFAUT`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`.

## Calques des chapitres (`import { … } from '../habillage/index'`)
**`TEXTES`** : `hook`, `serie`, `S02.ligne` « 2 M », `S03.annees` [1995, 2000, 2005, 2010], `S04.hypotheses`, `S05.annee` « 2011 », `S06` { regle « 12 CM », cm 12 }, `S07.etiquette` « 30 M », `S09` { jours 8, jour « JOUR » }.

| Calque | Props | Notes |
|---|---|---|
| `SuiteTampons` | celles de la vidéo 7 (`{ f; debuts; annees? = 1995…2010; fin?; x? = 700; y? = 560; dx? = −46; dy? = 112; px? = 9 }`) | un `debuts` par année (claque à + `TAMPON_CLAQUE`) ; pile x ≈ 400-890, y ≈ 480-990 |
| `TamponAnnee` | `{ f; debut; fin?; x? = 748; y? = 800; px? = 10; texte? = '2011'; rot?; largeurMax? }` | tampon des vidéos 3 et 7 ; ≈ 600 px de large : rester à x ≤ 640 pour ne pas sortir de la zone utile |
| `LigneMetres` | celles de la VIDÉO 4 (`{ f; points; debut; fin; sortie?; texte? = '2 M'; etiquette?; px? = 9; couleur?; epaisseur? = 12; graduations? = 4 }`) | tracé libre en px écran (le diamètre projeté) ; « 0 M » → « 2 M », CLAQUE à `fin` |
| `RegleCm` | celles de la vidéo 4 (`{ f; x; y; debut; fin?; longueur? = 420; orientation?; ecart?; texte? = '12 CM'; cm? = 12; px? = 8; epaisseur? }`) | (x, y) = milieu de l'arête mesurée (le poisson, museau → queue) |
| `CompteurJours` | celles de la vidéo 8 (`{ f; valeur: number ou (image) => number; total? = 8; debut; sortie?; x?; y?; px? = 14; libelle? = 'JOUR' }`) | frise 1 … 8 ; ding au jour 8 ; ≈ 600 × 250 |
| `EtiquettesHypotheses` | `{ f; points: {x,y}[]; debuts: number[]; fin?; cumul? = false; textes? = TEXTES.S04.hypotheses; px? = 8 }` | `EtiquetteSurtitre` « pop » à pointe (pointe sur le point) ; une par une (chacune sort quand la suivante entre) ; la dernière en jaune. « EXTRATERRESTRES ? » ≈ 830 px |
| `EtiquetteGeante` | `{ f; debut; fin?; x? = CX_UTILE; y? = 640; texte? = '30 M'; surtitre?; px? = 22 }` | (x, y) = milieu du BAS ; tombe, impact à + `ETIQUETTE_IMPACT` (5) puis ENFLE (étirement 18 %, rebond) et respire ; ≈ 720 × 300 |
| `CadrePhoto` | `{ f; debut; fin?; x? = CX_UTILE; y? = 690; largeur? = 790; hauteur? = 700; bord? = 30; bas? = 110; rot? = −3; voile? = 0.5; flash? = true }` | (x, y) = centre de la FENÊTRE. `debut` = déclic : flash blanc `CADRE_FLASH` (9) images, cadre qui se pose de 112 % en pivotant, image qui se développe (voile laiteux 14 images), écran assombri autour. Le chapitre fige SA 3D à `debut`. Encombrement x ≈ 73-923, y ≈ 310-1150 |

Calage du test : ligne de « 2 » − 2 à « mètres » + 6 ; tampons sur « autre », « autre » (2e), « Pendant », « 15 » (− TAMPON_CLAQUE) ; hypothèses sur « courants », « farceurs », « extraterrestres » − 2 ; flash sur « surprend », 2011 sur « l'artiste » ; règle « 12 » − 6 ; 30 M « 30 » − 5 ; jours de « Jour » à « semaine » + 6.

## Images de contrôle (`out/blocs/poissonglobe/habillage/`)
`planche.png` (18 images en taille téléphone), `it2/` (version finale : `auto0/1`, `lisibilite0-2`, `image0`, `trio.png`), `it1/`.

## Limites
- Jamais vu sur les vrais plans 3D : positions à ajuster en rendant `PoissonGlobeCnHabille`.
- Le hook descend jusqu'à y ≈ 740 (quatre lignes) ; la plaque « DES » est petite (voulu).
- `TamponAnnee` « 2011 » est grand (≈ 600 px) : dans le test il chevauche le coin du cadre photo (voulu : tamponné sur la photo) mais sort à droite si x > 640.
- `LigneMetres` (v4) : des éclats restent quelques images près du « 2 M » après le claquement.
- Aucun rendu vidéo du test : synchro vérifiée par les numéros d'image.

## Ajouts de la vidéo 9 au lettrage de la vidéo 3 (`src/blocs/parachute/habillage/texte.tsx`, AJOUT pur)
- Quatre glyphes dans `EXTRAS` : « Î » (« PLAÎT », L12), « Ï », « Ë », « Ü » (accents sur 2 lignes + 1 ligne d'air ; le « I » est élargi à 4 colonnes sous l'accent). `aUnAccent` les reconnaît (écart entre rangs des sous-titres). « Ô » existait déjà (vidéo 2).
- Ils profitent à tout ce qui écrit avec ce lettrage et ceux qui en descendent (vidéos 3 à 9 : sous-titres, étiquettes, tampons, hook). Contrôle : `out/blocs/poissonglobe/habillage/plait_zoom.png`.
- Caractères non ASCII des sous-titres de la vidéo 9 : À Â Ç È É Ê Î Œ, et « … » (seulement en fin de rang, effacé) : tous écrits.

---

# Vidéo 10 « le barrage qui aurait mis 125 ans à refroidir » — habillage (série CHANTIERS)

État : construit et contrôlé sur images (deux itérations) et en chiffres (`controle.mts` : « TOUT EST BON »). Aucun fichier des vidéos 1 à 9 n'est modifié.

## Fichiers
- `src/blocs/hoover/Habillage.tsx` : calque global (hook, `DECOUPE`, pastille `SERIE_CHANTIERS`, filigrane, **calques fixes**).
- `src/blocs/hoover/habillage/index.ts` : LE fichier à importer (`'../habillage/index'`) ; réexporte tout `tunnel/habillage/index`, `SERIE_CHANTIERS`, `valeurCompteur`, `virgule`.
- `habillage/textes.ts` (`TEXTES`), `habillage/calques.tsx`.
- `src/blocs/hoover/tests/TestHabillage.tsx` : `HooverTestHabillage` (props `auto` 0|1, `cles`, `fond` chaleur|couchant|studio|ciel, `planche` 0|1|2).
- `out/blocs/hoover/habillage/stills.mjs` (`node … <dossier> [image…]`) et `controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/hoover/habillage/controle.mts`).

## QUI POSE QUOI (à lire par les chapitres)
**Posé par le calque global `Habillage` (les chapitres NE les posent PAS)** — calques fixes à l'écran, tous dans le haut (y ≈ 300-760), bornés à leur plan :

| Plan | Calque | Minutage (`CALQUES_GLOBAUX`) | Centre (`POSITIONS_CALQUES`) |
|---|---|---|---|
| S02 | `TamponAnnee` « 1931 » (px 13) | claque sur « 1931 », sort à la coupe | (CX_UTILE, 470) |
| S09 | `CompteurColonnes` « 200 COLONNES » | de « 200 » − 10 à « colonnes » + 4 (ding), **sort à « d'1,50 » − 10** | (CX_UTILE, 420) |
| S11 | `CompteurGlace` « 1 000 T / JOUR » | de « fabrique » − 4 à « tonnes » + 2 (ding), jusqu'à la coupe | (CX_UTILE, 430) |
| S14 | `TamponAnnee` « 1935 » puis `EtiquetteAvance` « 2 ANS / D'AVANCE » | tampon sur « 1935 », sort quand l'étiquette tombe (« avance » − 5) | tampon (CX, 470) ; étiquette bas à y 700 |
| S15 | `TamponFaux` « FAUX » (px 18, −12°) | claque sur « Impossible », reste jusqu'à la coupe | (CX_UTILE, 470), occupe y ≈ 330-620 |
| S16 | `CompteurAnnees` calme « 1 → 90 ANS » | de « 90 » − 26 à « ans » + 2 (ding), sort à la fin de L16 + 4 | (CX_UTILE, 420) |

Prop `calques={false}` pour les couper (ex. un plan qui veut les poser lui-même).

**Posé par les CHAPITRES** (accroché à la 3D projetée ou piloté), après leur `<Stage>` :
- **C1, S03** : `<EtiquetteTunnels f x y debut />` — (x, y) = bouche de tunnel projetée (bout de la pointe, panneau au-dessus). Conseil : `debut = motDe('L03','tunnels') − 2`.
- **C2, S07** : `<CompteurAnnees f debut fin valeur />` — `valeur` = années pilotées par la chaleur du monolithe (ex. `1 + 124 * chaleur`), `fin` = ding (conseil `motDe('L07','ans') + 2`). Haut de l'image (défaut y 420), chauffe par défaut.
- **C3, S09** : `<LigneMetres f bas haut debut fin valeur? />` « 1,50 M » — `bas` = pied de la couche, `haut` = bas + 1,50 m projeté ; `debut ≥ motDe('L09', "d'1,50") − 2` (après la sortie du compteur de colonnes). Étiquette à gauche de la ligne par défaut.
- **C3, S12** : `<LigneKm f points debut fin />` « 900 KM » — `points` = un tuyau projeté (≥ 2 points) ; conseil de « 900 » − 4 à « kilomètres » + 8.
- **C4, S15** : `<LigneMetres … />` « 1,50 M » contre l'ouvrier dans la couche, `debut ≈ motDe('L15', "qu'1,50") − 2` ; **garder `haut.y ≥ 780`** (le FAUX occupe le haut).

## Calque global : `Habillage`
`{ f; impact? = IMPACT_HOOK_DEFAUT (« 125 » − 2 = 49); filigrane? = true; eclipses?; sousTitres? = true; calques? = true }`
- **Hook** : « CE BARRAGE » (px 11, 686 px) / « AURAIT MIS » (px 10) / « 125 ANS » (px 17, jaune, 731 px) / « À REFROIDIR » (px 10,5, s'allume sur « refroidir » @90). 125 ANS s'allume @49. Complet à l'image 0, y ≈ 290-760 ; dernière image 118, `HOOK_COUPE` = `SHOTS.S02.from` (124).
- **Pastille** `SERIE_CHANTIERS`, rangée à `PASTILLE_RANGE` (136). **Filigrane** de 124 à `HABILLAGE_FIN` (1995).
- **Sous-titres** : 56 paquets (px 8), L01 → L16, nombres en chiffres (125, 1931, 4, 200, 1,50 m, 1 000, 900, 1935, 2, 90). Plus court : 16 images. Û, Ù, Ê, apostrophes, virgule vérifiés.
- Constantes : `HOOK_HAUT`, `HOOK_COUPE`, `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `IMPACT_HOOK_DEFAUT`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`, `CALQUES_GLOBAUX`, `POSITIONS_CALQUES`.

## Calques (`import { … } from '../habillage/index'`)
**`TEXTES`** : `hook`, `serie`, `S02.annee` « 1931 », `S03.tunnels`, `S07` {de 1, total 125, unite « ANS »}, `S09` {colonnes 200, mention, metres 1.5, ligne « 1,50 M »}, `S11` {tonnes 1000, mention « T / JOUR »}, `S12` {km 900}, `S14` {annee « 1935 », avance ['2 ANS', "D'AVANCE"]}, `S15` {faux}, `S16` {de 1, total 90}.

| Calque | Props | Notes |
|---|---|---|
| `CompteurAnnees` (NEUF) | `{ f; debut; fin; total? = 125; de? = 1; valeur?; chauffe? = true; unite? = 'ANS'; sortie?; x? = CX_UTILE; y? = 420; px? = 14 }` | sablier qui se vide puis se RETOURNE au ding ; nombre calé à droite + « ANS ». `chauffe` : le panneau rougit, le nombre vire blanc → orange → rouge, tout tremble, air qui ondule au-dessus, halo, ding rouge. `chauffe={false}` : calme, ding jaune. ≈ 640 × 190 (`boiteCompteurAnnees()`) |
| `CompteurGlace` (NEUF) | `{ f; debut; fin; total? = 1000; de? = 0; valeur?; mention? = 'T / JOUR'; sortie?; x?; y? = 420; px? = 14 }` | pain de glace qui fume (vapeur qui coule), nombre bleu glacé au ding, plaque bleutée « T / JOUR ». ≈ 560 × 290 (`boiteCompteurGlace()`) |
| `TamponAnnee` | celles de la vidéo 8 (`texte?` défaut « 1931 ») | claque à debut + `TAMPON_CLAQUE` |
| `TamponFaux` | `{ f; debut; fin?; x? = CX_UTILE; y? = 470; px? = 18; rot? = −12; texte? }` | tampon encre rouge v3 |
| `EtiquetteTunnels` | `EtiquetteSurtitre` sans `lignes` + `texte?` ; défauts px 9, `pop`, `pointe` | (x, y) = bout de la pointe |
| `EtiquetteAvance` | idem, défauts px 11, `chute`, jaune | (x, y) = milieu du BAS |
| `CompteurColonnes` | celles de `CompteurBlocs` (v5) ; total 200, mention « COLONNES », `mentionDebut?` | |
| `LigneMetres` | celles de la vidéo 8 (`bas`, `haut`, `valeur?`…) ; total 1,5, `pas` 0,25 | « 0,00 M » → « 1,50 M » |
| `LigneKm` | celles de la vidéo 6 (`points`, `etiquette?`…) ; km 900, 9 graduations | |

Aussi : `ROUGE_CHALEUR`, `BLEU_GLACE`, `ICONE_SABLIER`, `ICONE_GLACE`.

## Images de contrôle (`out/blocs/hoover/habillage/`)
`planche.png` (18 images en taille téléphone), `it2/` (finale : `auto0/1`, `lisibilite0-2`, `image0`, `zoom.png` = 125 ANS chaud et 1 000 T / JOUR en grand), `it1/`.

## Limites
- Jamais vu sur les vrais plans 3D : les calques fixes sont dans le haut de l'image ; si un plan y met son sujet, il passe `calques={false}` et les pose lui-même (même API, mêmes minutages exportés).
- L'espace des milliers de « 1 000 » est fine (lu « 1000 », sans ambiguïté).
- Les bouffées de vapeur du pain de glace mordent un peu sur la plaque (voulu, discret).
- Aucun rendu vidéo du test : synchro vérifiée par les numéros d'image.


---

# Vidéo 11 « la chaloupe du William Brown » — habillage (série HISTOIRES VRAIES)

État : construit et contrôlé sur images (deux itérations) et en chiffres (`controle.mts` : « TOUT EST BON »). Aucun fichier des vidéos 1 à 10 n'est modifié. Ton sobre et grave : aucun flash, aucun éclat, aucun ding festif.

## Fichiers
- `src/blocs/chaloupe/Habillage.tsx` : calque global (hook, `DECOUPE`, pastille `SERIE_HISTOIRES_VRAIES`, filigrane, **calques fixes**).
- `src/blocs/chaloupe/habillage/index.ts` : LE fichier à importer (`'../habillage/index'`) ; réexporte tout `tunnel/habillage/index`, `SERIE_HISTOIRES_VRAIES`, `ICONE_CRANE`, `valeurCompteur`.
- `habillage/textes.ts` (`TEXTES`), `habillage/calques.tsx`.
- `src/blocs/chaloupe/tests/TestHabillage.tsx` : `ChaloupeTestHabillage` (fond de nuit sombre, calque global complet, puis fin de marque).
- `out/blocs/chaloupe/habillage/stills.mjs` (`node … <dossier> <image>…`, planche en taille téléphone) et `controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs out/blocs/chaloupe/habillage/controle.mts`).

## QUI POSE QUOI
**Tout est posé par le calque global `Habillage`** : les chapitres ne posent AUCUN calque d'information. Calques fixes, dans le haut de l'image, bornés à leur plan :

| Plan | Calque | Minutage (`CALQUES_GLOBAUX`) | Position (`POSITIONS_CALQUES`) |
|---|---|---|---|
| S02 | `TamponAnnee` « 1841 » (px 13) | claque sur « 1841 », sort à S02.to − 8 | centre (CX_UTILE, 470) |
| S03 | `CompteurPersonnes` « 41 PERSONNES » | apparaît « Quarante » − 4, 41 atteint « personnes » + 2, sort S03.to − 8 | centre (CX, 480), ≈ 560 × 400 |
| S08 | `Compteur14` « 14 PASSAGERS » | fondu sur « 14 » − 4, sort S08.to − 8 | centre (CX, 460), ≈ 560 × 330 |
| S11 | `TamponAnnee` « 1842 » | claque sur « Philadelphie » (L11 ne dit pas l'année), sort S11.to − 8 | (CX, 470) |
| S12 | `Etiquette6Mois` (tampon encre « 6 MOIS », px 15, −6°) | claque sur « mois » (avec le marteau), sort « fallu » − 8 (place à l'insert du tirage) | (CX, 450) |
| S13 | `EtiquettesVerdict` | « HÉROS ? » impact sur « sauvé », « MEURTRIER ? » sur « meurtrier » ; restent jusqu'à FIN_MARQUE.from | bas-milieu (330, 560) et (610, 780), en quinconce |

S13 : cadrer le visage de Holmes sous y ≈ 800 ou entre les deux étiquettes ; prop `calques={false}` pour les couper.

## Calque global : `Habillage`
`{ f; impact? = IMPACT_HOOK_DEFAUT (« monde » − 2); filigrane? = true; eclipses?; sousTitres? = true; calques? = true }`
- **Hook** : « TROP DE MONDE » (px 10,5, jaune, 859 px, mots allumés sur trop/de/monde) / « DANS LA » (plaque, px 7 ; la voix dit « dans cette ») / « CHALOUPE » (px 10, allumé sur « chaloupe »). Complet à l'image 0, y ≈ 300-560 ; `HOOK_COUPE` = SHOTS.S02.from.
- **Pastille** `SERIE_HISTOIRES_VRAIES`, rangée à `PASTILLE_RANGE`. **Filigrane** de S02.from à `HABILLAGE_FIN` (= FIN_MARQUE.from) ; ensuite `null`.
- **Sous-titres** : 57 paquets, L01 → L13 ; « QUARANTE ET UNE » en lettres (comme la voix), 1841, 14, 6 en chiffres ; Œ (SŒURS), À, É, apostrophes, « ? » vérifiés.
- Constantes : `HOOK_HAUT`, `HOOK_COUPE`, `HOOK_SORTIE`, `HOOK_DERNIERE_IMAGE`, `HOOK_LARGEURS`, `HOOK_ALLUMAGES`, `IMPACT_HOOK_DEFAUT`, `DECOUPE`, `PAQUETS`, `DECOUPE_SUIVIE`, `SOUS_Y`, `AVANCE_MOT`, `AVANCE_PAQUET`, `FILIGRANE_DEBUT`, `HABILLAGE_FIN`, `PASTILLE_RANGE`, `CALQUES_GLOBAUX`, `POSITIONS_CALQUES`.

## Calques (`import { … } from '../habillage/index'`)
**`TEXTES`** : `hook`, `serie`, `annees` {S02 « 1841 », S11 « 1842 »}, `S03` {total 41, mention « PERSONNES »}, `S08` {total 14, mention « PASSAGERS »}, `S12.mois` « 6 MOIS », `S13` {heros « HÉROS ? », meurtrier « MEURTRIER ? »}.

| Calque | Props | Notes |
|---|---|---|
| `CompteurPersonnes` (NEUF) | `{ f; debut; fin; valeur?; sortie?; x? = CX_UTILE; y? = 430; px? = 22; total? = 41; mention? }` | panneau bleu nuit, grande silhouette + nombre qui compte ; 41 petites silhouettes (3 rangs de 14) tombent en place une à une ; à `fin` le nombre se pose (léger tassement) et prend la couleur lanterne `CHAUD_LANTERNE` avec un halo chaud doux. Entrée/sortie en fondu |
| `Compteur14` (NEUF) | `{ f; debut; sortie?; x?; y? = 420; px? = 22; total? = 14; mention? }` | même panneau ; « 14 » bleu froid `BLEU_NUIT` posé d'emblée (on ne compte pas les victimes), fondu lent ; 14 silhouettes fantômes très pâles (places vides) s'allument une à une |
| `TamponAnnee` | celles de la vidéo 7, `texte?` défaut « 1841 » | `texte={TEXTES.annees.S11}` pour 1842 |
| `Etiquette6Mois` | `{ f; debut; fin?; x? = CX; y? = 450; px? = 15; rot? = −6; texte? }` | `TamponEncre` (v3) ; claque à debut + `TAMPON_CLAQUE` |
| `EtiquettesVerdict` | `{ f; debutHeros; debutMeurtrier; fin?; heros?; meurtrier?; px? = 11 }` | deux `EtiquetteSurtitre` en chute, sans poussière, à la même taille (« MEURTRIER ? » tient en 640 px) ; `ROSE_AUBE` / `BLEU_NUIT` ; (x, y) = milieu du BAS |

Aussi : `ICONE_SILHOUETTE`, `CHAUD_LANTERNE`, `BLEU_NUIT`, `ROSE_AUBE`.

## Images de contrôle (`out/blocs/chaloupe/habillage/`)
`planche.png` (7 images clés en taille téléphone), `zoom.png` (verdict, 14, hook en demi-taille), `it1/` (13 images), `it2/`.

## Limites
- Jamais vu sur les vrais plans 3D : calques fixes dans le haut de l'image (y ≈ 280-800 pour S13).
- La grande silhouette du panneau montre de fines lignes entre ses pixels à certaines tailles (discret).
- Aucun rendu vidéo du test : synchro vérifiée par les numéros d'image.


# Vidéo 12 « les termites et leurs 4 000 pyramides » — habillage (série ANIMAUX)

Fichiers : `src/blocs/termites/Habillage.tsx` (calque global, export `Habillage`), `src/blocs/termites/habillage/{index.ts, textes.ts, texte.tsx, sousTitres.tsx, calques.tsx}` (importer `…/habillage/index`). Test : `TermitesTestHabillage`. Contrôle : `out/blocs/termites/habillage/stills.mjs`, `controle.mts`.

- **Le calque global pose TOUT** (hook, pastille `SERIE_ANIMAUX`, sous-titres L01-L13, filigrane dès S02, calques fixes de S02, S03, S04, S08, S09, S10, S11). Les chapitres ne posent rien ; ils peuvent repositionner : `<Habillage f={f} lignesButte={(f) => ({ vertical: { bas, haut }, horizontal: { gauche, droite, etiquette }, cote })} pointGB={(f) => ({ x, y })} />` (positions px écran, peuvent suivre la caméra). `calques={false}` / `sousTitres={false}` / `filigrane={false}` pour couper.
- `CALQUES_GLOBAUX` (minutage, tout en motDe/motAt) et `POSITIONS_DEFAUT` : c200m (498, 400) ; vertical bas (540, 1060) → haut (540, 760) ; horizontal (210, 1075) → (870, 1075), étiquette (540, 1170) ; nid (300, 470), reine (660, 470) (milieu du BAS) ; km3 (498, 300) puis rangée (498, 262) ; c4000 (498, 432) ; gb (498, 540) = bout de la pointe ; ans, annee (498, 400). Tout dans le haut sauf les lignes de S03 (qui suivent la butte).
- `Compteur200M({ f, debut, fin, valeur?, sortie?, x?, y?, px? = 9, total?, mention? = 'BUTTES', mentionDebut? })` ; `Compteur4000({ f, debutKm, debut, fin, valeur?, sortie?, km3?, km3Range?, x?, y?, px? = 11 })` ; `LignesButte({ f, debutV, finV, debutH, finH, sortie?, vertical?, horizontal?, cote? = 'droite', px? = 9 })` ; `EtiquettesBarrees({ f, debutNid, barreNid?, debutReine, barreReine?, fin?, nid?, reine?, px? = 10, pointe? })` ; `EtiquetteGB({ f, debut, fin?, point?, px? = 8, couleur? })` ; `TamponAns({ f, debut, fin?, x?, y?, px? = 13, rot?, texte? })` ; `TamponAnnee` (v7, texte « 2018 », px 14).
- Lettrage : `Lettres` = celui de la vidéo 6 + « ³ ». Le hook écrit « ... » (trois points de base = le « … » du tunnel) car `HookKaraoke` ne connaît pas « … ». Limite : les deux traits rouges de NID / REINE se touchent presque aux positions par défaut (forme un « ^ » discret).

# Vidéo 13 « et si on bouchait le détroit de Gibraltar ? » — habillage (série ET SI… ?)

Fichiers : `src/blocs/gibraltar/Habillage.tsx` (calque global, export `Habillage`), `src/blocs/gibraltar/habillage/{index.ts, textes.ts, texte.tsx, calques.tsx}` (importer `…/habillage/index`). Test : `GibraltarTestHabillage` (fond de mer bleue). Contrôle : `out/blocs/gibraltar/habillage/stills.mjs`, `controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs …`), `planche.png`, `zoom.png`. Aucun fichier des vidéos 1 à 12 n'est modifié.

- **Le calque global pose TOUT** : hook (« ET SI ON » px 11 / « VIDAIT » px 20, jaune, saute sur « vider » @127 / « LA MÉDITERRANÉE ? » px 9,5 ; complet à l'image 0, y ≈ 300-640, effacé avant S02), choc par défaut sur « mur » (@99), pastille `SERIE_ET_SI`, sous-titres L01-L13 (50 paquets, px 8, rendu termites), filigrane dès S02, calques fixes. Les chapitres ne posent rien. L'assemblage peut repositionner : `<Habillage f={f} ligne14Km={(f) => ({ points, etiquette? })} ligneSel={(f) => ({ points, etiquette? })} />` (px écran, peuvent suivre la caméra ; `points` ≥ 2 ; `etiquette` = milieu du BAS du panneau, défaut centré au-dessus du tracé). `calques={false}` / `sousTitres={false}` / `filigrane={false}` pour couper.

| Plan | Calque | Minutage (`CALQUES_GLOBAUX`, images globales actuelles) | Position (`POSITIONS_DEFAUT`) |
|---|---|---|---|
| S02 | `Ligne14Km` « 0 → 14 KM » | « 14 » − 4 (206) → « kilomètres » + 8 (228, claque), sort « robinet » − 9 (245) | tracé (230, 760) → (250, 900), panneau au-dessus |
| S02 | `IconeRobinet` | arrive « robinet » − 3 (251), se ferme « relie » + 2 (275), sort S02.to − 9 | centre (330, 430), ≈ 290 × 320 |
| S03 | `FlechesEvaporation` | VAPEUR « évapore » − 3 (362), FLEUVES « fleuves » − 3 (401), sortent S03.to − 6 | VAPEUR (330, 680) → (330, 370), étiquette bas (330, 350) ; FLEUVES (760, 420) → (780, 580), (880, 420) → (860, 580), étiquette (820, 400) |
| S04 | `CompteurMetreAn` « −1 M / AN » | « baisse » − 4 (482), claque « mètre » (512), sort S04.to − 9 | centre (498, 400), ≈ 600 × 160 |
| S06 | `CompteurAns` « ≈ 1 000 ANS » | S06.from + 2 (711), claque « d'années » + 2 (743), sort S06.to − 9 | (498, 400) |
| S07 | `TamponMillions` « −6 MILLIONS / D'ANNÉES » | claque sur « millions » (1029), sort S07.to − 8 | (498, 430) |
| S08 | `LigneSel` « + DE 1 KM » | « couche » − 2 (1130) → « kilomètre » + 4 (1159, claque), sort S08.to − 7 | tracé (800, 880) → (800, 1110) = haut → bas de la couche, panneau au-dessus |
| S10 | `EtiquetteAmazone` « × 1 000 » + AMAZONE | claque sur « 1 » (1406), bandeau « Amazone » − 2 (1438), sort S10.to − 9 | (498, 410), ≈ 640 × 300 |
| S11 | `CompteurMetreJour` « +10 M / JOUR » | « remontait » − 4 (1485), 0 → 10, claque « mètres » + 2 (1519), sort S11.to − 9 | (498, 400) |
| S12 | `TamponDeuxAns` « < 2 ANS » | claque sur « 2 » (1580), sort S12.to − 8 | (498, 420) |

- API : `Ligne14Km({ f, debut, fin, sortie?, points?, etiquette?, px? = 10 })` ; `IconeRobinet({ f, debut, ferme, sortie?, x?, y?, p? = 15 })` ; `FlechesEvaporation({ f, debutVapeur, debutFleuves, fin?, vapeur?: { de, vers, etiquette? }, fleuves?: { fleches: { de, vers }[], etiquette? } })` ; `CompteurMetreAn | CompteurAns | CompteurMetreJour({ f, debut, fin, valeur?, sortie?, x?, y?, px? = 10 | 10 | 9 })` ; `TamponMillions | TamponDeuxAns({ f, debut, fin?, x?, y?, px? = 12 | 16, rot? = −6 | 5, rangs?, largeurMax? = 700 })` (claque à debut + `TAMPON_CLAQUE_G` = 5) ; `LigneSel({ f, debut, fin, sortie?, points?, etiquette?, px? = 10 })` ; `EtiquetteAmazone({ f, debut, mentionDebut?, sortie?, x?, y?, px? = 17 })` (claque à debut + 6).
- Lettrage : `Lettres` = celui de la vidéo 12 + « − » (6 pixels, plus long que le trait d'union), « + », « < », « × » ; seuls les calques neufs l'utilisent. Contrôlés en taille téléphone : É, È, Î, ≈, <, ×, −, +, ', ?.
- Limites : jamais vu sur les vrais plans 3D (les deux lignes suivent la 3D par les props) ; l'espace fine de « 1 000 » se lit « 1000 » (sans ambiguïté) ; en S04 le « 1 » est posé d'emblée (pas de défilé).


# Vidéo 14 « comment quatre murs deviennent une maison » — habillage (série CHANTIERS)

Fichiers : `src/blocs/maison/Habillage.tsx` (calque global, export `Habillage`), `src/blocs/maison/habillage/{index.ts, textes.ts, calques.tsx}` (importer `…/habillage/index`). Test : `MaisonTestHabillage` (fond ciel / herbe / terre ; prop `lettrage` = bande de contrôle des signes). Contrôle : `out/blocs/maison/habillage/stills.mjs` (« 860L » = image avec la bande du lettrage), `controle.mts`, `planche.png`, `zoom.png`. Aucun fichier des vidéos 1 à 13 n'est modifié.

- **Le calque global pose TOUT** : hook 3 lignes (« 4 MURS → » px 14 / « UNE » px 10 / « MAISON » px 20, jaune, il CLAQUE avec un éclat sur « maison » @77 ; complet à l'image 0, y ≈ 290-704, effacé avant S02 @92), choc par défaut sur « terrain » (@58), pastille `SERIE_CHANTIERS`, sous-titres L01-L15 (60 paquets, px 8 / 7,5, rendu termites ; plus court 14 images = « GONFLE », tous les autres ≥ 18), filigrane dès S02, calques fixes. Les chapitres ne posent rien. L'assemblage peut repositionner la ligne du gel : `<Habillage f={f} ligneGel={(f) => ({ points, position?, trait? })} />` (px écran, du début au BOUT ; `trait: false` = pas de pointillé 2D si celui de la 3D suffit, la borne et l'étiquette restent au bout). `calques={false}` / `sousTitres={false}` / `filigrane={false}` pour couper.

| Plan | Calque | Minutage (`CALQUES_GLOBAUX`, images globales actuelles) | Position (`POSITIONS_DEFAUT`) |
|---|---|---|---|
| S03 | `EtiquetteGel` pointillé bleu glace + borne + « LIMITE DU GEL » (flocon) | se déroule « plus » − 2 (272) → « gel » − 2 (286, l'étiquette se pose), sort S03.to − 7 (351) | tracé (70, 1090) → (930, 1090) ; étiquette au-dessus du bout, rentrée dans l'écran |
| S04 | `MedaillonSucre` (pixel 26 × 26) | arrive « comme » − 3 (410), le sucre tombe et plonge « sucre » − 2 (428), brun jusqu'en haut « moisit » (464), sort S04.to − 7 (472) | centre (498, 350), ≈ 340 px |
| S10 | `EtiquetteTiers` « ≈ 1/3 » + flèches de chaleur | arrive « tiers » − 5 (1089), claque à + 5, sort S10.to − 7 (1136) | (498, 340), ≈ 710 × 190 |
| S12 | `CompteurLitres` goutte + « 10 L / JOUR » | arrive « respirant » − 4 (1362), 0 → 10 sur « 10 » (1435), CLAQUE « litres » (1441), sort S12.to − 7 (1457) | (498, 340), ≈ 810 × 170 |
| S14 | `EtiquetteVMC` ventilateur + « VMC » | arrive « VMC » − 4 (1683), claque « VMC » (1687), reste jusqu'à la coupe (1708) | (498, 340), ≈ 680 × 190 |

- API : `EtiquetteGel({ f, debut, etiquette, sortie?, points?, position?, trait? = true, px? = 7 })` ; `MedaillonSucre({ f, debut, trempe, fin, sortie?, x?, y?, p? = 13 })` ; `EtiquetteTiers({ f, debut, sortie?, x?, y?, px? = 16 })` (claque à debut + 5) ; `CompteurLitres({ f, debut, dix, fin, valeur?, sortie?, x?, y?, px? = 10 })` ; `EtiquetteVMC({ f, debut, claque? = debut + 4, sortie?, x?, y?, px? = 18 })` ; `HookMaison({ f, lignes, sortie, coupe, impact?, haut?, cx? })` = mécanique de `HookKaraoke` (v3) + taille PAR MOT (`px` du mot) + mot-clé (`cle` : toujours jaune, coup de poing et éclat quand il est dit) + lettrage v13 (écrit « → », que `HookKaraoke` ne sait pas écrire) ; `largeursHookMaison`, `hauteurHookMaison`.
- Lettrage : `Lettres` de la vidéo 13 tel quel. Contrôlés en taille téléphone : → É È Ê ≈ / ' : (bande `lettrage`).
- Limites : jamais vu sur les vrais plans 3D (la ligne du gel par défaut est une supposition : lui passer les positions écran de `REPERES_MAISON`) ; la plaque VMC ne vit que 0,8 s (le mot tombe en fin de plan) ; `CheckFinal` non fait (facultatif, le storyboard v2 a retiré les listes à cocher).

# Vidéo 15 « comment un trou devient des toilettes » — habillage (série CHANTIERS)

Fichiers : `src/blocs/toilettes/Habillage.tsx` (calque global, export `Habillage`), `src/blocs/toilettes/habillage/{index.ts, textes.ts, calques.tsx}` (importer `…/habillage/index`). Test : `ToilettesTestHabillage`. Contrôle : `out/blocs/toilettes/habillage/stills.mjs`, `controle.mts` (lancer avec un `require` qui ignore les `.css`), `planche.png`, `zoom.png`. Aucune brique antérieure modifiée (`HookMaison` de la vidéo 14 réutilisé tel quel).

- **Le calque global pose TOUT** : hook « UN TROU → » px 14 / « DES » px 10 / « TOILETTES » px 15 (largeurs 795 / 190 / 825, mot-clé jaune qui claque sur « toilettes » @67 ; effacé avant S02 @87), choc par défaut sur « trou » (@24), pastille `SERIE_CHANTIERS`, sous-titres L01-L15 (61 paquets, px 8 / 7,5, plus court 17 images, découpe suivie partout), filigrane dès S02, calques fixes. Props : `positionPente(f)` / `positionFosse(f)` → centre px écran ; `calques`, `sousTitres`, `filigrane` = false pour couper.

| Plan | Calque | `CALQUES_GLOBAUX` (images actuelles) | Position (`POSITIONS_DEFAUT`) |
|---|---|---|---|
| S06 | `EtiquetteSiphon` tuyau en U, bouchon d'eau, volute verte qui bute | arrive « siphon » − 4 (691), claque « siphon » (695), reste jusqu'à la coupe (710) | (498, 340), ≈ 560 × 170 |
| S10 | `EtiquettePente` « 1 À 3 CM / M », tuyau en pente, petit cube qui glisse | arrive « 1 » − 3 (1207), claque « centimètres » (1229), sort 1259 | (498, 340) pilotable, ≈ 850 × 140 |
| S11 | `EtiquetteFosse` « FOSSE / SEPTIQUE », cuve à 3 couches + bactéries | arrive « fosse » − 4 (1375), claque « fosse » (1379), reste jusqu'à la coupe (1403) | (498, 340) pilotable, ≈ 760 × 210 |

- API commune : `({ f, debut, claque? = debut + 4, sortie?, x?, y?, px? })` (px défaut 16 / 9 / 12).
- Limites : jamais vu sur les vrais plans 3D (positions par défaut en haut de l'écran) ; SIPHON ne vit que ≈ 0,6 s (mot en fin de plan), FOSSE ≈ 0,9 s.


# Vidéo 16 « et si tu étais téléporté chez les dinosaures ? » — habillage (série ET SI… ?)

Fichiers : `src/blocs/dinos/Habillage.tsx` (calque global), `src/blocs/dinos/habillage/{index.ts, textes.ts, calques.tsx}` (importer `…/habillage/index`). Test : `DinosTestHabillage`. Contrôle : `out/blocs/dinos/habillage/stills.mjs` (bundle dans `_bundle/` hors de Temp, supprimé à la fin), `controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs …`), `planche.png`, `zoom.png`, `it1/`, `it2/`.

- **Le calque global pose TOUT** : hook `HookMaison` « 68 MILLIONS » (mot-clé jaune, px 16, 837 px, claque sur « 68 ») / « D'ANNÉES » (allumé sur « années »), complet dès l'image 0, y ≈ 300-526, effacé avant S02 ; pastille `SERIE_ET_SI` ; sous-titres L01-L12 (54 paquets, `DECOUPE` suivie partout) ; filigrane dès S02 ; rien à partir de `FIN_MARQUE.from`. Choc par défaut : « téléporté ».
- **Calques fixes** (`CALQUES_GLOBAUX`, tout en motDe/SHOTS) : `PastillePriorite` 1/2/3/4 en S02/S04/S07/S09 (arrive « Priorité » − 4, le chiffre claque sur « Priorité », reste jusqu'à la coupe − 7) ; `Etiquette10M` en S05 (claque sur « 10 ») ; `TamponsBarres` en S09 (HERBE/BLÉ/FRUITS claquent sur leur mot, trait rouge 6 images après, restent jusqu'à la coupe) ; `PanneauToxique` en S10 (claque sur « toxiques », reste).
- **Positions pilotables** (props de `Habillage`, fonctions de f → px écran) : `positionPriorite(f)` (coin HAUT-GAUCHE, défaut (56, 222)), `position10M(f)` (centre, défaut (498, 420)), `positionsTampons(f)` (3 centres, défaut (470, 520), (760, 690), (450, 860)), `positionToxique(f)` (centre, défaut (498, 400)). `calques={false}`, `sousTitres={false}`, `filigrane={false}`, `eclipses` comme d'habitude.
- Props des calques : `PastillePriorite({ f, numero, debut, claque?, sortie?, x?, y?, px? = 16 })` ≈ 250 × 215 ; `Etiquette10M({ f, debut, claque?, sortie?, x?, y?, px? = 18, regle? = 360 })` (règle jaune à double flèche qui se déplie) ≈ 420 × 250 ; `TamponsBarres({ f, claques[3], barres?, sortie?, positions?, textes?, px? = 12 })` (tampons crème, lettres encre à contour clair et relief brun, trait rouge épais calé à mi-hauteur des lettres, accent ignoré) ; `PanneauToxique({ f, debut, claque?, sortie?, x?, y?, px? = 12 })` (jaune à chevrons, crâne pixel rond qui dodeline) ≈ 790 × 230.
- Limites : jamais vu sur les vrais plans 3D ; le trait rouge tombe légèrement au-dessus du milieu sur HERBE et FRUITS (tampons de travers) ; fond de test seulement.


# Vidéo 17 « comment 100 étages deviennent un gratte-ciel » — habillage (série CHANTIERS)

Fichiers : `src/blocs/gratteciel/Habillage.tsx` (calque global), `src/blocs/gratteciel/habillage/{index.ts, textes.ts, calques.tsx}` (importer `…/habillage/index`). Test : `GratteCielTestHabillage`. Contrôle : `out/blocs/gratteciel/habillage/stills.mjs` (bundle dans `_bundle/`, supprimé à la fin), `controle.mts` (`npx tsx -r ./out/blocs/pyramide/habillage/sans_css.cjs …`), `planche.png`, `it1/`. Aucune brique antérieure modifiée (`HookMaison` réutilisé tel quel).

- **Le calque global pose TOUT** : hook « 100 ÉTAGES → » px 12 / « UN » px 10 / « GRATTE-CIEL » px 13 (mot-clé jaune, claque sur « gratte » @85 ; largeurs < 884 ; effacé avant S02 @107), choc par défaut « empiles » ; pastille `SERIE_CHANTIERS` ; sous-titres L01-L12 (46 paquets, `DECOUPE` suivie partout) ; filigrane dès S02 ; rien à partir de `FIN_MARQUE.from`.
- **Calques fixes** (`CALQUES_GLOBAUX`, motDe/SHOTS) : `EtiquetteNom` PIEUX (S03, « pieux »), OSSATURE (S04), NOYAU (S05), AMORTISSEUR (S09), SKY LOBBY (S11, « mi-hauteur ») : arrivent mot − 4, claquent sur le mot, sortent coupe − 7 (ou restent) ; `Etiquette660T` (S09, claque « 660 », sort sur « autre » / avant AMORTISSEUR).
- **Positions pilotables** (props de `Habillage`, fonctions de f) : `positionPieux`, `positionOssature`, `positionNoyau`, `positionAmortisseur`, `positionSkyLobby` → `{ x, y, pointe? }` (centre de la plaque ; `pointe` = point visé : pointillé jaune déroulé jusqu'à lui + borne qui pulse ; sans `pointe`, courte pointe vers le bas) ; `position660T(f)` → `{ x, y }`. Défauts `POSITIONS_DEFAUT` : (498, 360). `calques`, `sousTitres`, `filigrane` = false pour couper ; `eclipses` comme d'habitude.
- Props : `EtiquetteNom({ f, debut, claque?, sortie?, nom?, texte?, x?, y?, pointe?, couleur?, px? = 13 })` (largeur ≈ unités × 13 + 90, hauteur ≈ 125, recadrée dans les marges TikTok) ; `Etiquette660T({ f, debut, claque?, sortie?, x?, y?, px? = 18 })` ≈ 520 × 140, boule-pendule bronze pixel qui se balance.
- Limites : jamais vu sur les vrais plans 3D (fond de test) ; la pointe sans `pointe` est petite ; AMORTISSEUR ne vit que ≈ 0,9 s (mot en fin de plan).
