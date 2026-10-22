# Inventaire du kit au 11/10/2026 (ce qui existe, ce qui manque pour la pyramide)

**1. Le kit** (`C:/Users/Shadow/Documents/Projet video animation/src/blocs/kit/`)
- Décors : grilles `Grid` de cubes (1 bloc = 1 unité) ; faces visibles seulement, recoins ombrés, maillage en cache. Budget : 420×64×420 cellules, moins de 600 000 faces ; un décor de gros plan tient dans 30 à 100 blocs de côté. Que des cubes : aucune pente lisse.
- Blocs : herbe, terre, pierre grise, sable (une seule tuile beige ; mini-pyramide en sable déjà dans la bannière), gravier, boue, bois, neige, glace, eau. Ni calcaire, ni granit, ni palmier ; l'atlas n'a plus que 3 cases libres sur 32.
- Structure qui grandit : méthode du barrage (`barrage/chapitres/c4/mondeAccelere.ts`), un petit maillage par tronçon qui « pop » ; jamais de maillage refait à chaque image.
- Eau : couleur selon la profondeur, écume de rive, vagues, scintillement, niveau qui monte. Un Nil est faisable.
- Looks : heure dorée, quatre saisons, nuit étoilée, espace, sous l'eau, maquette, studio, aube ; `mixLook` les fond. **Pas de look désert** : à écrire (une vingtaine de valeurs, peu coûteux).
- Effets : ombres douces, brume, profondeur de champ, halo, tons film, vignette. Pas de particules dans le kit (poussière et éclats = petits cubes codés dans chaque action), ni rayons de lumière, ni brume de chaleur.
- Caméra : clés interpolées, secousse, `project` (calque 2D accroché à un point 3D).

**2. Mondo** (`src/blocs/marque/`)
- Il sait : 9 expressions (neutre, joie, curieux, clin d'œil, surpris, sérieux, inquiet, triste, choqué) ; 4 bouches de parole (fermée, entrouverte, ouverte, « o ») qui remplacent la bouche de l'expression ; regard imposable dans 9 directions ; paupières ; joues ; écrasement/étirement ; inclinaisons ; vie automatique (souffle, flottement, clignements, coups d'œil). Lune-main : au repos, en orbite, ou posée où l'on veut autour de lui (`luneAt`), avec sursaut (`luneDecal`).
- Pose en scène : composant 3D ordinaire d'un `Stage` ; taille 1 = 1,5 bloc de diamètre (l'humain mesure 1,9), il flotte au-dessus du point `at`. Seul exemple en décor, la bannière : il a fallu 4 lampes locales et un halo très faible, sinon son bleu vire au violet. À reprendre sous le soleil du désert.
- Manque : entrées et sorties (seule la chute de fin existe) ; déplacement avec inertie ; « pointer un objet » (convertir un point du monde en position de lune, tourner regard et corps) ; lèvres calées sur la voix (la démo tourne sur un cycle factice ; à écrire depuis les `mots` de `voix.json`, précis à ±0,1 s : viser la syllabe). Le filigrane montre déjà Mondo en haut à droite : pas de doublon là, ni dans la bande des sous-titres. La question « Mondo narrateur » reste ouverte.

**3. L'humain en blocs** (`src/blocs/persos/`)
- Existant : 1,9 bloc, grosse tête à visage 16×16, coudes et genoux, bras guidés vers une cible, 10 expressions, 10 bouches, option `parle` (bouche pseudo-aléatoire). Deux tenues : chercheur (lunettes, chemise à carreaux), explorateur (chapeau, sac, cuissardes). Huit actions : idle, tape au clavier, scrute, sursaute, pointe (assis), patauge (la seule qui avance), chasse un moustique, victoire. Aucune marche à sec, rien de porté ni de tiré.
- Ouvrier égyptien : nouvelle tenue (peau brune, torse nu, pagne de lin, crâne ras, pieds nus) = une branche dans chaque texture, travail moyen. Actions à écrire, une fonction chacune : marcher, tirer une corde (penché, par à-coups), verser l'eau d'une cruche, tailler (maillet et ciseau, éclats), pousser au levier, porter. Objets inexistants : corde (chaîne de petits pavés tendue entre deux points, jamais souple), traîneau, bloc, cruche, outils.
- Foule : chaque humain = une quinzaine de pavés avec ombres, sans instanciation. 6 à 12 au premier plan : bien. Au-delà de 30 : rendu lourd et plan « figurines » (interdit) ; pour les lointains, silhouettes de 2-3 pavés.

**4. Géographie et habillage**
- `src/blocs/geo/` : globe en blocs (biome désert présent : Sahara couleur sable ; Nil trop fin pour le planisphère), épingle `Repere`, atmosphère, étoiles. La trouée sans nuages est codée sur le Canada : réglage à ajouter. Carte en relief : Canada seulement, pas d'Égypte.
- `src/blocs/barrage/habillage/ui.tsx`, réutilisable par props : cadre satellite, ligne de mesure avec compteur (« 146 m »), étiquette avec surtitre, tampon d'année (accepte un texte : « -2560 »), compteur d'années (bon pour 0 → 20 ans ; ni années négatives ni grands nombres), « ? », badge à texte libre. Manque : un compteur de blocs jusqu'à 2 300 000.
- `src/blocs/barrage/Habillage.tsx` : sous-titres mot à mot, hook karaoké, pastille, filigrane ; câblé sur le barrage, à copier et adapter (pastille CHANTIERS : couleur et icône neuves).

**5. Pour la Grande Pyramide**
- Tel quel : kit, Mondo, fin de marque et ses sons, filigrane, chaîne voix → `voix.json` → `timing.ts`, sous-titres, calques ui, globe et épingle, bruitages génériques (whoosh, ding, tics, étincelle, éclats), modèle de mixage.
- À construire : look désert ; tuiles calcaire, granit, limon, palmier ; monde de Gizeh (plateau, carrière, rampe, Nil et port) ; pyramide qui monte par assises ; ouvrier, actions, objets ; foule lointaine simplifiée ; Mondo guide (entrée, pointage, parole) ; compteur de blocs ; pastille ; sons (pierre qui racle, corde, ciseau, eau versée, vent de sable, « ho hisse ») et musique recolorée.
- Atout (mon calcul, non rendu) : une pyramide à degrés de 240 blocs de côté et 120 de haut contient 2,33 millions de cubes pour environ 120 000 faces visibles, donc dans le budget. « Un cube = une pierre » est tenable, à l'échelle 1 bloc ≈ 1 m, cohérente avec l'humain ; pente de 45° au lieu de 52°.
- À éviter : milliers d'ouvriers, plans larges où l'homme n'est qu'un point ; vues en coupe et intérieurs sombres ; parement lisse, cordes souples, tissus, eau qui coule ; plein cadre de sable ou de mur uni ; soleil au zénith ; visage ou Mondo dans la bande des sous-titres ; trou de plus de 0,8 s.
- Points faibles de la vidéo 1 : coupe de la hutte (tiers bas noir), plan des générations (mur brun), petit bruit dans la voix avant « C'était », filigrane non vérifié dans les applis. Défauts du test à ne pas refaire : « C » lu « O », plan figurines, eau miroir, texture « moquette ».
