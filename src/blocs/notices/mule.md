# Mule de bât — `src/blocs/persos/Mule.tsx` (+ `persos/mule/`)

Mule en blocs, robe brune, museau clair, grandes oreilles mobiles, gros yeux EN RELIEF qui peuvent jaillir de la tête, naseaux et mâchoire animés, bât de bois à croisillons (tapis rouge, sangles) avec deux emplacements de caisse. Tout est fonction pure de l'image locale `f`. Banc d'essai : `ParachuteTestMule` (`src/blocs/parachute/tests/TestMule.tsx`).

## Repère et taille
- Elle regarde +Z à `yaw` 0 ; pivot `at` au sol sous le milieu du corps. **+X local = SON flanc gauche** (à droite de l'écran vue de face). `cote: 1` = flanc +X, `cote: -1` = flanc −X.
- À `taille` 1 : dos à 1,6, sommet de la tête vers 2,3 (oreilles 2,8), 2,7 du nez à la queue, 0,8 de large (2,6 avec les deux caisses par défaut).

## Composant
```tsx
<Mule
  f={imageLocale}            // 0 = début de l'action
  action="gag"               // 'repos' (défaut) | 'marche' | 'arret' | 'renifle' | 'stupeur' | 'rue' | 'detale' | 'gag'
  at={[x, y, z]} yaw={90} taille={1} graine="mule"
  cote={1}                   // flanc dont elle regarde / renifle la caisse (défaut 1)
  regard={[x, y]}            // facultatif, −1..1 : impose le regard, tourne un peu la tête
  caisseGauche={<Caisse />}  // nœud posé sur le flanc +X ; son origine = CENTRE DU DESSOUS de la caisse
  caisseDroite={<Caisse />}  // flanc −X
  tailleCaisse={[0.8, 0.7, 0.9]} // dimensions (X, Y, Z) des caisses posées : règle écartement, plateaux, sangles
  sangles                    // sangles de cuir autour des caisses (défaut true)
  bat                        // bât et harnais (défaut true)
  poussiere={[...couleurs]}  // ou false pour la couper (défaut COULEURS_POUSSIERE_MULE)
  phase={0}                  // décalage de phase de la marche (images)
  avant={20}                 // 'gag' : images de marche avant l'arrêt (défaut 0)
  etapes={{ stupeur: 36 }}   // 'gag' : pour déplacer une étape (défaut GAG)
/>
```
Les caisses passées en props sont dans le repère du bât : elles suivent tous les mouvements (roulis à la marche, décollement à la ruade, ballottement au galop). L'axe +Z de la caisse = l'avant de la mule.

## Actions
| Action | Ce qu'elle fait | Repères exportés |
|---|---|---|
| `repos` | debout, un postérieur au repos, clignements, oreilles qui chassent les mouches, queue, s'ébroue toutes les 96 images | — |
| `marche` | pas lourd à quatre temps, tête basse qui balance, oreilles molles, œil las ; AVANCE | `MARCHE_CYCLE` 34, `MARCHE_VITESSE` ≈ 0,0236 unité/image |
| `arret` | la marche s'éteint, la charge pousse, une oreille pivote, la tête se tourne vers la caisse `cote` (avec dépassement) | `ARRET = { pose: 10, tourne: 19, duree: 20 }` |
| `renifle` | tête tournée, s'allonge vers la caisse, coups de nez, naseaux dilatés, œil qui se plisse (boucle) | `RENIFLE_CYCLE` 9 |
| `stupeur` | anticipation (se tasse, yeux plissés, oreilles couchées) puis yeux exorbités, oreilles dressées, gueule ouverte, queue en l'air, traits de surprise ; reste figée en tremblant | `STUPEUR = { sursaut: 5, duree: 18 }` |
| `rue` | se tasse, bascule sur les épaules, double détente des postérieurs, caisses qui décollent, retombe en s'écrasant (boucle) | `RUE = { appel: 5, detente: 10, sommet: 14, impact: 20, duree: 27 }` |
| `detale` | pattes qui moulinent sur place 5 images, puis galop affolé ; AVANCE vite | `DETALE_PATINE` 5, `GALOP_CYCLE` 8, `DETALE_VITESSE` 0,24 unité/image |
| `gag` | tout l'enchaînement : (marche `avant` images) → arrêt → renifle → stupeur → une ruade → détale | `GAG = { renifle: 18, stupeur: 42, rue: 60, detale: 82 }` (images depuis le début de l'arrêt) |

Le cœur du gag (renifle → yeux exorbités → ruade → départ) tient entre `avant + 18` et `avant + 95`, soit environ 2,5 s ; pour le raccourcir, rapprocher les étapes avec `etapes` (ex. `{ stupeur: 30, rue: 44, detale: 66 }`). Pour caler la stupeur sur un mot : `avant = imageDuMot − GAG.stupeur − STUPEUR.sursaut` (dans le repère local du plan).

Pour enchaîner soi-même deux actions : passer de `marche` à `arret` avec `phase` = nombre d'images déjà marchées, et ajouter soi-même l'avancée déjà faite à `at`. Le plus simple reste `gag`.

## Fonctions et constantes
```ts
deplacementMule(action, f, { avant?, etapes? }): number   // avancée le long de +Z local (à multiplier par taille) ; <Mule> l'applique déjà
reperesMule({ f, action, at, yaw, taille, graine, regard, tailleCaisse, cote, phase, avant, etapes }): {
  caisseGauche, caisseDroite,              // centre du dessous de chaque caisse, MONDE, mouvements compris
  centreCaisseGauche, centreCaisseDroite,  // centre de chaque caisse : cible de caméra pour le castor dedans
  tete, nez, dos, sol                      // centre de la tête, bout du nez, milieu du dos, pivot au sol (avancée comprise)
}
poseMule(action, f, graine?, options?): PoseMule          // la pose brute
poussiereMule(action, f, options?, couleurs?): Cube[]     // la poussière seule (repère de la mule, avant avancée)
CAISSE_BAT = [0.8, 0.7, 0.9]                              // caisse prévue par défaut
BAT_PLATEAU_Y = 0.98                                      // hauteur du dessous des caisses
emplacementBat(cote, caisse = CAISSE_BAT): V3             // repère de la mule au repos, taille 1
EMPLACEMENTS_BAT = { gauche: [0.87, 0.98, -0.05], droite: [-0.87, 0.98, -0.05] }
CaisseBoucheTrou                                          // caisse de bois provisoire ({ taille? })
GEOMETRIE_MULE, COULEURS_POUSSIERE_MULE, etapesGag
```

## Exemple (plan S05)
```tsx
const mule = { f: l, action: 'gag' as const, at: [x, sol, z] as V3, yaw: 90, cote: 1 as const, avant: 20 };
const r = reperesMule(mule);            // r.centreCaisseGauche : où cadrer le castor ; r.tete : la tête
<Mule {...mule} caisseGauche={<Caisse />} caisseDroite={<Caisse />} tailleCaisse={[l, h, p]} />
// secousse de caméra : à avant + GAG.stupeur + STUPEUR.sursaut (sursaut) et avant + GAG.rue + RUE.impact (sabots au sol)
```
Mêmes images pour les sons : sursaut, impact, puis début du galop à `avant + GAG.detale + DETALE_PATINE`.

## Conseils de cadrage
- Le visage est sur l'AVANT de la tête : filmer de trois quarts avant, du côté de la caisse reniflée (caméra du côté `cote`), sinon elle tourne la tête dos à la caméra.
- La ruade se lit le mieux de profil ou de trois quarts ; de face, les caisses cachent les postérieurs.
- Soleil du côté de la tête : la face de la tête à l'ombre perd ses yeux.

## Limites connues
- Les sangles et les plateaux sont dimensionnés par `tailleCaisse` : une caisse dont l'origine n'est pas au centre du dessous sera décalée (l'envelopper dans un `Joint`).
- Caisses de plus de 1 de large : la mule paraît petite dessous ; monter `taille` (1,2 à 1,3) plutôt que rétrécir les caisses.
- Pas de locomotion en courbe ni de demi-tour : elle avance tout droit le long de son +Z.
- Les sabots ne suivent pas le relief (sol plat sous elle) ; la poussière retombe à la hauteur de `at`.
- `rue` et `detale` : pas de clignement (yeux exorbités en permanence) ; `stupeur` tenue plus de 2 s devient répétitive (tremblement seul).
- Les genoux et les jarrets plient dans le même sens (lecture « blocs », pas d'anatomie).
- La poussière dépend de `src/blocs/pyramide/objets/particules.tsx` (brique de la vidéo 2).

## Gestes ajoutés par la vidéo 8 (Chicago)
Prop `geste` (le type de `action` est inchangé) : `geste="embourbee"` (enfoncée de 0,9 sous `at` posé à la surface de la boue, se débat pendant `avant` images, puis tourne la tête vers `cote`, blasée) et `geste="tireCharge"` (marche lente et lourde ; point d'attache de la corde : `reperesMule(...).palonnier` ; mettre `bat={false}` pour l'atteler). Code : `src/blocs/persos/mule/chicago.ts`. Détail et limites : `notices/persos-chicago.md`.
