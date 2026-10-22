# Brief commun des 4 chapitres de la vidéo 13 (à lire après CONTRAT.md)

Les briques sont livrées et vues sur planche. Leurs notices font foi pour l'API :
- `notices/maquette-mediterranee.md` (MaquetteMediterranee, `REPERES_MAQUETTE`, `CAMERAS_MAQUETTE`, looks) — **en retouche** (plans larges, Marseille perché, gouffre de S06, S07) : l'API ne change pas, les caméras conseillées peuvent être recadrées. Relis la notice avant ton rendu final ;
- `notices/detroit-gibraltar.md` (Detroit, MurBlocs, DigueRoche, Cascade, `REPERES_DETROIT`, `lookDetroit`) — **en retouche** (mur de S01/S13 plus présent, cascade en masse d'eau, relief ancien adouci) : même règle ;
- `notices/grosplans-gibraltar.md` (JeteePort, CoupeFondMarin, FalaiseBassin, `REPERES_GROSPLANS`) et `notices/humain.md`, section « Ajouts de la vidéo 13 » (geste `souleveCarotte`) ;
- `notices/habillage.md`, section « Vidéo 13 » : le calque global pose déjà TOUS les textes. Les chapitres n'en posent AUCUN ; la ligne 14 KM (S02) et la ligne de sel (S08) se repositionnent par les props `ligne14Km` / `ligneSel` de `Habillage` : le chapitre concerné EXPORTE une fonction `(f) => PositionsLigne` (points projetés de la 3D), l'assemblage la branchera ;
- `notices/mondo.md` (Mondo guide).

## Ce que j'ai vu sur les planches, à corriger dans les plans
- **Repère de la maquette** : +Z = SUD (Afrique vers z ≈ +20…+90, Marseille z = −61,5). Une seule `MaquetteMediterranee` par image (uniforms partagés). Pour le virage de S07 : `mixLook(CHALEUR, ANCIEN, a)` au Stage + `ancien={a}` à la maquette.
- **Maquette** : le plan rapproché du bassin ouest (îles, bleus profonds) est le plus beau ; les plans larges rasants ne montraient pas la forme de la mer : garde la forme lisible (botte de l'Italie) quand le plan est large.
- **Détroit** : le meilleur angle de la cascade est `s10Plongee` (bleu + arc-en-ciel) ; `s10` vue du bassin est laiteuse (`brume` 0,3-0,5). Le relief ancien fait des gradins : évite les plans serrés sur une pente nue.
- **Gros plans** : jetée S04 très réussie (démarre vers u ≈ 0,15 pour ne pas avoir la moitié basse d'eau vide). Coupe S08 : passe vite de la coupe au pont (coupe franche plutôt que l'envol qui frôle la coque). Falaise S11 : chaude, garde l'eau lisible dans le tiers bas.
- **Mondo** : il n'a été essayé sous aucun de ces looks ; vérifie qu'il se lit (taille ≥ 18 % de la largeur, pas dans la bande des sous-titres, éclairé). Places : `REPERES_DETROIT.mur.mondo` (S01, S13), `REPERES_MAQUETTE.marseilleQuai` (S05), `REPERES_DETROIT.rocherMondo` (S10).
- **Le Stage** reçoit `frame={f}` (image globale) et `shadowSize` = `ombreTaille` / `ombres[nom]` de la caméra conseillée.

## Règles
- Budget très serré : va droit au but, deux itérations d'images au plus, rapport court.
- Rends ta séquence `Gibraltar<Cn>Habille` à la fin, avec une planche `out/blocs/gibraltar/<cn>/planche.png` (fps=2, vérifie qu'elle couvre TOUT le chapitre).
- Ne touche qu'à tes fichiers (`chapitres/Cn.tsx` + `chapitres/cn/*`). Un défaut dans une brique se contourne dans ton chapitre et se signale dans ton rapport.
- `CUES_Cn` : les repères sonores de ton chapitre, avec les identifiants de `src/blocs/gibraltar/sons.json` (lis-le).
