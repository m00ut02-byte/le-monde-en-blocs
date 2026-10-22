# Rapport « sons » — bibliothèque sonore et musique de la vidéo « la Grande Pyramide »

État : TERMINÉ (reprise du travail interrompu : le script du premier agent était complet mais n'avait jamais produit de fichier ; je l'ai lancé, mesuré, corrigé et complété). 51 bruitages + la musique et ses 4 pistes, tout en synthèse locale.

## Fichiers
- Script unique, relançable : `audio/pyramide_sons.py` (environ 1 min 30 pour tout).
- Sons : `public/blocs/pyramide/son/*.wav` (48 kHz, 16 bits, stéréo).
- Catalogue : `src/blocs/pyramide/sons.json`.
- Contrôles : `out/blocs/pyramide/son_controle/` (planches PNG, mesures, fichiers d'écoute).
- Je n'ai touché à aucun autre fichier. `npx tsc --noEmit -p .` passe.

## Le catalogue `sons.json` (API)
Chaque entrée : `{ fichier, duree_s, description, plans, categorie, lufs_m_max, lufs_i, crete_vraie_dbfs, gain_db_conseille, repere_s?, boucle?, experimental? }`.
- `fichier` : chemin relatif à `public/` (pour `staticFile(...)`), par exemple `blocs/pyramide/son/toc_a.wav`.
- `gain_db_conseille` : gain de départ pour le mixage (voix à −16 LUFS). Les fichiers sont normalisés fort (crête vers −1 dBFS) : ne jamais les jouer à 0 dB sans ce gain.
- `repere_s` : instants utiles À L'INTÉRIEUR du fichier, en secondes.
- `boucle: true` : la fin enchaîne sans couture sur le début.
- Clés spéciales : `_musique` (voir plus bas) et `_info`.

Règle de calage pour un repère de chapitre (`Cue` de `timing.ts` : `{ id, image, son, gain_db?, note? }`, `son` = nom du catalogue) :
- son « impact à 0,0 s » (tous les chocs) : `image` = image de l'impact ;
- son « caler la FIN » (`glisse_bloc`, `tics_roulement`, `riser_arete`) : `image` = image d'arrivée − `Math.round(duree_s * 30)`.

```ts
import sons from '../sons.json';
import { motDe, SHOTS, type Cue } from '../timing';

const fToc = motDe('L01', 'posé'); // image de l'impact
const im = (s: number) => Math.round(s * 30);
export const CUES_C1: Cue[] = [
  { id: 'c1_racle', image: fToc - 33, son: 'traineau_racle_a', note: 'dernier à-coup avant la pose' },
  { id: 'c1_han', image: fToc - 33, son: 'han_equipe_a' },
  { id: 'c1_glisse', image: fToc - im(sons.glisse_bloc.duree_s), son: 'glisse_bloc', note: 'finit pile sur le toc' },
  { id: 'c1_toc', image: fToc, son: 'toc_a', note: 'LEITMOTIV' },
  { id: 'c1_recul', image: motDe('L01', 'toutes') - 9, son: 'whoosh_recul' },
  { id: 'c1_amb', image: SHOTS.S01.from, son: 'ambiance_chantier', note: 'fond très bas, boucle' },
];
```

## Les sons (nom du catalogue, durée, usage prévu)

### 1. Le leitmotiv
| Nom | Durée | Usage |
|---|---|---|
| `toc_a`, `toc_b`, `toc_c` | 1,15 s | Le bloc se cale. Impact à 0,0 s. S01 « posé » ; S02 sur « 10 », « jour, », « jours. » (alterner a, b, c) ; partout où un bloc se pose. Les trois prises ont la même sonie. |
| `toc_court_a`, `_b`, `_c` | 0,32 s | Version courte et légère, enchaînable jusqu'au roulement. S03 si l'on pose les coups un à un ; S11 arrêt du traîneau au pied du mur. |
| `toc_accelere` | 2,33 s | L'accéléré de S03 TOUT FAIT : 13 coups de plus en plus serrés (intervalles de 0,40 s à 0,06 s) puis roulement qui enfle. Poser le DÉBUT sur la coupe de S03 (image 215) ; il finit à 1,83 s = le mot « tradition » (image 270), où l'on pose `ding`. Instants : `repere_s.coups`. Recalculé depuis le minutage. |
| `toc_final` | 2,30 s | Gros « toc » du compteur qui se bloque (S04). Impact à 0,0 s. |

### 2. Le chantier
| Nom | Durée | Usage |
|---|---|---|
| `traineau_racle_a` / `_b` | 0,90 / 1,15 s | À-coup du traîneau qui racle la roche (0,45 s / 0,7 s de mouvement, puis petit coup d'arrêt). S01, S02, S07 « rythme », S09, S10, S11. |
| `glisse_bloc` | 0,42 s | Le bloc glisse du traîneau : enfle et finit PILE au bout du fichier. Caler la FIN sur le toc (S01, S02). |
| `bois_frotte` | 0,85 s | Bois sur bois : levier glissé dans son encoche (S05), traîneau vide dégagé (S01, S02). |
| `levier_craque` | 1,10 s | Levier qui plie, craquement à 0,5 s. S05 « bois » (caler 0,5 s sur le décollement), leviers de S01. |
| `corde_grince` | 1,60 s | Trois grincements de corde (0,0 / 0,5 / 0,95 s). S09 mains sur la corde, S07, S10. |
| `corde_grince_court` | 0,60 s | Un seul grincement, sur un à-coup. |
| `maillet_ciseau_a`, `_b`, `_c` | 0,45 s | Maillet de bois sur ciseau de cuivre, mat, sans tintement. Frappe à 0,0 s. S05 carrier du bas et gros plan « cuivre ». |
| `pic_pierre_a`, `_b` | 0,50 s | Pic de pierre sur calcaire, plus sec et plus clair. S05 carrier du haut et « pierre » (le « tic, tac » = maillet / pic en décalé). |
| `eclats_pierre` | 1,40 s | Éclats qui retombent et rebondissent. S05 après les coups ; S01 après le toc (bas). |
| `bloc_decolle` | 1,60 s | Notre bloc se décolle : fissures, CRAC à 0,2 s, coup sourd à 0,24 s, poussière. S05 « bois ». |
| `pieds_patinent` | 1,35 s | Quatre appuis qui dérapent (0,0 / 0,2 / 0,37 / 0,52 s) puis glissade (0,66 à 1,1 s). S06 « 2 à 3 », finir sur « tonnes ». |
| `etiquette_choc` | 0,75 s | Choc sourd et plat d'une étiquette. Impact à 0,0 s. S06 « tonnes », S09. |
| `souffle_poussiere` | 0,90 s | Bouffée de poussière seule. S06, S11, renfort d'un toc. |
| `han_equipe_a`, `_b` | 0,95 s | « Han ! » collectif grave (6 voix). Attaque à 0,0 s. À poser sur chaque à-coup : S01, S02, S07, S09, S10, S11. C'EST LE SON D'ÉQUIPE PAR DÉFAUT. |
| `ho_hisse` | 1,70 s | « Ho… hisse » à formants : « ho » à 0,0 s, « hisse » à 0,62 s (l'à-coup). EXPÉRIMENTAL (`experimental: true`), voir « Qualité ». S09 seulement, et seulement s'il est validé à l'oreille. |
| `foule_effort` | 8,0 s, boucle | Foule à l'effort devinée. S09 pendant le recul, S10 très bas. |
| `ambiance_chantier` | 12,0 s, boucle | Chantier lointain : tocs épars, maillets, voix indistinctes. Fond de S01, S02, S05 à S07, S09 à S11 (pas en S03, S04, S08). |
| `gorgees_eau` | 2,0 s | Trois gorgées (0,05 / 0,47 / 0,88 s) puis « ah » soufflé (1,35 s). S10 « nourris ». |
| `vent_sable` | 10,0 s, boucle | Vent du plateau. Fond de S01, S03, S04, S07, S09, début de S11. |
| `vent_seul` | 9,0 s | Le vent du silence final (pas une boucle) : une rafale se lève dans la première seconde. À démarrer à la coupure de la musique. |

### 3. Le labo (S08)
| Nom | Durée | Usage |
|---|---|---|
| `sable_laboure` | 1,25 s | Patin qui laboure le sable sec, deux à-coups (0,0 et 0,55 s). Couloir sec. |
| `gouttes_sable` | 0,90 s | Quatre gouttes (0,0 / 0,14 / 0,3 / 0,41 s), mates. « mouillant ». |
| `glisse_sable_humide` | 0,85 s | Glissement lisse, sans grain. « divisé ». |
| `ding_resultat` | 1,30 s | Deux notes légères qui montent (0,0 et 0,09 s). « par » (image 851), sur l'arrivée du trait de marimba. |

### 4. L'habillage
| Nom | Durée | Usage |
|---|---|---|
| `tic_compteur_a`, `_b` | 0,22 s | Tic de compteur (clic à 0,007 s). S03 années, S04 un tic par bond. |
| `tics_roulement` | 2,0 s | Tics de plus en plus serrés (14 à 30 par seconde) qui finissent NET : caler la FIN sur `toc_final` ; on peut rogner le début. S04. |
| `tic_verrou` | 0,26 s | Verrouillage du cadre de visée, sec, en deux temps. S04 départ, S05 « NOTRE BLOC », clignotements de S06, S07, S09, S10, S11. |
| `whoosh_bond_a`, `_b`, `_c` | 0,54 / 0,56 / 0,62 s | Bonds de caméra de S04, du plus petit au plus grand ; petit « tup » d'arrêt à 0,34 / 0,36 / 0,42 s. |
| `whoosh_recul` | 1,80 s | Grand souffle (sommet à 1,3 s). S01 recul, S07 panoramique. |
| `tampon_claque` | 0,55 s | Tampon « IL Y A PLUS DE 4 500 ANS ». Impact à 0,0 s. S05. |
| `ding` | 1,80 s | Ding clair (la, dans le ton). S03 « 20 ANS » (image 270), S07 « JUSTE À CÔTÉ ». Le même que la vidéo 1. |
| `question` | 2,60 s | Le grand « ? » : tambour sourd + trois notes de harpe en suspens. S11 « débat » (image 1192). |
| `vague_ravalement` | 0,95 s | Frottement qui descend de l'aigu au médium en 0,6 s (= fin de la voix de L03 → coupe). S03 fin, S04 « blocs ». Recalculé. |
| `riser_arete` | 1,30 s | Montée de S11 : enfle jusqu'à la FIN du fichier et se coupe net. Caler la fin sur l'arrivée en haut (image 1183). Recalculé. |
| `riser_arete_long` | 2,60 s | La même en version longue fixe, si la remontée dure plus longtemps à l'image : caler la fin, rogner le début. |

## La musique
- `musique` (42,5 s, démarre à l'image 0, dure toute la vidéo) + 4 pistes de même gain dont la somme redonne `musique.wav` (écart mesuré −76 dBFS) : `musique_percussions`, `musique_basse`, `musique_melodie`, `musique_nappe`.
- Mesures : −18,9 LUFS intégré, LRA 4,6 LU, crête vraie −1,5 dBFS. Par section : A −19,1, B −18,4, C −20,1, D −20,1, E −18,3, F −17,7 LUFS. `gain_db_conseille` : −5,1 dB (musique vers −24 LUFS).
- Tonalité : ré dorien (S01 à S08, S11), fa majeur (S09, S10). Un mi bémol de passage en S05-S07 donne la couleur d'Égypte, sans gamme « charmeur de serpents ».

| Section | Plans | Secondes (images) | Tempo | Contenu |
|---|---|---|---|---|
| A le métronome | S01-S02 | 0 à 7,17 (0 à 215) | 122 à la noire, pas de 0,5 s | Tambour sur cadre, grand tambour, tambour de bois, claquoirs, hochet ; bourdon de ré. Temps forts = les 4 toc. |
| B le compte | S03-S04 | 7,17 à 14,03 (215 à 421) | accelerando, puis 124 | Accelerando jusqu'au roulement (mêmes instants que `toc_accelere`), accord ouvert sur « tradition », harpe qui descend pendant le ravalement, pulsation doublée et roulement, GRAND ACCORD sur « millions ». |
| C la carrière | S05-S07 | 14,03 à 25,23 (421 à 757) | 67 (temps de 0,88 s) | Motif documentaire curieux : harpe égrenée, marimba, basse ronde, percussion légère. L'harmonie s'ouvre sur « carrière ». |
| D le labo | S08 | 25,23 à 29,37 (757 à 881) | 136 (croche de 0,45 s) | Sec et joueur : marimba piquée qui bute, pizzicati, woodblock ; trait montant de « divisé » à « par », clin d'œil sur « environ », puis silence. |
| E les bras | S09-S10 | 29,37 à 36,10 (881 à 1083) | 68 | Large et chaleureux : nappe de cordes, harpe en sextolets, thème tenu (cor doux). |
| F la chute | S11 | 36,10 à 42,5 (1083 à 1275) | libre | Arrivée en ré mineur, deux accords sur « On le sait », montée de 1,30 s (gamme de harpe, paliers, tics de bois qui accélèrent, roulement). Après le sommet, seul un accord suspendu s'éteint. |

Temps forts (`_musique.temps_forts` : `nom`, `s`, `image`) :
toc_1 2,333 s (70) · toc_2 5,300 (159) · toc_3 5,800 (174) · toc_4 6,767 (203) · accelerando 7,167 (215) · tradition 9,000 (270) · millions 12,767 (383) · cuivre 16,267 (488) · pierre 17,133 (514) · bois 18,033 (541) · tonnes 19,733 (592) · carriere 23,833 (715) · divise 27,933 (838) · par_deux 28,367 (851) · bras 29,933 (898) · mobilises 33,467 (1004) · nourris 34,333 (1030) · montee 38,133 (1144) · haut 39,433 (1183).

Autres champs de `_musique` : `tempo_bpm` (par section), `pulsation_s` (0,5), `temps_C_s` (0,8833), `sections` (début et fin en secondes et en images, tempo, note), `temps_par_section_s` (tous les temps de chaque section), `accelere` (`coups_s` : les 13 coups de S03), `montee_s` ([38,133 ; 39,433]), `coupure_s` (39,433) et `coupure_image` (1183), `stems`, `rms_stems_dbfs`, `source_tocs`, `source_accord`, `source_sommet`, `minutage` (celui qui a servi).

**Pour le mixage.** La coupure nette N'EST PAS faite : couper les 4 pistes à `_musique.coupure_s` (fondu de 30 à 60 ms) et démarrer `vent_seul` au même instant ; `question` sur « débat ». Sous la voix, baisser surtout `melodie` et `nappe`, garder `percussions` (c'est elle qui porte le leitmotiv en S01-S02). Le leitmotiv vise −13 LUFS en sonie momentanée, au niveau de la voix.

**La musique suit les repères des chapitres** quand ils existent (aucun pour l'instant : les 5 chapitres sont encore provisoires, tout est donc calé sur les mots) :
- S01-S02 : si `CUES_C1` contient un repère `toc_a` / `toc_b` / `toc_c` en S01 et trois en S02, les temps forts tombent dessus (sinon « posé », « 10 », « jour, », « jours. ») ;
- S04 : si `CUES_C2` contient un repère `toc_final`, le grand accord tombe dessus (sinon le mot « millions ») ;
- S11 : si `CUES_C5` contient un repère `vent_seul`, le sommet de la montée et la coupure tombent dessus (sinon la fin de « montaient ? »), et `riser_arete` prend la durée correspondante.

## Relancer
```
python audio/pyramide_sons.py                      # tout
python audio/pyramide_sons.py --seulement musique  # après un changement de minutage ou de repères (refait aussi toc_accelere, vague_ravalement, riser_arete)
python audio/pyramide_sons.py --sans-musique       # bruitages seulement
python audio/pyramide_sons.py --seulement toc_a,ho_hisse --sans-musique   # quelques sons
python audio/pyramide_sons.py --cache              # réutilise le dernier minutage (sans esbuild)
```
Le script extrait lui-même le minutage (`audio/pyramide_cues.ts`, bundle `out/blocs/pyramide/mix_tmp/cues_sons.cjs`, cache `cues_sons.json`) ; si un chapitre ne compile pas, il se replie sur le dernier minutage valide et le dit. Testé avec des repères simulés et avec un minutage étiré de 12 % : la musique se recale sans erreur.

## Vérification faite
- `out/blocs/pyramide/son_controle/loudness.txt` : durée, sonie momentanée et intégrée (ffmpeg ebur128), crête vraie, gain conseillé de chaque son.
- Planches regardées : `bruitages_1.png` à `bruitages_5.png` (forme d'onde + spectrogramme de chaque son), `detail_chocs.png`, `detail_voix.png`, `detail_frottements.png` (vues de près, fréquences linéaires), `musique.png`, `musique_debut.png`, `musique_milieu.png`, `musique_fin.png` (mix et pistes, sections en bleu, temps forts en rouge).
- Maquette d'écoute (ce n'est pas le mixage) : `maquette_debut.wav` / `.png` (S01 à S04 : voix + musique + sons aux instants du storyboard) et `maquette_fin.wav` / `.png` (S11 : montée, coupure, vent, « ? »). Sur les planches, les toc tombent bien sur « posé », « 10 », « jour, », « jours. », le roulement finit sur « tradition », le gros toc sur « millions ».
- À écouter par un humain : `ecoute_leitmotiv.wav`, `ecoute_voix.wav`, `ecoute_chantier.wav` (les sons bout à bout, aux gains conseillés).
- Boucles : pas de saut à la jointure (mesuré). Somme des pistes = musique.

Ce que j'ai corrigé par rapport à l'état trouvé (mesures avant → après) :
1. **Le leitmotiv n'existait qu'au casque.** Avec un passe-haut à 300 Hz (haut-parleur de téléphone), `toc_a` perdait 9 dB et l'essentiel de son énergie était sous 80 Hz. Ajout d'un « poc » médium, saturation douce du grave : perte ramenée à environ 4,5 dB, et +4 dB de sonie à crête égale. Même travail sur `toc_final`.
2. **La pulsation de S01-S02 disparaissait sur téléphone** (section A : −21 LUFS en pleine bande, −31,5 après passe-haut). Peaux enrichies en médium, tambour de bois ajouté sur chaque temps, contretemps relevés, infra-grave allégé : A est à −19 LUFS, et l'écart avec la version « téléphone » passe de 10 dB à 7 dB. Le woodblock du labo était inaudible (−49 LUFS) : relevé.
3. **L'accéléré n'avait pas de roulement** (10 coups, le dernier intervalle seul était serré). Nouvelle loi : accelerando géométrique puis 6 coups de roulement qui enflent, dans le son et dans la musique.
4. Grincements (corde, levier) trop réguliers, façon crécelle : cadence rendue irrégulière, résonances allongées.
5. Prises a / b / c d'un même son ramenées à la même sonie ; crêtes vraies à −1 dBFS ; riser moins chargé en infra-grave ; version longue du riser ; voix à formants mobiles.

## Qualité perçue probable (sans complaisance)
Je n'ai PAS pu écouter : tout est jugé sur mesures et spectrogrammes. À valider à l'oreille avant le mixage final.
- **Bons, sûrs** : `toc_*` (sourd, lourd, deux contacts, poussière ; jamais un bip), `toc_accelere`, `etiquette_choc`, `tampon_claque`, `maillet_ciseau_*`, `pic_pierre_*`, `eclats_pierre`, `bloc_decolle`, `traineau_racle_*`, `pieds_patinent`, les sons du labo, tics, whooshes, `vague_ravalement`, `riser_arete`, les vents, `ding` (repris tel quel de la vidéo 1).
- **Corrects mais reconnaissables comme de la synthèse** : `corde_grince*` et `levier_craque` (grincement plausible, pas une vraie corde : à mixer bas, derrière le raclement), `bois_frotte`, `gorgees_eau` (un peu dessin animé, ce qui va au style blocs), `ambiance_chantier`.
- **Incertains** : `han_equipe_*` et `foule_effort` (voix à formants : de loin et bas dans le mix, on devine des hommes à l'effort ; de près, cela sonne chœur de synthétiseur). Les garder bas (gain conseillé ou moins).
- **`ho_hisse` : je ne peux pas garantir qu'il sonne humain.** Le « ho » est crédible sur le spectrogramme, le « hisse » (voyelle + sifflante) est le plus risqué. Décision : il est livré marqué `experimental`, et le son d'équipe PAR DÉFAUT est `han_equipe_a` / `_b` sur les à-coups. N'utiliser `ho_hisse` que si quelqu'un l'a écouté (`ecoute_voix.wav`) et validé.
- **Musique** : structure, calage et équilibre vérifiés ; les timbres sont de la synthèse additive et modale (harpe, marimba, peaux), propres mais pas des instruments réels. Elle est plutôt sombre (peu d'énergie au-dessus de 3 kHz), ce qui laisse la place à la voix. La montée de S11 ne dure que 1,3 s, imposée par la voix.

## Limites connues et demandes aux autres agents
- Aucun chapitre n'a encore de repères (`CUES_Cn` vides) : après leur livraison, relancer `python audio/pyramide_sons.py --seulement musique` AVANT le mixage, pour que la musique se cale sur les vrais `toc_a/b/c`, `toc_final` et `vent_seul`.
- C2 : poser `toc_accelere` sur la coupe de S03 (image 215) plutôt que des `toc_court` un à un ; la musique joue les mêmes instants.
- C5 : si la remontée de l'arête ne finit pas à l'image 1183, mettre un repère `vent_seul` à l'image d'arrivée, ou utiliser `riser_arete_long`.
- Le storyboard prévoit un toc à la coupe S02 → S03 : à poser par C2 (`toc_court_a` ou `toc_a` à l'image 215), la musique y a déjà un coup de grand tambour.
- Pas de son de bourrelet de mortier ni de pain : non demandés. Les sons de la fin de marque viennent de `src/blocs/marque` (inchangés).

---

# Vidéo 3 « les castors parachutés » — sons et musique

Script unique et relançable : `audio/parachute_sons.py` (≈ 40 s pour tout). Il IMPORTE `audio/pyramide_sons.py` (outils, instruments, ding, tics, tampon, whoosh, mesures) et `audio/barrage_sons.py` (éclaboussure, arbre qui tombe) : ne pas renommer ces deux fichiers. Même structure que la pyramide.

## Fichiers
- Sons : `public/blocs/parachute/son/*.wav` (48 kHz, 16 bits, stéréo ; crête vraie à −1 dBFS ; 39 fichiers = 34 bruitages + `musique` + 4 pistes).
- Catalogue : `src/blocs/parachute/sons.json`, même schéma que celui de la pyramide : `{ fichier, duree_s, description, plans, categorie, lufs_m_max, lufs_i, crete_vraie_dbfs, gain_db_conseille, repere_s?, boucle? }`. `fichier` est relatif à `public/` (pour `staticFile`). Clés `_musique` et `_info` spéciales.
- Règles de calage (comme la pyramide) : son « impact à 0,0 s » → `image` = image de l'impact ; son « caler la FIN » (`tics_roulement`) → `image` = image d'arrivée − `Math.round(duree_s * 30)` ; `repere_s` = instants utiles dans le fichier ; `boucle: true` = fin qui enchaîne sur le début. Ne jamais jouer à 0 dB sans `gain_db_conseille`.
- Contrôles : `out/blocs/parachute/son_controle/` (planches PNG forme d'onde + spectrogramme, `loudness.txt`).

## Les sons (durée en s)
- **Avion et air** : `avion_passage` 5,2 (passage à 2,3 s, Doppler, de gauche à droite), `avion_loin` 6,0 (boucle), `vent_chute` 8,0 (boucle).
- **Toile** : `toile_pop` 1,1 (pop feutré, début 0,0), `toile_claque` 1,5 (6 claquements 0 / 0,17 / 0,34 / 0,53 / 0,72 / 0,95), `toile_affaisse` 2,4.
- **Caisse** : `caisse_sol_herbe` 1,0, `caisse_sol_table` 0,9 (impact 0,0), et le leitmotiv **`caisse_clac_a` / `_b` / `_c`** 0,6 (impact à 0,011 s ; a normale, b plus grave, c plus claire, même sonie ; alterner). Le « clac » est le seul son de la vidéo à jouer à gain 0 dB : il est volontairement net et sec.
- **Mule** : `pas_mule` 2,6 (sabots à 0 / 0,2 / 0,55 / 0,75 s, foulée 1,1 s : rejouable en boucle toutes les 1,1 s), `braiment_mule` 1,05, `ruade` 1,0 (impact 0,14), `galop_eloigne` 3,4.
- **Castors** : `halete_castor` 1,8, `soupir_castor` 1,5, `cri_castor` 0,6.
- **Eau** : `clapotis` 6,0 (boucle), `eau_monte` 3,2, `plouf` 1,8 (impact 0,0).
- **Hangar** : `tas_tissu` 1,9, `porte_hangar` 2,6 (butée à 2,0 s).
- **Habillage** : `ding_idee` 1,7, `ding_final` 2,4 (compteur à 76 et « 75 SUR 76 »), `tic_compteur_a` / `_b` 0,22, `tics_roulement` 2,0 (caler la FIN sur `ding_final`), `tampon_claque` 0,55, `whoosh_coupe_a` 0,54 / `_b` 0,62, `whoosh_recul` 1,8.
- **Lointain** : `arbre_ronge_loin` 6,3 (impact à 2,0 s), `ambiance_vallee` 16,0 (boucle ; fond à très bas niveau, gain conseillé ≈ −21 dB).

## La musique
`musique.wav` (41,97 s, 0,0 s = image 0) + 4 pistes (`musique_percussions`, `_basse`, `_melodie`, `_nappe`, même gain : leur somme redonne `musique.wav`). Comédie d'aventure en do majeur : pizzicati et marimba, basse ronde, petite caisse claire militaire discrète (roulement pour l'avion en S01, motif au hangar en S06), cavalcade de marimba sur « paniquaient », gamme descendante sur la chute du tas, silence volontaire juste avant le « clac » de S07, Geronimo blasé en S08 (trois chutes de plus en plus lasses), attendrissement en S09 (cordes tenues, cor doux, fa majeur sur « caisse »), puis S10-S11 larges, fiers et chaleureux, accord suspendu sur « Et Geronimo ? » et GRAND ACCORD final sur « femelles ». Sections A à G, temps forts et grilles dans `_musique` du catalogue.
- **Fin** : la musique est DÉJÀ éteinte à `_musique.fin_musique_s` (= début de `FIN_MARQUE`, image 1217) par un fondu de 0,9 s : mesuré −96 dBFS après ce point. Rien à couper au mixage.
- Elle suit les repères de chapitres `avion_passage` (S01) et `ding_final` (S02) s'ils existent (sinon les mots « depuis » et « 76 »). Après la livraison des chapitres : `python audio/parachute_sons.py --seulement musique`.
- Niveaux (sonie intégrée par section) : A −19,1 · B −20,5 · C −20,7 · D −20,7 · E −21,4 · F −17,7 · G −17,4 LUFS ; intégrée totale −19,5 LUFS, crête vraie −1,5 dBFS. `gain_db_conseille` de `musique` : −4,5 dB (≈ −24 LUFS sous la voix).

## Relancer
```
python audio/parachute_sons.py                       # tout
python audio/parachute_sons.py --sans-musique        # bruitages seuls
python audio/parachute_sons.py --seulement musique   # musique seule (après changement de minutage / repères)
python audio/parachute_sons.py --seulement caisse_clac_a,braiment_mule
python audio/parachute_sons.py --cache               # minutage du dernier passage (sans esbuild)
```

## Vérification faite
Aucun fichier à plus de −0,9 dBFS de crête vraie (aucun écrêtage), tous en 48 kHz / 16 bits / stéréo, tous présents sur disque pour chaque entrée du catalogue, script relancé trois fois sans erreur, rendu déterministe (mêmes mesures d'un lancement à l'autre). Doppler de l'avion vérifié par mesure (f0 de 105 Hz à l'approche à 75 Hz à l'éloignement, niveau maximal au passage). Aucune écoute possible : tout le réglage est mesuré, pas entendu.

## Limites
- Sons synthétisés, jamais écoutés : le braiment, le cri et le soupir de castor (voix à formants) sont les moins sûrs ; le « clac » est conçu sec et boisé mais jugé sur spectrogramme seulement. À faire valider à l'oreille avant publication.
- Les ambiances (`ambiance_vallee`, `clapotis`, `avion_loin`) ont très peu d'énergie sous 150 Hz utile sur téléphone : l'avion lointain s'entend par ses harmoniques (180-600 Hz).
- `caisse_clac_*` et `tic_compteur_*` plafonnent à 0 dB de gain conseillé (sons très brefs : leur sonie momentanée est basse par construction).
- Pas de repères de chapitres à ce jour (`CUES_Cn` vides) : le calage de la musique est sur les mots. Le silence de la musique avant le « clac » (S07) est calé sur « sol » (image ≈ 720) : si le clac tombe ailleurs, relancer la musique.
- Les `repere_s` des sons sont des instants internes aux fichiers, pas des images de la vidéo.

---

# Vidéo 4 « le wombat et ses cubes » — sons et musique

Script unique et relançable : `audio/wombat_sons.py` (≈ 50 s pour tout). Il IMPORTE `pyramide_sons.py` (outils, instruments, tics, whoosh, mesures), `barrage_sons.py` et `parachute_sons.py` (whoosh de coupe, oiseaux, caisse claire, gain conseillé) : ne renommer aucun des trois. Minutage : `audio/wombat_cues.ts` (esbuild + node, repli sur `out/blocs/wombat/mix_tmp/cues_sons.json`).

## Fichiers
- Sons : `public/blocs/wombat/son/*.wav` (48 kHz, 16 bits, stéréo ; crête vraie ≤ −1 dBFS ; 44 bruitages + `musique` + 4 pistes = 49 fichiers).
- Catalogue : `src/blocs/wombat/sons.json`, même schéma que la vidéo 3 : `{ fichier, duree_s, description, plans, categorie, lufs_m_max, lufs_i, crete_vraie_dbfs, gain_db_conseille, repere_s?, boucle? }` (+ `_musique`, `_info`). `fichier` est relatif à `public/` (pour `staticFile`).
- Contrôles : `out/blocs/wombat/son_controle/` (planches PNG, `loudness.txt`).
- Règle de calage (la même qu'avant) : un repère de chapitre (`Cue.image`) marque le DÉBUT du fichier ; l'instant utile est `repere_s` plus loin. Image à donner au repère = image de l'événement − `Math.round(repere_s.<clé> * 30)`. Jamais de lecture à 0 dB sans `gain_db_conseille`. Les `pop_*` valent 0,006 à 0,009 s (`repere_s.pop`), les `squish_*` ≈ 0,015 s (`repere_s.pression`).

## Les sons (durée en s ; instants utiles dans `repere_s`)
- **Leitmotiv** : `pop_a`, `_b`, `_c`, `_d` (0,70 ; ré5, mi5, sol5, la5 ; alterner, même sonie) = le « bloup » boisé et élastique du cube qui apparaît ; `pop_rafale` (2,3 ; 15 pops de plus en plus serrés, instants dans `repere_s.pops`) pour le sentier qui se couvre.
- **Wombat** : `pas_feutres` 2,5 (pas à 0 / 0,42 / 0,86 / 1,27 / 1,72 / 2,1), `trottine_wombat` 1,95 (pas toutes les 0,21), `machonne_herbe` 2,55 (7 coups dans `repere_s.croc`), `grognement_content` 0,85 (hm à 0 et 0,32), `reniflement` 1,3, `baillement` 2,4 (sommet 1,03), `rentre_terrier` 1,6.
- **Bush** : `ambiance_crepuscule`, `ambiance_nuit` (chouette à 3,0 et 10,5 s), `ambiance_aube` : boucles de 16 s ; `rafale_vent` 2,8 (sommet 0,9).
- **Objets et schémas** : `boulette_roule` 2,6 (bord de la pierre 1,45 ; chute dans l'herbe 1,62 ; rebond 1,8), `pate_tuyau` 1,6 (détachement 1,38), `craie_tableau` 2,1 (rond 0,02-0,57 ; traits 0,7 / 1,1 / 1,45), `craie_court` 0,6, `tampon_rate` 0,7 (impact 0,0), `wah_wah_deception` 2,1 (optionnel et séparé du tampon).
- **Intestin** : `tube_allume` 3,9 (11 notes qui montent ; dernière note = arrivée de la lumière à `repere_s.derniere_note` 2,8), `ligne_mesure` 2,1 (arrêt « tink » à 1,5), `squish_a/b/c` 0,5 (pression élastique, alterner), `clic_coin_a/b` 0,22.
- **Fête** : `applaudissements` 5,4 (plein dès 0,6, extinction vers 3,3), `flash_appareil_a` 1,3 (éclat à 0,562 après la charge) et `_b` 0,8 (éclat à 0,012), `confettis` 2,6 (pop à 0,012), `ding_trophee` 2,2.
- **Habillage** : `tic_compteur_a/b` 0,22, `tics_roulement` 2,0 et `tics_roulement_court` 1,0 (caler la FIN sur le ding), `ding_compteur` 2,4 (frappe à 0,0), `question_claque` 1,6 (impact 0,0), `brillance_vitrine` 1,8, `whoosh_coupe_a/b` (0,34 / 0,42 s + queue ; arrivée dans `repere_s.arrivee`), `whoosh_recul` 1,8 (sommet 1,3).

Exemple de repères de chapitre :
```ts
import sons from '../sons.json';
const im = (s: number) => Math.round(s * 30);
const fPop = motDe('L01', 'cubes');
export const CUES_C1: Cue[] = [
  { id: 'c1_pop', image: fPop - im(sons.pop_a.repere_s.pop), son: 'pop_a', note: 'LEITMOTIV : 4e cube' },
  { id: 'c1_ding', image: motDe('L02', '100'), son: 'ding_compteur' },
  { id: 'c1_tics', image: motDe('L02', '100') - im(sons.tics_roulement_court.duree_s), son: 'tics_roulement_court', note: 'caler la FIN sur le ding' },
];
```

## La musique
`musique.wav` (41,2 s, 0,0 s = image 0) + 4 pistes (`musique_percussions`, `_basse`, `_melodie`, `_nappe`, même gain : leur somme redonne `musique.wav`). Sol majeur, espiègle : pizzicati, marimba, clarinette, basson malicieux, harpe, glockenspiel, petite caisse claire. Sections (secondes) :
- **A** 0 à 7,4 (S01-S02) : pizzicati malicieux ; course de marimba + « oh ! » de clarinette sur « cubes. » (3,6) ; scintillement de glock sur la vitrine ; montée de marimba vers « 100 » (6,27) puis accord plein.
- **B** 7,4 à 14,5 (S03-S04) : sur la pointe des pieds (basson staccato, pizzicati), clin d'œil de marimba à chaque pop de S03, clarinette sournoise sur « territoire », marimba qui dégringole sur « roule » (13,2), bois sec + pizzicato sur « pas. » (13,4).
- **C** 14,5 à 21,37 (S05-S06) : interrogative (accords suspendus, clarinette qui monte sur « tuyau » et reste en l'air sur « rond ? » 17,17) ; la musique se tait 0,12 s avant « Raté » (19,67) ; « wah-wah » du basson sur « elle est ronde ».
- **D** 21,37 à 31,53 (S07-S09) : mécanique d'horloger (woodblock, tek, ostinato de marimba) ; deux temps nets sur « dures » (26,57) et « souples » (27,3) ; S09 : UN temps fort par pression (tek + bois + basson + basse + marimba qui monte d'un degré), dernier sur « coins. » avec accord plein.
- **E** 31,53 à 36,0 (S10) : montée de caisse claire puis petite fanfare (cor, clarinette, caisse, cymbale, harpe) sur « prix » (33,1), « ha-ha-ha » de marimba sur « rire » (34,43), clarinette pensive sur « réfléchir » (35,17).
- **F** 36,0 à 39,8 (S11) : tendre à l'aube (cordes douces, harpe, clarinette) puis accord de sol sur « blocs. » (38,43) ; éteinte à `FIN_MARQUE` (fondu de 0,9 s, silence numérique après 39,85 s). Rien à couper au mixage.
- Sonie intégrée −18,9 LUFS (sections −18,6 à −19,2), LRA 6,0, crête vraie −1,5 dBFS ; `gain_db_conseille` de `musique` : −5,1 dB (≈ −24 LUFS sous la voix). Temps forts, grilles et sources dans `_musique`.
- **Repères de chapitres lus par la musique** (sinon les mots) : `pop_a`…`pop_d` en S01 (le plus proche de « cubes. »), `ding_compteur` en S02, `tampon_rate` en S06, au moins 3 `squish_a/b/c` en S09 (pressions). Après la livraison des chapitres : `python audio/wombat_sons.py --seulement musique`. Testé avec des repères simulés : la musique se recale sans erreur.

## Relancer
```
python audio/wombat_sons.py                        # tout
python audio/wombat_sons.py --sans-musique         # bruitages seuls
python audio/wombat_sons.py --seulement musique    # musique seule (après changement de minutage / repères)
python audio/wombat_sons.py --seulement pop_a,squish_b --sans-musique
python audio/wombat_sons.py --cache                # minutage du dernier passage (sans esbuild)
```

## Vérification faite et limites
- Mesures (`loudness.txt`) : aucun fichier à plus de −1,0 dBFS de crête vraie, tous en 48 kHz / 16 bits / stéréo, durées conformes au catalogue, rendu déterministe (mêmes empreintes sur deux lancements), script relancé sans erreur, boucles sans saut à la jointure (écart < 0,005), musique éteinte après `FIN_MARQUE`. Perte au passe-haut 300 Hz (haut-parleur de téléphone) : pop −0,1 à −0,5 dB, squish −3,3 dB, clic de coin 0 dB ; `tampon_rate` est plus grave : lui laisser un gain plus généreux.
- AUCUNE ÉCOUTE possible : tout est réglé sur mesures et spectrogrammes. À valider à l'oreille : `grognement_content`, `baillement` et `reniflement` (voix à formants, les moins sûrs), `wah_wah_deception`, `applaudissements` (synthèse de claps) et le « pop » lui-même (bulle + tok de bois, conçu rond et propre).
- Pas de rire de chercheuse ni de voix humaine d'ambiance (trop risqué en synthèse). Les `ambiance_*` ont peu d'énergie sous 150 Hz : les mixer très bas.
- `clic_coin_*` et `tic_compteur_*` sont brefs : leur gain conseillé plafonne à −5 / 0 dB. Les `repere_s` sont des instants internes aux fichiers, pas des images de la vidéo.
- Dans la musique, les pressions par défaut tombent sur « chaque » et « contraction, » (0,2 s d'écart) : se recaler sur les vrais `squish_*` dès que C4 les livre.

---

# Vidéo 5 « le pont de Londres déménagé dans le désert » — sons et musique

Script unique et relançable : `audio/pont_sons.py` (≈ 40 s). Il IMPORTE `pyramide_sons.py`, `barrage_sons.py`, `parachute_sons.py` et `wombat_sons.py` (outils, instruments, tics, whoosh, corde, tampon, clapotis, ding, pop, grillons) : ne renommer aucun des quatre. Minutage : `audio/pont_cues.ts` (esbuild + node, repli sur `out/blocs/pont/mix_tmp/cues_sons.json`).

## Fichiers
- Sons : `public/blocs/pont/son/*.wav` (48 kHz, 16 bits, stéréo ; crête vraie ≤ −1 dBFS ; 51 bruitages + `musique` + 4 pistes = 56 fichiers). Catalogue : `src/blocs/pont/sons.json`, même schéma que la vidéo 4 (`fichier` relatif à `public/`, `duree_s`, `description`, `plans`, `categorie`, `lufs_*`, `gain_db_conseille`, `repere_s`, `boucle`, + `_musique`, `_info`). Contrôles : `out/blocs/pont/son_controle/`.
- Règle de calage (inchangée) : un repère de chapitre (`Cue.image`) marque le DÉBUT du fichier ; image à donner = image de l'événement − `Math.round(repere_s.<clé> * 30)`. Jamais de lecture à 0 dB sans `gain_db_conseille`.

## Les sons (durée en s)
- **Leitmotiv « toc » de pierre** : `toc_a` / `_b` / `_c` (0,6 ; grave sol3, médium do4, clair mi4 = accord de do ; alterner, même sonie ; impact 0,0), `toc_court_a/b/c` (0,26), `toc_lourd` (1,3, fin de chantier), `toc_rafale` (3,2 ; toc de plus en plus serrés puis un plein, instants dans `repere_s.coups`), `bloc_retire_a/b` (0,75 ; décollement à 0,3), `bloc_cale` (0,55 ; clic à 0,06).
- **Londres** : `pancarte_plantee` 1,4 (impact 0,0), `bus_ronron` 2,8, `klaxon_ancien` 1,05 (coups à 0 et 0,25), `clapot_tamise` 6 (boucle), `ambiance_londres` 12 (boucle), `pont_enfonce_a` 1,9 / `_b` 1,3 (coup sourd 0,12, pic 0,3).
- **La vente** : `poignee_main` 0,6, `ding_caisse` 2,1 (cloche à 0,12), `billets_envol` 1,9, `tic_compteur_a/b`, `tics_roulement` 2,0 et `_court` 1,0 (caler la FIN sur le ding), `ding_compteur` 2,4 (frappe 0,0).
- **Corde, effort, pinceau** : `corde_grince` 1,6, `corde_grince_court` 0,6, `boing_effort` 0,9, `pinceau_x3` 1,6 (coups 0 / 0,48 / 0,98), `pinceau_un` 0,5.
- **Voyage et désert** : `corne_cargo` 3,4, `vagues_mer` 10 (boucle), `camion_passe` 4,5, `camions_convoi` 7,0 (camions à 0 / 1,4 / 2,9), `vent_desert` 10 (boucle), `grillon_desert` 8 (boucle).
- **Chantier d'eau** : `pelleteuse_creuse` 4,4 (godet qui se vide à 2,95), `sable_tombe` 1,0, `vanne_ouvre` 2,7 (clong à 1,1), `grande_vague_eau` 5,4 (crête à 3,4), `bateau_moteur` 4,0 (pouët à 2,5), `eau_monte` 3,2 (repris de la vidéo 3).
- **Habillage** : `declic_appareil_a` 0,55 / `_b` 0,3, `tampon_claque` 0,55, `question_pop` 1,1 (le « ? »), `mondo_apparait` 0,8 (pop à 0,26), `whoosh_coupe_a/b`, `whoosh_recul` 1,8.

## La musique
`musique.wav` (43,27 s, 0,0 s = image 0) + 4 pistes (`musique_percussions`, `_basse`, `_melodie`, `_nappe`, même gain : leur somme redonne `musique.wav`). « Coup de bluff » : basse qui marche, pizzicati, marimba, caisse claire discrète ; sections (secondes) :
- **A** 0 à 10,3 (S01-S03) Londres, la mineur : accord plein sur « Londres. » (3,8), roulement et accord sur « vente. » (7,1), marimba qui monte avec le prix, accord de do + harpe sur « dollars. » (ding).
- **B** 10,3 à 17,9 (S04-S05) : mi mineur suspendu, la clarinette reste en l'air sur « mètres ? » ; puis ré mineur conspirateur, gamme de marimba jusqu'à « numéroté. ».
- **C** 17,9 à 21,1 (S06) : voyage en do majeur, croches de marimba, cor grave sur « cargo », sol 7 sur « camions. ».
- **D** 21,1 à 29,6 (S07-S08) : touche western en la mineur (guitare twang, galop de bois, appel de clarinette sur « Arizona, »), puzzle de marimba, étincelle au bloc calé ; S08 : sifflet solitaire et wah-wah sur « dessous. ».
- **E** 29,6 à 33,3 (S09) : do majeur vif, pelleteuses en bois, harpe qui monte avec la vague, grand accord sous le pont, air de pizzicati pour le bateau.
- **F** 33,3 à 41,9 (S10-S11) : résolution chaude (cordes, cor, harpe), « blocs bien rangés. » sur les trois hauteurs du toc (sol, do, mi) puis accord de do final et clin d'œil de pizzicati ; DÉJÀ éteinte à `FIN_MARQUE` (silence mesuré −90 dBFS après 41,9 s).
- Sonie intégrée −18,6 LUFS (sections −17,7 à −19,7), LRA 5,2, crête vraie −1,5 dBFS ; `gain_db_conseille` de `musique` ≈ −5,4 dB. Équilibrage automatique de la sonie par section (cibles dans le script). Temps forts et grilles dans `_musique`.
- **Repères de chapitres lus par la musique** (sinon les mots) : `ding_caisse` en S03, `bloc_cale` en S07, `grande_vague_eau` en S09 (tolérance ≈ 1 s autour du mot attendu). Après la livraison des chapitres : `python audio/pont_sons.py --seulement musique`.

## Relancer
```
python audio/pont_sons.py                        # tout
python audio/pont_sons.py --sans-musique         # bruitages seuls
python audio/pont_sons.py --seulement musique    # musique seule (après changement de minutage / repères)
python audio/pont_sons.py --seulement toc_a,bus_ronron --sans-musique
python audio/pont_sons.py --cache                # minutage du dernier passage (sans esbuild)
```

## Vérification faite et limites
- Mesures : 51 bruitages + musique en 48 kHz / 16 bits / stéréo, durées conformes au catalogue, crête vraie ≤ −1,0 dBFS (pas d'écrêtage), aucun silence interne de plus de 0,05 s dans les bruitages, boucles sans saut (écart < 0,03), somme des pistes = musique (−78 dBFS), rendu déterministe (même empreinte à deux lancements).
- AUCUNE ÉCOUTE possible : tout est réglé sur mesures et spectrogrammes. À valider à l'oreille : `klaxon_ancien`, `corne_cargo`, `boing_effort`, `pelleteuse_creuse`, `bateau_moteur` (synthèse la moins sûre) et le « toc » lui-même.
- `ding_compteur` est très fort par construction (gain conseillé −19,6 dB) ; `tic_compteur_*` et `toc_court_*` sont brefs (gain conseillé 0 dB). Les `ambiance_*` ont peu d'énergie sous 150 Hz : les mixer très bas. Les `repere_s` sont des instants internes aux fichiers, pas des images de la vidéo.
- Pas de repères de chapitres à ce jour (`CUES_Cn` vides) : la musique est calée sur les mots.

# Vidéo 6 « et si on creusait un trou à travers la Terre ? » — sons et musique

Script unique et relançable : `audio/tunnel_sons.py` (≈ 45 s). Il IMPORTE `pont_sons.py` (donc toute la chaîne pyramide / barrage / parachute / wombat) sans rien y modifier ; minutage : `audio/tunnel_cues.ts` (esbuild + node, repli sur `out/blocs/tunnel/mix_tmp/cues_sons.json`). Sorties : `public/blocs/tunnel/son/*.wav` (48 kHz, 16 bits, stéréo, crête vraie ≤ −1 dBFS ; 35 bruitages + `musique` + 4 pistes = 40 fichiers), catalogue `src/blocs/tunnel/sons.json` (même schéma que le pont), contrôles `out/blocs/tunnel/son_controle/`. Règle de calage inchangée : un repère de chapitre marque le DÉBUT du fichier ; image à donner = image de l'événement − `Math.round(repere_s.<clé> * 30)`.

## Les sons (durée en s)
- **Prairie, S01-S03** : `oiseaux_prairie` 8 (boucle), `caillou_puits` 3,4 (départ 0,0 ; jamais d'impact), `zip_globe` 0,8 (entrée 0,0, sortie 0,52), `crayon_tunnel` 2,0 (trait 0,05-1,7), `forage_minuscule` 2,6 (hoquet 1,4, « pff » 2,18).
- **Chaleur et saut, S04-S05** : `noyau_grondement` 8 (boucle basse), `thermometre_eclate` 2,6 (éclatement 1,6), `elan_pas` 0,85 (pas 0,0 / 0,27), `plongeon` 1,6 (« hop » 0,0, saut 0,16).
- **Chute, S06-S08** : `vent_chute_monte` 3,0 (150 → 2 700 Hz, de −49 à −18 dB, arrêt net : caler la FIN), `vent_chute_descend` 3,0 (le miroir : caler le DÉBUT), `centre_suspendu` 1,5 (quasi silence, `gain_db_conseille` −28 dB), `relance_whoosh` 1,8 (impact 0,03).
- **Île, S09-S11** : `main_attrape` 0,5 (impact 0,0), `vagues_nuit` 10 et `grillons_tropicaux` 8 (boucles), `crabe_clics` 1,7, `chrono_tictac` 3,8 (clac 2,1, ding 2,12), `pop_42_a` à `_d` 0,5 (do, mi, sol, do montants, même sonie).
- **Repris du pont** : `pelleteuse_creuse`, `sable_tombe`, `tic_compteur_a/b`, `tics_roulement(_court)`, `ding_compteur`, `tampon_claque`, `question_pop`, `mondo_apparait`, `whoosh_coupe_a/b`, `whoosh_recul`.

## La musique
`musique.wav` (41,87 s, 0,0 s = image 0) + 4 pistes (`musique_percussions`, `_basse`, `_melodie`, `_nappe`, même gain : leur somme redonne `musique.wav`), calée sur les MOTS de la voix (aucun repère de chapitre). Sections : **A** 0-10,9 curieux et joueur (do majeur, pizzicati, marimba ; la question reste en l'air sur « Terre ? » ; marimba qui monte avec les kilomètres ; basson qui se dégonfle sur « égratignure ») ; **B** 10,9-15,1 tension amusée (la mineur, pédale, roulement, accord de mi 7 sur « Soleil. ») ; **C** 15,1-18,4 « imaginons » puis GRAND ÉLAN sur « sautes » ; **D** 18,4-21,4 course ascendante (notes de plus en plus serrées, basse qui monte, coupée net) ; **E** 21,4-23,5 suspension totale (nappe aérienne, glockenspiels, ≈ −10 dB sous le reste) ; **F** 23,5-25,0 relance sur « Mais tu fonces » ; **G** 25,0-28,1 descente apaisée (ritardando, cordes chaudes) ; **H** 28,1-32,4 émerveillement sur l'île (soupir sur « bord. ») ; **I** 32,4-40,5 résolution joyeuse, fanfare sur « 42 », accord final sur « aussi. », clin d'œil sol-do, DÉJÀ éteinte à `FIN_MARQUE` (−90 dBFS après 40,47 s). Sonie −17,2 LUFS, LRA 4,7, crête vraie −1,5 dBFS ; `gain_db_conseille` de `musique` dans le catalogue.

## Relancer
```
python audio/tunnel_sons.py                        # tout
python audio/tunnel_sons.py --sans-musique         # bruitages seuls
python audio/tunnel_sons.py --seulement musique    # musique seule (après changement de minutage)
python audio/tunnel_sons.py --seulement zip_globe,plongeon --sans-musique
python audio/tunnel_sons.py --cache                # minutage du dernier passage (sans esbuild)
```

## Vérification faite et limites
Mesures : durées conformes au catalogue, crête vraie ≤ −1,0 dBFS (aucun écrêtage), pas de silence interne > 50 ms dans les bruitages (hors `centre_suspendu`, volontairement quasi muet), boucles sans saut (écart ≤ 0,012), vent qui monte/redescend vérifié par tranches de 0,5 s (niveau et centroïde spectral monotones), `caillou_puits` sans pic après 0,0 s et éteint à −50 dB, somme des pistes = musique (−76 dBFS), rendu déterministe (même empreinte à deux lancements). AUCUNE ÉCOUTE possible : à valider à l'oreille `plongeon` (le « hop »), `forage_minuscule`, `thermometre_eclate`, `centre_suspendu` et `crabe_clics` (très sec, peu d'énergie : gain 0 dB). Les `ambiance_*` (oiseaux, noyau, vagues, grillons) sont à mixer très bas (`gain_db_conseille`).

---

# Vidéo 14 « comment quatre murs deviennent une maison » — sons et musique

Script unique et relançable : `audio/maison_sons.py` (≈ 70 s pour tout). Il IMPORTE `pyramide_sons`, `pont_sons`, `parachute_sons`, `chicago_sons`, `hoover_sons`, `chaloupe_sons`, `termites_sons` et `gibraltar_sons` (outils, instruments, reprises) sans rien y modifier. Minutage : `out/blocs/maison/mix_tmp/cues_sons.ts` (écrit par le script, esbuild + node, repli sur `cues_sons.json`). Sorties : `public/blocs/maison/son/*.wav` (48 kHz, 16 bits, stéréo, crête vraie ≤ −1 dBFS ; 90 bruitages + `musique` + 4 pistes), catalogue `src/blocs/maison/sons.json` (même schéma que Gibraltar), contrôles `out/blocs/maison/son_controle/`. Calage inchangé : un repère de chapitre marque le DÉBUT du fichier, image = image de l'événement − `Math.round(repere_s.<clé> * 30)`.

## Générateurs réutilisables (nouveaux, importables depuis `maison_sons`)
- `brique(r, e)`, `tuile(r, e)` : une brique / une tuile qui se cale (0,16 / 0,22 s) ; `s_briques_rafale(d, rangees, fin)` et `s_tuiles_rafale(d, rangees, fin)` : salves de rangées de plus en plus serrées, tonk final.
- `s_clac_piece(graine, e)` : le « clac » de pièce posée (hoover `clac` + corps de bois + rebond). `s_gouttiere_pose`, `s_volet_clac`, `s_porte_pose`, `s_dalle_pose` : pièces métalliques / de bois posées.
- `_pluie(...)` (pluie paramétrée : herbe ou toit), `ploc(r, f0, metal)` (goutte dans un seau), `chirp(r, f0, f1, d)` (oiseau), `s_whoosh_chaud(d, pic, graine, grave)`.
- Musique : `composer_musique(M)` = grille de temps élastique (`pyramide_sons.Grille` / `ancres`) ancrée sur des mots-clés, machine à états `mode` (sol / prob / fin) → accord, relance avant chaque ancre. À réutiliser pour une vidéo en « problème → solution ».

## Les sons (durée en s ; instants utiles dans `repere_s`)
- **Leitmotiv** : `clac_a/b/c` 0,5 (impact 0,0 ; alterner, même sonie).
- **Murs et toit** : `briques_rafale` 2,6 (rangées 0,0 → 2,05, tonk 2,15) et `_courte` 1,6 (→ 1,1, tonk 1,2), `tuiles_rafale` 3,6 (0,15 → 2,7, tonk 2,9), `tuile_pose_a/b` 0,4, `dalle_pose` 1,3, `toit_plie` 2,4 (clac 1,15), `gouttiere_pose` 1,4 et `descente_pose` 1,6, `porte_pose` 2,0 (thud 0,42), `volet_clac_a/b` 0,9 (clac 0,17), `paillasson_frotte` 2,0 (frottes 0,10 / 0,62 / 1,15), `felicitations_ding` 2,6 (accord 0,27).
- **Hiver et sol** : `vent_hiver` 10 (boucle), `bascule_hiver` 2,2 (sommet 0,9), `glace_craque_a/b` 1,5, `glace_gonfle` 3,0, `coin_souleve` 1,8 (tonk 1,0), `mur_fend` 3,0 (fend 0,0 ; zigzag 0,15 / 0,3 / 0,42 / 0,58), `fissure_ferme` 1,0 (claque 0,89), `tranchee_ouvre` 2,8, `maison_se_pose` 1,8, `pointilles_bleus` 1,7 (ting 1,2) + repris `terre_pelletee_a/b`, `terre_pelletees`, `beton_coule`.
- **Humidité, bande** : `humidite_grimpe` 3,8, `moisissure_pousse` 1,5, `sucre_trempe` 2,0, `bande_glisse` 1,3 (arrêt 0,95), `mur_seche` 2,2.
- **Pluie et eau** : `pluie_herbe`, `pluie_toit` (boucles 8 s), `pluie_cesse` 4,6, `flaque_grossit` 3,4, `ploc_seau_a/b/c` 0,6 (ploc 0,005), `seau_gouttes` (boucle 6 s), `goutte_tete` 0,8, `rideau_eau`, `gouttiere_gargouille`, `eau_tuyau` (boucles 6 s), `eau_sort_jardin` 3,2 + repris `eclaboussure_boue`, `boue_succion`.
- **Chaleur, laine** : `poele_porte` 1,6 (clong 0,5), `poele_allume` 2,6 (fouf 0,15), `poele_crepite` (boucle 6 s), `whoosh_chaud_a` 1,6 (sommet 0,65) et `_b` 2,6 (sommet 1,23), `chaleur_rebondit` 1,6, `laine_pouf_a/b/c` 0,8, `laine_remplit` 3,2 (pouf final 2,5).
- **Humidité intérieure, VMC** : `douche`, `casserole_fremit` (boucles 6 s), `souffle_habitant` 1,4, `buee_couine` 1,7, `gouttes_vitre` 2,2, `vmc_demarre` 2,8 (plein 1,6) puis `vmc_ronron` (boucle parfaite 6 s), `vapeur_aspire` 2,6, `air_neuf` 2,0, `vitre_desembue` 1,8 (ting 1,25) + repris `vapeur_siffle` (vidéo 13).
- **Ambiance, habillage** : `oiseaux_printemps` (boucle 10 s) ; repris : `pop_etiquette_a/b/c`, `tic_compteur_a/b`, `tics_roulement_court`, `compteur_grimpe_court`, `ding_compteur`, `scintillement_court`, `mondo_apparait`, `mondo_ohoh`, `mondo_sourit`, `souffle_poussiere`, `whoosh_coupe_a/b`, `whoosh_recul`.

## La musique
`musique.wav` (65,03 s, 0,0 s = image 0) + 4 pistes (même gain, somme = musique à −76 dBFS). « Tuto chill » de chantier : tempo nominal 112 bpm (grille élastique 110-116 bpm) ANCRÉ sur chaque « Alors » (`temps_forts` : `alors_L03` 7,87 s, `alors_L05` 16,23, `alors_L07` 23,47, `alors_L09` 29,97, `alors_L11` 38,40, `alors_L14` 52,53) : chaque « Alors » tombe sur un premier temps, précédé d'une relance (roulé de hochet, tambours de bois, marimba qui monte, accent de carillon et de cymbale). Phrases « Mais… » = la mineur / ré mineur / fa / mi mineur (marimba grave, nappe sombre), phrases « Alors… » = do / fa / sol / do (marimba plus haut, carillon, nappe claire). S15 : à « Félicitations » (59,57 s) do majeur 9 chaleureux (cordes, cors, carillon), pulsation légère jusqu'à la fin de la voix, accord final à 62,8 s, fondu de 0,8 s qui l'éteint à `FIN_MARQUE` (silence mesuré après). Sonie −22,4 LUFS intégrée, LRA 4,6, crête vraie −1,5 dBFS, sections à ±0,5 LU ; `gain_db_conseille` ≈ −2,6 dB (≈ −25 LUFS sous la voix). La musique est calée sur les MOTS (aucun repère de chapitre).

## Relancer
```
python audio/maison_sons.py                        # tout
python audio/maison_sons.py --sans-musique         # bruitages seuls
python audio/maison_sons.py --seulement musique    # musique seule (après changement de minutage)
python audio/maison_sons.py --seulement clac_a,porte_pose --sans-musique
python audio/maison_sons.py --cache                # minutage du dernier passage (sans esbuild)
```

## Vérification faite et limites
Mesures (95 fichiers) : 48 kHz / 16 bits / stéréo, durées conformes au catalogue, crête vraie ≤ −1,0 dBFS (jamais d'écrêtage), 1er et dernier échantillon nuls (hors boucles) sauf sons repris volontairement nets (`tics_roulement_court`, `compteur_grimpe_court`), boucles sans saut à la jointure, repères `repere_s` vérifiés sur le pic réel (écart ≤ 0,06 s), musique : somme des pistes = musique, silence après `FIN_MARQUE`. AUCUNE ÉCOUTE possible : tout est jugé sur mesures et spectrogrammes. À valider à l'oreille : `souffle_habitant`, `buee_couine`, `vmc_demarre`, `chaleur_rebondit` (les moins sûrs), `paillasson_frotte`, `oiseaux_printemps` (synthèse d'oiseaux) et la musique. Les `ambiance_*` (pluies, eau, douche, VMC, oiseaux) ont peu d'énergie sous 150 Hz et un gain conseillé de −20 à −23 dB : les mixer très bas. Les `repere_s` sont des instants internes aux fichiers, pas des images de la vidéo.


---

# Vidéo 15 « comment un trou devient des toilettes » — sons et musique

Script unique : `audio/toilettes_sons.py` (≈ 70 s pour tout). Il IMPORTE `maison_sons` (et à travers lui pyramide / hoover / chicago / pont / gibraltar...) sans rien y modifier. Sorties : `public/blocs/toilettes/son/*.wav` (48 kHz, 16 bits, stéréo, crête vraie ≤ −1 dBFS ; 64 bruitages + `musique` + 4 pistes), catalogue `src/blocs/toilettes/sons.json` (même schéma que la vidéo 14, `repere_s` partout), contrôles `out/blocs/toilettes/son_controle/`. Calage inchangé : image du fichier = image de l'événement − `Math.round(repere_s.<clé> * 30)`.

## Réutilisé / nouveau
- **Repris tels quels** : `clac_a/b/c` (leitmotiv), `trou_creuse` (= `tranchee_ouvre`), `terre_pelletee_a/b`, `terre_pelletees`, `vent_hiver`, `bascule_hiver`, `oiseaux_printemps`, `eau_tuyau`, `air_neuf`, `felicitations_ding`, `mondo_apparait/ohoh/sourit/grelotte`, `pop_etiquette_a/b/c`, `whoosh_coupe_a/b`, `whoosh_recul`, `scintillement_court`, `souffle_poussiere`. `chapeau_pose` et `tuyau_*` réutilisent `s_gouttiere_pose` / un `tonk` creux.
- **Nouveaux générateurs importables** : `s_tuyau_pose(graine, e, glisse, d)` (tuyau de plastique qui glisse puis « tonk »), `s_tuyau_grince`, `_glou(r, f0)` (syllabe « glou » = bulle montante + creux descendant), `miam(r, f0)` (bruit de bactérie 8-bit), `s_chasse_eau`, `s_glouglou_siphon`.
- **Musique** : `composer_musique_toilettes(M)` = la composition de la vidéo 14 réutilisée par substitution vérifiée du texte source (ancres `ALORS`, `EV_MODE`, mot-clé « toilettes », graine) : pas de copie de 300 lignes.

## Les sons (durée en s ; instants utiles dans `repere_s`)
- **S01-S02** : `trou_creuse` 2,8, `cabane_pose` 1,7 (thud 0,45), `cabane_porte_grince` 1,9 (claque 1,35), `mouches` (boucle 6 s, très bas), `volutes_montent` 3,2 (sommet 1,6), `vent_hiver` (boucle 10 s), `bascule_hiver` 2,2 (sommet 0,9), `mondo_grelotte` 1,9.
- **S03-S04** : `cuvette_pose` 1,5 (clac 0,0), `tuyau_enterre_pose` 2,0 (tonk 1,2), `chasse_eau` 5,0 (levier 0,0, flux 0,12, glou-glou final 3,3), `reservoir_remplit` 6,0 (ouvre 0,0, **ferme 5,0** : le robinet se coupe net), `plic_flotteur_a` (descend) / `_b` (remonte) 0,5 (tok 0,0).
- **S05-S08** : `volutes_montent`, `tuyau_tord` 1,4 (tonk 1,0), `tuyau_clipse_a/b` 0,9, `bouchon_eau` 1,2, `volute_butte` 1,4, `colonne_devale` 3,2 (arrivée 2,6), **`glouglou_siphon` 4,2 (début 0,30 ; slurp 3,0 ; bloup final 3,75)**, `bulles_petites` 1,4, `colonne_monte` 2,2 (tonk 1,4), `chapeau_pose` 1,2, `air_colonne` 3,4 (sommet 1,2), `air_neuf` 2,0.
- **S09-S10** : `eau_stagne` / `eau_file` (boucles 6 s), `cubes_restent` 2,2, `tuyau_penche` 1,4 (tonk 0,85), `eau_tuyau` (boucle 6 s).
- **S11-S12** : `deborde` 3,4 (clapot 2,9), `cuve_pose` 2,4 (impact 0,0), `couches_fosse` 3,6 (dépôt 0,0, eau 1,1, croûte 2,1), `miam_a/b/c` 0,3, `miam_rafale` 1,7, `fosse_bulles` (boucle 6 s).
- **S13-S15** : `gravier_deverse` 3,2 (début 0,05), `suintement` (boucle 6 s), `eau_s_eclaircit` 4,2 (clair 2,4), `goutte_nappe` 3,0 (plic 0,0), `rouleau_pop` 1,3 (pop 0,0), `verrou_clic` 0,8 (clic 0,13), `felicitations_ding` 2,6 (accord 0,27).

## La musique
`musique.wav` = **3 248 000 échantillons = 67,667 s = 2 030 images exactement** (0,0 s = image 0) + 4 pistes (somme = musique à −87 dBFS). « Tuto chill » ancré sur les `Alors` (relances `alors_L03` 6,30 s, `L06` 19,13, `L08` 29,43, `L10` 38,87, `L11` 44,00, `L13` 53,50 ; ce sont les mots « Alors » eux-mêmes, donc L11 et L13 en milieu de phrase), arpège de marimba sur « toilettes » (2,3 s), accord chaleureux do majeur 9 à « Félicitations » (62,17 s), accord final 65,4 s, fondu qui l'éteint à `FIN_MARQUE` (image 1988 ; silence ensuite, −96 dBFS). −22,4 LUFS, LRA 4,7, crête vraie −1,5 dBFS, `gain_db_conseille` −2,6 dB. **L'extraction du minutage n'a plus de repli silencieux** : si esbuild échoue le script s'arrête ; `--cache` imprime un avertissement.

## Relancer
```
python audio/toilettes_sons.py                        # tout (minutage frais)
python audio/toilettes_sons.py --seulement musique    # musique seule (après changement de timing.ts, SANS --cache)
python audio/toilettes_sons.py --seulement chasse_eau,glouglou_siphon --sans-musique
```

## Vérification faite et limites
Mesures (69 fichiers) : 48 kHz / 16 bits / stéréo, durées = catalogue, crête vraie ≤ −1,0 dBFS, aucun échantillon à pleine échelle, bords nuls (hors le crépitement voulu de `couches_fosse` et les silences voulus entre les `tok` de `cubes_restent`), boucles sans saut, repères sur le pic réel (écart ≤ 0,06 s). AUCUNE ÉCOUTE possible : à valider à l'oreille `glouglou_siphon`, `chasse_eau` (les deux vedettes), `reservoir_remplit` (sifflement de soupape), `miam_*` (8-bit), `mouches`, `volutes_montent`. Ambiances (`mouches`, `eau_*`, `fosse_bulles`, `suintement`) à mixer très bas (gain conseillé −14 à −22 dB).
