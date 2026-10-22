export const meta = {
  name: 'video-barrage-castors-40s',
  description: 'Construit la vidéo complète (~40 s) du plus grand barrage de castors en style blocs : voix, kit eau, humain, castor, géo, décors, sons, habillage, 5 chapitres, mixage, assemblage, 2 tours de revue',
  phases: [
    { title: 'Briques', detail: 'voix (Sonnet), eau+matières, humain, castor+, globe+carte, décors, sons, habillage' },
    { title: 'Chapitres', detail: '5 chapitres en parallèle, chacun dès que ses briques sont prêtes' },
    { title: 'Mixage', detail: 'bande-son complète (Sonnet)', model: 'sonnet' },
    { title: 'Assemblage', detail: 'vidéo complète, rendu, planche' },
    { title: 'Revue', detail: 'critiques de goût + corrections (jusqu’à 2 tours)' },
  ],
}

const BASE = `Projet : C:/Users/Shadow/Documents/Projet video animation (Windows 11, shell Git Bash ; Node 24, Remotion 4.0.534, three 0.186, @react-three/fiber 9, @react-three/postprocessing 3, Python 3.12 avec numpy/scipy, FFmpeg 8.1, GPU RTX A4500 20 Go).
Lis d'abord src/blocs/barrage/CONTRAT.md (contrat de la vidéo complète : storyboard, corrections obligatoires tirées du test, goûts de l'utilisateur, organisation de l'écran, qui fait quoi), puis src/blocs/castor/CONTRAT.md (kit, conventions, pièges), src/blocs/barrage/timing.ts et le code utile du kit src/blocs/kit/.
Regarde aussi le résultat du test de 10 s : out/blocs/barrage_castor_v2_planche.png et les images de out/blocs/cles_v2/.
D'autres agents travaillent EN MÊME TEMPS : ne touche qu'à TES fichiers. N'installe aucun paquet, ne télécharge rien, n'utilise aucun service en ligne.
Code et commentaires en français, style du projet (TypeScript strict, composants React fonctionnels). Ton rapport final est lu par d'autres agents : factuel, précis (chemins exacts, API exacte, constantes exportées).`

const VOIX = `${BASE}

Tu produis la voix off des 10 phrases de src/blocs/barrage/voix.json (champ "texte" = ce qui est prononcé ; "affiche" = sous-titres, à conserver tel quel) avec l'outil local Kyutai TTS (tools/voix_kyutai/ : lis voix.bat, kyutai_voix.py --help ; lancement : NO_TORCH_COMPILE=1 PYTHONIOENCODING=utf-8 "C:/Users/Shadow/kyutai-tts/.venv/Scripts/python.exe" tools/voix_kyutai/kyutai_voix.py ... ; un seul processus GPU à la fois ; mode --lignes pour générer plusieurs phrases d'un coup).
Voix imposée : "fabien" (même voix que le test). Le test a déjà des prises validées pour L01 (texte identique) et L09 (= L3 du test) : réutilise public/blocs/castor/voix/L1.wav et L3.wav et leurs minutages de mots (src/blocs/castor/voix.json) au lieu de les régénérer.
Pour L02 à L08 et L10 : génère 8 prises (graines) par phrase ; garde la plus naturelle et énergique (rythme régulier des mots, pas de voyelle parasite au début, pas de mot avalé). L'agent voix du test a laissé des scripts et une méthode de vérification par reconnaissance vocale : retrouve-les (out/voix_kyutai/, out/blocs/, scripts récents) et réutilise-les pour vérifier que chaque prise retenue dit bien le texte. Attention aux mots difficiles : « Google Earth » et « Wood Buffalo » doivent sonner comme en anglais courant ; si la voix les écorche, essaie une graphie phonétique dans le texte prononcé (ex. « Gougueul Eurse », « Woud Bufalo ») sans toucher au champ "affiche".
Sortie : public/blocs/barrage/voix/L01.wav … L10.wav (48 kHz mono 16 bits, silences de début/fin coupés au-delà de 40 ms) ; réécris src/blocs/barrage/voix.json avec la même structure, "provisoire": false, "duree_s" réels et "mots" [{ mot, debut_s, fin_s }] recalés après découpe (le nombre et l'ordre des mots doivent correspondre au texte AFFICHÉ autant que possible : ex. « 2007 » = un seul mot même si prononcé « deux mille sept » ; documente ta règle).
Vérifie : durées (ffprobe), niveaux crête, transcription. Rapport final : prises retenues, durées, problèmes de prononciation et solutions, chemins.`

const EAU = `${BASE}

Tu es le directeur technique du kit (src/blocs/kit/*) : tu améliores les matières pour toutes les vidéos à venir, SANS casser l'API existante (d'autres agents utilisent le kit en ce moment même : ajoute, améliore, ne renomme rien, ne supprime rien ; vérifie que src/blocs/castor/tests/TestMonde.tsx et la composition BarrageCastor se rendent toujours).
1) EAU (correction n° 3 du contrat) : couleur selon la profondeur (le mesher connaît la colonne d'eau : berges/peu profond = sarcelle clair translucide, profond = bleu nuit), reflets du ciel non mauves en rasant (Fresnel maîtrisé), scintillement du soleil animé par le numéro d'image (normal map procédurale déterministe dont le décalage dépend de f — trouve un moyen propre, par ex. une fonction exportée appelée par Stage avec la frame courante, ou une prop), petite écume/clair le long des berges si possible. Résultat attendu : de l'eau qui se lit comme de l'eau vue du ciel (satellite), en plan moyen et en gros plan.
2) BARRAGE (correction n° 4) : nouvelles tuiles pour casser la « moquette » (2-3 variantes de branchages, boue humide, pierres, bout de bûche) et un moyen simple de les mélanger (nouveaux blocs ou variantes choisies par position dans buildMeshes).
3) HIVER ET SAISONS (pour les chapitres C4 et S09) : blocs « glace » (translucide bleuté, rendu dans le maillage de l'eau ou un maillage dédié), « neige » au sol déjà présent (vérifie qu'il est beau), herbe enneigée ; et kit/saisons.ts : des Look exportés (HIVER, PRINTEMPS, ETE, AUTOMNE, NUIT, ESPACE pour un fond étoilé noir, SOUS_L_EAU) + une fonction mixLook(a, b, t) pour faire défiler les saisons en accéléré.
4) Ciel étoilé pour l'espace : si le SkyDome ne peut pas le faire, ajoute une option (ex. look.etoiles) qui dessine des étoiles déterministes.
Test : src/blocs/barrage/tests/TestEau.tsx = composition BarrageTestEau : petit lac avec berges, barrage varié, glace sur une partie, caméra qui passe de la vue du ciel au ras de l'eau (10 s), + un plan avec le look ESPACE.
Vérification : images clés et planche, comparaison avant/après sur la scène du test (rends BarrageCastor frame 100 et 190 avant et après), au moins 2 itérations. Rapport : API ajoutée (exacte), comment l'utiliser, images de contrôle.`

const HUMAIN = `${BASE}

Tu es character designer et animateur. Tu crées le personnage HUMAIN en blocs de la chaîne (il servira aussi de futur narrateur-mascotte) : src/blocs/persos/Humain.tsx (+ src/blocs/persos/humain/*).
Design : proportions « mob humain » en blocs (tête cubique, corps, bras, jambes articulés), mais design MAISON (pas Steve) : attachant, grand visage pixel lisible (yeux avec reflet, sourcils expressifs, bouche) et expressions par textures (neutre, concentré, plisse les yeux, surpris, émerveillé, content, fier, agacé). Variantes par prop tenue : 'chercheur' (2007 : lunettes, pull ou chemise à carreaux, cheveux, éventuellement barbe courte) et 'explorateur' (chapeau, sac à dos, cuissardes, filet anti-moustique relevable). Textures pixel maison (pixelTexture du kit).
API : export const Humain: React.FC<{ f: number; action: ActionHumain; tenue: 'chercheur' | 'explorateur'; at?: V3; yaw?: number; regard?: [number, number]; graine?: string }> (f = image LOCALE de l'action ; pivot au sol ; regarde +Z à yaw 0 ; hauteur ≈ 1,9 bloc). Actions : 'assisTape' (assis sur une chaise, tape au clavier, petits mouvements de tête), 'scrute' (se penche vers l'écran, plisse les yeux, remonte ses lunettes), 'surpris' (sursaute en arrière sur sa chaise avec anticipation, lunettes qui sautent, yeux énormes), 'pointe' (pointe l'écran puis se tourne vers la caméra, bouche ouverte), 'patauge' (marche dans l'eau jusqu'aux genoux, bras qui équilibrent, avance le long de +Z, exporte la vitesse), 'chasseMoustique' (se tape le cou/la joue), 'victoire' (lève les bras, petit saut, sur le barrage), 'idle'. Exporte une chaise et un bureau ? NON : le bureau est fait par l'agent décors ; exporte seulement la hauteur d'assise (ASSISE_Y) et la position des mains au clavier pour qu'il s'aligne. Exporte aussi un composant <Moustiques f centre rayon nombre /> (petits pixels sombres qui tournent de façon erratique mais déterministe).
Respecte STRICTEMENT les goûts « animation vivante » (écrasement/étirement, anticipation, rebonds, suivi décalé, regards, clignements).
Test : src/blocs/barrage/tests/TestHumain.tsx = composition BarrageTestHumain (10 s) qui enchaîne les actions des deux tenues sur un petit décor de blocs, sous GOLDEN_HOUR (et un passage de nuit avec une lampe pour juger 'chercheur').
Vérification : images clés et planche, au moins 2 itérations ; juge : mignon ? lisible sur téléphone ? vivant ? Rapport : API exacte, images de contrôle, limites.`

const CASTOR = `${BASE}

Tu es l'animateur du castor (src/blocs/castor/Castor.tsx et src/blocs/castor/perso/*, créés pendant le test). Tu AJOUTES des actions sans casser l'API existante (la composition BarrageCastor du test doit toujours se rendre à l'identique ou mieux).
Nouvelles actions : 'ronge' (ronge un tronc d'arbre en blocs : copeaux qui volent, le tronc prend une forme de sablier, puis l'arbre craque et TOMBE avec anticipation, rebond et nuage de feuilles — fournis le composant <ArbreRonge f chuteA={image} at yaw /> et exporte les images clés), 'montreDents' (gros plan possible : sourire fier qui découvre les incisives orange, reflet métallique qui balaie les dents + étincelle — les dents « durcies au fer »), 'dortHutte' (roulé en boule, respiration, oreilles qui frémissent), 'mangeBrindille' (assis, tient une brindille dans les pattes avant et la grignote comme un épi de maïs), 'nageSousEau' (entièrement sous l'eau : corps allongé, pattes arrière qui poussent, queue qui godille, bulles), 'perplexe' (tête penchée, sourcil levé, regarde quelqu'un, petit « ? » possible via une prop), 'grandit' (la taille passe de 0,5 à 1 sur la durée, pour l'accéléré des générations) — et un utilitaire d'empreinte au sol (rayon d'occupation selon la taille) pour éviter que deux castors se chevauchent.
Corrige au passage ce que la revue du test reprochait au perso (rapport de revue : out/blocs/revue_perso/ s'il existe ; défauts connus : héros trop dressé en E, poings sur les hanches illisibles, chevauchements dans la famille).
Test : src/blocs/barrage/tests/TestCastor.tsx = composition BarrageTestCastor (10 s) qui montre toutes les nouvelles actions (avec l'arbre qui tombe, et un aquarium/coupe d'eau simple pour 'nageSousEau').
Vérification : images clés et planche, au moins 2 itérations. Rapport : API exacte (nouvelles actions, composants, constantes exportées), images de contrôle.`

const GEO = `${BASE}

Tu crées les briques « géographie » de la chaîne (elles serviront aussi aux futures séries géopolitique et « Et si… ») : src/blocs/geo/*.
1) <Globe f rotation? /> : la Terre entière en blocs (sphère voxel, rayon ~48-64 blocs) avec des continents RECONNAISSABLES dessinés à partir d'une carte équirectangulaire basse résolution que tu codes toi-même dans un fichier de données (ex. 128×64 caractères : océan, terre, glace, désert, forêt boréale, forêt tropicale, montagne) — soigne les silhouettes (Amériques, Groenland, Europe, Afrique, Asie, Inde, Indonésie, Australie, Antarctique, Japon, Royaume-Uni, Madagascar…), puis vérifie sur rendu et corrige jusqu'à ce qu'un spectateur reconnaisse la Terre au premier coup d'œil. Océans avec dégradé de profondeur, pôles glacés, éventuellement une couche de nuages en blocs blancs translucides qui tourne doucement, halo d'atmosphère bleuté sur le bord. Fournis latLonVersMonde(lat, lon, rotation) pour placer un repère (le barrage : 58,27° N, 112,25° O) et un composant <Repere at /> (balise pixel qui pulse).
2) <CarteCanada f /> : diorama du Canada en blocs posé comme une maquette : relief (Rocheuses à l'ouest, bouclier canadien), baie d'Hudson, Grands Lacs, côtes découpées, îles arctiques, forêt boréale sombre, toundra au nord, les États-Unis en dessous en ton neutre désaturé, océans autour ; frontières de provinces facultatives (fines lignes) mais l'Alberta doit pouvoir être mise en valeur (prop surligne?: 'alberta'). Données dessinées par toi (grille basse résolution), vérifiées par rendu. Fournis canadaVersMonde(lat, lon) pour le repère du parc Wood Buffalo (58,27° N, 112,25° O) et une zone « parc » délimitable.
3) Looks : utilise ou complète ceux de l'agent kit (kit/saisons.ts, look ESPACE avec étoiles) — si ce n'est pas encore prêt, crée ton propre Look local dans src/blocs/geo/ ; ne modifie pas le kit.
Test : src/blocs/barrage/tests/TestGeo.tsx = composition BarrageTestGeo (10 s) : 0-5 s le globe qui tourne avec le repère du barrage, 5-10 s la carte du Canada avec zoom vers Wood Buffalo.
Vérification : images clés et planche, au moins 3 itérations sur la reconnaissance des formes (c'est le critère n° 1). Rapport : API exacte, images de contrôle, limites.`

const DECORS = `${BASE}

Tu es chef décorateur des décors spéciaux de la vidéo : src/blocs/barrage/decors/*.
1) <Bureau2007 f zoomEcran={0..1} /> : la pièce du chercheur en blocs, de nuit, chaleureuse : bureau, ordinateur de 2007 (écran plat épais ou cathodique) dont l'ÉCRAN affiche l'image satellite du barrage (texture tirée d'une image : produis public/blocs/barrage/ecran_satellite.png en rendant une vue de dessus du monde du test — composition BarrageCastor vers l'image 100, sans habillage si possible, sinon une vue dédiée avec Stage + getMonde() — puis charge-la comme texture avec delayRender) avec une interface « Google Earth » générique dessinée en pixels (sans logo réel) ; le zoom de l'image à l'écran se pilote par zoomEcran (on part de loin et on zoome sur le barrage) ; lampe de bureau chaude (pointLight), fenêtre avec ciel de nuit, quelques objets (tasse, piles de papiers, carte punaisée). Le chercheur (agent humain : src/blocs/persos/Humain.tsx, tenue 'chercheur', action 'assisTape' etc.) sera assis devant : exporte la position de la chaise, de l'écran, du clavier, et une caméra conseillée (plans : large de la pièce, par-dessus l'épaule vers l'écran, gros plan visage éclairé par l'écran).
2) <CoupeHutte f saison={'automne'|'hiver'} transitionHiver?={0..1} /> : vue en coupe (diorama coupé net, cadre sombre sur la tranche comme une maquette) d'un lac de castors : surface de l'eau, hutte en dôme de branches et boue dont la chambre est AU SEC au-dessus de l'eau, tunnel d'entrée qui débouche SOUS l'eau, réserve de branches plantées dans la vase, fond du lac, berge avec arbres. En hiver : la surface devient de la glace (épaisseur visible dans la coupe), neige sur la hutte et la berge, l'entrée reste sous la glace. transitionHiver anime le passage (la glace se forme bloc par bloc depuis les bords). Exporte les emplacements : chambre (2-3 castors), chemin de nage du tunnel (pour un castor qui nage sous l'eau), réserve, et une caméra conseillée. Lumière : coupe lisible, ambiance sous-marine bleutée sous la surface.
Utilise les ajouts de l'agent kit (glace, neige, looks HIVER/SOUS_L_EAU dans kit/saisons.ts) s'ils existent quand tu en as besoin ; sinon fais avec les blocs existants et indique ce qui devra être branché.
Test : src/blocs/barrage/tests/TestDecors.tsx = composition BarrageTestDecors (10 s) : 0-5 s le bureau (zoom écran de 0 à 1) avec un pavé témoin à la place du chercheur, 5-10 s la coupe de la hutte qui passe de l'automne à l'hiver.
Vérification : images clés et planche, au moins 2 itérations. Rapport : API exacte, positions exportées, images de contrôle, limites.`

const SONS = `${BASE}

Tu es sound designer et compositeur. Tu crées la bibliothèque sonore et la musique de la vidéo, en synthèse locale (Python numpy/scipy + ffmpeg), dans audio/barrage_sons.py (un seul script relançable) → public/blocs/barrage/son/*.wav (48 kHz) + catalogue src/blocs/barrage/sons.json : { "nom": { "fichier": "blocs/barrage/son/xxx.wav", "duree_s": 0, "description": "..." } }.
Reprends les sons du test (public/blocs/castor/son/*, script audio/castor_son.py) en les copiant/améliorant, et ajoute, réalistes et soignés (pas de « bips » cheap) : frappe au clavier (rafale et touches isolées), clic de souris, petit son d'interface 2007 (zoom numérique « bloup »), ventilateur d'ordinateur, whoosh spatial/planète qui tourne, repère qui tombe sur une carte (petit choc boisé + ding léger), « ? » comique, rongement de bois (crocs qui croquent, en boucle), craquement d'arbre qui cède + chute + froissement de feuilles, éclaboussures, bulles sous l'eau, ambiance sous-marine étouffée, glace qui se forme (craquements cristallins), vent d'hiver, défilement des saisons (whoosh + tic), tic de compteur d'années, pas qui pataugent dans le marais (succion), bourdonnement de moustiques, claque sur la joue, petit jingle de victoire (synth chaleureux, court), étincelle, claquement de queue sur l'eau, ambiance de marais boréal.
MUSIQUE (obligatoire sur 40 s, correction n° 7) : un fond musical de 45 s (sera coupé) « documentaire ludique et curieux », 100-110 BPM, instruments synthétisés soignés (pizzicato ou marimba avec vraies enveloppes, basse ronde douce, pad discret, petite percussion légère), réverbération (réponse impulsionnelle synthétique), stéréo ; une variation plus calme vers 20-28 s (la coupe sous l'eau) et une remontée pour le final ; fournis aussi les pistes séparées (stems) pour pouvoir la baisser sous la voix. Exporte le tempo et les temps des mesures dans sons.json (clé "_musique") pour que les coupes puissent tomber sur les temps.
Vérification : mesure niveaux et loudness (ffmpeg ebur128), forme d'onde/spectrogramme PNG regardés ; sois honnête sur la qualité perçue probable. Rapport : liste des sons (noms du catalogue), musique (structure, tempo), chemins.`

const HABILLAGE = (voixRapport) => `${BASE}

Tu es motion designer (rétention de shorts). La voix est prête (rapport ci-dessous ; src/blocs/barrage/voix.json et timing.ts sont désormais exacts).
${voixRapport || ''}

Pars de src/blocs/castor/Habillage.tsx (test) et crée :
1) src/blocs/barrage/Habillage.tsx : export const Habillage: React.FC<{ f: number }> — calque global de toute la vidéo : hook pendant S01-S02 (« CE BARRAGE SE VOIT DEPUIS L'ESPACE », même phrase que la voix), pastille de série « ANIMAUX », sous-titres mot par mot pour toutes les phrases (texte "affiche", chiffres : 800, 2007, 1980, 10, 2014 ; mot actif surligné ; 2-4 mots à la fois ; jamais à cheval sur une coupe de SHOTS : coupe le groupe de mots à la frontière ; bande y ≈ 1180-1420), et rien d'autre de global.
2) src/blocs/barrage/habillage/ui.tsx : composants réutilisables que les CHAPITRES poseront eux-mêmes (car ils dépendent de la caméra 3D) : <HudSatellite f debut fin coords /> (repris du test), <LigneMesure f points={écran[]} debut fin valeur={800} unite="m" /> (polyline qui suit l'arc, compteur ease-out, flash), <Etiquette f x y texte debut /> (étiquette pixel avec trait vers un point projeté), <TamponDate f annee debut /> (grosse année « 2007 »/« 2014 » qui tombe avec écrasement, style pixel, coin supérieur), <CompteurAnnees f de={1980} a={1990} debut fin /> (compteur qui défile avec tics visuels), <Interrogation f x y debut /> (« ? » pixel qui pop), <BadgeRecord f debut /> (« RECORD DU MONDE »). Exporte aussi le hook de chargement des polices.
Correction n° 1 OBLIGATOIRE : le « C » de Pixelify Sans se lit « O ». Teste chaque police installée sur « CE BARRAGE / L'ESPACE / CASTORS / GÉNÉRATIONS / 2007 » en taille téléphone, choisis la plus lisible qui garde le style blocs (ou corrige les glyphes, ex. contour/ombre en escalier qui ne bouche pas l'ouverture du C), et vérifie lettre par lettre sur rendu.
Test : src/blocs/barrage/tests/TestHabillage.tsx = composition BarrageTestHabillage (durée de toute la vidéo) : Habillage sur fond neutre + démonstration de chaque composant de ui.tsx à des moments différents.
Vérification : images clés (hook, chaque phrase, chaque composant) regardées en taille téléphone, au moins 2 itérations. Rapport : API exacte de Habillage et de chaque composant ui.tsx, police retenue et pourquoi, images de contrôle.`

const CHAP = {
  C1: { plans: 'S01, S02, S03', besoin: ['eau', 'sons', 'hab'], brief: `Tu reprends les plans A, B, C du test (src/blocs/castor/BarrageCastor.tsx, camera.ts, monde.ts, Castor.tsx) et tu les adaptes au nouveau minutage (SHOTS.S01-S03) et au nouveau texte de L02 (« 800 mètres : le plus long du monde. »), en les améliorant : eau et barrage du nouveau kit, hook lisible (l'habillage global s'en charge : laisse la place en haut), grand recul encore plus spectaculaire, vue satellite avec <HudSatellite>, <LigneMesure> qui suit l'arc du barrage (damPath projeté) jusqu'à 800 m puis <BadgeRecord> sur « le plus long du monde ». La fin de S03 doit préparer le plan suivant (C2 continue de monter vers l'espace depuis une vue de dessus du barrage) : termine sur une vue de dessus stable et bien centrée sur le barrage.` },
  C2: { plans: 'S04, S05', besoin: ['geo', 'humain', 'decors', 'eau', 'sons', 'hab'], brief: `S04 : on part d'une vue de dessus du monde du test centrée sur le barrage (comme la fin de C1 : getMonde() de src/blocs/castor/monde.ts) et la caméra continue de monter ; le monde devient minuscule et se fond dans le Globe (fondu ou raccord d'échelle soigné) ; la Terre en blocs tourne lentement sur fond étoilé, le repère du barrage pulse, minuscule ; <Interrogation> sur « personne ne le connaissait ». S05 : 2007, le bureau de nuit (Bureau2007) et le chercheur (Humain tenue 'chercheur') : il tape, zoome (zoomEcran), scrute, se fige, SURSAUTE et pointe l'écran sur « …sur Google Earth » (cale l'action sur motAt) ; <TamponDate annee={2007}> ; varie les plans (large, par-dessus l'épaule vers l'écran, gros plan du visage éclairé par l'écran).` },
  C3: { plans: 'S06, S07', besoin: ['geo', 'castor', 'eau', 'sons', 'hab'], brief: `S06 : la CarteCanada en maquette, la caméra plonge vers le repère du parc Wood Buffalo (Alberta mise en valeur), <Etiquette> « PARC NATIONAL WOOD BUFFALO », puis on descend jusqu'au ras de la forêt boréale infinie (monde du test ou forêt dédiée) : aucune route, aucun sentier. S07 : construction : le castor RONGE un arbre qui tombe (ArbreRonge), porte des branches, tasse la boue (actions du castor), et sur « des dents orange, durcies au fer » un GROS PLAN 'montreDents' avec reflet métallique ; plans courts et rythmés, calés sur les mots (motAt) : « branches », « boue », « dents orange ».` },
  C4: { plans: 'S08, S09', besoin: ['decors', 'castor', 'eau', 'sons', 'hab'], brief: `S08 : la CoupeHutte : on découvre la coupe (travelling latéral ou recul), un castor NAGE sous l'eau dans le tunnel (nageSousEau) et remonte dans la chambre au sec où dort/mange la famille ; sur « même sous la glace » la glace se forme (transitionHiver), la neige tombe, l'entrée reste sous la glace. S09 : accéléré 1980 → 1990 sur le monde du test (vue en hauteur de 3/4 sur le barrage et le lac) : <CompteurAnnees de={1980} a={1990}>, saisons qui défilent (mixLook entre les looks de kit/saisons.ts : neige, printemps, été, automne), le barrage POUSSE d'un bout à l'autre (révèle-le progressivement : par ex. des tronçons de grille séparés qui apparaissent avec un petit pop, sans reconstruire tout le maillage à chaque image), le lac monte ; sur L09 « générations », des castors grandissent (action 'grandit') et se succèdent sur le barrage.` },
  C5: { plans: 'S10, S11', besoin: ['humain', 'castor', 'eau', 'sons', 'hab'], brief: `S10 : 2014, <TamponDate annee={2014}> : l'explorateur (Humain tenue 'explorateur') patauge dans le marais du monde du test vers le barrage, moustiques (<Moustiques>), il se tape la joue, puis monte sur le barrage et lève les bras (victoire) ; le castor héros le regarde, perplexe ('perplexe'). Calage : « Le premier humain à marcher dessus ? » pendant la marche, « C'était en 2014 » au moment où il pose le pied / lève les bras. S11 : gros plan du héros qui regarde la caméra et fait son clin d'œil (comme le plan E du test, avec les corrections de la revue : moins dressé, salut lisible) ; la toute dernière image doit pouvoir enchaîner sur la première image de S01 (même cadrage approximatif du castor, pour une boucle).` },
}

const CHAPITRE = (id, c, rapports) => `${BASE}

Tu es réalisateur du chapitre ${id} (plans ${c.plans}) de la vidéo. Fichier : src/blocs/barrage/chapitres/${id}.tsx (+ src/blocs/barrage/chapitres/${id.toLowerCase()}/* si besoin). Composition de test déjà déclarée : Barrage${id} (rend le chapitre seul, image locale 0 = début du chapitre).
API à respecter (remplace le fichier provisoire) : export const ${id}: React.FC<{ f: number }> où f = numéro d'image GLOBAL de la vidéo (de CHAPITRES.${id}.from à CHAPITRES.${id}.to) ; export const CUES_${id}: Cue[] = repères sonores (images GLOBALES, noms pris dans src/blocs/barrage/sons.json) pour chaque action marquante de ton chapitre (impacts, whooshs, ambiances avec début, interface, etc.) — le mixage les placera.
Brief : ${c.brief}
Règles : lis SHOTS / VOIX / motAt de timing.ts (aucun numéro d'image en dur) ; une coupe = changement de caméra à l'image de début du plan ; un plan peut avoir son propre <Stage> (les plans d'une même <Stage> partagent la scène) ; cale les actions sur les mots (motAt) ; les calques qui suivent la 3D (étiquettes, ligne de mesure, tampons) sont posés par TOI avec les composants de src/blocs/barrage/habillage/ui.tsx (project() du kit pour les positions écran) ; le calque global (hook, pastille, sous-titres) est posé par l'assemblage : respecte l'organisation de l'écran du contrat (bande des sous-titres libre de visages). Corrections obligatoires du contrat (pas de plan figurines, eau, barrage, pas de trou > 0,8 s sans mouvement).
Briques disponibles (rapports des agents) :
${rapports}

Vérification obligatoire : rends ton chapitre (composition Barrage${id}, --concurrency=2) et fais une planche (fps=4) ; regarde chaque plan comme un spectateur exigeant sur téléphone (avec l'habillage global en tête : pose-le dans ta composition de test si utile) ; itère au moins 2 fois sur cadrage, lumière, jeu des personnages et rythme. Vérifie que rien n'est enterré, flottant ou traversant.
Rapport final : ce que fait chaque plan (images), CUES exportés, images de contrôle, limites.`

const MIX = (rapports) => `${BASE}

Tu fais le MIXAGE de la bande-son complète (tâche technique). Entrées : voix (public/blocs/barrage/voix/*.wav, placées aux images VOIX[i].from de timing.ts), bibliothèque de sons et musique (src/blocs/barrage/sons.json, public/blocs/barrage/son/*), repères sonores exportés par les chapitres (CUES_C1 … CUES_C5 dans src/blocs/barrage/chapitres/C*.tsx).
Rapports utiles :
${rapports}

Écris audio/barrage_mix.py (relançable) : pour lire les CUES depuis le TypeScript, génère un petit fichier JSON avec esbuild (npx esbuild <script .ts qui importe les chapitres et timing, imprime JSON> --bundle --platform=node … puis node) — ou une autre méthode fiable. Placement à l'échantillon près (image / 30 s). Musique sous toute la vidéo (coupée à DURATION/30 s, fondu de fin calé pour que la fin puisse boucler), ducking de la musique et des ambiances sous la voix (−8 à −10 dB, attaque/relâche douces), voix devant et claire (présence vers 3 kHz), loudness final −14 LUFS intégré, plafond −1 dBTP, 48 kHz stéréo. Sortie : public/blocs/barrage/mix.wav (+ copie out/blocs/barrage/mix.wav) et out/blocs/barrage/mix_rapport.txt (liste des cues placés en secondes, sons manquants, niveaux mesurés).
Vérification : ebur128, forme d'onde PNG regardée, pas de saturation, aucun cue manquant (si un nom de son n'existe pas dans le catalogue, choisis le plus proche et signale-le). Rapport : chemins, niveaux, cues placés/manquants.`

const ASSEMBLE = (rapports) => `${BASE}

Tu ASSEMBLES la vidéo complète. Rapports des agents :
${rapports}

1) src/blocs/barrage/BarrageLong.tsx : pour chaque chapitre une <Sequence from={CHAPITRES.Cn.from} durationInFrames={…}> qui rend <Cn f={from + image locale} /> (premountFor quelques images si cela évite un à-coup au montage du ThreeCanvas), puis le calque global <Habillage f /> par-dessus, puis <Audio src={staticFile('blocs/barrage/mix.wav')} />.
2) Rends : npx remotion render src/index.ts BarrageLong out/blocs/barrage/barrage_long.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error (mesure le temps). Vérifie flux vidéo et son (ffprobe), durée = DURATION/30.
3) Planche : ffmpeg -y -v error -i out/blocs/barrage/barrage_long.mp4 -vf "fps=1,scale=216:-1,tile=8x5" -frames:v 1 out/blocs/barrage/barrage_long_planche.png ; images pleine taille du milieu de chaque plan (S01…S11) et de chaque coupe (dernière image avant / première après) dans out/blocs/barrage/cles/.
4) Regarde tout : raccords entre chapitres, sous-titres qui masquent un visage ou chevauchent un calque de chapitre, trous de rythme, à-coups, écrans vides ou noirs, désynchro son/image (compare les CUES et les images). Corrige ce qui relève de l'assemblage (ou un petit défaut évident dans un chapitre) et re-rends.
Rapport final : chemins (vidéo, planche, images clés), durée, temps de rendu, défauts restants par plan.`

const CRIT_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string' },
    note_sur_10: { type: 'number' },
    corrections: { type: 'array', items: { type: 'object', properties: {
      titre: { type: 'string' },
      plan: { type: 'string', description: 'S01…S11 ou global' },
      detail: { type: 'string', description: 'changement concret : fichier, valeurs, images concernées' },
      impact: { type: 'integer', minimum: 1, maximum: 5 },
      effort: { type: 'integer', minimum: 1, maximum: 5 },
    }, required: ['titre', 'plan', 'detail', 'impact', 'effort'] } },
  },
  required: ['verdict', 'note_sur_10', 'corrections'],
}

const LENSES = [
  { key: 'image', lens: "lumière, direction artistique, décors et caméra : film ou jeu mobile ? lisibilité sur téléphone, composition, couleurs, exposition, eau, globe et carte reconnaissables, cohérence de style entre les plans" },
  { key: 'perso', lens: "animation et jeu des personnages (castors, chercheur, explorateur) : vivants ou figés ? lisibles, expressifs, drôles ? actions calées sur la voix ? rien d'enterré, flottant, traversant ; pas de plan « figurines »" },
  { key: 'montage', lens: "montage, rétention, habillage et son : la 1re seconde accroche-t-elle ? rythme et coupes, trous, sous-titres (lisibilité lettre par lettre, synchro, jamais sur un visage ni à cheval sur une coupe), calques (2007, 1980→1990, 2014, carte), synchro son/image (CUES vs images), niveaux mesurés (ebur128), musique, boucle fin → début" },
]

const CRIT = (l, video, planche, cles, rapport) => `${BASE}

Tu es un critique au goût très exigeant (référence : les meilleures animations Minecraft et les shorts explicatifs à millions de vues). La vidéo complète est rendue : ${video} (planche ${planche}, images clés ${cles}). Rapport de l'agent précédent :
${rapport}

Ton angle : ${l.lens}.
Regarde la planche et les images clés (outil Read), extrais toutes les images utiles (ffmpeg -ss <t> -i <vidéo> -frames:v 1 out/blocs/barrage/revue/${l.key}_<t>.png), lis le code concerné. Ne modifie AUCUN fichier du projet (sauf tes extractions dans out/blocs/barrage/revue/).
Donne un verdict franc, une note sur 10, et 4 à 10 corrections CONCRÈTES et applicables (plan, fichier, valeurs), classées par rapport impact/effort. Pas de généralités.`

const FIX = (tour, rapport, crits) => `${BASE}

Tu appliques les corrections de la revue (tour ${tour}) puis tu rends la nouvelle version. Tu es seul à travailler maintenant : tu peux modifier tous les fichiers de la vidéo (src/blocs/barrage/*, src/blocs/castor/*, src/blocs/persos/*, src/blocs/geo/*, audio/barrage_*.py) et le kit avec prudence.
Rapport de l'étape précédente :
${rapport}
Revue :
${crits}

Applique toutes les corrections au bon rapport impact/effort (tranche les contradictions en suivant les goûts du contrat), vérifie sur des images fixes, relance audio/barrage_mix.py si des CUES ou le minutage changent, puis re-rends : npx remotion render src/index.ts BarrageLong out/blocs/barrage/barrage_long_v${tour + 1}.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error ; planche out/blocs/barrage/barrage_long_v${tour + 1}_planche.png (fps=1, 8×5) ; images clés dans out/blocs/barrage/cles_v${tour + 1}/. Regarde le résultat et corrige les régressions.
Rapport final (en français, lisible par l'utilisateur) : ce qui a été corrigé, ce qui ne l'a pas été et pourquoi, chemins finaux, temps de rendu, et les points faibles restants les plus importants.`

// ——— Briques ———
phase('Briques')
const B = {}
B.voix = agent(VOIX, { label: 'voix (Sonnet)', phase: 'Briques', model: 'sonnet' })
B.eau = agent(EAU, { label: 'eau + matières (kit)', phase: 'Briques', effort: 'high' })
B.humain = agent(HUMAIN, { label: 'humain', phase: 'Briques', effort: 'high' })
B.castor = agent(CASTOR, { label: 'castor (actions)', phase: 'Briques', effort: 'high' })
B.geo = agent(GEO, { label: 'globe + carte', phase: 'Briques', effort: 'high' })
B.decors = agent(DECORS, { label: 'décors spéciaux', phase: 'Briques', effort: 'high' })
B.sons = agent(SONS, { label: 'sons + musique', phase: 'Briques', effort: 'high' })
B.hab = B.voix.then((v) => agent(HABILLAGE(v), { label: 'habillage', phase: 'Briques', effort: 'high' }))
for (const k of Object.keys(B)) B[k] = B[k].catch(() => null)

const NOMS = { voix: 'VOIX', eau: 'EAU + MATIÈRES (KIT)', humain: 'HUMAIN', castor: 'CASTOR', geo: 'GLOBE + CARTE', decors: 'DÉCORS', sons: 'SONS + MUSIQUE', hab: 'HABILLAGE' }
const rapportsDe = async (cles) => (await Promise.all(cles.map(async (k) => `=== ${NOMS[k]} ===\n${(await B[k]) || '(échec ou indisponible : vérifie les fichiers toi-même)'}`))).join('\n\n')

// ——— Chapitres (chacun démarre dès que ses briques sont prêtes) ———
const chapP = {}
for (const id of ['C1', 'C2', 'C3', 'C4', 'C5']) {
  const c = CHAP[id]
  chapP[id] = Promise.all([B.voix, ...c.besoin.map((k) => B[k])])
    .then(() => rapportsDe(['voix', ...c.besoin]))
    .then((r) => agent(CHAPITRE(id, c, r), { label: `chapitre ${id}`, phase: 'Chapitres', effort: 'high' }))
    .catch(() => null)
}
const chaps = {}
for (const id of Object.keys(chapP)) chaps[id] = await chapP[id]
log(`Chapitres : ${Object.entries(chaps).map(([k, v]) => `${k}:${v ? 'ok' : 'ÉCHEC'}`).join(' ')}`)
const rapportsChap = Object.entries(chaps).map(([k, v]) => `=== CHAPITRE ${k} ===\n${v || '(échec)'}`).join('\n\n')

// ——— Mixage ———
phase('Mixage')
const mix = await agent(MIX((await rapportsDe(['voix', 'sons'])) + '\n\n' + rapportsChap), { label: 'mixage (Sonnet)', phase: 'Mixage', model: 'sonnet' })

// ——— Assemblage ———
phase('Assemblage')
const assemble = await agent(ASSEMBLE((await rapportsDe(['voix', 'hab', 'sons'])) + '\n\n' + rapportsChap + `\n\n=== MIXAGE ===\n${mix || '(échec)'}`), { label: 'assemblage', phase: 'Assemblage', effort: 'high' })

// ——— Revue (jusqu'à 2 tours) ———
phase('Revue')
let rapport = assemble || '(rapport indisponible)'
let video = 'out/blocs/barrage/barrage_long.mp4', planche = 'out/blocs/barrage/barrage_long_planche.png', cles = 'out/blocs/barrage/cles/'
const tours = []
for (let tour = 1; tour <= 2; tour++) {
  const crits = (await parallel(LENSES.map((l) => () => agent(CRIT(l, video, planche, cles, rapport), { label: `critique ${tour}:${l.key}`, phase: 'Revue', schema: CRIT_SCHEMA, effort: 'high' }).then((c) => (c ? { angle: l.key, ...c } : null))))).filter(Boolean)
  const notes = crits.map((c) => c.note_sur_10)
  log(`Tour ${tour} : notes ${crits.map((c) => `${c.angle} ${c.note_sur_10}/10`).join(', ')}`)
  const critText = crits.map((c) => `## ${c.angle} — ${c.note_sur_10}/10\n${c.verdict}\n${c.corrections.map((x) => `- [${x.plan}] [impact ${x.impact}/effort ${x.effort}] ${x.titre} : ${x.detail}`).join('\n')}`).join('\n\n')
  const fix = await agent(FIX(tour, rapport, critText), { label: `corrections tour ${tour}`, phase: 'Revue', effort: 'high' })
  tours.push({ tour, crits, fix })
  rapport = fix || rapport
  video = `out/blocs/barrage/barrage_long_v${tour + 1}.mp4`; planche = `out/blocs/barrage/barrage_long_v${tour + 1}_planche.png`; cles = `out/blocs/barrage/cles_v${tour + 1}/`
  if (notes.length && Math.min(...notes) >= 8) { log('Toutes les notes ≥ 8 : pas de tour supplémentaire'); break }
}

return { briques: { voix: await B.voix, eau: await B.eau, humain: await B.humain, castor: await B.castor, geo: await B.geo, decors: await B.decors, sons: await B.sons, hab: await B.hab }, chapitres: chaps, mix, assemble, tours, video_finale: video, planche_finale: planche }
