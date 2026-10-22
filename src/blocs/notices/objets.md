# Brique « objets » (accessoires et effets) — rapport (version 6, remplace le rapport du 11/10)

Dossier : `C:/Users/Shadow/Documents/Projet video animation/src/blocs/pyramide/objets/`. Un seul import : `from '../objets'` (ou `'../../objets'` depuis `chapitres/cn/`).
Test : `src/blocs/pyramide/tests/TestObjets.tsx` (composition `PyramideTestObjets`, 300 images), tourné dans le VRAI décor `AssiseTravail`. `npx tsc --noEmit -p .` passe. Rendu complet : environ 1 minute.
Tout est une fonction pure de l'image `f` (ni `Math.random`, ni `useFrame`). Unités monde, angles en DEGRÉS, rotations dans l'ordre YXZ (comme `Joint` du kit). `V3 = [x, y, z]`.

Ce qui a changé depuis le rapport précédent (à relire si vous l'aviez lu) : la pose a maintenant DEUX poussées par défaut (« ho… hisse ») et dure plus longtemps ; `bord` vaut 0,5625 par défaut ; le traîneau a son propre bois dessiné en pixels ; la poussière est plus fine, plus nombreuse, avec un voile translucide ; « notre bloc » a une luminosité fixe ; la corde est plus fine et vibre trois fois moins.

## 1. BlocPierre (le bloc de calcaire mobile)

`import { BlocPierre, VARIANTE_NOTRE_BLOC, TEINTE_NOTRE_BLOC, CELLULE_DEFAUT } from '../objets'`

Cube d'une unité, rendu avec LA matière du monde (`worldMaterials().solid`) et les tuiles de l'atlas (`B.calcaire`, `B.calcaireClair`, `B.calcaireMoyen`, variantes comprises).

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `position` | `V3` | `[0,0,0]` | centre de la BASE du bloc |
| `rotation` | `V3` (degrés, YXZ) | `[0,0,0]` | pivot = centre de la base |
| `echelle` | `V3` | — | pivot = centre de la base ; prioritaire sur `hauteur` |
| `hauteur` | `number` | `1` | écrasement à volume constant : 0,85 = écrasé de 15 %, 1,06 = étiré |
| `pose` | `PoseBloc` | — | applique d'un coup position, rotation, échelle, contact et sol d'une pose |
| `variante` | `'calcaire' \| 'clair' \| 'moyen'` | `'calcaire'` | beige du cœur, blanc cassé du parement, beige un ton plus clair |
| `notreBloc` | `boolean` | `false` | « notre bloc » : tuile claire (`VARIANTE_NOTRE_BLOC = 'clair'`) à luminosité fixe `TEINTE_NOTRE_BLOC = 0.86` |
| `cellule` | `V3` d'entiers | `CELLULE_DEFAUT = [2,0,5]` | tirage des tuiles et de la teinte ; garder la MÊME tant que c'est le même bloc |
| `teinte` | `number \| V3` | `1` | multiplicateur de luminosité, ou [rouge, vert, bleu] |
| `taille` | `number` | `1` | côté du cube |
| `contact` | `number` 0 à 1 | `1` | ombrage du bas des côtés et force de l'ombre de contact |
| `ombreContact` | `boolean` | `true` | anneau sombre au sol autour du pied (mettre `false` sur un traîneau ou au bord d'un vide) |
| `sol` | `number` | `position[1]` | hauteur du sol sous le bloc (pour l'ombre de contact) |
| `ombre` | `boolean` | `true` | ombre portée |

« Notre bloc » : utiliser partout `notreBloc` (BlocPierre, PoseDuBloc) ou `charge="notre"` (Traineau), jamais `'clair'` en dur. Il est crème, nettement plus clair que ses voisins beiges, sans être le blanc du parement (`cles_v6/153.png`). Pour le raccord S05 → S06, passer `<BlocPierre notreBloc />` dans la prop `notreBloc` de `Carriere` : le cube par défaut de ce décor est plus blanc (teinte 1,04).

## 2. LA POSE (le « toc »)

`import { poseBloc, instantsPose, PoseDuBloc, HAUTEUR_TRAINEAU, DUREE_REBOND } from '../objets'`

```ts
type OptionsPose = {
  depart: V3;            // centre de la BASE du bloc sur le traîneau arrêté (y = sol + HAUTEUR_TRAINEAU)
  logement: V3;          // centre de la BASE du bloc une fois calé (y = sol du logement)
  impact: number;        // image du « toc »
  poussees?: 1 | 2;      // défaut 2 (« ho… hisse » : arrêt au bord du traîneau) ; 1 = pose rapide
  duree?: number;        // images de glisse avant l'impact (défaut 18 à deux poussées, 12 à une)
  anticipation?: number; // images de prise des leviers avant la glisse (défaut 7)
  bord?: number;         // distance départ → bord du traîneau (défaut 0,5625 : poussé par le CÔTÉ ; par l'arrière : 0,8)
  bascule?: number;      // degrés max quand il pique du nez (défaut 12)
  ecrasement?: number;   // défaut 0,15
  lacet?: number;        // orientation du bloc, degrés (défaut 0)
  taille?: number;       // côté du bloc (défaut 1)
};
poseBloc(f: number, o: OptionsPose): PoseBloc
instantsPose(o: OptionsPose): { leviers; debutGlisse; arretAuBord; secondePoussee; bascule; impact; finRebond }  // des images
```

`PoseBloc` : `position`, `rotation`, `echelle` (à passer tels quels à `BlocPierre`, ou d'un coup avec `pose={...}`), `hauteur` (1 = repos, 0,85 = écrasé), `avance` (0 → 1), `inclinaison` (degrés), `contact` (0,3 → 1), `reculTraineau` (unités : décaler le traîneau dans le sens OPPOSÉ à la glisse ; 0,03 à la première poussée, 0,16 à la bascule), `sautTraineau` (unités vers le haut : délesté, il tressaute), `direction: V3`, `sol`, `phase: 'attente' | 'leviers' | 'glisse' | 'arret' | 'bascule' | 'rebond' | 'repos'`.

Instants, I = `impact` :

| | deux poussées (défaut) | une poussée |
|---|---|---|
| `leviers` (l'arrière se soulève de 3° et tremble : bois qui craque) | I − 25 | I − 19 |
| `debutGlisse` (« ho… » : la pierre racle le bois) | I − 18 | I − 12 |
| `arretAuBord` (il s'arrête en porte-à-faux et salue du nez) | I − 11 | = debutGlisse |
| `secondePoussee` (« …hisse ») | I − 8 | = debutGlisse |
| `bascule` (le centre passe le bord, il pique de 12° et descend des 0,3125 du traîneau) | I − 7 | I − 5 |
| `impact` (contact ; écrasement maximal de 15 % tenu de I + 1 à I + 2) | I | I |
| `finRebond` (étiré de 6 % vers I + 6, puis amorti) | I + 19 | I + 19 |

Avant `leviers`, `poseBloc` rend le bloc immobile à `depart`. La pose suppose une glisse horizontale et un départ plus haut que le logement (ou à niveau).

`<PoseDuBloc f {...OptionsPose} />` = le bloc + tout ce que l'impact chasse : grains qui tombent du bord du traîneau pendant les deux poussées ; au « toc », souffle de poussière au ras du sol vers le traîneau (80 grains), deux lames qui giclent des joints verticaux, trois bouffées qui montent des joints du dessus, nuage lent (voile translucide + grains), 7 éclats ; bourrelet de mortier gris-rosé qui déborde sous l'arête et dans les joints et RESTE (note du conseiller sur L01). Environ 200 petits maillages au plus fort, sans effet sur le temps de rendu.
Props en plus : `variante`, `notreBloc`, `cellule`, `teinte` (voir BlocPierre), `poussiere?: number` (0 = aucune, 1 = défaut, 2 = double), `couleurPoussiere?: string | string[]`, `mortier?: boolean` (défaut true), `voisins?: { gauche?, droite?, fond?: boolean }` (défaut : les trois), `graine?: number` (autre tirage : en changer d'un bloc à l'autre en S02).

Exemple (S01, décor `AssiseTravail` ; le bloc est poussé par le CÔTÉ du traîneau, qui longe la rangée) :

```tsx
const R = REPERES_ASSISE, L = R.logementCentral, Y = R.yTerrasse;
const I = motDe('L01', 'posé');
const POSE = { depart: [L.arret[0], Y + HAUTEUR_TRAINEAU, L.arret[2]] as V3, logement: L.sol, impact: I };
const pose = poseBloc(f, POSE), ins = instantsPose(POSE);
const charge = f < ins.leviers;                    // avant les leviers, le bloc voyage avec le traîneau
const posT: V3 = [xTraineau(f), Y + pose.sautTraineau, L.arret[2] + pose.reculTraineau];   // reculTraineau vers +Z ici
const rep = reperesTraineau(posT, 90);
<Traineau position={posT} lacet={90} charge={charge ? 'calcaire' : false} celluleBloc={[30, 75, -58]} />
{charge ? null : <PoseDuBloc f={f} {...POSE} cellule={[30, 75, -58]} />}
<Corde points={[rep.attacheGauche, mainNord1, mainNord2]} f={f} aCoups={aCoups} />
<Corde points={[rep.attacheDroite, mainSud1, mainSud2]} f={f} aCoups={aCoups} />
// caméra : shake(cam, f, I, 0.085, 10, 8) ; sons : ins.leviers, ins.debutGlisse, ins.secondePoussee, ins.impact
```

Le traîneau doit être arrêté, bloc centré sur `depart`, à l'image `ins.leviers` (I − 25). En S02 : trois `PoseDuBloc` avec `poussees: 1`, trois `impact`, trois `graine`.

## 3. Traineau

`import { Traineau, reperesTraineau, pointTraineau, LONGUEUR_TRAINEAU, LARGEUR_TRAINEAU, DEMI_LARGEUR_PLATEAU, AVANT_PLATEAU, ARRIERE_PLATEAU, HAUTEUR_TRAINEAU } from '../objets'`

Deux patins à nez relevés, quatre traverses, colliers de corde sur la traverse avant. Origine AU SOL sous le centre du plateau ; l'avant regarde +Z à lacet 0 (90 = vers +X).

Props : `position?: V3` ; `lacet?: number` ; `rotation?: V3` ([tangage, lacet, roulis], prioritaire : piste en pente) ; `charge?: false | 'calcaire' | 'clair' | 'moyen' | 'notre'` (défaut `false` = vide) ; `arrime?: boolean` (deux cordes fines par-dessus le bloc, défaut false) ; `celluleBloc?: V3` ; `teinteBloc?: number | V3` ; `colliers?: boolean` (défaut true) ; `ombre?: boolean`.

Constantes : `HAUTEUR_TRAINEAU = 0.3125` (dessus du plateau), `LONGUEUR_TRAINEAU = 2.3`, `LARGEUR_TRAINEAU = 1.125`, `DEMI_LARGEUR_PLATEAU = 0.5625`, `AVANT_PLATEAU = 1.0`, `ARRIERE_PLATEAU = 0.8`.

`reperesTraineau(position, lacetOuRotation)` → points MONDE : `attacheGauche`, `attacheDroite`, `attacheCentre` (corde, à 0,27 du sol ; gauche = +X local, donc côté NORD quand le lacet vaut 90), `baseBloc` (centre de la base du bloc chargé = `depart` de la pose), `arriere` (où mordent les leviers), `talonGauche`, `talonDroit`, `pointeGauche`, `pointeDroite` (origines de poussière), `avant` (vecteur unité). `pointTraineau(local, position, lacetOuRotation)` convertit tout autre point.

Le bloc sort par le CÔTÉ (défaut) ou par l'ARRIÈRE (`bord: ARRIERE_PLATEAU`), jamais par l'avant (nez relevés, traverse d'attelage).

## 4. Corde

`import { Corde, longueurCorde, COULEURS_CORDE } from '../objets'`

Chaîne de petits pavés (torsade : un maillon sur deux plus fin, plus sombre, tourné) le long d'une polyligne ; chaque tronçon est une droite. Les maillons sont comptés depuis le PREMIER point : y mettre l'attache du traîneau, la corde file alors entre les mains sans « nager ».

Props : `points: V3[]` (au moins 2) ; `f?: number` ; `aCoups?: number[]` (images des à-coups : vibration amortie d'environ 0,6 s, nulle aux points tenus) ; `epaisseur?` (0,075) ; `pas?` (longueur d'un maillon, 0,14) ; `fremissement?` (amplitude, 0,014 ; 0 = immobile) ; `couleurs?: [clair, sombre, reflet]` ; `ombre?`. `longueurCorde(points)` donne la longueur totale.
La corde ne s'allonge pas toute seule : les mains et l'attache doivent avancer ensemble (même courbe d'à-coups). L'attache est à 0,27 du sol et les mains des haleurs vers 0,8 : la corde fait un coude au premier haleur (c'est normal, elle est tendue).

## 5. Poussiere, Eclats, Gouttes

`import { Poussiere, Eclats, Gouttes, cubesPoussiere, cubesEclats, cubesGouttes, impactsGouttes, COULEURS_POUSSIERE, COULEURS_ECLATS, COULEURS_GOUTTES } from '../objets'`

Props communes (`PropsEffet`) : `f: number` ; `origine: V3 | ((image: number) => V3)` ; `depart: number | number[]` (un tableau = une salve par image) ; `quantite?: number` (cubes par salve) ; `direction?: V3` ; `couleur?: string | string[]` ; `graine?: number` ; `taille?: number` (multiplicateur ; 1 = grains de 0,03 à 0,1) ; `force?: number` (vitesse) ; `sol?: number` (y du sol : rien ne passe dessous).

- `Poussiere` (12 cubes, direction `[0,1,0]`) : `mode?: 'gerbe' | 'trainee'` (défaut gerbe ; traînée = émission continue, l'origine-fonction est lue à la naissance de chaque cube), `duree?` (traînée, 30 images), `etendue?: V3` (demi-dimensions de la zone d'émission), `ouverture?` (demi-angle du cône, 55°), `vie?` (22 images), `vent?: V3` (unités par seconde), `pesanteur?` (0 : elle flotte ; 7 : des grains qui retombent), `frein?` (4,5 par seconde), `voile?` (opacité : 0,17 avec `taille` 2,8 = gros cubes translucides sans ombre, à ajouter à une gerbe pour lui donner du volume), `anneau?: number` (émission sur le pourtour d'un carré de ce demi-côté, vers l'extérieur et au ras du sol : un bloc qui tombe à plat = 0,5).
- `Eclats` (7 pavés plats, direction `[0,1,0]`) : `ouverture?` (42°), `vie?` (26), `pesanteur?` (11). Ils tournent, retombent, rebondissent une fois sur `sol`.
- `Gouttes` (4 cubes bleus, direction `[0,-1,0]`) : `intervalle?` (4 images entre deux gouttes), `etendue?` (`[0.06,0,0.06]`), `pesanteur?` (9). Avec `sol` : flaque qui s'aplatit et disparaît, trois éclaboussures. `impactsGouttes(props sans f)` → `{ image, position }[]` pour foncer le sable ou caler un son.

Exemples :
- coups d'outil : `<Eclats f={f} origine={pointeDuCiseau} depart={imagesDesCoups} direction={[0.7, 1, 0.6]} quantite={9} sol={ySol} />` + `<Poussiere f={f} origine={pointeDuCiseau} depart={imagesDesCoups} quantite={12} taille={0.75} force={0.6} vie={15} />`
- patin qui racle : `<Poussiere f={f} mode="trainee" depart={aCoup} duree={12} quantite={14} origine={(im) => reperesTraineau(posTraineau(im), 90).talonGauche} direction={[-1, 0.55, 0]} taille={0.8} sol={ySol} />`
- bloc qui s'arrête ou étiquette qui s'abat : `<Poussiere f={f} origine={[x, ySol + 0.04, z]} depart={I} anneau={0.5} quantite={70} taille={0.9} force={1.5} vie={26} sol={ySol} />` + la même avec `quantite={22} taille={2.6} force={0.7} voile={0.14}`
- labo : `<Gouttes f={f} origine={[x, y + 1.6, z]} depart={motDe('L08', 'mouill')} quantite={4} sol={ySable} taille={0.6} />`

## 6. Autres exports

- `PanierPains` (demandé par le tableau du contrat) : panier tressé et gros pains CONIQUES. Props : `position?: V3` (centre du fond), `rotation?: V3`, `echelle?: number` (1 = 0,56 × 0,3 × 0,42), `pains?: number` (0 à 6, défaut 5). L'agent ouvrier a le sien (`PanierDePains`) pour l'épaule du porteur ; celui-ci sert posé au sol.
- `Planche` (pièce de bois équarri, fil dans la longueur, cernes aux bouts : `taille: V3`, `fil: 0 | 2`, `at?`, `rot?`, `essence?`, `graine?`, `ombre?`), `BOIS_PATIN`, `BOIS_TRAVERSE`.
- `Pave`, `geometriePave` (pavé taillé dans les tuiles de l'atlas, matière du monde), `Cubes` (`{ p, t, r?, couleur }[]`, props `lueur?`, `ombre?`, `opacite?`), `matiereUnie(couleur, lueur?, opacite?)`, `COULEURS_MORTIER`.

## Images de contrôle (`out/blocs/pyramide/objets/`)

- `objets_v6.mp4` (les 300 images), `objets_v6_planche.png` (une image sur six), `objets_v6_pose_image_par_image.png` (images 42 à 89, une par case : toute la pose).
- `cles_v6/` : `000` (image 0 de la vidéo : bloc sur traîneau, logement sombre à droite, corde tendue), `020`, `047` (leviers), `055`, `058` (arrêt au bord, il salue du nez), `064`, `067` (il pique), `068` (impact), `069` (écrasement de 15 %), `072`, `076` (rebond : il dépasse ses voisins, nuage), `084`, `110` (au repos, traîneau qui dégage) ; `140`, `149`, `150`, `153`, `160` (pose de face, « notre bloc », une poussée) ; `176`, `200`, `222` (traîneau arrimé, deux cordes sur points mobiles) ; `250`, `258`, `268` (éclats) ; `276`, `285`, `290` (gouttes, gerbe en anneau, panier).
- Itérations de cette version (`v6/`) : `base` (état repris, rendu avec le kit actuel), `it1` (vrai décor, pose à deux poussées : bois et corde orange, poussière « pop-corn », pose hors cadre), `it2` (bois et corde grisés, voile, cadrages), `it3` (grains fins, anneau), `it4` (voile adouci, « notre bloc »), puis la finale (corde qui vibrait trop). Les fichiers `v1_*` à `objets_v5*` sont ceux de la version précédente.

## Choix tranchés

- Deux poussées par défaut : c'est ce qui donne du poids (le bloc résiste, hésite au bord, puis claque). `poussees: 1` pour les « toc » rapprochés.
- Le bloc quitte le traîneau par le côté : la corde et les haleurs restent devant, le long de la rangée (accord avec `REPERES_ASSISE` : de `arret` à `sol`, 1,45 vers le nord).
- Un seul « toc » : l'arrêt contre le voisin du fond et le contact au sol tombent sur la même image.
- Bois du traîneau dessiné avec `pixelTexture` du kit et non avec la tuile d'écorce de l'atlas : étirée, elle faisait des taches, et tout brun franc vire à l'orange vif sous `DESERT_AUBE`. Les couleurs sont donc volontairement grisées (bois, corde, mortier).
- « Notre bloc » = tuile claire (contrat) retenue à 0,86 : la remarque du conseiller (L07 : il sort de la carrière du cœur, pas le blanc du parement) est à moitié suivie. Pour le beige franc, mettre `VARIANTE_NOTRE_BLOC = 'moyen'` dans `objets/BlocPierre.tsx`.
- Mortier ajouté par défaut (note du conseiller) ; `mortier={false}` l'enlève.
- Poussière sans hasard : chaque cube est tiré de `kit/noise` par (graine, salve, numéro).

## Limites connues et points pour les autres agents

- **C1** : la caméra `REPERES_ASSISE.cameras.s01Avant` laisse le logement au bord droit du cadre (x ≈ 880 sur 1080) : la pose s'y joue hors champ. Dans le test, la caméra accompagne le bloc de 0,9 vers l'est et se rapproche de 20 % (fonction `camA` de `TestObjets.tsx`, à reprendre).
- Le bloc calé n'est pas pixel pour pixel celui que le décor mettrait dans le logement (`AssiseTravail` tire ses tuiles autrement que le mailleur du kit) : même matière, même grain, teinte voisine ; garder le `BlocPierre` jusqu'à la coupe plutôt que de retirer le logement de `vides` en plein plan.
- La face d'un bloc clair tournée droit vers le soleil rasant est presque blanche (`cles_v6/200.png`), même à 0,86 : c'est l'exposition du look. La cadrer de trois quarts, ou baisser `teinte`.
- L'ombre de contact est un anneau plat de 0,85 de large : la couper (`ombreContact={false}`) au bord d'un vide.
- Pendant l'écrasement, le bloc s'élargit de 8 % dans ses voisins (invisible, sa face avant bombe de 0,04).
- Poussière et mortier de `PoseDuBloc` sont calés sur les axes : une glisse en diagonale reste correcte pour le bloc, approximative pour les zones d'émission.
- Le voile translucide n'écrit pas dans la profondeur : devant un fond très lointain, la profondeur de champ peut le flouter comme le fond. Sans gêne en plan rapproché.
- Corde : aucune collision, pas de nœud ni de bout libre ; 7 maillages par unité de longueur.
- Gouttes sans `sol` : elles disparaissent après 2 s de chute. Éclats sans `sol` : pas de rebond.
- Les piquets (à la place des mains) et le pic du test sont des bouche-trous ; leviers, outils, jarre, haleurs et mini-traîneau du labo ne sont pas dans cette brique.
- Au rendu, la console affiche parfois le source d'un shader (`plaCoupe`, décor du plateau lointain, pas un fichier de cette brique) : le rendu aboutit quand même.
- Le kit n'a pas été modifié ; aucun fichier d'un autre agent touché. Fichiers de la brique : `BlocPierre.tsx`, `pose.ts`, `PoseDuBloc.tsx`, `Traineau.tsx`, `bois.tsx` (nouveau), `Corde.tsx`, `particules.tsx`, `PanierPains.tsx`, `pave.tsx`, `index.ts`.
