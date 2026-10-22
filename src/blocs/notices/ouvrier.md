# Notice « ouvrier » — l'ouvrier égyptien, ses actions, ses objets, les silhouettes (version contrôlée, remplace les précédentes)

État : CONTRÔLÉ ET CORRIGÉ. `npx tsc --noEmit -p .` : aucun message. Tenues `chercheur` et `explorateur` de la vidéo 1 : `BarrageTestHumain`, images 20, 110, 200 re-rendues après mes corrections = 0 pixel de différence avec `out/blocs/pyramide/ouvrier/avant/`. Aucun export renommé ni supprimé ; tout ce qui est nouveau est facultatif.

## Fichiers
- `src/blocs/persos/Humain.tsx` : composant `Humain` (+ réexport de tout ce qui suit)
- `src/blocs/persos/humain/ouvrier.ts` : poses, instants, repères monde
- `src/blocs/persos/humain/objets.tsx` : levier, ciseau, maillet, pic, jarre, panier de pains
- `src/blocs/persos/humain/textures.ts`, `poses.ts` : peau, visages, pagne
- `src/blocs/persos/Silhouettes.tsx` : `Silhouette`, `FileSilhouettes`
- `src/blocs/pyramide/tests/TestOuvrier.tsx` : composition `PyramideTestOuvrier` (300 images) + six plans « comme un réalisateur »

Imports : `import { Humain, mainsCorde, avanceCorde, … } from '../../persos/Humain'` et `import { Silhouette, FileSilhouettes } from '../../persos/Silhouettes'` (depuis `chapitres/cn/` : `'../../../persos/…'`).

## 1. La tenue `ouvrier`
`<Humain tenue="ouvrier" …>` : peau brune, torse nu, pagne court de lin blanc (ceinture, jupe, pan avant qui ballotte), cheveux noirs courts, pieds nus à orteils. Ni coiffe, ni turban, ni tunique, ni sandales. Hauteur 1,9 (taille 1), pivot au sol, regarde +Z à yaw 0, **+X = sa main GAUCHE**.
- `graine: string` : micro-mouvements (clignements, regards, respiration) ET physique. `physique?: string` fixe le physique à part (même valeur = même homme d'un plan à l'autre). `physiqueOuvrier(graine)` → `{ carnation 0..3, coupe 0..2, largeur 0,93..1,09, tete 0,96..1,03 }`. Graines du test : `'hemi'`, `'ouni'`, `'mer'`.
- Props communes : `f` (image LOCALE de l'action), `action`, `at: V3`, `yaw` (degrés), `taille`, `regard?: [x, y]`, `expr?`, `bouche?`, `parle?`. Expressions ajoutées : `'effort' | 'gonfle' | 'ecraseG' | 'ecraseD' | 'digne'` ; bouches : `'cri' | 'boude' | 'traversG' | 'traversD' | 'aucune'`.
- Props des actions (toutes facultatives) : `cote?: 1 | -1`, `meneur?: boolean`, `instants?: number[]`, `periode?: number`, `pas?: number`, `cles?: Record<string, number>`, `cible?: V3`, `tient?: number`, `tourne?: number`, `effets?: boolean` (false = sans mes petites poussières et éclats intégrés), `retard?: number`, `sequence?: Etape[]`, et deux NOUVELLES : **`appuiY?: number`** (levier : hauteur du point d'appui, défaut 0,14) et **`pente?: number`** (degrés ; > 0 = ça monte vers son +Z).

## 2. Les actions (`action=…`), toutes en images LOCALES
| action | ce qu'il fait | instants réglables | constantes |
|---|---|---|---|
| `'marche'` | marche le long de +Z (Humain avance tout seul), pieds qui ne patinent pas | — | `MARCHE_VITESSE` ≈ 0,0323 bloc/image, `MARCHE_PAS` = 13, `MARCHE_LONGUEUR` = 0,42 |
| `'tireCorde'` | arc-bouté, corde à deux mains sur le côté `cote`, à-coups : anticipation (12 images avant), élan (7 images, dents serrées), rebond ; il AVANCE de `pas` par à-coup | `instants` = images des à-coups (sinon `TIRE_PREMIER` = 12, `TIRE_PERIODE` = 36) | `TIRE_PAS` = 0,22, `TIRE_ELAN` = 7, `CORDE` = { x: 0,27, y: 0,8, avant: 0,3, arriere: −0,1 } |
| `'tireCorde'` + `meneur` | lance le « ho… hisse » : bouche en O de −11 à −1, cri de −1 à +9, tête tournée vers l'équipe pendant l'anticipation | idem | — |
| `'levier'` | pèse sur une grosse poutre (dessinée par lui) : saut d'anticipation (−12), il s'abat (0 → +4), tient `tient` images à plat ventre dessus (petits coups de reins, jambes qui battent), relâche. Deux appuis rapprochés (10 à 13 images) s'enchaînent proprement : « ho… hisse » | `instants` = images des appuis (sinon `LEVIER_PREMIER` = 20, `LEVIER_PERIODE` = 70) ; `tient` (défaut `LEVIER_TIENT` = 22) ; `appuiY` (0,14 : cale au sol ; **0,4 : bloc posé sur un traîneau**) | `LEVIER_APPUI` = [0, 0,14, 1,5], `appuiLevier(appuiY)` → V3, `LEVIER_ANGLES` = { haut: 30, bas: 9 }, `LEVIER` = { arriere: 1,45, bec: 0,32, section: 0,12 } |
| `'degage'` | repart en tirant léger d'une main (corde derrière la hanche `cote`), coups d'œil en arrière, sourire ; avance tout seul | — | `DEGAGE_VITESSE` = `MARCHE_VITESSE`, `CORDE_DEGAGE` = [0,33, 0,74, −0,2] |
| `'pousseBloc'` | le gag de S06 : recule d'un pas, pousse, pieds qui patinent, glisse, joue écrasée contre la pierre, regard caméra joues gonflées, deux clignements (regard + 12 et + 19), toise le bloc | `cles` : `POUSSE_CLES` = { recule: 4, pousse: 18, glisse: 52, regard: 76, toise: 104 } ; `tourne` = lacet de la tête vers la caméra (défaut 80 ; > 0 = caméra à sa gauche) | `POUSSE` = { faceZ: 0,5, haut: 1 } (face du bloc à z = 0,5 devant lui, dessus à y = 1) ; `POUSSE_DUREE` = 132 |
| `'taille'` | ciseau de cuivre (orangé-rosé, reflet, aucune étincelle) frappé au maillet en massue ; langue tirée entre deux coups | `instants` = images des coups (sinon `TAILLE_PREMIER` = 10, `TAILLE_PERIODE` = 20) ; `cote` = main du maillet (défaut −1 ; mets-la côté caméra) ; `cible` = pointe du ciseau | `cibleTaille(cote)` = [−cote × 0,42, 0,78, 0,42] (dessus de la pierre à y = 0,78 ; jusqu'à 0,5 il plie les genoux) |
| `'pic'` | pic à tête de pierre sombre ligaturée : levé par-dessus l'épaule, abattu en 2 images, 2 images au contact, rebond bas puis remontée en arc | `instants` (sinon `PIC_PREMIER` = 8, `PIC_PERIODE` = 15) ; `cote` = côté où l'outil se lève (défaut −1) ; `cible` | `PIC_CIBLE` = [0, 0,05, 0,85] (le sol devant lui ; y jusqu'à 0,5) |
| `'porteur'` | panier de pains coniques sur l'épaule `cote`, jarre ovoïde sans anse dans l'autre main ; arrive en marchant, tend la jarre | `cles` : `PORTEUR_CLES` = { arrive: 0, tend: 14, lache: 26, reprend: 100000 } (`at` = l'endroit où il S'ARRÊTE) | `jarreTendue(cote)` = [−cote × 0,14, 1, 0,82] |
| `'boit'` | se tourne du côté `cote`, prend la jarre à deux mains, boit tête en arrière (gorgées), soupir, s'essuie la bouche de l'avant-bras, rend la jarre | `cles` : `BOIT_CLES` = { prend: 10, boit: 24, finBoit: 58, essuie: 66, rend: 88 } | `BOIT_DUREE` = 100, `boitPrise(cote)` = [cote × 0,42, 1, 0,48] |
| `'fierte'` | tourne la tête vers la caméra, regard droit, UN hochement bref (yeux fermés 4 images), coin de sourire ; **la main du côté `cote` reste sur la corde** (poing à la hanche), l'autre bras le long du corps ; puis reprend la corde | `cles` : `FIERTE_CLES` = { tourne: 6, hoche: 24, reprend: 42 } ; `tourne` (défaut 60) ; `cote` = côté de la corde | `FIERTE_DUREE` = 60 |
| `'mainsHanches'` | part de la pose à la corde, lâche, s'étire, mains sur les hanches, lève la tête de 30° (bouche entrouverte) | `cles` : `MAINS_HANCHES_CLES` = { lache: 3, hanches: 14, leve: 26 } ; `tourne` = lacet de la tête levée | — |

Fonctions pour caler le décor, les sons et les effets :
- `avanceCorde(f, instants?, pas = TIRE_PAS, periode = TIRE_PERIODE): number` : avance du haleur, DONC de la corde et du traîneau (le long de son +Z). `avanceCorde(1000, instants)` = avance finale.
- `aCoupsTire(f, instants?, periode?)`, `coupsTaille(…)`, `coupsPic(…)`, `appuisLevier(…)` : `number[]`.
- `angleLevier(f, instants?, tient?, periode?)` (degrés) et `leveeLevier(…)` : 0 au repos → 1 poutre abaissée. Le poids arrive 4 images après l'instant : pour pousser sur un événement E, donner `instants = [E − 4]`.
- `deplacementHumain(action, f, opts)`, `versMonde(local, { at, yaw, taille })`.
- `repereHumain(nom, { f, action | sequence, at, yaw, taille, graine, …options }): V3 | null`, en MONDE (tient compte de `retard` et de `pente`). Noms : `cordeAvant`, `cordeArriere` (tireCorde, degage, fierte) ; `levierAppui`, `levierBec`, `levierBout` ; `ciseauPointe`, `ciseauTete`, `maillet` ; `picPointe`, `picCible` ; `jarre`, `panier` (porteur) ; `jarre`, `prise` (boit) ; `joue`, `mains` (pousseBloc).
- **`mainsCorde({ f, at, yaw, taille, cote, instants, pas, retard, pente, action?, sequence? }): { avant, arriere, milieu }`** en MONDE. À `at` [10, 3, 5], yaw 0, cote 1, f 0 → avant [10,27, 3,8, 5,3], arrière [10,27, 3,8, 4,9]. Les mains ne bougent pas le long de la corde : une corde DROITE passe par tous les haleurs d'une file.
- `placePorteur(buveur: { at, yaw, taille }, coteBuveur = 1, cotePorteur = 1, angle = 95): { at, yaw }`.
- `Etape = { de: number; action; fondu?: number } & options` et `sequence={[…]}` : enchaîne des actions sur l'horloge `f` (fondu de 8 images, avances cumulées). `poseSequence`, `mixPose`, `poseHumain` exportés. Dans une `sequence`, `instants` et `cles` sont en images locales DE L'ÉTAPE (f − de).
- `retard` (images) : joue la POSTURE à f − retard sans décaler le déplacement (file « en vague », solidaire de la corde).
- `pente` (degrés) : l'avance monte avec la pente, le corps reste d'aplomb. Donner `at` SUR la pente.

Objets tenus (dessinés par l'action ; utilisables seuls) : `LevierBois` (origine au point d'appui, +Z vers le bec), `CiseauCuivre` (pointe, +Y vers la tête), `MailletBois` (poigne, +Y), `PicPierre` (main basse, +Y le long du manche, pointe vers −Z), `JarreTerre` (centre de la panse, +Y vers le col), `PanierDePains` (centre du fond ; prop `secoue` en degrés). Dimensions : `LEVIER`, `CISEAU`, `MAILLET`, `PIC`, `JARRE`, `PANIER`.

## 3. Silhouettes (`src/blocs/persos/Silhouettes.tsx`)
`<Silhouette f type at yaw taille graine instants periode contreJour cote bras lache tourne appuiY />`
- `type: 'haleur' | 'levier' | 'jarre' | 'panier' | 'marcheur' | 'accelere'`. Quatre pavés (jambes, pagne, buste, grosse tête) + bras + objet. Elles ont maintenant le même grain de pixels que l'ouvrier détaillé, des yeux blancs à pupille, des pectoraux esquissés : elles se mêlent aux détaillés dans une même file. Taille 1 = 1,82 (`SILHOUETTE_HAUTEUR`), tête de 0,6 (`SILHOUETTE_TETE`).
- `instants` / `periode` : les MÊMES que l'ouvrier détaillé. `contreJour` 0 → 1. `cote` (haleur) : ±1 = les deux mains du côté de la corde, 0 = un bras de chaque côté. `bras={false}` : foule très lointaine.
- **`lache?: number`** (haleur) : image locale où il lâche la corde, se redresse en s'étirant, écarte les coudes (mains sur les hanches) et lève la tête (S11) ; `tourne` = lacet de la tête levée.
- **`appuiY?: number`** (levier) : comme l'ouvrier détaillé.
- Une silhouette ne se déplace pas seule : déplace `at` (`SILHOUETTE_VITESSE` = 0,034 bloc/image, pas de `SILHOUETTE_PAS` = 12 images) ou utilise la file. `ACCELERE_SAUT` = 5, `ACCELERE_BOND` = 0,5. `SILHOUETTE_CORDE` = { x: 0,3, y: 0,79 }, `SILHOUETTE_LEVIER` = { appui, arriere: 1,45, bec: 0,3 }.
- `texturesSilhouette(graine, contreJour): { peau, lin, tex: { face, cote, dessus, peau, torse, lin } }` : pour dessiner ses propres pavés dans le même style.

`<FileSilhouettes f de vers n type decalage retard yaw instants periode pas glisse taille graine desordre contreJour cote bras lache tourne appuiY />` : N hommes de `de` à `vers`, ils regardent vers `vers`. `type` peut être une liste répétée. Si tous sont des `haleur`, la file AVANCE de `pas` par à-coup (loi `avanceCorde`). Si `de` et `vers` ne sont pas à la même hauteur, la file monte avec la pente en avançant. `decalage` (défaut 4) : retard de posture entre voisins, le premier (`de`) à l'heure ; **négatif : c'est `vers` (la tête de file) qui est à l'heure**. **`retard`** : retard de posture de toute la file, sans décaler son avance.

## 4. Exemple (S09 puis S10 : c'est le code de `planS09` et `planS10` du test)
```tsx
const mot = (m: string) => motDe('L10', m) - SHOTS.S10.from;        // images LOCALES
const aCoup = mot('mobilis'), tBoit = mot('nourris') - 10, tFier = mot('esclaves') - 4;
const kBoit = { prend: 10, boit: 16, finBoit: 29, essuie: 30, rend: 40 };
const suite: Etape[] = [
  { de: 0, action: 'tireCorde', cote: -1, instants: [aCoup], meneur: true },
  { de: tBoit, action: 'boit', cote: -1, cles: kBoit },
  { de: tFier, action: 'fierte', cote: -1, tourne: 56, cles: { tourne: 2, hoche: 12, reprend: 60 } },
];
const av = avanceCorde(l, [aCoup]);                                  // traîneau, cordes, files
const A: V3 = [xT + 0.3 + CORDE.x, sol, zTete];                      // file côté +X : corde à sa droite (cote −1)
const por = placePorteur({ at: [A[0], A[1], A[2] + avanceCorde(1000, [aCoup])] }, -1, 1);
<Humain f={l} sequence={suite} tenue="ouvrier" graine="g0" physique="hemi" at={A} />
<Humain f={l} retard={3} action="tireCorde" tenue="ouvrier" graine="g1" at={[A[0], sol, zTete - 1.3]} cote={-1} instants={[aCoup]} />
<FileSilhouettes f={l} type="haleur" n={4} de={[xT + 0.6, sol, zTete - 6.5]} vers={[xT + 0.6, sol, zTete - 2.6]}
  instants={[aCoup]} decalage={-3} retard={6} cote={-1} contreJour={0.3} />
<Humain f={l} action="porteur" tenue="ouvrier" graine="mer" at={por.at} yaw={por.yaw} cote={1}
  cles={{ arrive: tBoit + 6, tend: tBoit + 9, lache: tBoit + kBoit.prend, reprend: tBoit + kBoit.rend }} />
const tete = mainsCorde({ f: l, at: A, cote: -1, sequence: suite });
<Corde points={[rep.attacheGauche, [rep.attacheGauche[0], sol + CORDE.y, zTete - 6.6 + av], tete.avant]} f={l} aCoups={[aCoup]} />
<Traineau position={[xT, sol, zT + av]} charge="notre" />
```
Règles de pose : les cordes partent à ±0,3 de l'axe du traîneau (`reperesTraineau`), un détaillé se tient à `CORDE.x` = 0,27 de SA corde (file extérieure : x = ±0,57, `cote` du côté du traîneau), une silhouette à 0,3. Le `lache` du porteur = le `prend` du buveur, son `reprend` = le `rend` du buveur. Le porteur arrive du côté opposé à la caméra (sinon on le voit de dos) : laisse-lui la place en décalant d'un rang la tête de l'autre file.

## 5. Images de contrôle (`out/blocs/pyramide/ouvrier/`)
- Banc d'essai : `ouvrier_test.mp4`, `ouvrier_planche.png`, images pleine taille `cles/f010…f290.png` (f010 trois ouvriers, f031-f044 corde, f068-f075 levier, f095 dégage, f112-f148 gag du bloc, f158-f163 ciseau, f181-f187 pic, f204-f240 porteur et boit, f256 fierté main sur la corde, f272 mains sur les hanches, f290 silhouettes).
- Plans « réalisateur » au vrai minutage, avec les vrais `Traineau`, `Corde`, `BlocPierre`, `PoseDuBloc` : `plans/S09_planche.png`, `S09_cles.png`, `S09_f84.png`, `S09.mp4` ; `plans/S10_planche.png`, `S10_cles.png`, `S10.mp4` ; `plans/S06_planche.png`, `S06_cles.png`, `S06.mp4` ; `plans/S11_planche.png`, `S11.mp4` ; `plans/S01_planche.png`, `S01.mp4` ; `plans/pente_planche.png`, `pente.mp4`.
- Détails : `tire_controle.png`, `levier_controle.png`, `pic_controle.png` (24 images consécutives), `taille_controle.png`, `boit_controle.png`, `silhouettes_controle.png`. Régression vidéo 1 : `avant/`, `c3/barrage/`. État avant contrôle : `c0/*.png` ; itérations : `c1/`, `c2/`, `c3/`.
- Rendre un plan : `--props='{"plan":"S09"}'` (S01, S06, S09, S10, S11, pente). Une action seule : `--props='{"essai":"pousseBloc"}'` (toute action, `trio`, `silhouettes`, `foule`, `boitFierte` ; + `"vue":"face"|"profil"|"proche"|"dos"|"haut"`, `"soir":true`, `"cam":[px,py,pz,cx,cy,cz,focale]`). Sous PowerShell, écrire les props dans un fichier .json et passer son chemin.

## 6. Contrôle
**Note : 6,5 / 10 à la reprise, 8 / 10 après corrections.**

Vérifié et jugé bon sans y toucher : tenue juste ; visage attachant et lisible ; gag du bloc (au minutage réel de S06, 94 images, il tient entier) ; ciseau et maillet ; marche ; porteur et jarre ; objets dans les mains ; instants pilotables par props ; fonctions pures (ni `Math.random`, ni `Date`, ni `useFrame`) ; textures et matières en cache ; vidéo 1 intacte.

Corrigé :
1. **Pic** : au rebond, la tête de pierre sautait en une image du sol au visage et le masquait. Le manche tourne maintenant sur un arc.
2. **Levier** : deux appuis rapprochés faisaient sauter la poutre (le dernier instant écrasait l'autre) ; impossible de pousser un bloc posé sur un traîneau (appui fixé au sol) → `appuiY`. Tenue moins figée.
3. **Haleur** : il était accroupi (jambes invisibles) et plongeait la tête (on ne voyait que des cheveux). Hanches relevées, jambe arrière tendue, visage visible pendant l'effort.
4. **Fierté** : la corde traversait le bras pendant ; la main reste dessus.
5. **Silhouettes** : aplats « jouet » à deux points d'yeux, têtes énormes vues d'en haut, jarre orange vif → grain de pixels, vrais yeux, tête réduite, jarre brun-rouge. Manquaient pour S11 (`lache`), pour la vague d'une file mixte (`retard`, `decalage` négatif), pour la pente de S07.
6. **Pente** (S07) : option `pente`, repères compris.
7. Six plans du storyboard montés dans le test avec les vrais objets et `motDe` : l'API suffit pour S01, S06, S07, S09, S10, S11.

Ce qui reste faible, et comment le contourner :
- **Contre-jour** (`DESERT_SOIR`, caméra face au soleil) : la peau brune tombe presque au noir, les visages se perdent (`c1/S10.png`). Filmer du côté éclairé, ou ajouter une lampe d'appoint chaude côté caméra, comme dans `planS11` : `<pointLight position={…} color="#ffcf9a" intensity={7} distance={12} decay={1.3} />` (`plans/S11_planche.png`).
- **Jambes courtes** : à la corde, pendant l'élan, le pagne descend presque au sol. De face on lit surtout des têtes ; **de profil ou de trois quarts le geste se lit bien mieux** (`plans/pente_planche.png`).
- **S10 est serré** : entre « nourris » (image 56) et « esclaves » (91), il faut prendre la jarre, boire, s'essuyer, la rendre. Ça tient avec `{ prend: 10, boit: 16, finBoit: 29, essuie: 30, rend: 40 }`, mais il n'a pas le temps de reprendre la corde avant la coupe (109) : couper sur le sourire, ou demander 12 images à l'assemblage.
- Pendant qu'il boit, le bras côté caméra cache son visage une douzaine d'images.
- `fierte` suppose une corde à la hanche du côté `cote` ; sans corde, sa main tient le vide.
- `pousseBloc` suppose un bloc de 1 de haut, face à 0,5 devant le pivot. `porteur` n'a pas de marche de départ.
- `retard` : pendant les 7 images de l'élan, les pieds du haleur retardé glissent de quelques centimètres.
- Levier avec `appuiY` 0,4 : la poutre flotte de quelques centimètres au-dessus du bord du plateau.
- Silhouettes : pas de jambes séparées ; de dos ce sont des pavés bruns. En dessous de 6 blocs de la caméra, mettre des `Humain`.
- **Pour l'agent convoi** : `objets/convoi/SilhouetteHaleur.tsx` recopie l'ANCIEN dessin de mes silhouettes (aplats, tête de 0,66), alors que `Convoi.tsx` utilise ma `Silhouette` de levier, maintenant texturée : les deux ne sont plus assorties. Reprendre `texturesSilhouette(graine, contreJour)` et `SILHOUETTE_TETE`. Il importe aussi `_ouvrier` (interne, conservé tel quel).
- Le traîneau, la corde et le bloc ne sont pas dessinés par mes actions. `PanierDePains` (tenu) est distinct du `PanierPains` de l'agent objets.
