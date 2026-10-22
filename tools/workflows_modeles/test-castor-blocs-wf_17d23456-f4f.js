export const meta = {
  name: 'test-castor-blocs',
  description: "Construit le test vidéo de 10 s « barrage de castors » en style blocs : monde, castor, habillage, voix, son, assemblage, revue et corrections",
  phases: [
    { title: 'Construire', detail: 'faits + voix (Sonnet), monde, castor, habillage, son (Opus) en parallèle' },
    { title: 'Assembler', detail: 'recalage sur la voix, chorégraphie, rendu, planche' },
    { title: 'Revue', detail: '3 critiques de goût sur la vidéo rendue' },
    { title: 'Corriger', detail: 'application des meilleures corrections et rendu final' },
  ],
}

const BASE = `Projet : C:/Users/Shadow/Documents/Projet video animation (Windows 11, shell Git Bash ; Node 24, Remotion 4.0.534, three 0.186, @react-three/fiber 9, Python 3.12 avec numpy/scipy, FFmpeg 8.1, GPU RTX A4500).
Commence par lire src/blocs/castor/CONTRAT.md (contrat commun : but, storyboard, goûts de l'utilisateur, kit, conventions, règles, comment vérifier), puis les fichiers du kit src/blocs/kit/ et src/blocs/castor/timing.ts.
D'autres agents travaillent EN MÊME TEMPS sur les autres parties : ne touche qu'à TES fichiers. N'installe aucun paquet, ne télécharge rien.
Code et commentaires en français, dans le style du projet (TypeScript strict, composants React fonctionnels). Ton rapport final est lu par un autre agent : sois factuel et précis (chemins exacts, API exacte).`

const FACTS_SCHEMA = {
  type: 'object',
  properties: {
    faits: { type: 'array', items: { type: 'object', properties: { fait: { type: 'string' }, statut: { type: 'string', enum: ['vérifié', 'nuancé', 'faux', 'incertain'] }, source: { type: 'string' } }, required: ['fait', 'statut', 'source'] } },
    lignes: { type: 'object', properties: { L1: { type: 'string' }, L2: { type: 'string' }, L3: { type: 'string' } }, required: ['L1', 'L2', 'L3'] },
    hook_ecran: { type: 'string', description: 'texte du hook affiché à l’écran (majuscules, exact, percutant)' },
    coordonnees: { type: 'string' },
    notes: { type: 'string' },
  },
  required: ['faits', 'lignes', 'hook_ecran', 'coordonnees', 'notes'],
}

const FACTS = `Vérifie les faits pour la voix off d'un short vertical de 10 s sur le plus grand barrage de castors du monde (parc national Wood Buffalo, Alberta, Canada). Cherche sur le web (charge WebSearch/WebFetch via ToolSearch) : longueur exacte (≈ 850 m ?), découverte (2007 ? par qui ? via Google Earth ?), en quel sens il est « visible depuis l'espace », début de construction (années 1970 ?), s'il grandit encore, coordonnées GPS précises.
Puis valide ou corrige ces 3 phrases (nombres en lettres, débit ~14,5 caractères/s, total ≤ 9 s) :
L1 « Ce barrage de castors se voit depuis l'espace. »
L2 « Huit cent cinquante mètres de long. »
L3 « Bâti par des générations de castors. »
Si une phrase est inexacte ou faible, propose une version exacte et percutante de même longueur. Propose aussi le texte du hook affiché à l'écran (court, majuscules) et les coordonnées au format HUD (ex. 58°16′N 112°15′O). Réponds en français, avec les URL des sources.`

const VOIX = (fx) => `${BASE}

Tu produis la voix off française du test avec l'outil local Kyutai TTS du projet (dossier tools/voix_kyutai/ : lis voix.bat, kyutai_voix.py --help, voix_fr.json, et le README/les exemples s'il y en a).
Lignes validées (faits vérifiés) :
L1 « ${fx ? fx.lignes.L1 : "Ce barrage de castors se voit depuis l'espace."} »
L2 « ${fx ? fx.lignes.L2 : 'Huit cent cinquante mètres de long.'} »
L3 « ${fx ? fx.lignes.L3 : 'Bâti par des générations de castors.'} »
Lancement : NO_TORCH_COMPILE=1 PYTHONIOENCODING=utf-8 "C:/Users/Shadow/kyutai-tts/.venv/Scripts/python.exe" tools/voix_kyutai/kyutai_voix.py ... (le modèle met 10 à 30 s à charger ; un seul processus GPU à la fois ; utilise le mode --lignes pour générer plusieurs phrases d'un coup).
Voix autorisées en usage commercial : fabien, developpeuse (CC0), don-* (CC0), livre01 à livre35 (CC-BY 4.0, à créditer). INTERDIT : tout ce qui vient de expresso/, ears/, et degaulle.
Ton recherché : narrateur de short documentaire, énergique, clair, chaleureux, un brin malicieux (pas une pub criarde).
Procédure : 1) choisis 2 voix candidates d'après le catalogue et génère L1 avec chacune ; garde la meilleure d'après la régularité du minutage des mots et la durée ; 2) génère 6 à 7 prises (graines différentes) par ligne avec la voix retenue ; 3) par ligne, garde la prise dont la durée colle (idéalement L1 ≤ 3,2 s, L2 ≤ 2,3 s, L3 ≤ 2,6 s ; le réglage de lenteur peut accélérer, max -2) et sans voyelle parasite au début (minutage du premier mot) ; 4) copie les prises retenues en public/blocs/castor/voix/L1.wav, L2.wav, L3.wav (ffmpeg → 48 kHz mono 16 bits, retire le silence de début/fin au-delà de 40 ms) ; 5) écris src/blocs/castor/voix.json : { "voix": "...", "credit": "...", "lignes": [ { "id": "L1", "texte": "...", "fichier": "blocs/castor/voix/L1.wav", "duree_s": 0, "mots": [ { "mot": "...", "debut_s": 0, "fin_s": 0 } ] } ] } avec les minutages de mots recalés après le découpage des silences. Vérifie chaque fichier (durée ffprobe, niveau crête). Si faster-whisper est disponible quelque part, vérifie le texte prononcé ; sinon dis-le.
Rapport final : voix choisie et pourquoi, durées, chemins, problèmes.`

const MONDE = `${BASE}

Tu es directeur artistique, chef décorateur et chef opérateur du test. Tu construis le monde en blocs et la caméra des 5 plans. Le niveau visé : « on dirait un film tourné dans un monde Minecraft avec un shader pack », pas « jeu mobile ».
Livrables :
1) src/blocs/castor/look.ts : export const LOOK: Look (pars de GOLDEN_HOUR : heure dorée d'automne boréal, soleil bas rasant qui fait scintiller l'eau, ombres longues bleutées, brume douce au loin). Choisis la direction du soleil pour un éclairage de 3/4 arrière ou de côté qui sculpte les blocs dans les gros plans (pas d'éclairage plat de face). Attention à la surexposition (feuillages dorés qui virent au blanc) : vérifie sur les images.
2) src/blocs/castor/monde.ts : export function getMonde(): { grid: Grid; hero: V3; damEnds: [V3, V3]; waterY: number; family: V3[]; logSpot: V3 } — mémorisé (construit une seule fois par onglet). hero = position (coordonnées monde, pieds du perso) sur le dessus du barrage, vers son centre ; damEnds = extrémités du barrage (pour la ligne de mesure) ; family = 4 à 6 emplacements pour les castors du plan D (sur le barrage, dans l'eau près de la hutte, sur la berge) ; logSpot = où se trouve la bûche posée par le héros (juste devant lui). Le monde : vallée boréale (Wood Buffalo : épinettes sombres + trembles dorés d'automne, zones humides, roseaux, quelques bouleaux), un long barrage EN ARC légèrement courbé (comme le vrai) qui retient un lac (amont, côté +Z) nettement plus haut que l'aval (−Z) marécageux avec un petit ruisseau ; le barrage = branchages + boue (blocs dam/branches/mud), irrégulier et organique, avec des bûches qui dépassent ; une hutte de castors (dôme de branchages) dans le lac. Relief et premiers plans qui donnent de la profondeur aux gros plans. Échelle trichée (barrage ~220 blocs). Pense à la vue satellite : formes lisibles (lac bleu, barrage brun en arc, forêt sombre, taches dorées des trembles).
3) src/blocs/castor/camera.ts : export function camAt(f: number): Cam pour toute la vidéo, d'après SHOTS et BEATS de timing.ts (coupes franches = changement de clé à l'image de début du plan). Plan A : champ ~35-45°, tout près du héros (≈ 2-3 blocs), légère contre-plongée, profondeur de champ (bokeh 3-6) avec lac/forêt flous derrière, lente poussée + micro-secousse à BEATS.impactBuche (shake). Plan B : UN SEUL grand recul continu, accéléré puis amorti, qui monte en arc jusqu'à ~300-400 blocs en gardant le barrage centré ; la profondeur de champ s'annule. Plan C : vue de dessus (préciser up), barrage orienté dans la HAUTEUR de l'image 9:16 pour qu'il tienne en grand, légère dérive lente. Plan D : plan moyen vivant sur le barrage où l'on voit 4-6 castors, légère translation latérale. Plan E : gros plan face au héros (il regarde la caméra), bokeh fort. Exporte aussi export const HERO_YAW: Record<ShotId, number> (orientation du héros par plan, en degrés, cohérente avec la caméra) et, si utile, export const FAMILY_YAW: number[].
4) src/blocs/castor/tests/TestMonde.tsx : composition CastorTestMonde = Stage(LOOK) + VoxelWorld + camAt(f) + des pavés témoins de la taille d'un castor (1,2 × 0,7 × 0,6) à la place du héros et de la famille, pour juger l'échelle et le cadrage.
Vérification obligatoire : rends des images clés (A milieu, B début/milieu/fin, C, D, E) et une planche ; regarde-les avec un œil exigeant et itère sur la lumière, la composition, la lisibilité sur téléphone et le rendu de l'eau (au moins 2 itérations). Mesure le temps de construction du monde et le temps de rendu par image.
Rapport final : ce que tu as fait, API exacte, chemins des images de contrôle, réglages de lumière, temps mesurés, limites, et tout changement du kit que tu recommandes.`

const CASTOR = `${BASE}

Tu es animateur de personnages en blocs, au niveau des meilleures animations Minecraft de YouTube. Tu crées le castor et sa bibliothèque d'actions.
Livrable : src/blocs/castor/Castor.tsx (tu peux découper dans src/blocs/castor/perso/).
Design : castor « mob » en blocs, simple et attachant, silhouette lisible de loin : corps trapu, tête large, grosses incisives ORANGE (vraie couleur des dents de castor), petites oreilles, pattes courtes, et surtout la grande queue plate écailleuse (texture quadrillée sombre). Textures pixel maison (pixelTexture du kit) : fourrure brune avec variations, ventre et museau plus clairs. Visage en pixels lisible sur téléphone (grille assez fine pour exprimer, ex. 12×10 ou 16×12 sur la face avant de la tête) : yeux avec reflet, sourcils, nez, dents ; expressions par textures (neutre, cligne, effort/concentré, content, fier, clin d'œil) ; pupilles qui bougent (regard).
API : export const Castor: React.FC<{ f: number; action: ActionCastor; at?: V3; yaw?: number; taille?: number; graine?: string; regard?: [number, number] }> — f = image LOCALE de l'action (0 = début), taille 1 = adulte (≈ 1,2 bloc de long), 0,6 = jeune ; graine décale les micro-mouvements ; pivot au sol sous le centre du corps ; regarde +Z à yaw 0.
Actions minimales :
- 'poseBuche' : soulève une vraie petite bûche en blocs (écorce + bout cerné), anticipation, la lève, la CLAQUE devant lui à l'image locale exportée IMPACT_POSE_BUCHE (vers 20-24), écrasement fort + rebond amorti + éclats/poussière en petits blocs qui retombent ; la bûche reste posée (position locale exportée BUCHE_POSEE).
- 'idle' : respiration, queue qui ondule, clignements, regards, oreilles.
- 'porteBranche' : avance par petits bonds avec une branche dans la gueule (cycle 0,25-0,35 s), déplacement local le long de +Z (exporte la vitesse).
- 'nage' : seuls la tête et le haut du dos dépassent de l'eau (le pivot est à la surface), petit sillage en blocs/pixels, queue qui godille.
- 'tasseBoue' : tape la boue avec la queue / les pattes avant, éclaboussures.
- 'regardeCamera' : se tourne vers la caméra avec anticipation, gonfle le torse, fier, puis clin d'œil à l'image locale exportée CLIN_OEIL + petite étincelle pixel.
Exporte les durées utiles. Tout est piloté par f (fonction pure, src/anim/motion.ts) ; respecte STRICTEMENT les goûts « animation vivante » du contrat.
Test : src/blocs/castor/tests/TestCastor.tsx = composition CastorTestPerso qui montre le castor sur un petit décor de blocs (un bout de barrage + eau, VoxelWorld) sous GOLDEN_HOUR, caméra proche, et enchaîne les actions (0-60 poseBuche, 60-120 idle, 120-170 porteBranche, 170-220 nage, 220-300 regardeCamera), avec 2 jeunes castors (taille 0,6) en idle à côté.
Vérification obligatoire : rends des images clés (pose de la bûche avant/impact/après, regard caméra, clin d'œil, nage, bonds) et une planche ; juge sans complaisance : mignon, lisible, VIVANT. Itère au moins 2 fois.
Rapport final : API exacte (props, actions, constantes exportées), chemins des images de contrôle, limites.`

const HABILLAGE = (fx) => `${BASE}

Tu es motion designer spécialiste des shorts verticaux (rétention). Tu crées les calques 2D posés par-dessus la 3D.
Livrable : src/blocs/castor/Habillage.tsx : export const Habillage: React.FC<{ f: number; voix: VoixData | null; projeter?: (p: V3) => { x: number; y: number; visible: boolean }; damEnds?: [V3, V3]; coords?: string }> ; exporte aussi le type VoixData (forme de src/blocs/castor/voix.json : { voix, credit, lignes: [{ id, texte, fichier, duree_s, mots: [{ mot, debut_s, fin_s }] }] } — ce fichier est produit en ce moment par un autre agent ; si voix est null, utilise VOIX de timing.ts en répartissant les mots). Les temps de voix.json sont relatifs au début de chaque ligne ; le début de chaque ligne dans la vidéo est VOIX[i].from de timing.ts.
Contenu :
1) HOOK de l'image 0 à ~1,5 s : « ${fx ? fx.hook_ecran : "CE BARRAGE DE CASTORS SE VOIT DEPUIS L'ESPACE"} », grand, lisible d'un coup d'œil sur téléphone, 2-3 lignes max, police au choix parmi celles installées (pixel = thème, mais la lisibilité prime), contour ou ombre portée en escalier façon blocs, apparition énergique (pop avec écrasement, mot par mot ou ligne par ligne) — lu dans la 1re seconde.
2) Marqueur de série discret mais reconnaissable : pastille/bandeau pixel « ANIMAUX » + couleur de série, en haut, dans la safe zone.
3) Sous-titres mot par mot calés sur le minutage des mots (2-4 mots à la fois, mot actif surligné), dans la safe zone ; pendant le hook, évite le doublon (pas de sous-titres de L1 tant que le hook est affiché, ou fusionne intelligemment).
4) Cadre « satellite » du plan C : coins de visée fins, coordonnées (prop coords, défaut « ${fx ? fx.coordonnees : '58°16′N 112°15′O'} »), étiquette « IMAGE SATELLITE » style HUD, léger balayage ; ligne de mesure qui se trace d'une extrémité du barrage à l'autre (points projetés via projeter(damEnds[0]) et projeter(damEnds[1])) entre BEATS.mesureDebut et BEATS.mesureFin, compteur qui monte jusqu'à « 850 m » (ease-out), petit flash à la fin.
5) Plan E : pas de call-to-action cheap ; la pastille de série peut se resserrer.
Contraintes : lis timing.ts (SHOTS, VOIX, BEATS, W, H) ; tout est fonction de f ; charge les polices (@fontsource, import CSS) et attends-les avec delayRender + document.fonts.load ; safe zones TikTok/Shorts (≈ 120 px en haut, 350 px en bas, 140 px à droite).
Test : src/blocs/castor/tests/TestHabillage.tsx = composition CastorTestHabillage : l'habillage sur un fond neutre (dégradé paysage), projeter factice (barrage = ligne verticale au centre de l'écran), voix = null.
Vérification obligatoire : rends des images clés (f = 0, 8, 20, 40, 70, 140, 175, 230, 290) et regarde-les comme sur un téléphone (lisibilité, hiérarchie, goût). Itère au moins 2 fois.
Rapport final : API exacte, choix typographiques, chemins des images, limites.`

const SON = (voixRapport) => `${BASE}

Tu es sound designer de shorts. La voix off est prête (rapport de l'agent voix ci-dessous) : src/blocs/castor/voix.json et public/blocs/castor/voix/*.wav. Tu crées le reste de la bande-son et le mixage, SANS téléchargement : synthèse locale en Python (numpy/scipy) et ffmpeg.
Rapport de l'agent voix :
${voixRapport || '(indisponible : vérifie toi-même les fichiers)'}

Livrables : audio/castor_son.py (un seul script relançable qui lit src/blocs/castor/son.json + voix.json et refait tout) ; src/blocs/castor/son.json (cues : { id, image, fichier, gain_db } calées sur SHOTS/BEATS/VOIX de timing.ts — recopie les valeurs et indique en tête qu'elles viennent de timing.ts) ; les bruitages dans public/blocs/castor/son/ ; le mix final out/blocs/castor_audio.wav ET public/blocs/castor/mix.wav (48 kHz stéréo, durée = DURATION / 30 s).
Bruitages (réalistes, pas des « bips ») : impact bois sourd + craquement de branchages à BEATS.impactBuche, éclats qui retombent, ambiance de marais boréal (eau qui clapote, vent léger, un huard lointain discret une fois), grand « whoosh » d'envol qui monte pendant le recul (plan B) avec vent d'altitude, ambiance « satellite » très discrète (léger souffle radio, tic de mesure doux pendant le tracé, petit « ding » propre à BEATS.mesureFin), activité au plan D (clapotis, claquement de queue de castor sur l'eau — iconique), petite étincelle sonore au clin d'œil. Musique : seulement si tu obtiens en synthèse quelque chose de vraiment bon (pad doux + motif pizzicato/marimba léger) ; sinon pas de musique et une ambiance riche — juge honnêtement.
Mix : voix devant, ducking des ambiances sous la voix, présence de la voix (+3 à +4 dB vers 3 kHz), mix total ≈ −16 LUFS intégré, plafond −1 dBTP. Inspire-toi de recettes/lessive/voix_off.py (mixage déjà validé par l'utilisateur).
Vérification : mesure le loudness (ffmpeg ebur128), liste les cues en secondes vs images, génère une forme d'onde PNG (ffmpeg showwavespic) et regarde-la.
Rapport final : liste des sons, musique ou non (pourquoi), niveaux mesurés, chemins, comment relancer le mix si les BEATS changent.`

const ASSEMBLE = (r) => `${BASE}

Tu assembles la vidéo finale du test. Les autres agents ont livré ; leurs rapports :
=== FAITS ===
${JSON.stringify(r.facts)}
=== VOIX ===
${r.voix}
=== MONDE + CAMÉRA ===
${r.monde}
=== CASTOR ===
${r.castor}
=== HABILLAGE ===
${r.hab}
=== SON ===
${r.son}

Étapes :
1) Lis leurs fichiers. 2) Recale src/blocs/castor/timing.ts sur la voix réelle (voix.json) : L1/L2/L3 aux bons moments, plans et BEATS ajustés pour que les coupes tombent juste (départ du recul sur « depuis l'espace », ligne de mesure pendant L2, famille pendant L3, clin d'œil à la fin), DURATION = fin de la dernière phrase + ~1 s (Root.tsx lit déjà DURATION). Vérifie que camAt, l'habillage et le son suivent ; relance audio/castor_son.py si les BEATS changent.
3) Écris src/blocs/castor/BarrageCastor.tsx : Stage (LOOK, camAt(f)) + VoxelWorld(getMonde().grid) + le héros chorégraphié plan par plan (positions tirées de getMonde(), orientations HERO_YAW si fournies ; A poseBuche ; B et C idle ; D au travail ou idle ; E regardeCamera ; la bûche posée en A reste en place ensuite) + la famille du plan D (4-6 castors, tailles 1 / 0,8 / 0,6, actions variées, graines différentes, rien d'enterré ni de flottant) + l'Habillage (projeter = (p) => project(camAt(f), p, W, H), damEnds de getMonde()) + l'audio (<Audio src={staticFile('blocs/castor/mix.wav')} />).
4) Rends : npx remotion render src/index.ts BarrageCastor out/blocs/barrage_castor.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error (mesure le temps), vérifie le son (ffprobe), planche 1 image / 0,5 s : ffmpeg -y -v error -i out/blocs/barrage_castor.mp4 -vf "fps=2,scale=216:-1,tile=5x5" -frames:v 1 out/blocs/barrage_castor_planche.png, et images pleine taille des moments clés dans out/blocs/cles/ (A impact, B milieu, C mesure finie, D, E clin d'œil).
5) Regarde la planche et les images clés ; corrige les erreurs d'assemblage (perso mal placé, enterré, flottant, hors champ, habillage qui masque le sujet, désynchro) et re-rends si besoin.
Rapport final : chemins (vidéo, planche, images clés), durée, temps de rendu, timing final, ce qui reste faible selon toi.`

const CRIT_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string' },
    note_sur_10: { type: 'number' },
    corrections: { type: 'array', items: { type: 'object', properties: {
      titre: { type: 'string' },
      detail: { type: 'string', description: 'changement concret : fichier, valeurs, images concernées' },
      impact: { type: 'integer', minimum: 1, maximum: 5 },
      effort: { type: 'integer', minimum: 1, maximum: 5 },
    }, required: ['titre', 'detail', 'impact', 'effort'] } },
  },
  required: ['verdict', 'note_sur_10', 'corrections'],
}

const LENSES = [
  { key: 'image', lens: "lumière, direction artistique et caméra : film ou jeu mobile ? lisibilité sur téléphone, composition, couleurs, exposition, eau, profondeur de champ, qualité de la vue satellite, mouvement du grand recul" },
  { key: 'perso', lens: "animation et jeu du castor : vivant ou figé ? mignon, lisible, expressif ? écrasement/étirement, anticipation, rebonds, regards, clin d'œil, crédibilité de la famille au plan D, placement (rien d'enterré ni de flottant)" },
  { key: 'montage', lens: "montage, hook, habillage et son : la 1re seconde accroche-t-elle ? rythme des coupes, sous-titres (lisibilité, synchro), ligne de mesure 850 m, marqueur de série, synchro son/image (cues vs images clés), niveaux (mesure-les avec ffmpeg ebur128)" },
]

const CRIT = (l, assembleRapport) => `${BASE}

Tu es un critique au goût très exigeant (référence : les meilleures animations Minecraft et les shorts explicatifs qui font des millions de vues). La vidéo du test est rendue. Rapport d'assemblage :
${assembleRapport}

Ton angle : ${l.lens}.
Regarde out/blocs/barrage_castor_planche.png et les images de out/blocs/cles/ (outil Read), extrais d'autres images si besoin (ffmpeg -ss <t> -i out/blocs/barrage_castor.mp4 -frames:v 1 out/blocs/revue_${l.key}_<t>.png), lis le code concerné. Ne modifie AUCUN fichier du projet.
Donne un verdict franc, une note sur 10, et 3 à 7 corrections CONCRÈTES et applicables (fichier, valeurs, images), classées par rapport impact/effort. Pas de généralités.`

const FIX = (assembleRapport, crits) => `${BASE}

Tu es le dernier agent : tu appliques les corrections de la revue puis tu rends la version finale du test. Tu es seul à travailler maintenant : tu peux modifier tous les fichiers du test (src/blocs/castor/*), et le kit (src/blocs/kit/*) avec prudence si une correction l'exige.
Rapport d'assemblage :
${assembleRapport}
Revue (3 critiques) :
${crits}

Choisis les corrections au meilleur rapport impact/effort (tranche les contradictions entre critiques en privilégiant les goûts du contrat), applique-les, vérifie sur des images fixes, puis re-rends : npx remotion render src/index.ts BarrageCastor out/blocs/barrage_castor_v2.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error ; planche out/blocs/barrage_castor_v2_planche.png (fps=2, 5×5) ; images clés dans out/blocs/cles_v2/. Relance audio/castor_son.py si le minutage change. Regarde le résultat et corrige les régressions.
Rapport final (en français, lisible par l'utilisateur) : ce qui a été corrigé, ce qui ne l'a pas été et pourquoi, chemins finaux, temps de rendu total, et les 3 points faibles restants les plus importants.`

phase('Construire')
const factsP = agent(FACTS, { label: 'faits (Sonnet)', phase: 'Construire', model: 'sonnet', schema: FACTS_SCHEMA })
const voixP = factsP.then((fx) => agent(VOIX(fx), { label: 'voix (Sonnet)', phase: 'Construire', model: 'sonnet' }))
const sonP = voixP.then((v) => agent(SON(v), { label: 'son', phase: 'Construire', effort: 'high' }))
const mondeP = agent(MONDE, { label: 'monde + caméra', phase: 'Construire', effort: 'high' })
const castorP = agent(CASTOR, { label: 'castor', phase: 'Construire', effort: 'high' })
const habP = factsP.then((fx) => agent(HABILLAGE(fx), { label: 'habillage', phase: 'Construire', effort: 'high' }))

const [facts, voix, son, monde, castor, hab] = await Promise.all([factsP, voixP, sonP, mondeP, castorP, habP].map((p) => p.catch(() => null)))
log(`Construction terminée — voix:${voix ? 'ok' : 'ÉCHEC'} son:${son ? 'ok' : 'ÉCHEC'} monde:${monde ? 'ok' : 'ÉCHEC'} castor:${castor ? 'ok' : 'ÉCHEC'} habillage:${hab ? 'ok' : 'ÉCHEC'}`)

phase('Assembler')
const assemble = await agent(ASSEMBLE({ facts, voix: voix || '(échec)', son: son || '(échec)', monde: monde || '(échec)', castor: castor || '(échec)', hab: hab || '(échec)' }), { label: 'assemblage', phase: 'Assembler', effort: 'high' })

phase('Revue')
const crits = await parallel(LENSES.map((l) => () => agent(CRIT(l, assemble || '(rapport indisponible)'), { label: `critique:${l.key}`, phase: 'Revue', schema: CRIT_SCHEMA, effort: 'high' }).then((c) => (c ? { angle: l.key, ...c } : null))))
const critsOk = crits.filter(Boolean)
const critText = critsOk.map((c) => `## ${c.angle} — ${c.note_sur_10}/10\n${c.verdict}\n${c.corrections.map((x) => `- [impact ${x.impact}/effort ${x.effort}] ${x.titre} : ${x.detail}`).join('\n')}`).join('\n\n')

phase('Corriger')
const final = await agent(FIX(assemble || '', critText), { label: 'corrections + rendu final', phase: 'Corriger', effort: 'high' })

return { facts, rapports: { voix, son, monde, castor, hab, assemble }, critiques: critsOk, final }
