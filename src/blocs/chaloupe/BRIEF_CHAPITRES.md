# Brief commun des 4 chapitres de la vidéo 11 (à lire après CONTRAT.md)

Les briques sont livrées et vues sur planche. Leurs notices font foi pour l'API :
- `notices/mer-chaloupe.md` (Mer, TroisMats, Iceberg, NavireLointain, Glacon, looks, `REPERES_MER.cameras`) ;
- `notices/chaloupe.md` (Chaloupe, places, Canot, Lanterne, Plouf, Ecope, Chale) ;
- `notices/persos-chaloupe.md` (tenues, expressions, gestes, `FouleChaloupe`) ;
- `notices/tribunal-1842.md` (Tribunal, MarteauJuge, ChapeauTirage) ;
- `notices/habillage.md`, section « Vidéo 11 » : le calque global pose déjà tous les textes, les chapitres n'en posent AUCUN ;
- `notices/mondo.md` (Mondo guide).

## Ce que j'ai vu sur les planches, à corriger dans les plans
- **Nuit** : la mer est belle en contre-jour vers la lune (au nord, −Z). Filme vers le nord dès que possible. Liseré de lune sur les têtes et le plat-bord, lanterne pour les visages. Jamais d'écran bouché : vérifie la luminosité de chaque image comme sur un téléphone.
- **Foule vue de haut = des chapeaux** : pour lire les visages, caméra à 30° d'élévation au plus, face aux passagers (ils regardent la poupe, −X). Les plongées (S01, S08) sont permises parce que le sujet y est la chaloupe pleine ou vide, pas les visages.
- **Expressions** : choisir les `expr` à la main. Les sœurs `resigne` ou `triste`, JAMAIS souriantes (vu sur la planche : une sœur souriait en `leveDeux`). Frank `supplie`. Holmes `determine`. Passagers `peur` et `froid`.
- **Holmes et la victime** (S06) : Holmes se place À CÔTÉ de la victime (`mainEpaule` avec `vers`), il ne marche pas jusqu'à elle. Coupe ou cadre pour cacher son arrivée. La jambe qui traverse un peu le plat-bord pendant la bascule doit être hors champ ou masquée. La bascule finit hors du cadre, puis `Plouf` (sans personnage) et remous.
- **Collision de noms** : `phaseRame` existe dans `persos/Humain` ET dans `decors/index`. Renomme l'un des deux à l'import.
- **Insert du tirage au sort** (S12) : la main de `ChapeauTirage` reste un peu raide et les papiers brillent trop. Cadre serré, plan court, et baisse le halo ou l'exposition si les papiers sont brûlés.
- **Rais du tribunal** : passe `rais` à 0,6 si un visage passe dedans. Recale `s11Accuse` sur le vrai Holmes.
- **Pluie** : elle est fixée autour de `centre` ; mets `centre` près de la caméra.
- **Le Stage** reçoit `frame={f}` (image globale) pour la mer, et `{...OMBRES_TRIBUNAL}` dans le tribunal.

## Règles
- Budget très serré : va droit au but, deux itérations d'images au plus, rapport court.
- Rends ta séquence `Chaloupe<Cn>Habille` à la fin, avec une planche `out/blocs/chaloupe/<cn>/planche.png` (fps=2).
- Ne touche qu'à tes fichiers (`chapitres/Cn.tsx` + `chapitres/cn/*`). Un défaut dans une brique se contourne dans ton chapitre et se signale dans ton rapport.
