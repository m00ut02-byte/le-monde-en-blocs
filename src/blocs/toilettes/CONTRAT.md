# Vidéo 15 « Comment un trou devient des toilettes » (série CHANTIERS) — contrat commun des agents

## Le but
Un short vertical de **67,7 s** (1080×1920, 30 i/s) pour « Le Monde en Blocs », série **CHANTIERS** (pastille `SERIE_CHANTIERS`), au format **problème → solution** inauguré par la vidéo 14 (`src/blocs/maison/`) : on enchaîne au débit vif, sans intro, chaque « mais… » montre ce qui casse, chaque « alors tu… » pose la pièce qui répare, avec un « clac ». **Un seul décor : la maison de la vidéo 14 et son jardin, en bloc-diagramme coupé**, réutilisés TELS QUELS (`MaisonTerrain`, `InterieurMaison`), où l'on construit tout le circuit des toilettes jusqu'à la nappe.

À lire avant de travailler : ce contrat ; `src/blocs/toilettes/STORYBOARD.md` (il fait foi pour chaque plan) ; `src/blocs/notices/maison.md` et `src/blocs/notices/interieur-maison.md` (la maison réutilisée, ses cotes, caméras, looks, `ETATS_MAISON`) ; `src/blocs/notices/kit.md` ; `src/blocs/toilettes/timing.ts`. Planches de la maison : `out/blocs/maison/maison/planche.png`, `out/blocs/maison/interieur/planche.png`.

## Décisions (elles priment sur tout)
- Storyboard et voix validés par l'utilisateur (20/10/2026). Personne ne lui pose de question : chacun tranche et note ses choix dans son rapport.
- **Budget de tokens très serré : va droit au but, deux itérations d'images au plus, rapport court.** Qualité d'image sans raccourci visible.
- **Bon goût (règles TikTok, non négociable)** : rien de répugnant. Eaux usées = eau gris-brun stylisée, translucide ; « solides » = petits cubes gris-brun discrets, jamais en gros plan ; odeurs = volutes vert pâle ; aucune matière dans la cuvette à l'image.
- La maison de la vidéo 14 est réutilisée SANS la modifier (pas d'édition de `src/blocs/maison/**`). État de base : `ETATS_MAISON.S15` (maison finie, toit, gouttière, porte, volets, paillasson), look `printemps` (S02 : `hiver`). Tout ce qui est neuf vit dans `src/blocs/toilettes/`.
- Mondo à 3 moments : S02 (dans la neige devant la cabane, sa lune lui pince le nez, il grelotte), S07 (penché sur le lavabo, sursaute au glouglou), S15 (sort de la salle de bain, content, reste pour la fin de marque).
- Voix faite (`public/blocs/toilettes/voix/L01…L15.wav`, `voix.json`). Ne jamais appeler ElevenLabs ni lire `.env`. Gratuit et local. Aucun texte sur les décors.

## Les plans
| Plan | Chap. | Voix (mots clés pour `motDe`) | Image |
|---|---|---|---|
| S01 | C1 | L01 « creuses », « toilettes » | Vue 3/4 sur le jardin avant et ses faces coupées : un trou se creuse près du coin avant-droit, une cabane de planches à porte en croissant se pose dessus |
| S02 | C1 | L02 « fort », « hiver » | Volutes vertes et mouches autour de la cabane ; bascule en hiver (neige) ; Mondo devant la cabane |
| S03 | C1 | L03 « cuvette », « tuyau » | Maison ouverte (`coupe`) : la cuvette se pose dans la salle de bain ; un tuyau part sous la dalle et file sous le jardin jusqu'au trou (visible dans la face coupée x = +4) |
| S04 | C1 | L04 « eau », « réservoir », « flotteur » | Gros plan du réservoir en coupe : la chasse part, le flotteur descend, ouvre le robinet, remonte et le referme |
| S05 | C2 | L05 « odeurs », « remontent » | Coupe du tuyau : volutes vertes qui remontent du trou jusqu'à la cuvette et s'en échappent |
| S06 | C2 | L06 « tords », « bouche », « siphon » | Le tuyau sous la cuvette se plie en S (clac), bouchon d'eau bleue au creux, les volutes butent dessus |
| S07 | C2 | L07 « chasse », « aspire », « glouglou » | L'eau dévale la colonne de chute ; le siphon du lavabo voisin se fait aspirer (bulles, niveau qui baisse), une volute verte s'échappe ; Mondo sursaute |
| S08 | C2 | L08 « toit », « air » | La colonne se prolonge et sort du toit (chapeau) ; flèches d'air bleu clair qui entrent par le haut ; les siphons restent pleins |
| S09 | C3 | L09 « plat », « stagne », « penché », « abandonne » | Coupe du tuyau enterré : à plat, l'eau stagne ; très penché, l'eau file et laisse les petits cubes derrière |
| S10 | C3 | L10 « penches », « centimètres » | Le tuyau prend une pente douce, tout glisse ensemble ; étiquette « 1 À 3 CM / M » (habillage) |
| S11 | C3 | L11 « déborder », « cuve », « fosse » | Le trou déborde (eau gris-brun) ; la cabane et le trou disparaissent, une grande cuve se pose dans la terre à la place ; étiquette « FOSSE SEPTIQUE » (habillage) |
| S12 | C3 | L12 « lourd », « gras », « bactéries » | Coupe de la fosse : dépôt au fond, eau au milieu, croûte dessus qui se forment sur leurs mots ; bactéries pixel qui grignotent |
| S13 | C4 | L13 « sale », « drains », « gravier » | Tranchées de gravier et tuyaux percés en peigne qui se posent ; l'eau suinte par les trous |
| S14 | C4 | L14 « terre », « nappe » | Coupe du sol sous les drains : l'eau descend et s'éclaircit de gris à bleu limpide, rejoint la nappe |
| S15 | C4 | L15 « rouleau », « verrou », « Félicitations » | Rouleau et verrou se posent dans la salle de bain ; recul sur la maison et le jardin : tout le circuit visible et lisible dans la coupe ; Mondo content |

Hook dès l'image 0 : **« UN TROU → DES TOILETTES »**, TOILETTES en mot-clé sur `motDe('L01', 'toilettes')`.

## Cotes (1 unité = 1 m, mêmes repères que la vidéo 14)
- Terrain : herbe à y = 0, x ∈ [−11, +4], z ∈ [−8, +9], faces coupées à x = +4 (droite) et z = +9 (avant). Maison x ∈ [−4, 4], z ∈ [−3, 3], dalle y ∈ [0 ; 0,2], plafond 2,8-3,0, faîte ≈ 5,5. Salle de bain à l'arrière (z ∈ [−3, 0]) : douche x 2,45-3,62, z −2,68…−1,78 ; lavabo existant (voir `src/blocs/maison/decors/interieur/mobilier.tsx`). Le tuyau de gouttière existe déjà à x = 3,75, y = −0,4, de z = 3,6 à 8,2 : **ne pas le croiser**.
- **WC** : cuvette à x ≈ 3,2, z ≈ −0,6, dos au mur de cloison (z = 0) ou à la façade ; réservoir derrière. Siphon sous la cuvette. **Colonne de chute** verticale à x ≈ 3,55, z ≈ −0,3, de la cuvette jusque sous la dalle ; **ventilation** = même colonne prolongée qui traverse grenier et toit (chapeau à ≈ 0,4 au-dessus des tuiles).
- **Tuyau d'évacuation enterré** : part sous la dalle du pied de la colonne, file vers +Z à x ≈ 3,4 (près de la coupe x = +4, donc visible dans la face coupée, mais distinct du tuyau de gouttière) à y ≈ −0,7 sous la maison, jusqu'au trou / à la fosse. Pente réglable (S09-S10).
- **Trou et cabane** (S01-S11) : trou de 1 × 1, profond 1,5, centré x ≈ 2,8, z ≈ 6,8 ; cabane 1,2 × 1,2 × 2,2 dessus.
- **Fosse septique** (S11 →) : cuve de 2,4 (x) × 1,4 (z) × 1,6 (y), dessus à y = −0,3, centrée x ≈ 2,7, z ≈ 6,8, au ras de la face coupée x = +4 pour qu'on la voie en coupe.
- **Épandage** (S13 →) : 3 tranchées de gravier parallèles à X, z ≈ 7,6 / 8,1 / 8,6, de x ≈ 1,5 à x ≈ −8, à y ≈ −0,6, visibles dans la face coupée avant z = +9 ; nappe d'eau bleue à y ≈ −2,6 dans la coupe.
- Mondo : `taille` ≈ 0,6-0,75.

## Qui fait quoi (ne touche qu'à TES fichiers ; jamais `src/Root.tsx`, `timing.ts`, `src/blocs/maison/**`, ni le fichier d'un autre)
| Agent | Fichiers | Exports (noms imposés) | Test |
|---|---|---|---|
| plomberie | `src/blocs/toilettes/decors/Plomberie.tsx` + `decors/plomberie/` | `PlomberieMaison` (dans la maison : `cuvette` 0…1 (se pose), `chasse` 0…1 (cycle complet : l'eau part, le flotteur descend, le robinet remplit, le flotteur remonte et coupe), `odeurs` 0…1 (volutes vertes qui montent par le tuyau et sortent de la cuvette), `siphon` 0…1 (le tuyau se plie en S, bouchon d'eau bleue), `devale` 0…1 (eau qui descend la colonne), `aspiration` 0…1 (le siphon du lavabo se vide : bulles, niveau qui baisse, volute qui s'échappe), `ventilation` 0…1 (la colonne monte et sort du toit avec un chapeau), `air` 0…1 (flèches d'air qui entrent par le haut), `rouleau`, `verrou`), `ReservoirCoupe` (le gros plan de S04, autonome : réservoir en coupe, flotteur, robinet, eau ; prop `chasse` 0…1), `REPERES_PLOMBERIE` (caméras `salleDeBain`, `reservoir`, `siphon`, `lavabo`, `colonne` ; place de Mondo en S07 et S15) | `ToilettesTestPlomberie` → `tests/TestPlomberie.tsx` (avec la vraie maison ouverte) |
| jardin | `src/blocs/toilettes/decors/Jardin.tsx` + `decors/jardin/` | `SousJardin` (sous et sur le jardin avant : `trou` 0…1 (se creuse), `cabane` 0…1 (se pose), `odeursCabane`, `mouches`, `tuyau` 0…1 (le tuyau enterré se pose de la maison jusqu'au trou / à la fosse), `pente` (−1 = trop plat, 0 = bonne pente douce, 1 = trop penché ; animable), `ecoulement` 0…1 (eau gris-brun qui coule dans le tuyau ; à pente −1 elle stagne, à 1 elle file et laisse les cubes), `deborde` 0…1, `fosse` 0…1 (la cabane et le trou disparaissent, la cuve se pose), `couches` 0…1 (dépôt, eau, croûte apparaissent l'un après l'autre), `bacteries` 0…1, `drains` 0…1 (tranchées de gravier + tuyaux percés en peigne), `suintement` 0…1, `filtration` 0…1 (l'eau descend dans le sol en s'éclaircissant jusqu'à la nappe)), `REPERES_JARDIN` (caméras `jardin` (S01-S02), `tuyauCoupe` (S09-S10), `fosse` (S11-S12), `drains` (S13-S14), `circuit` (S15, tout le circuit) ; place de Mondo en S02 ; positions écran utiles pour l'habillage : étiquette de pente, fosse) | `ToilettesTestJardin` → `tests/TestJardin.tsx` (avec la vraie `MaisonTerrain`) |
| habillage | `src/blocs/toilettes/Habillage.tsx` + `habillage/*` (réutilise `maison/habillage/index`, `gibraltar/habillage/index`, `pont/habillage/index` SANS les modifier) | `Habillage` (hook « UN TROU → DES TOILETTES », TOILETTES en mot-clé, pastille CHANTIERS, sous-titres L01-L15, filigrane, calques fixes), `CALQUES_GLOBAUX`, `EtiquetteSiphon` (S06 « SIPHON » sur « siphon »), `EtiquettePente` (S10 « 1 À 3 CM / M » sur « centimètres », position pilotable), `EtiquetteFosse` (S11 « FOSSE SEPTIQUE » sur « fosse ») | `ToilettesTestHabillage` |
| sons | `audio/toilettes_sons.py`, `public/blocs/toilettes/son/*`, `src/blocs/toilettes/sons.json` | bruitages + musique (voir plus bas) | — |
| chapitre Cn | `chapitres/Cn.tsx` + `chapitres/cn/*` | `Cn` (f = image globale), `CUES_Cn` | `ToilettesCn`, `ToilettesCnHabille` |

**4 chapitres** : C1 (S01-S04), C2 (S05-S08), C3 (S09-S12), C4 (S13-S15). Index `decors/index.ts` PARTAGÉ : on n'y AJOUTE que ses lignes, sans le réécrire. Chaque agent de brique écrit sa notice `src/blocs/notices/<brique>.md` (`plomberie-toilettes.md`, `jardin-toilettes.md`) et UNE ligne dans `src/blocs/CATALOGUE.md`.

## Son (agent sons, Sonnet)
Reprendre au maximum `audio/maison_sons.py` (clacs leitmotiv, pluie, eau en tuyau, gouttière, oiseaux, vent d'hiver, pelle, musique « tuto chill »). Nouveaux : chasse d'eau (complète, puis remplissage du réservoir avec le sifflement du robinet à flotteur), plic du flotteur, glouglou de siphon (le son vedette de S07), bulles, souffle d'air dans la colonne, mouches (discret), porte de cabane qui grince, eau qui stagne / qui file dans un tuyau, débordement, cuve qui se pose (gros thud), bulles de fosse, petits « miam » de bactéries (pixel, rigolos), gravier qui se déverse, suintement, goutte qui tombe dans la nappe, rouleau de papier (pop), verrou (clic). Musique générée depuis `timing.ts`, relances sur chaque « Alors » (L03, L06, L08, L10, L11, L13), chaleureuse à la fin. **Après tout changement de minutage, régénérer la musique SANS `--cache`.**

## Vérifier, écran, goûts, code
Identiques au contrat de la vidéo 14 (`src/blocs/maison/CONTRAT.md`, sections « Vérifier son travail », « Goûts de l'utilisateur », « Organisation de l'écran », « Conventions de code », « Pièges connus ») : les lire là-bas. Rappels : images fixes groupées en UN lancement (`stills.mjs`), `--gl=angle`, `npx tsc --noEmit -p .` avant chaque rendu, bande des sous-titres y ≈ 1180-1420 libre de Mondo et de l'action, aucun numéro d'image en dur, jamais de `cd` dans un sous-dossier.
