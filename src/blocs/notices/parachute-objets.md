# Brique « objets du parachutage » (vidéo 3, les castors parachutés)

Dossier : `src/blocs/parachute/objets/`. Un seul import : `from '../objets'` (ou `'../../objets'` depuis `chapitres/cn/`).
Test : `src/blocs/parachute/tests/TestObjets.tsx` (composition `ParachuteTestObjets`, 300 images : ciel, atterrissage, tas, caisse seule + ampoule).
Tout est fonction pure des props (ni hasard, ni `useFrame`). Unités monde, angles en DEGRÉS, rotations YXZ comme `Joint`. `V3 = [x, y, z]`.

## 1. Caisse
`import { Caisse, CAISSE, REPERES_CAISSE, attachesCaisse, pointCaisse } from '../objets'`

Bois clair, deux moitiés GAUCHE / DROITE articulées au bas des flancs, plancher fixe sur deux patins, deux sangles, trous d'aération, fenêtre sur le devant (la tête du castor s'y voit même caisse fermée). Elle s'ouvre comme une valise : chaque moitié tombe de son côté, le castor reste au milieu face à +Z. Origine : AU SOL sous le centre du plancher ; le devant regarde +Z.

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `position` | `V3` | `[0,0,0]` | point au sol sous le centre |
| `lacet` | `number` | `0` | rotation autour de Y |
| `rotation` | `V3` | — | [tangage, lacet, roulis], prioritaire sur `lacet` |
| `ouverture` | `number \| [gauche, droite]` | `0` | 0 = fermée, 1 = flancs à plat (96,4°) ; bornée à 0…1 |
| `ecrase` | `number` | `1` | écrasement à volume constant (0,82 au contact) |
| `sangles` | `boolean` | `true` | sangles, boucles, anneaux |
| `detail` | `'pres' \| 'loin'` | `'pres'` | `'loin'` = un pavé de planches (pas de `children`) |
| `echelle` | `number` | `1` | |
| `children` | nœud | — | posé sur le plancher : origine `REPERES_CAISSE.plancher`, regarde +Z |

`CAISSE` : `largeur 1.375`, `hauteur 1.25`, `profondeur 1.125`, `planche 0.0625`, `plancher 0.125`, `seuil 0.5` (bas de la fenêtre), `linteau 1.0625` (haut), `fenetre 1.0` (largeur), `angleOuvert 96.4`.
`REPERES_CAISSE` (repère de la caisse) : `plancher [0, 0.125, 0]`, `assise [0, 0.125, -0.12]`, `fenetre [0, 0.78, 0.5625]`, `seuil [0, 0.5, 0.53]`, `centre`, `dessus [0, 1.25, 0]`, `charniereGauche`, `charniereDroite`, `interieur [1.25, 1.0625, 1.0]` (volume libre).
`attachesCaisse(ouverture?)` → les 4 anneaux du couvercle (ils suivent l'ouverture). `pointCaisse(local, position, lacet)` → point du monde.

Pour le castor assis : hauteur libre 1,06 au-dessus du plancher, fenêtre de 1,0 × 0,56 dont le bas est à 0,375 au-dessus du plancher, façade à z = +0,56, fond à z = −0,5. La queue doit être repliée (sinon elle traverse le fond).

## 2. CaisseParachute (la vedette)
`import { CaisseParachute, ParachuteLoin, PARACHUTE, poseSuspendue, TOILE } from '../objets'`

Origine : le point où pend le dessous de la caisse à la verticale de la toile (= le point de contact à l'atterrissage). La toile est le point fixe du balancier.

| Prop | Type | Défaut | Rôle |
|---|---|---|---|
| `position`, `lacet`, `echelle` | | | |
| `f` | `number` | `0` | image : la toile respire et ondule |
| `ouverture` | `number \| [g, d]` | `0` | ouverture de la caisse |
| `gonflement` | `number` | `1` | 0 = en torche, 1 = gonflée, 1,15 = dépassement du pop |
| `balancement` | `number \| [gaucheDroite, avantArriere]` | `0` | degrés ; positif = la caisse part vers +X (ou +Z) |
| `balancementCaisse` | idem | `0,7 × balancement` | angle propre de la caisse (retard) |
| `affaissement` | `number` | `0` | 0 = en l'air, 1 = toile étalée au sol à côté de la caisse |
| `cote` | `[x, z]` | `[-0.75, -0.66]` | direction où la toile retombe (arrière gauche) |
| `solToile` | `number` | `0` | hauteur du sol sous la toile affaissée, relative à l'origine |
| `ecrase` | `number` | `1` | écrasement de la caisse |
| `respiration`, `ondulation` | `number` | `1` | amplitudes (0 = aucune) |
| `diametre` | `number` | `5.6` | diamètre de la toile (≈ 4 largeurs de caisse) |
| `hauteurToile` | `number` | `5.6` | hauteur du bord de la toile au-dessus du dessous de la caisse (raccourcir pour un cadrage serré) |
| `epaisseurSuspentes` | `number` | `0.03` (`0.06` de loin) | |
| `detail` | `'pres' \| 'loin'` | `'pres'` | `'loin'` : toile 9 colonnes, caisse en pavé, 4 suspentes |
| `graine` | `number` | `0` | désynchronise deux toiles |
| `children` | nœud | — | le castor, sur le plancher (suit tout) |

`ParachuteLoin` = `CaisseParachute` avec `detail="loin"` (ribambelle : 1 maillage instancié + 9 petits maillages).
`poseSuspendue({ position, lacet, balancement, balancementCaisse, affaissement, hauteurToile, echelle, … })` → points MONDE `{ base, rotation, centre, toile, sommet }` (viser avec la caméra, projeter un calque 2D, accrocher une étiquette).
`PARACHUTE` : `anneau 2.1`, `hauteurToile 5.6`, `hauteurTotale 7.65`, `cote`, `distanceAuSol 4.3`. `TOILE` : `diametre 5.6`, `fleche 2.05`, `suspentes 8`.
`Toile` seule (`gonflement, affaissement, f, respiration, ondulation, graine, diametre, detail`), `attachesToile(forme, n)`, `sommetToile(forme)` sont aussi exportés.

## 3. Aides de mise en scène (descente.ts)
```ts
type OptionsDescente = {
  depart: V3; arrivee: V3;        // dessous de la caisse : en l'air, puis point de contact
  debut: number; contact: number; // images
  pop?: number;                   // image du pop (absent = toile déjà gonflée)
  chuteLibre?: number;            // part de hauteur perdue avant le pop (0,35)
  amplitude?: number;             // degrés (8)
  periode?: number;               // images (62)
  phase?: number; retard?: number;// retard de la caisse (5 images)
  ouvre?: boolean;                // la caisse s'ouvre au sol (true)
  delaiOuverture?: number;        // contact → clac (3)
  delaiAffaissement?: number;     // contact → début d'affaissement (2)
  dureeAffaissement?: number;     // 40
  ouvertureEnVol?: number;        // 0
  graine?: number;
};
etatDescente(f, o) → { props, phase, auSol, hauteur, vitesse }
propsDescente(f, o) → props + f           // <CaisseParachute {...propsDescente(f, o)}>
instantsDescente(o) → { debut, pop, redresse, contact, clac, aPlat, finOuverture, debutAffaissement, toileAuSol, finAffaissement }
ribambelle({ nombre, de, a, solDe, solA, debut, intervalle, duree, chute?, dispersion?, graine? }) → OptionsDescente[]
gonflementPop(t)   // t images depuis le pop → 0 … 1,17 … 1
ouvertureClac(t)   // t images depuis le clac → 0 … 1, deux rebonds (7 images de chute)
ecraseContact(t)   // t images depuis le contact → 1,05 … 0,82 … 1,07 … 1
```
`phase` : `'attente' | 'chute' | 'pop' | 'descente' | 'contact' | 'ouverture' | 'repos'`. Le balancement s'éteint sur les 16 images avant le contact ; la moitié droite part 2 images après la gauche. Sons : `contact` (choc), `clac`, `aPlat` (les flancs touchent le sol), `toileAuSol`.

Exemple (atterrissage complet) :
```tsx
const D: OptionsDescente = { depart: [-2.6, sol + 9.5, 0.4], arrivee: [0, sol, 0], debut: 108, contact: 136 };
const ins = instantsDescente(D);
<CaisseParachute {...propsDescente(f, D)}>
  <Castor f={f} action="…" />
</CaisseParachute>
<Poussiere f={f} origine={[0, sol + 0.04, 0]} depart={ins.contact} anneau={0.62} quantite={60} sol={sol} />
// caméra : shake(cam, f, ins.contact, 0.07, 9, 8)
```
En plein ciel (plan long) : `{ depart: [0, 66, 0], arrivee: [3, 30, 0], debut: -300, contact: 1100 }` donne une descente lente ; la caméra suit `poseSuspendue({ position: etat.props.position }).centre` pour que la caisse se balance DANS le cadre.

## 4. Avion
`import { Avion, REPERES_AVION, pointAvion, passageAvion } from '../objets'`

Bimoteur des années 1940 (aile basse, deux moteurs en étoile, double dérive), aluminium et rouge brique. Origine : centre du fuselage ; nez vers +Z à cap 0. Envergure 12,6, longueur 8,35.
Props : `position`, `cap` (0 = +Z, 90 = +X), `tangage` (positif = nez en l'air), `roulis` (positif = l'aile côté +X monte), `f` (hélices, vibration des moteurs), `vitesseHelices` (47°/image), `trappe` (0…1, trappe ventrale), `echelle`.
`REPERES_AVION` : `trappe [0, -0.85, -1.7]`, `heliceGauche`, `heliceDroite`, `nez`, `queue`, `envergure`, `longueur`. `pointAvion(local, propsAvion)` → monde.
`passageAvion(f, { de, a, debut, fin, trappe?: [ouvre, ferme], echelle?, graine? })` → props prêtes (`<Avion {...passageAvion(f, o)} />`) : ligne droite non bornée, houle, roulis et tangage qui vivent. Point de largage à l'image n : `pointAvion(REPERES_AVION.trappe, passageAvion(n, o))`.

## 5. TasParachutes
`import { TasParachutes, REPERES_TAS, pointTas, instantsTas } from '../objets'`

63 paquets (sacs kaki sanglés, toiles blanches pliées) en pyramide de 8 étages (4,9 × 2,0 × 3,4 de haut) + un ballot de toile claire devant, dont la face avant (2,1 × 0,7) reçoit le tampon « SURPLUS · 1945 ». Origine au sol, au centre ; il dégringole vers +Z.
Props : `position`, `lacet`, `degringole` (0…1), `f` (le haut vacille, de plus en plus fort quand la chute approche), `vacille` (1), `ballot` (true), `children` (collé sur la face du ballot, origine `REPERES_TAS.tampon`), `echelle`.
`REPERES_TAS` : `largeur`, `profondeur`, `hauteur 3.36`, `tampon` (centre de la face, normale +Z), `tamponTaille [2.1, 0.7]`, `enseveli` (où se tient le garde : z ≈ 3,1), `hauteurEboulis 0.84`, `finEboulis`, `sommet`. `pointTas(local, position, lacet, echelle)`.
`instantsTas(debut, fin)` → `{ vacille, premier, grosDuTas, dernier, pose }` pour `degringole = (f − debut) / (fin − debut)`. Durée conseillée : 35 à 45 images.

## 6. Ampoule
`import { Ampoule, allumageAmpoule } from '../objets'`
Props : `position` (centre du verre), `allume` (0…1), `f` (flotte, dodeline, rayons qui palpitent), `echelle` (1 = 0,7 de haut), `rotation`, `rayons` (true), `lumiere` (1 ; lampe ponctuelle, 0 = aucune).
`allumageAmpoule(t)` → `{ allume, echelle }` : surgit avec dépassement, clignote deux fois, reste allumée à t ≥ 11. `<Ampoule {...} allume={a.allume} echelle={a.echelle} />`.

## 7. Autres exports
`Segment` (pavé fin entre deux points), `Fil` (fil tendu ou pendant : `mou`, `sol`), `texPlanches`, `texToile`, `BOIS_CAISSE`, `matiereBoisCaisse`.

## Limites connues
- La pose « assis dans la caisse » n'est pas dans cette brique : le test cale le castor existant (`idle`) sur le plancher ; sa queue traverse le fond de la caisse (invisible de face).
- Les moitiés s'ouvrent à gauche et à droite (pas avant / arrière) : la caméra doit rester devant ou de trois quarts. Ouvertes, elles occupent 1,2 de chaque côté : rien ne doit s'y trouver.
- `ouverture` est bornée à 1 ; le rebond vient de `ouvertureClac`. Moitiés ouvertes sur un sol qui n'est pas plat : elles flottent ou s'enfoncent.
- Toile : colonnes de pavés (346 de près, 61 de loin), un maillage instancié recalculé à chaque image. Sans `f` elle est immobile. En torche (`gonflement` < 0,3) c'est un faisceau étroit, à ne montrer que quelques images.
- Affaissement : la toile bascule vers `cote` et passe haut dans le cadre vers le milieu (elle peut couper le champ d'une caméra placée de ce côté) ; au sol elle est posée à `solToile`, sans épouser le relief. Suspentes sans collision.
- Balancement au-delà de 25° : les suspentes restent droites, la toile ne se déforme pas.
- Toile blanche sur ciel clair : peu de contraste près de l'horizon ; cadrer sur le bleu ou devant un nuage plus sombre, une montagne.
- Avion : aplats de couleur sans texture pixel, fait pour être vu de dessous et de loin (pas de gros plan). Pas de train d'atterrissage.
- Tas : les paquets tombés peuvent se chevaucher un peu ; le ballot ne tombe pas ; l'éboulis suppose un sol plat et libre jusqu'à z ≈ 6,2. Le tampon lui-même (texte) n'est pas dessiné : calque 2D projeté sur `REPERES_TAS.tampon`, ou `children`.
- Ampoule : ses rayons sont dans le plan XY (elle fait face à +Z) ; allumée, elle déborde dans le halo du look.

## Images de contrôle (`out/blocs/parachute/objets/`)
`final/objets.mp4`, `final/planche.png` (une image sur dix), `final/0.png`, `70.png`, `141.png`, `188.png`, `215.png`, `285.png` ; itérations `it1/`, `it2/` (`pA.png`, `pB.png`, `pC.png`).
