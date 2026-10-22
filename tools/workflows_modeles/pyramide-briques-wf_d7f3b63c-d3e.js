export const meta = {
  name: 'pyramide-briques',
  description: 'Vidéo 2 (la Grande Pyramide) — fabrication des briques : kit désert, pyramide, plateau + carrière + labo, ouvrier, objets, convoi, Mondo guide, habillage, sons + musique, kit de publication ; puis un contrôleur indépendant par brique visuelle',
  phases: [
    { title: 'Briques', detail: '9 briques en parallèle, puis le convoi (ouvrier + objets)' },
    { title: 'Contrôle', detail: 'un contrôleur indépendant par brique visuelle : regarde, critique, corrige' },
  ],
}

const BASE = `Projet : C:/Users/Shadow/Documents/Projet video animation (Windows 11, shell Git Bash ; Node 24, Remotion 4.0.534, three 0.186, @react-three/fiber 9, @react-three/postprocessing 3, Python 3.12 avec numpy/scipy/Pillow, FFmpeg 8.1, GPU RTX A4500 20 Go).
Lis d'abord src/blocs/pyramide/CONTRAT.md (contrat de la vidéo : but, plans, justesse historique, monde, goûts de l'utilisateur, écran, qui fait quoi, comment vérifier), puis les parties de src/blocs/pyramide/STORYBOARD.md qui concernent ta brique (section « Les plans en détail » et « Notes du conseiller historique »), src/blocs/castor/CONTRAT.md (le kit 3D), src/blocs/pyramide/INVENTAIRE_KIT.md et src/blocs/pyramide/timing.ts. Pour le niveau attendu, regarde la vidéo 1 : out/blocs/barrage/barrage_v5_planche.png et quelques images de out/blocs/barrage/cles_v5/.
D'autres agents travaillent EN MÊME TEMPS sur le même projet : ne touche qu'à TES fichiers (tableau « Qui fait quoi » du contrat). N'installe aucun paquet, ne télécharge rien, n'utilise aucun service en ligne, ne lis pas le fichier .env. Ne pose aucune question : tranche et note tes choix.
Code et commentaires en français. Ton rapport final est lu par d'autres agents qui utiliseront ta brique SANS lire ton code : donne l'API EXACTE (chemins d'import, props avec types et unités, constantes exportées, un exemple d'usage de 5 à 15 lignes), les chemins des images de contrôle et les limites connues.`

const RAPPORT = (nom) => `Écris aussi ce rapport final, mot pour mot, dans out/blocs/pyramide/rapports/${nom}.md (crée le dossier si besoin) : c'est ce fichier que liront les réalisateurs des chapitres.`

const KIT = `${BASE}

Tu es le directeur technique du kit (src/blocs/kit/*). Un PREMIER JET a été posé par le réalisateur pour que tout le monde compile : les looks DESERT_AUBE, DESERT_JOUR, DESERT_SOIR, DESERT_CREPUSCULE (fin de kit/saisons.ts), les tuiles calcaire, calcaireClair, sableMouille (kit/textures.ts, les 3 dernières cases de l'atlas) et les blocs B.calcaire, B.calcaireClair, B.sableMouille (kit/voxel.ts). Ces NOMS ne changent pas, et tu ne renommes ni ne supprimes rien d'existant (les autres agents s'en servent en ce moment même). Ta mission : en faire quelque chose de beau et de juste.
1) LOOKS DU DÉSERT : un plateau de roche claire sous un soleil toujours bas. Brume de sable dorée qui donne de la profondeur sans voile laiteux, ombres longues et légèrement bleutées, ciel franc. Le blanc cassé du parement en plein soleil doit garder du détail (rien de brûlé), les faces à l'ombre ne doivent pas se boucher, la roche beige ne doit pas virer au jaune moutarde ni au gris. Vérifie le fondu mixLook AUBE → JOUR → SOIR → CREPUSCULE (il sert à un accéléré de vingt ans en moins de 3 secondes) : pas de saut, pas de stroboscope. Respecte la convention du contrat (le soleil passe au sud, +X = est).
2) TUILES : chaque cube est UNE pierre de taille. Le calcaire doit se lire comme de la pierre taillée posée en assises : un joint discret au bord de la tuile pour qu'on distingue les blocs de près, sans moirage ni grille criarde de loin (regarde à trois distances : 3, 30 et 300 blocs). calcaireClair = le parement brut et « notre bloc » : nettement plus clair que le calcaire, mais pas blanc pur. sableMouille : plus foncé et plus saturé que le sable sec.
3) CONTRE L'EFFET MOQUETTE : fournis de quoi varier les grandes surfaces sans nouvelle tuile : une fonction de teinte par bloc (par exemple tintCalcaire(x, y, z) pour l'option tint de VoxelWorld : chaque pierre a sa nuance, par taches) et une recette de sol melangePlateau(x, y, z) sur le modèle de melangeBarrage (roche claire, éclats de calcaire, sable en plaques, un peu de gravier ; aucune dune).
4) Si, et seulement si, c'est sans risque, tu peux agrandir l'atlas d'une ligne pour une variante de calcaire : vérifie alors tout ce qui dépend de ATLAS_ROWS (kit/matieres.ts) et que la vidéo 1 se rend à l'identique.
5) NON-RÉGRESSION : rends BarrageLong aux images 100, 600 et 1000 avant et après ton travail (out/blocs/pyramide/kit/) et vérifie qu'elles sont identiques.
Test : src/blocs/pyramide/tests/TestKit.tsx (composition PyramideTestKit, 300 images) : un petit décor en gradins de calcaire sur un sol de plateau, quelques blocs de parement clair, une plaque de sable mouillé, un personnage témoin (un pavé de 1,9 de haut suffit) ; les quatre looks tenus une seconde chacun, puis le fondu accéléré, vus de près puis de loin.
Vérification : images clés et planche, au moins 3 itérations sur ce que tu vois. Rapport : valeurs finales, API ajoutée, conseils d'emploi (quel look pour quel plan, comment éviter le beige sur beige).
${RAPPORT('kit')}`

const PYRAMIDE = `${BASE}

Tu es chef décorateur : tu construis LA PYRAMIDE, le décor central de la vidéo. Fichiers : src/blocs/pyramide/decors/Pyramide.tsx et src/blocs/pyramide/decors/pyramide/*. Elle sert aux plans S01, S02, S03, S04, S07, S09, S11 (lis ces plans en détail dans le storyboard, ainsi que la correction du conseiller historique sur le parement).
À livrer (noms d'exports imposés, props à ton choix mais documentées) :
1) GABARIT : côté 240, hauteur = 0,64 × côté (5 cubes de montée pour 4 de retrait, environ 150 assises), centrée à l'origine, base à y = 0 ; fonctions utilitaires (y d'une assise, demi-côté d'une assise, point d'une arête à une hauteur donnée, position du centre d'une face…).
2) Pyramide : la pyramide à degrés, générée hors grille (un maillage par assise ou par petit paquet d'assises, géométries en cache au niveau du module, JAMAIS de maillage refait à chaque image). Elle doit savoir :
   - s'afficher tronquée à N assises, N fractionnaire : la dernière assise arrive avec un petit « pop » (méthode du barrage : src/blocs/barrage/chapitres/c4/mondeAccelere.ts) ;
   - montrer le chantier juste : le pourtour de chaque assise est en parement BRUT blanc cassé (B.calcaireClair), le cœur et le dessus de la dernière assise sont beiges (B.calcaire) ; chaque cube se lit comme un bloc ;
   - se ravaler : un front qui descend du sommet vers la base (0 → 1) ; au-dessus du front les gradins bruts deviennent quatre faces LISSES blanc cassé à joints fins (maillage simple), sommet de la même pierre, sans pointe dorée ;
   - se montrer en « écorché » pour le compte des blocs (S04) : parement fantôme translucide à arêtes pointillées, à travers lequel on voit les blocs, puis une vague de lumière qui descend du sommet assise par assise (teinte par assise, rien à recalculer) et referme le parement ;
   - rester belle de près (remontée le long de l'arête en S11 : les marches défilent en profil contre le ciel, chacune découpée par son ombre) comme de très loin (S03, S04 : aucun moirage, aucune moquette).
3) loiMontee(t) : hauteur relative à cadence constante = 1 − (1 − t)^(1/3) (repères du storyboard : an 10 = 21 % de la hauteur, an 17,5 = mi-hauteur), et sa conversion en nombre d'assises.
4) ContourPointille : le contour de la future pyramide (quatre arêtes jusqu'au sommet, tirets épais clairs à bord sombre) au-dessus des assises déjà posées ; lisible en taille téléphone à toutes les distances utilisées (S03, S07, S11).
5) AssiseTravail + REPERES_ASSISE : le décor des plans rapprochés S01, S02 et de l'arrivée de S11 : le dessus du chantier à mi-hauteur de la pyramide (une grande terrasse de blocs beiges), près du bord la RANGÉE en cours de pose avec ses logements vides (au moins 4 logements pilotables un par un : S01 en remplit un, S02 trois, S11 en montre un seul, vide, au centre), le bord et l'arête en gradins qui plongent dans le vide, le plateau lointain en contrebas (roche claire dans la brume, ni Sphinx, ni autre pyramide, ni rampe). Exporte tout ce dont les réalisateurs ont besoin : position de chaque logement, axe de la rangée, couloirs d'arrivée des traîneaux et zones où se tiennent les équipes, bord de la terrasse, direction du vide, caméras conseillées (image 0 de S01, recul de S01, travelling de S02, arrivée de S11), hauteur de la terrasse dans le gabarit. La terrasse doit être cohérente avec Pyramide tronquée à la même assise (le recul de S01 doit révéler la pyramide en gradins sans changer de décor).
Lumière : conçois pour les looks DESERT_AUBE et DESERT_SOIR du kit (un autre agent les affine en ce moment : importe-les, ne les copie pas). Lutte contre le beige sur beige (contrat).
Test : src/blocs/pyramide/tests/TestPyramide.tsx (composition PyramideTestPyramide, 300 images) : la montée accélérée avec son contour, le ravalement, l'écorché et la vague, puis l'assise de travail vue comme en S01 (image 0 et recul), S02 (travelling) et S11 (arrivée sur le logement vide, remontée de l'arête).
Vérification : images clés et planche, au moins 3 itérations ; mesure le temps de rendu d'une image du grand recul (il doit rester raisonnable : donne le chiffre).
${RAPPORT('pyramide')}`

const PLATEAU = `${BASE}

Tu es chef décorateur des lieux autour de la pyramide. Fichiers : src/blocs/pyramide/decors/Plateau.tsx, Carriere.tsx, Labo.tsx et src/blocs/pyramide/decors/plateau/*. Lis en détail les plans S03, S05, S06, S07, S08, S09, S11 du storyboard et les notes du conseiller historique.
À livrer (noms d'exports imposés, props à ton choix mais documentées) :
1) Plateau + REPERES_PLATEAU : le plateau de Gizeh pour les grands reculs et la révélation de S07. Roche claire, éclats de calcaire, sable en plaques, léger relief ; AUCUNE dune, aucun Sphinx, aucune autre pyramide, aucune rampe, ni Nil ni port lisibles (une bande vert sombre de vallée, à l'EST, noyée dans la brume, est permise). Au SUD de la pyramide, tout près, la FOSSE de la carrière en gradins, et une piste de sol damé clair qui en sort par une pente douce (chaussée de déblais) et file vers le pied sud de la pyramide. La pyramide elle-même est faite par un autre agent (centrée à l'origine, côté 240 : voir le contrat) : laisse sa place libre et plane, et vérifie avec un simple volume témoin. Le monde dépasse la taille d'une grille (420 de côté au plus) : sol lointain simple + zones détaillées là où passe la caméra. Option si le budget suit : la fosse qui se creuse marche après marche (prop de 0 à 1) pendant que la pyramide monte (S03). REPERES_PLATEAU : centre et fond de la fosse, bas et haut de la piste, tracé de la piste jusqu'au pied de la pyramide, caméras conseillées (S03 grand recul depuis le sud ; S07 : départ au fond de la fosse puis panoramique qui sort et découvre la pyramide ; S09 : sur la piste, à contre-jour, pyramide floue au bout).
2) Carriere + REPERES_CARRIERE : le plan rapproché des carriers (S05, S06, début de S07), EMBOÎTÉ dans la fosse du plateau (mêmes coordonnées monde, pour que S07 parte du fond de la fosse et sorte vers la pyramide dans une seule scène). Front de taille en gradins à deux niveaux de travail, paroi du fond dans l'ombre, bande de ciel en haut, sol de roche et de sable. Sur le niveau du haut, NOTRE BLOC : un cube de parement clair cerné de saignées, avec des encoches de levier dessous, qui peut se décoller d'un cran (prop 0 → 1) ; un second bloc en cours de dégagement au niveau du bas. REPERES_CARRIERE : places et orientations des deux carriers, position de notre bloc (avant et après décollement), des saignées (pour les éclats), emplacement du bloc au sol pour le gag de S06, départ du traîneau au bas de la piste, caméras conseillées.
3) Labo + REPERES_LABO + LOOK_LABO : la maquette de laboratoire de S08, en rupture totale avec le chantier (look studio : fond sombre en dégradé, lumière douce ; inspire-toi de src/blocs/marque/c/Studio.tsx et de src/blocs/geo/looks.ts). Une table, un bac de sable à deux couloirs (sec, humide), un mini-traîneau chargé d'un mini-bloc avec un bout de corde. Pilotable par props : position du mini-traîneau dans chaque couloir, bourrelet de sable qui se forme devant le patin à sec, quelques gouttes (cubes bleus) qui tombent, sable qui fonce en vague (B.sableMouille). Exporte le point d'attache de la corde (Mondo la tirera avec sa lune), l'emplacement conseillé de Mondo au-dessus du bac, les caméras. Ni pyramide ni ouvrier dans ce décor.
Lumière : looks DESERT_* du kit pour l'extérieur (importe-les). Lutte contre le beige sur beige : parois à l'ombre contre sol au soleil, ombres portées, ciel dans le cadre.
Test : src/blocs/pyramide/tests/TestPlateau.tsx (composition PyramideTestPlateau, 300 images) : le grand recul de S03 avec un volume témoin à la place de la pyramide, le mouvement de S07 (fond de la fosse → sortie → pyramide), la carrière vue comme en S05 et S06, puis la maquette de labo avec ses props animées.
Vérification : images clés et planche, au moins 3 itérations.
${RAPPORT('plateau')}`

const OUVRIER = `${BASE}

Tu es character designer et animateur. Tu ajoutes l'OUVRIER ÉGYPTIEN au personnage humain en blocs (src/blocs/persos/Humain.tsx et src/blocs/persos/humain/*), sans rien casser de l'existant (les tenues chercheur et explorateur et leurs actions doivent se rendre comme avant : vérifie avec la composition BarrageTestHumain), et tu crées les silhouettes lointaines (src/blocs/persos/Silhouettes.tsx). Lis en détail les plans S01, S02, S05, S06, S07, S09, S10, S11 du storyboard.
1) TENUE 'ouvrier' : peau brune, torse nu, pagne court de lin blanc (pavés), cheveux noirs courts, pieds nus ; jamais de coiffe rayée, de turban, de tunique ni de sandales. Grand visage pixel lisible et attachant. Une prop graine fait varier légèrement la carnation, la coupe et la carrure pour qu'une équipe ne soit pas faite de clones.
2) ACTIONS (une fonction chacune ; chaque action longue expose ses instants clés en props, en images locales, pour que les réalisateurs les calent sur les mots de la voix) :
   - marche à sec (avance le long de +Z, vitesse exportée, pieds qui ne patinent pas) ;
   - tire une corde par à-coups : penché en avant, la corde dans les mains, les pieds qui poussent ; l'instant de l'à-coup est une prop ; variante « meneur » qui lance le « ho… hisse » bouche ouverte ; position MONDE des mains exportée (la corde est faite par un autre agent : il lui faut ce point) ;
   - pèse de tout son poids sur un levier de bois (une grosse poutre, tenue par lui) : anticipation, poussée, relâchement ;
   - dégage un traîneau vide (repart en tirant léger) ;
   - pousse un bloc seul, des mains et de l'épaule (gag de S06) : il recule d'un pas, pousse, ses pieds nus patinent et reculent dans le sable, il glisse et finit la joue écrasée contre la pierre, puis regarde la caméra joues gonflées, cligne des yeux et toise le bloc ;
   - taille au ciseau de cuivre frappé par un maillet de bois en forme de massue (le cuivre est orangé-rosé et accroche le soleil, aucune étincelle) ; instants des coups exportés (pour les éclats et le son) ;
   - entaille au pic à tête de pierre sombre, à coups secs ;
   - porteur : panier de gros pains coniques calé sur l'épaule, tend une jarre ovoïde de terre cuite rouge-brun sans anse ;
   - boit : prend la jarre à deux mains, boit tête en arrière, s'essuie la bouche de l'avant-bras ;
   - fierté : tourne la tête vers la caméra, regard droit, un hochement bref (pas de bras levés), puis reprend la corde ;
   - lâche la corde, mains sur les hanches, lève la tête vers le haut de la pyramide.
   Les objets tenus (levier, ciseau, maillet, pic, jarre, panier de pains) sont à toi. Le bloc de pierre, le traîneau, la corde et les particules sont faits par un autre agent (src/blocs/pyramide/objets/) : utilise de simples témoins dans ton test.
3) SILHOUETTES (Silhouette, FileSilhouettes) : pour les plans larges et les arrière-plans, des personnages de 2 ou 3 pavés (corps brun, pagne clair, tête), très peu coûteux, vivants malgré tout : haleur penché qui tire par à-coups, homme au levier, porteur de jarre, porteur de panier, marcheur, et une variante « accéléré » qui sautille. FileSilhouettes en aligne N le long d'un segment avec un décalage d'un temps entre voisins.
Respecte STRICTEMENT les goûts « animation vivante » du contrat. Lumière de test : DESERT_AUBE et DESERT_SOIR du kit (importe-les).
Test : src/blocs/pyramide/tests/TestOuvrier.tsx (composition PyramideTestOuvrier, 300 images) : toutes les actions enchaînées de près sur un petit décor de calcaire, trois ouvriers côte à côte (graines différentes), puis les silhouettes à distance.
Vérification : images clés et planche, au moins 3 itérations ; juge : attachant ? lisible sur téléphone ? vivant ? juste historiquement ?
${RAPPORT('ouvrier')}`

const OBJETS = `${BASE}

Tu es accessoiriste et animateur d'effets. Fichiers : src/blocs/pyramide/objets/* (tout sauf Convoi.tsx, réservé à un autre agent qui passera après toi et composera l'équipe de halage avec tes objets). Lis en détail les plans S01, S02, S05, S07, S09, S11 du storyboard.
À livrer (noms d'exports imposés) :
1) BlocPierre : le bloc de calcaire mobile (un cube d'une unité, exactement la même matière que les blocs du monde : tuiles calcaire et calcaireClair de l'atlas du kit ; variante claire = « notre bloc »), avec position, rotation, écrasement et ombres. Et l'animation phare de la vidéo, LA POSE : le bloc glisse de son traîneau (il descend de la hauteur des patins, il ne tombe pas de haut) et vient se caler dans son logement contre ses voisins : écrasement de 15 %, rebond amorti, gerbe de poussière. Fournis une fonction qui donne la transformation du bloc à chaque image à partir du point de départ, du logement et de l'image d'impact (les réalisateurs caleront l'impact sur un mot), et qui expose les instants utiles (début de glisse, impact, fin du rebond).
2) Traineau : traîneau de bois à deux patins et traverses (tuiles de bois du kit), chargé ou vide.
3) Corde : une corde épaisse en fibres, faite d'une chaîne de petits pavés TENDUE entre des points donnés (polyligne : par exemple l'attache du traîneau puis les mains de chaque haleur), jamais souple, avec un léger frémissement à l'à-coup.
4) Poussiere, Eclats, Gouttes : petits cubes déterministes (aucun hasard non reproductible) : gerbe de poussière à un impact, traînée de poussière sous un patin qui racle, éclats de calcaire à chaque coup d'outil, gouttes d'eau (cubes bleus) qui tombent. Paramètres : origine, image de départ, quantité, direction, couleur.
Les personnages et les objets qu'ils tiennent (leviers, ciseau, maillet, jarre, panier) sont faits par l'agent ouvrier, la maquette de labo et son mini-traîneau par l'agent plateau : n'y touche pas.
Lumière de test : DESERT_AUBE du kit (importe-le).
Test : src/blocs/pyramide/tests/TestObjets.tsx (composition PyramideTestObjets, 300 images) : un bloc qui se pose dans une rangée (de près : c'est l'image 0 de la vidéo), un traîneau chargé tiré par une corde entre des points mobiles, les trois effets.
Vérification : images clés et planche, au moins 3 itérations ; la pose doit donner envie de la revoir (poids, écrasement, poussière).
${RAPPORT('objets')}`

const CONVOI = (ouvrier, objets) => `${BASE}

Tu composes LE CONVOI, l'équipe de halage complète que quatre chapitres vont utiliser (S01, S02, S07, S09, S11) : fichier src/blocs/pyramide/objets/Convoi.tsx (+ src/blocs/pyramide/objets/convoi/*). Lis ces plans en détail dans le storyboard. Tu assembles les briques de deux agents qui viennent de finir (leurs rapports sont ci-dessous ; tu peux lire leur code mais pas le modifier : signale ce qui manque dans ton rapport et contourne-le chez toi).
=== OUVRIER ET SILHOUETTES ===
${ouvrier || '(rapport indisponible : lis src/blocs/persos/Humain.tsx, src/blocs/persos/Silhouettes.tsx et out/blocs/pyramide/rapports/ouvrier.md)'}
=== OBJETS ===
${objets || '(rapport indisponible : lis src/blocs/pyramide/objets/ et out/blocs/pyramide/rapports/objets.md)'}

À livrer (noms d'exports imposés : Convoi, aCoupsConvoi, reperesConvoi) :
- Convoi : un traîneau (chargé d'un bloc normal, de « notre bloc » clair, ou vide), sa corde tendue, deux files de haleurs (8 à plat, 12 en pente), et en option deux hommes au levier à l'arrière. Les haleurs les plus proches de la caméra sont des ouvriers détaillés (leur nombre et lesquels sont des props), les autres des silhouettes de 2 ou 3 pavés. Tout le monde tire PAR À-COUPS, ensemble mais chacun décalé d'un temps (jamais d'effet figurines, jamais deux personnages qui se traversent) ; le traîneau avance d'un cran à chaque à-coup en raclant (poussière sous les patins), les pieds ne patinent pas, la corde passe par les mains. Un meneur optionnel lance le « ho… hisse ».
- Le convoi suit un segment (plat ou en pente : départ, arrivée) ; son avance est pilotable de deux façons : cadence automatique (à-coups réguliers), ou liste d'images d'à-coups imposée par le réalisateur (pour les caler sur les mots). Variante « dégage » : l'équipe repart avec le traîneau vide.
- aCoupsConvoi : les instants des à-coups (pour le son et pour caler la caméra) ; reperesConvoi : positions MONDE utiles à une image donnée (bloc, avant du traîneau, tête de file, mains du premier haleur, visage du meneur) pour les cadrages, le cadre de visée et les étiquettes.
- Pense aux cinq usages : S01 (de près, le bloc va glisser dans son logement : l'équipe s'arrête, les leviers poussent, puis elle dégage), S02 (trois convois en file, vus de profil), S07 (douze haleurs dans la pente qui sort de la fosse, puis trois convois lointains en silhouettes sur la piste), S09 (vus de face à contre-jour, la caméra recule le long de la corde depuis les mains), S11 (arrivée au pied de la pyramide, l'équipe lâche la corde et lève la tête).
Lumière de test : DESERT_AUBE et DESERT_SOIR du kit.
Test : src/blocs/pyramide/tests/TestConvoi.tsx (composition PyramideTestConvoi, 300 images) : un convoi à plat de près, un convoi en pente, trois en file de profil, un de face à contre-jour.
Vérification : images clés et planche, au moins 3 itérations ; mesure le temps de rendu d'une image avec trois convois.
${RAPPORT('convoi')}`

const MONDO = `${BASE}

Tu es l'animateur de MONDO, la mascotte de la chaîne (petite planète en blocs à grand visage, avec une lune carrée qui lui sert de main). Pour la première fois, il GUIDE le spectateur dans les scènes, à 4 moments (S01, S07, S08, S11 : lis-les en détail dans le storyboard). L'utilisateur se demande encore si un Mondo narrateur « vaut le coup » : c'est cette vidéo qui doit le convaincre. Fichiers : src/blocs/marque/guide/* et des lignes d'export AJOUTÉES à src/blocs/marque/index.ts. Lis d'abord tout src/blocs/marque/ (index.ts, c/Mascotte.tsx, c/visage.ts, c/Studio.tsx, FinDeVideo.tsx, banniere/) et regarde out/blocs/marque/c/planche.png. Ne change RIEN au comportement existant (la fin de marque et le filigrane doivent se rendre comme avant : vérifie avec la composition MarqueTest) ; si la mascotte a besoin d'une option de plus, ajoute une prop facultative dont la valeur par défaut ne change rien.
À livrer (noms d'exports imposés : MondoGuide, bouchesVoix, pointerVers, ancreEcran) :
1) MondoGuide : Mondo prêt à poser dans une scène 3D du kit (<Stage>), avec :
   - sa propre lumière locale pour que son bleu reste bleu et son visage lisible sous le soleil chaud du désert comme dans le look studio (piège connu : voir la bannière) ; il doit avoir l'air d'être DANS la scène (ombre, teinte d'ambiance), pas collé dessus ;
   - l'ANCRAGE À L'ÉCRAN : on lui donne la caméra du plan et une position en pixels (x, y) et une taille à l'écran, il se place dans le monde pour apparaître là, et y reste accroché pendant un mouvement de caméra (recul de S01, panoramique de S07), avec un léger retard élastique pour rester vivant ; ou bien une position monde libre ;
   - la PAROLE : ses lèvres suivent la voix. bouchesVoix donne la bouche (0 fermée, 1 entrouverte, 2 ouverte, 3 « o ») à chaque image à partir des mots minutés de src/blocs/pyramide/voix.json (via VOIX de timing.ts) : une ouverture par syllabe estimée, fermée dans les silences, « o » sur les sons o / ou / on ; le minutage est précis à ±0,1 s, vise le début des mots ;
   - le POINTAGE : pointerVers convertit un point du monde en position de lune (elle file vers la cible, le regard et le corps suivent, avec anticipation et dépassement) ;
   - des gestes de lune prêts à l'emploi : tirer une corde (la position MONDE de la lune doit être exportée pour qu'une corde s'y attache : S08), pencher d'un côté puis de l'autre (« deux avis »), se lever à plat en haussement d'épaules, tapoter, sursauter (S11, S08) ;
   - des réactions : rebond à un impact, sursaut, se tasser avant un demi-tour, se pencher pour regarder en bas, surgir de derrière un bord (S07) ; chaque geste a ses instants clés en props (images) pour que les réalisateurs les calent sur les mots.
2) ancreEcran(cam, x, y, distance ou taille) : la conversion écran → monde utilisée ci-dessus, exportée.
Règles de mise en scène (contrat) : jamais dans la bande des sous-titres (y 1180-1420), jamais dans le coin du filigrane (voir src/blocs/marque/Filigrane.tsx), ne masque jamais le sujet ; environ 20 % de la largeur en S01, plus grand en S08.
Test : src/blocs/pyramide/tests/TestMondo.tsx (composition PyramideTestMondo, 300 images) sur un petit décor de calcaire du kit : sous DESERT_AUBE il dit toute la phrase L01 (lèvres), pointe un cube, rebondit, reste accroché pendant un recul de caméra ; sous DESERT_SOIR il surgit de derrière un bord, dit L07, entraîne un panoramique avec sa lune ; en look studio il tire une corde et manque de basculer ; puis balance la lune et hausse (L11).
Vérification : images clés et planche, au moins 3 itérations ; critères : son bleu reste bleu, visage lisible à 20 % de la largeur sur téléphone, lèvres crédibles, vivant, attachant.
${RAPPORT('mondo')}`

const HABILLAGE = `${BASE}

Tu es motion designer (rétention de shorts). La voix est prête et le minutage exact (src/blocs/pyramide/voix.json, timing.ts). Fichiers : src/blocs/pyramide/Habillage.tsx et src/blocs/pyramide/habillage/*. Pars de la vidéo 1 : src/blocs/barrage/Habillage.tsx et src/blocs/barrage/habillage/ui.tsx (lis-les en entier ; tu peux importer et réutiliser ses composants, sans modifier ses fichiers).
1) Habillage : React.FC<{ f: number }> (f = image GLOBALE), calque 2D global de toute la vidéo :
   - le HOOK pendant S01, complet et lisible dès l'image 0, sans le son : un petit « ENVIRON » au-dessus et « 1 BLOC TOUTES LES 2 MINUTES » en très gros (y ≈ 300-700), surlignage karaoké calé sur les mots de L01 ; il s'efface à la coupe S01 → S02. Pendant S01, Mondo se tient à gauche vers y 760-960 et le bloc vers y 850-1150 : laisse-les libres ;
   - la pastille de série « CHANTIERS » en haut à gauche (nouvelle couleur dans la palette de la marque, petite icône pixel simple : un bloc ou des gradins) ;
   - les sous-titres mot par mot de L02 à L11 (texte « affiche » de voix.json ; 2 à 4 mots à la fois, mot actif surligné, jamais à cheval sur une coupe de SHOTS, bande y ≈ 1180-1420, lisibles sur fond clair comme sur fond sombre : le décor est beige et lumineux). Attention aux nombres : « 2,3 » est un seul mot ; « 20 » et « 000 » sont deux mots de voix.json à afficher comme un seul nombre « 20 000 » ;
   - le filigrane de la chaîne (import depuis src/blocs/marque, règle de placement dans Filigrane.tsx) ; rien à partir de FIN_MARQUE.from.
2) src/blocs/pyramide/habillage/ui.tsx : les calques que les CHAPITRES poseront eux-mêmes (ils dépendent de la caméra 3D). Réexporte ceux de la vidéo 1 qui servent tels quels (étiquette avec surtitre, tampon à texte, compteur d'années, ligne de mesure, « ? », badge) et ajoute (noms imposés) :
   - CompteurBlocs : de 1 à « ≈ 2 300 000 » par paliers (1, centaines, dizaines de milliers, puis déroulé rapide), tics visuels, blocage final avec un choc et un halo ; chiffres séparés par des espaces fines ; indépendant de tout modèle 3D ;
   - CadreVisee : un cadre carré blanc qui se verrouille sur un point projeté (project du kit), version pleine et version vide en tirets (le logement vide de S11), clignotement, étiquette facultative « NOTRE BLOC » ;
   - EtiquetteDouble : surtitre + ligne principale + seconde ligne qui s'ajoute ensuite (S08 : surtitre « EN LABORATOIRE », « EFFORT ÷ 2 » qui se complète en « EFFORT ÷ 2 ENVIRON », puis « SUR LE CHANTIER : PAS PROUVÉ ») ;
   - BadgeTexte : surtitre + ligne (S02 : « HYPOTHÈSE DE CALCUL », « 10 H PAR JOUR · TOUS LES JOURS ») ;
   - de quoi faire le compteur d'années de S03 (0 → 20, surtitre « SELON LA TRADITION », qui claque « 20 ANS »), le tampon « IL Y A PLUS DE 4 500 ANS » (S05), « 2 À 3 TONNES » surtitre « EN MOYENNE » (S06), « JUSTE À CÔTÉ » surtitre « LA CARRIÈRE » avec une ligne pointillée sans chiffre (S07), « QUELQUES MILLIERS À 20 000 HOMMES » surtitre « ESTIMATION » (S09), le grand « ? » de S11.
   Tous les textes sont EXACTEMENT ceux-là (voir le contrat : jamais « 7 J / 7 », jamais de date unique).
3) Lisibilité : chaque texte vérifié lettre par lettre en taille téléphone (dans la police pixel de la vidéo 1 le « C » se lisait « O » : regarde comment cela a été corrigé) ; vérifie aussi « ÷ », « ≈ », « É », « À », « Ô », les chiffres et l'apostrophe.
Test : src/blocs/pyramide/tests/TestHabillage.tsx (composition PyramideTestHabillage, durée de toute la vidéo) : Habillage sur un fond qui alterne beige très clair, ciel bleu et ombre brune, + la démonstration de chaque composant de ui.tsx au moment de son plan.
Vérification : images clés (hook à l'image 0, chaque phrase, chaque composant) regardées en taille téléphone, au moins 3 itérations.
${RAPPORT('habillage')}`

const SONS = `${BASE}

Tu es sound designer et compositeur. Tu crées la bibliothèque sonore et la musique de la vidéo en synthèse locale (Python numpy/scipy + ffmpeg), dans un seul script relançable audio/pyramide_sons.py → public/blocs/pyramide/son/*.wav (48 kHz) + le catalogue src/blocs/pyramide/sons.json ({ "nom": { "fichier": "blocs/pyramide/son/xxx.wav", "duree_s": 0, "description": "..." } }). Appuie-toi sur le savoir-faire de la vidéo 1 : audio/barrage_sons.py (lis-le), src/blocs/barrage/sons.json, et réutilise ou améliore ses sons génériques. Lis TOUT le storyboard : les sons y sont décrits plan par plan.
1) LE LEITMOTIV : le « toc » du bloc de pierre qui se cale dans son logement : sourd, lourd, satisfaisant (pierre contre pierre + un corps grave + un souffle de poussière), jamais un bip. Variantes : 3 prises légèrement différentes, une version courte et légère pour l'accéléré (elle doit pouvoir s'enchaîner de plus en plus vite jusqu'au roulement), un gros « toc » final pour le compteur.
2) LE CHANTIER, réaliste et soigné : traîneau qui racle la roche (à-coup court), bois qui frotte, levier qui craque, corde qui grince sous la tension, maillet de bois sur ciseau de cuivre (mat, sans tintement d'acier), pic de pierre sur calcaire, éclats qui retombent, bloc qui se décolle (craquement + poussière), pieds nus qui patinent dans le sable, choc sourd d'une étiquette, « ho… hisse » d'une équipe (synthèse vocale à formants : s'il ne sonne pas humain, livre plutôt un « han » d'effort collectif grave ou renonce et dis-le), gorgées d'eau, vent de sable, ambiance de chantier lointain (tocs épars, voix indistinctes), foule à l'effort.
3) LE LABO (S08) : sable sec labouré par un patin, quelques gouttes, glissement fluide sur sable humide, petit « ding » de résultat.
4) L'HABILLAGE : tic de compteur et tics en roulement, tic sec de verrouillage du cadre de visée, whoosh des bonds de caméra, tampon qui claque, ding, grand « ? », montée (riser) pour la remontée de l'arête en S11, et un vent seul pour le silence final.
5) LA MUSIQUE, générée à partir du minutage courant pour pouvoir être refaite si le minutage change. Le minutage s'obtient ainsi : npx esbuild audio/pyramide_cues.ts --bundle --platform=node --format=cjs --outfile=out/blocs/pyramide/mix_tmp/cues.cjs --log-level=error puis node out/blocs/pyramide/mix_tmp/cues.cjs (JSON entre @@JSON_DEBUT@@ et @@JSON_FIN@@ : fps, duration, voix avec l'image de chaque mot, shots, chapitres, fin). Structure : S01-S02, une pulsation de percussion sourde, organique (peaux, bois, pas de boîte à rythmes), dont les temps forts tombent sur les « toc » (l'impact de S01 est sur le mot « posé » de L01 ; ceux de S02 sur « 10 », « jour, » et le dernier « jours. » de L02) ; S03-S04, accelerando jusqu'au roulement puis un grand accord sur « millions » ; S05 à S07, un motif « documentaire curieux » plus calme (cordes pincées ou marimba avec de vraies enveloppes, basse ronde, couleur modale discrète qui évoque l'Égypte sans cliché de charmeur de serpents) ; S08, plus léger et joueur ; S09-S10, plus large et chaleureux ; S11, une montée qui suit la remontée de l'arête. La coupure nette en haut du chantier sera faite par le mixage : livre la musique sur toute la durée, plus des pistes séparées (percussions, basse, mélodie, nappe) pour pouvoir la baisser sous la voix. Exporte dans sons.json (clé "_musique") le tempo, les temps forts (en secondes) et les sections.
Vérification : niveaux et loudness (ffmpeg ebur128), forme d'onde et spectrogramme PNG regardés (out/blocs/pyramide/son_controle/) ; sois honnête sur la qualité perçue probable de chaque son. Rapport : liste des sons (noms du catalogue, durée, usage prévu plan par plan), musique (structure, tempo, temps forts), comment relancer.
${RAPPORT('sons')}`

const PUBLICATION = `Projet : C:/Users/Shadow/Documents/Projet video animation. Tâche de rédaction, sans recherche en ligne et sans rien vérifier sur le web.
Écris le kit de publication de la vidéo 2 de la chaîne « Le Monde en Blocs » (@lemondeenblocs sur YouTube, Instagram et TikTok), série CHANTIERS, dans out/blocs/pyramide/publication/publication.md (crée le dossier). Modèle à suivre pour la forme : out/blocs/barrage/publication/publication.md (lis-le). Matière : src/blocs/pyramide/CONTRAT.md (la voix phrase par phrase), src/blocs/pyramide/STORYBOARD.md (sections « Simplifications à signaler » et « Vérification »), src/blocs/pyramide/FAITS.md (les faits et leurs sources avec adresses), src/blocs/PROCESS.md (règles de la chaîne).
Contenu : 3 titres au choix (60 caractères au plus, accrocheurs et EXACTS : toujours « environ » ou une tournure équivalente pour le bloc toutes les deux minutes) ; une légende par plateforme (TikTok, YouTube Shorts, Instagram Reels) de 2 ou 3 lignes ; les hashtags par plateforme (5 à 8, pertinents, jamais #minecraft ni un nom de jeu) ; un commentaire à épingler qui pose UNE question ouverte donnant envie de répondre (la chute de la vidéo est « Comment ils montaient ? On en débat encore. ») ; une section « Ce que la vidéo simplifie » honnête et courte (le calcul du bloc toutes les deux minutes et ses hypothèses, les vingt ans de la tradition, l'estimation de 2,3 millions, le sable mouillé prouvé en laboratoire seulement, les effectifs, « mobilisés », l'absence de rampe à l'image) ; les sources avec leurs adresses (reprises de FAITS.md, sans en inventer) ; un texte alternatif d'accessibilité ; le crédit de la voix (voix de synthèse ElevenLabs) et le rappel de cocher l'étiquette « contenu généré par IA » si la plateforme la demande. Français soigné, ton de la chaîne (curieux, direct, tutoiement). Rapport final : le chemin du fichier et les 3 titres.`

const CONTROLE = {
  pyramide: { nom: 'LA PYRAMIDE', fichiers: 'src/blocs/pyramide/decors/Pyramide.tsx et decors/pyramide/*', test: 'PyramideTestPyramide', regard: `la pyramide en chantier est-elle JUSTE (flancs en gradins blanc cassé bruts, dessus beige, aucune rampe, pas de pointe dorée, ravalement du sommet vers la base, faces lisses à la fin) ? belle de très loin (aucun moirage, pas de moquette, silhouette de pente 52°) et de près (arête de S11, assise de S01) ? le contour pointillé se lit-il sur téléphone ? l'écorché et la vague sont-ils compréhensibles sans explication ? l'assise de travail donne-t-elle une image 0 forte (logement sombre, bloc au soleil, ombres longues, ciel et vide dans le cadre) ? les logements se pilotent-ils un par un ? temps de rendu ?` },
  plateau: { nom: 'LE PLATEAU, LA CARRIÈRE ET LE LABO', fichiers: 'src/blocs/pyramide/decors/Plateau.tsx, Carriere.tsx, Labo.tsx et decors/plateau/*', test: 'PyramideTestPlateau', regard: `aucun anachronisme (ni dune, ni Sphinx, ni autre pyramide, ni rampe, ni Nil lisible) ? la fosse et la piste se lisent-elles ? la révélation de S07 (du fond de la fosse à la pyramide) fonctionne-t-elle dans une seule scène, avec la vraie pyramide (src/blocs/pyramide/decors/Pyramide.tsx : essaie-la à la place du volume témoin si elle est prête) ? la carrière a-t-elle du contraste (paroi à l'ombre, ciel, ombres portées) ou est-ce du beige sur beige ? notre bloc et ses saignées se lisent-ils ? la maquette de labo est-elle en rupture nette, jolie, et ses props (bourrelet, gouttes, sable qui fonce, traîneau) lisibles sur téléphone ?` },
  ouvrier: { nom: "L'OUVRIER ET LES SILHOUETTES", fichiers: 'src/blocs/persos/*', test: 'PyramideTestOuvrier', regard: `tenue juste (pagne de lin, torse nu, pieds nus, aucune coiffe) ? visage attachant et lisible sur téléphone ? CHAQUE action est-elle vivante (anticipation, écrasement, suivi, clignements) et lisible en une seconde : tirer par à-coups, levier, gag du bloc poussé (pieds qui patinent, joue écrasée, regard caméra), ciseau et maillet, pic, jarre tendue, boire, fierté, lever la tête ? rien de figé, d'enterré, de flottant, de traversant ? les objets tenus sont-ils dans les mains ? les silhouettes lointaines vivent-elles ? les tenues de la vidéo 1 sont-elles intactes (BarrageTestHumain) ? les instants clés sont-ils bien pilotables par props ?` },
  convoi: { nom: 'LE CONVOI', fichiers: 'src/blocs/pyramide/objets/Convoi.tsx et objets/convoi/*', test: 'PyramideTestConvoi', regard: `l'effort se sent-il (corps penchés, à-coups, traîneau qui avance par crans, poussière) ? la corde passe-t-elle par les mains, tendue ? chacun est-il décalé d'un temps (pas d'effet figurines), sans chevauchement ? le passage ouvriers détaillés → silhouettes est-il discret ? les cinq usages (S01 de près avec arrêt et leviers, S02 trois convois de profil, S07 douze haleurs en pente, S09 de face à contre-jour, S11 arrivée et lâcher de corde) sont-ils tous réalisables avec l'API, à-coups calables sur des images imposées ? temps de rendu avec trois convois ?` },
  mondo: { nom: 'MONDO GUIDE', fichiers: 'src/blocs/marque/guide/* (et les exports ajoutés à src/blocs/marque/index.ts)', test: 'PyramideTestMondo', regard: `son bleu reste-t-il bleu et son visage lisible sous DESERT_AUBE, DESERT_SOIR et en studio ? a-t-il l'air d'être DANS la scène ? les lèvres suivent-elles vraiment les mots de la voix (compare les bouches aux temps des mots de voix.json sur des images précises) ? l'ancrage à l'écran tient-il pendant un mouvement de caméra, sans trembler ni dériver ? le pointage désigne-t-il bien la cible (lune, regard, corps) ? les gestes (tirer la corde, deux avis, haussement, surgir, rebond) sont-ils lisibles, drôles, vivants ? la fin de marque et le filigrane sont-ils inchangés (MarqueTest) ? un réalisateur peut-il tout caler sur des images par props ?` },
  habillage: { nom: "L'HABILLAGE", fichiers: 'src/blocs/pyramide/Habillage.tsx et pyramide/habillage/*', test: 'PyramideTestHabillage', regard: `le hook est-il complet et lisible dès l'image 0, en une demi-seconde, sur téléphone ? chaque texte est-il EXACTEMENT celui du contrat, lisible lettre par lettre (C/O/G/Q/E, ÷, ≈, accents, chiffres, « 20 000 » en un seul nombre, « 2,3 ») ? les sous-titres sont-ils exactement synchrones avec les mots de voix.json (vérifie sur des images précises), jamais à cheval sur une coupe, lisibles sur beige clair, sur ciel et sur ombre ? rien dans la zone du filigrane, rien pendant la fin de marque ? chaque composant de ui.tsx (compteur de blocs, cadre de visée, étiquette double, badge, compteur d'années, tampon, « ? ») a-t-il du punch et se cale-t-il par props ?` },
}

const CTRL = (k, rapport) => `${BASE}

Tu es un CONTRÔLEUR indépendant et exigeant (référence : les meilleures animations en blocs et les shorts explicatifs à millions de vues). Une brique vient d'être livrée par un autre agent, qui a terminé : ${CONTROLE[k].nom} (${CONTROLE[k].fichiers}). Tu en deviens responsable : tu peux modifier ces fichiers-là, et seulement ceux-là. Son rapport :
${rapport}

1) Rends la composition de test ${CONTROLE[k].test} (images précises et planche) et regarde tout avec un œil neuf, comme un spectateur sur téléphone puis comme le réalisateur qui devra s'en servir. Ne fais pas confiance au rapport : vérifie.
2) Questions à trancher : ${CONTROLE[k].regard}
3) Vérifie aussi : conformité au contrat (justesse historique, goûts de l'utilisateur, organisation de l'écran), exports réellement présents sous les noms imposés, code qui compile (npx tsc --noEmit -p .), fonctions pures du numéro d'image, pas de maillage refait à chaque image. Écris un petit usage « comme un réalisateur » (dans la composition de test) pour vérifier que l'API suffit aux plans du storyboard qui s'en servent ; ajoute ce qui manque.
4) CORRIGE toi-même tout ce qui a un bon rapport impact/effort, sans renommer aucun export ni casser l'API décrite (d'autres agents s'en servent peut-être déjà : tu peux ajouter des props facultatives). Re-rends, regarde, itère au moins 2 fois.
Rapport final = la NOUVELLE notice complète de la brique (elle remplace le rapport ci-dessus, ne dis pas « voir plus haut ») : API exacte et à jour avec un exemple d'usage, images de contrôle, puis une section « Contrôle » : note sur 10 avant et après, ce que tu as corrigé, ce qui reste faible et comment un réalisateur peut le contourner.
${RAPPORT(k === 'habillage' ? 'habillage' : k)}`

const REPRISE = `

IMPORTANT — REPRISE : un premier agent a commencé exactement ce travail puis a été interrompu net (limite d'utilisation atteinte), sans laisser de rapport. Ses fichiers sont en place, peut-être inachevés. Commence par les lire et par rendre la composition de test (ou relancer le script) pour voir où il en était ; garde ce qui est bon, termine et corrige le reste. Ne repars de zéro que si ce qui existe est vraiment mauvais.`

// ————————————————————————————— Briques —————————————————————————————
phase('Briques')
const H = { phase: 'Briques', effort: 'high' }
const B = {}
B.kit = agent(KIT, { label: 'kit désert (looks, tuiles)', ...H })
B.pyramide = agent(PYRAMIDE, { label: 'pyramide', ...H })
B.plateau = agent(PLATEAU + REPRISE, { label: 'plateau + carrière + labo', ...H })
B.ouvrier = agent(OUVRIER + REPRISE, { label: 'ouvrier + silhouettes', ...H })
B.objets = agent(OBJETS, { label: 'objets (bloc, traîneau, corde, effets)', ...H })
B.mondo = agent(MONDO, { label: 'Mondo guide', ...H })
B.habillage = agent(HABILLAGE + REPRISE, { label: 'habillage', ...H })
B.sons = agent(SONS + REPRISE, { label: 'sons + musique', ...H })
B.publication = agent(PUBLICATION, { label: 'kit de publication (Sonnet)', phase: 'Briques', model: 'sonnet' })
for (const k of Object.keys(B)) B[k] = B[k].catch(() => null)
B.convoi = Promise.all([B.ouvrier, B.objets]).then(([o, ob]) => agent(CONVOI(o, ob), { label: 'convoi (équipe de halage)', ...H })).catch(() => null)

// ————————————————————————————— Contrôle (chaque contrôleur part dès que sa brique est livrée) —————————————————————————————
const K = { phase: 'Contrôle', effort: 'high' }
const C = {}
for (const k of ['pyramide', 'plateau', 'ouvrier', 'mondo', 'habillage']) {
  C[k] = B[k].then((r) => (r ? agent(CTRL(k, r) + (k === 'pyramide' || k === 'mondo' ? REPRISE : ''), { label: `contrôle : ${k}`, ...K }) : null)).catch(() => null)
}
// le convoi est contrôlé une fois l'ouvrier contrôlé (il en dépend)
C.convoi = Promise.all([B.convoi, C.ouvrier]).then(([r]) => (r ? agent(CTRL('convoi', r), { label: 'contrôle : convoi', ...K }) : null)).catch(() => null)

const noms = ['kit', 'pyramide', 'plateau', 'ouvrier', 'objets', 'convoi', 'mondo', 'habillage', 'sons', 'publication']
const rapports = {}
for (const k of noms) {
  const brut = await B[k]
  const controle = C[k] ? await C[k] : null
  rapports[k] = { livre: !!brut, controle: !!controle, rapport: controle || brut || null }
}
log(`Briques : ${noms.map((k) => `${k} ${rapports[k].livre ? (rapports[k].controle ? 'ok+contrôle' : 'ok') : 'ÉCHEC'}`).join(' · ')}`)
return rapports
