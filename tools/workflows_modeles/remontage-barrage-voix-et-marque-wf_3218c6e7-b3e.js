export const meta = {
  name: 'remontage-barrage-voix-et-marque',
  description: 'Remonte la vidéo du barrage avec la voix ElevenLabs validée et la marque « Le Monde en Blocs » : découpage voix, module de marque, sons de marque, kit de publication, recalage des 5 chapitres, habillage, mixage, assemblage, revue',
  phases: [
    { title: 'Bases', detail: 'découpage de la voix (Sonnet), module de marque, sons de marque, kit de publication (Sonnet)' },
    { title: 'Chapitres', detail: 'recalage des 5 chapitres sur la nouvelle voix + corrections des plans faibles ; habillage' },
    { title: 'Mixage', detail: 'bande-son complète (Sonnet)', model: 'sonnet' },
    { title: 'Assemblage', detail: 'vidéo complète avec la fin de marque, rendu' },
    { title: 'Revue', detail: '3 critiques + corrections + rendu final' },
  ],
}

const BASE = `Projet : C:/Users/Shadow/Documents/Projet video animation (Windows 11, Git Bash ; Node 24, Remotion 4.0.534, three 0.186, @react-three/fiber 9, Python 3.12 numpy/scipy/Pillow, FFmpeg 8.1, GPU RTX A4500).
Lis d'abord src/blocs/barrage/CONTRAT.md (vidéo « le plus grand barrage de castors » : storyboard, corrections obligatoires, goûts de l'utilisateur, organisation de l'écran) et src/blocs/castor/CONTRAT.md (kit 3D, conventions, rendu avec --gl=angle), puis src/blocs/barrage/timing.ts.
ÉTAT : la vidéo existe (composition BarrageLong ; dernière version out/blocs/barrage/barrage_long_v3.mp4, planche out/blocs/barrage/barrage_long_v3_planche.png, images clés out/blocs/barrage/cles_v3/). L'utilisateur l'a trouvée « vraiment bien » mais a rejeté la voix locale (robotique, sans rythme). On la REMONTE avec :
 (1) la nouvelle voix ElevenLabs validée par l'utilisateur (« bien plus professionnel ») : prise continue public/blocs/barrage/voix_eleven/narration.mp3 (34,7 s) + narration.json (texte envoyé avec balises entre crochets NON prononcées, et minutage de CHAQUE caractère fourni par ElevenLabs dans "alignement") ; le minutage de la vidéo suit la voix (timing.ts calcule VOIX/SHOTS/CHAPITRES depuis src/blocs/barrage/voix.json ; avec "debut_s" par phrase on garde le rythme naturel de la prise ; GAP_MIN permet d'allonger un silence si l'image en a besoin) ;
 (2) la marque de la chaîne, validée par l'utilisateur : « LE MONDE EN BLOCS », mascotte « Mondo » (petite planète en blocs à grand visage + lune carrée) : code src/blocs/marque/c/, planche out/blocs/marque/c/planche.png (regarde-la), logo/avatar dans out/blocs/marque/c/ ;
 (3) une FIN DE MARQUE identique à chaque vidéo, posée après le dernier plan (timing.ts : FIN_MARQUE, 42 images) : Mondo claque un bouton en blocs « ABONNE-TOI », la voix dit « À demain ! » (3 prises : public/blocs/marque/voix/a_demain_1.mp3, _2, _3 ; on utilise la 1 par défaut, l'utilisateur choisira à l'oreille) ;
 (4) un filigrane discret de la chaîne (anti-repost).
Le plan S11 (clin d'œil du castor) dure maintenant 42 images et n'a plus besoin de boucler sur le début : la fin de marque le suit en coupe franche.
D'autres agents travaillent EN MÊME TEMPS : ne touche qu'à TES fichiers. N'installe rien, ne télécharge rien, n'appelle aucun service en ligne (surtout pas ElevenLabs : ne lis pas le fichier .env). Pendant la construction, rends avec --concurrency=2. Code, commentaires et rapports en français ; rapport final factuel et précis (chemins, API, chiffres).`

const VOIX = `${BASE}

Tâche : transformer la prise continue en 10 phrases + voix.json, à partir du minutage EXACT des caractères (pas de reconnaissance vocale).
1) Écris un outil RÉUTILISABLE pour toutes les prochaines vidéos : tools/voix_eleven/decouper.py — entrées : le .json de la prise (texte dirigé + alignement des caractères), le .mp3, et la liste des phrases (id + texte affiché) ; sorties : un fichier par phrase (48 kHz mono 16 bits) + voix.json. Les balises [entre crochets] et les lignes vides ne sont pas prononcées : ignore leurs caractères dans l'alignement (vérifie comment l'alignement les représente). La prise et le texte affiché diffèrent par la ponctuation et quelques graphies (« 800 mètres — le plus long du monde ! » / « 800 mètres : le plus long du monde. » ; « Dix ans plus tard… » / « 10 ans plus tard, » ; « Le but ? Un lac » / « Le but : un lac » ; « L'ESPACE », « FER » en majuscules) : aligne mot à mot en ignorant casse et ponctuation.
2) Les phrases et leur texte affiché sont dans src/blocs/barrage/voix_kyutai.json (ids L01…L10, champ "affiche", et le champ "note" qui documente la règle des mots : un élément de "mots" par mot AFFICHÉ, ponctuation seule collée au mot précédent, un nombre en chiffres couvre tous ses mots prononcés, temps relatifs au début du fichier de la phrase). Respecte cette règle.
3) Écris public/blocs/barrage/voix/L01.wav … L10.wav : chaque fichier va de ~30 ms avant le premier caractère de la phrase à ~80 ms après la fin du dernier (sans mordre sur la phrase suivante ; coupe dans le silence ; fondus de 5 ms) ; aucun traitement du son. Écris src/blocs/barrage/voix.json : même structure, avec par ligne "debut_s" (début du fichier dans la prise), "duree_s", "mots", "texte" (réellement prononcé, sans balises), "affiche" inchangé ; en tête "voix": "ElevenLabs eleven_v4 — Corentin (API)", "credit": "Voix off : ElevenLabs (eleven_v4), voix « Corentin ».", "provisoire": false, "prise": "public/blocs/barrage/voix_eleven/narration.mp3", "note" mise à jour.
4) Vérifie : npx tsc --noEmit ; bundle esbuild de timing.ts (npx esbuild src/blocs/barrage/timing.ts --bundle --platform=node --format=cjs --outfile=<temp>/timing.cjs) puis node pour afficher VOIX (from/to), SHOTS (durées), FIN_MARQUE, DURATION ; compare aux durées de plans de l'ancienne voix (même calcul sur une copie temporaire avec voix_kyutai.json). Vérifie à l'oscilloscope (énergie RMS) que chaque fichier commence et finit dans le silence.
Rapport final : tableau des phrases (début, durée, pause naturelle avant), tableau des plans (ancienne → nouvelle durée, en images), DURATION, usage de decouper.py, anomalies.`

const MARQUE = `${BASE}

Tu es le directeur artistique de la marque « Le Monde en Blocs ». Tu transformes la piste validée (src/blocs/marque/c/ : Mascotte.tsx, Filigrane.tsx, Fin.tsx, Logotype.tsx, palette.ts, etc. — lis tout, et regarde out/blocs/marque/c/planche.png, fin_de_video.mp4, mascotte_vivante.mp4) en MODULE DE MARQUE réutilisable par toutes les vidéos : src/blocs/marque/index.ts qui exporte :
 - Mondo (la mascotte, ses expressions, ses bouches de parole) ;
 - Filigrane: React.FC<{ f: number; visible?: number /* 0..1 */ }> : calque 2D 1080×1920, discret, lisible sur téléphone, qui ne gêne jamais le sujet ;
 - FinDeVideo: React.FC<{ f: number; duree?: number }> : plein cadre 1080×1920, f = image LOCALE (0 = première image de la fin), durée par défaut 42 images (FIN_MARQUE de src/blocs/barrage/timing.ts), autonome (son propre Stage) : Mondo prend son élan, CLAQUE le bouton en blocs « ABONNE-TOI » (écrasement, rebond, éclats), « À DEMAIN ! » en grand, clin d'œil ; lisible en moins d'une seconde, rien d'important dans les 350 px du bas ni dans les 140 px de droite ; la dernière image doit être belle (c'est celle qui reste à l'écran avant que la vidéo reboucle) ;
 - CUES_FIN : repères sonores en images LOCALES (impact du bouton, signature sonore, début de la voix « À demain ! », clin d'œil) avec des noms de sons (un agent son crée en ce moment public/blocs/marque/son/ : « signature », « bouton_clac », « etincelle_marque » — utilise ces noms) ; la voix « À demain ! » dure ~1,1 s : fais-la démarrer tôt (image 3-5) ;
 - PALETTE, Logotype.
Problème à résoudre pour le filigrane : dans la vidéo du barrage, le haut de l'écran porte déjà la pastille « ANIMAUX » (haut gauche), le texte du hook pendant les plans S01-S02 (y ≈ 300-750, toute la largeur), le cadre satellite (S03), des tampons d'année (S05, S10), un compteur (S09) ; en bas, les sous-titres (y ≈ 1180-1420) et l'interface TikTok/Shorts (350 px du bas, 140 px de droite). Regarde les images clés de out/blocs/barrage/cles_v3/ et choisis UNE position et une taille qui ne heurtent rien (quitte à n'afficher le filigrane qu'à partir du plan S03, et à le masquer pendant la fin de marque) ; documente la règle.
Test : src/blocs/marque/TestMarque.tsx (composition MarqueTest déjà déclarée, 150 images, 1080×1920) : le filigrane posé sur 4 images clés de la vidéo (copie-les dans public/blocs/marque/), puis la FinDeVideo complète.
Vérification : images clés et planche de la fin (image par image de 0 à 41, fps réel), filigrane vérifié sur les 4 fonds en taille téléphone ; au moins 2 itérations.
Rapport final : API exacte du module, règle de placement du filigrane, CUES_FIN (images), images de contrôle.`

const SONS = `${BASE}

Tu es sound designer : tu crées l'identité SONORE de la chaîne « Le Monde en Blocs », réutilisée à la fin de chaque vidéo. Synthèse locale (Python numpy/scipy, ffmpeg), script relançable audio/marque_sons.py → public/blocs/marque/son/*.wav (48 kHz) + catalogue src/blocs/marque/sons.json ({ nom: { fichier, duree_s, description } }).
 - « signature » : 2 ou 3 notes, chaleureuses et mémorisables (≤ 0,9 s), qu'on reconnaît d'une vidéo à l'autre : un timbre boisé/marimba/cloche douce avec vraie enveloppe et petite réverbération, pas un bip de jeu 8 bits criard ; elle doit laisser la place à la voix « À demain ! » (écoute impossible : analyse public/blocs/marque/voix/a_demain_1.mp3 — durée, spectre, niveau — et place la signature pour qu'elle ne masque pas la voix : avant, autour ou juste après) ;
 - « bouton_clac » : le gros bouton en blocs qu'on enfonce : clic net + « thunk » grave satisfaisant + petit ressort ;
 - « etincelle_marque » : petit scintillement pour le clin d'œil ;
 - une version « fin_complete » de démonstration : clac + signature + voix (a_demain_1) mixés sur 1,4 s, à −14 LUFS, pour contrôle (public/blocs/marque/son/fin_demo.wav), avec la position conseillée de chaque élément en secondes.
Inspire-toi du savoir-faire de audio/barrage_sons.py (bibliothèque de la vidéo). Vérifie niveaux, loudness (ebur128), spectrogramme regardé ; sois honnête sur la qualité probable.
Rapport final : sons créés, notes de la signature (hauteurs, durées), positions conseillées par rapport à l'impact et à la voix, niveaux, chemins.`

const PUBLICATION = `${BASE}

Tâche (rédaction) : écris le kit de publication de la vidéo dans out/blocs/barrage/publication.md, en français, pour TikTok, YouTube Shorts et Instagram Reels. Chaîne : « Le Monde en Blocs », une vidéo par jour, série « ANIMAUX ». Narration de la vidéo : « Ce barrage de castors se voit depuis l'espace. 800 mètres : le plus long du monde. Et pourtant, personne ne le connaissait. En 2007, un chercheur le repère… sur Google Earth. Il est perdu au fond du parc Wood Buffalo, sans route ni sentier. Pour le bâtir : des branches, de la boue… et des dents orange, durcies au fer. Le but : un lac assez profond pour que l'entrée de la hutte reste sous l'eau, même sous la glace. En 1980, il n'existait pas. 10 ans plus tard, il était là. Bâti par des générations de castors. Le premier humain à marcher dessus ? C'était en 2014. À demain ! »
Contenu : 3 titres au choix (≤ 60 caractères, accrocheurs, exacts) ; une description courte par plateforme (2-3 lignes, avec la promesse « un monde, un fait, chaque jour ») ; les sources avec leurs adresses (Guinness World Records : https://www.guinnessworldrecords.com/world-records/longest-beaver-dam ; Parcs Canada : https://parks.canada.ca/pn-np/nt/woodbuffalo/nature/beaver_gallery ; NASA Earth Observatory : https://science.nasa.gov/earth/earth-observatory/where-the-wood-bison-roam-152856/ ; Jean Thie, qui l'a repéré : https://ecoinformatics.com/p_beavers-longestdam.htm ; Yale e360 : https://e360.yale.edu/features/worlds-largest-beaver-dam) avec une note honnête d'une ligne : la longueur varie selon les sources (environ 775 à 850 m) ; les hashtags (un jeu par plateforme, 5 à 8, pertinents) ; un commentaire à épingler qui pose UNE question ouverte donnant envie de répondre ; un texte alternatif d'accessibilité ; le crédit de la voix si nécessaire (voix de synthèse ElevenLabs) et une ligne sur l'étiquette « contenu généré par IA » à cocher si la plateforme la demande. Ne vérifie rien en ligne. Rapport final : le chemin du fichier et les 3 titres.`

const CHAP = {
  C1: `Plans S01-S03 (hook, grand recul, vue satellite). Vérifie surtout : la bûche claque-t-elle toujours sur « castors » ? le recul part-il sur « depuis l'espace » et a-t-il assez de temps (sinon propose/pose un GAP_MIN pour L02 dans ton rapport — c'est l'assemblage qui modifie timing.ts) ? la ligne de mesure atteint-elle « 800 m » pendant « 800 mètres » et le badge RECORD arrive-t-il sur « le plus long du monde » ?`,
  C2: `Plans S04-S05 (Terre en blocs, chercheur 2007). Corrige en plus les défauts connus de S05 : les gros plans du chercheur sont mal cadrés (le moniteur coupe le visage, on ne voit ni la main qui pointe ni l'écran dans le plan « pointe », le quart haut reste sombre) : refais ces cadrages pour qu'on lise en un coup d'œil « il scrute → il sursaute → il montre l'écran », avec l'image satellite visible à l'écran, le sursaut calé sur « sur Google Earth ».`,
  C3: `Plans S06-S07 (carte du Canada, construction, dents). Vérifie le calage sur « Wood Buffalo », « sans route ni sentier », « des branches », « de la boue », « des dents orange », « durcies au fer » (le reflet métallique sur « fer »). Le plan de forêt « sans route ni sentier » doit rester lisible sous le sous-titre (ciel moins clair derrière la bande des sous-titres).`,
  C4: `Plans S08-S09 (coupe de la hutte, accéléré 1980 → 1990). Corrige en plus les défauts connus de S08 : la coupe se lit mal (le bas du cadre est de la terre et des bâtons sans fonction, la famille reste petite, l'étiquette ENTRÉE ne s'affiche pas) : recadre pour que la chambre au sec, le tunnel et l'entrée sous l'eau tiennent dans la partie utile du cadre vertical, famille ≥ 25 % de la largeur à un moment, glace sur « même sous la glace ». S09 : « 1980 » → compteur, « 10 ans plus tard, il était là » → barrage complet, « générations » → les trois générations ensemble ; le tiers bas de l'image ne doit plus être une crête brune et floue.`,
  C5: `Plans S10-S11 (explorateur 2014, clin d'œil). Corrige en plus : pendant le bond de l'explorateur sa tête touche le haut du cadre ; le tiers bas est sombre. S11 dure maintenant 42 images et ne boucle plus sur le début : le castor fait son clin d'œil et tient la pose ; la fin de marque (Mondo + « À demain ! ») suit en coupe franche — tu peux préparer la coupe (par ex. un petit mouvement de tête vers le haut ou un flash) mais n'affiche pas la marque toi-même. Supprime ce qui servait uniquement à la boucle (retour au cadrage de l'image 0).`,
}

const CHAPITRE = (id, brief, voixRapport) => `${BASE}

Tu es le réalisateur du chapitre ${id} (fichier src/blocs/barrage/chapitres/${id}.tsx et son dossier chapitres/${id.toLowerCase()}/ ; composition de test Barrage${id}). Le chapitre existe et marchait avec l'ancienne voix. La nouvelle voix est en place (rapport ci-dessous) : les durées des plans et la position des mots ont changé.
${voixRapport || '(rapport voix indisponible : lis voix.json et calcule le minutage)'}

Ta mission : ${brief}
Méthode : 1) rends ton chapitre tel quel avec le nouveau minutage (npx remotion render src/index.ts Barrage${id} out/blocs/barrage/remontage/${id}_avant.mp4 --gl=angle --concurrency=2 --log=error) et fais une planche (fps=4) ; 2) repère tout ce qui ne tombe plus juste : actions qui ne sont plus sur leur mot (utilise motAt et les images aux temps des mots), plans trop courts ou trop longs, animations coupées, personnages figés pendant un trou, numéros d'image en dur ; 3) corrige dans TES fichiers (tout doit suivre SHOTS / VOIX / motAt) ; mets à jour CUES_${id} ; 4) re-rends, regarde, itère (au moins 2 passes). Respecte l'organisation de l'écran (sous-titres y ≈ 1180-1420, pas de visage dedans) et les corrections obligatoires du contrat (pas de plan « figurines », pas de trou > 0,8 s sans mouvement).
Rapport final : ce qui a changé plan par plan, calages mot → action (images), besoin éventuel d'un GAP_MIN (phrase, nombre d'images, pourquoi), CUES, images de contrôle, limites.`

const HABILLAGE = (voixRapport, marqueRapport) => `${BASE}

Tu es le motion designer de l'habillage global (src/blocs/barrage/Habillage.tsx et src/blocs/barrage/habillage/*). La nouvelle voix et le module de marque sont en place :
=== VOIX ===
${voixRapport || '(indisponible)'}
=== MARQUE ===
${marqueRapport || '(indisponible : lis src/blocs/marque/index.ts)'}

À faire : 1) sous-titres : vérifie qu'ils suivent le nouveau minutage des mots (exact, fourni par ElevenLabs) sur toute la vidéo, sans mot en avance ou en retard, jamais à cheval sur une coupe, jamais pendant la fin de marque (FIN_MARQUE) ; corrige leur LISIBILITÉ sur fond clair (dans la version précédente « NI SENTIER » était presque invisible sur le ciel : contour/plaque plus contrastés partout) ; 2) ajoute le Filigrane de la marque (import depuis src/blocs/marque) selon la règle de placement de l'agent marque, masqué pendant le hook si nécessaire et pendant la fin de marque ; 3) la pastille « ANIMAUX » reste ; vérifie qu'elle et le filigrane cohabitent proprement ; 4) le hook de S01-S02 doit toujours être complet dès l'image 0 et disparaître avant la vue satellite.
Vérification : composition BarrageTestHabillage (et des images de BarrageLong si déjà rendable) aux temps de chaque phrase ; regarde en taille téléphone ; au moins 2 itérations.
Rapport final : ce qui a changé, règles appliquées, images de contrôle.`

const MIX = (rapports) => `${BASE}

Tu refais le MIXAGE complet avec audio/barrage_mix.py (lis-le en entier, ainsi que out/blocs/barrage/mix_rapport.txt).
${rapports}

1) Nouvelle voix : public/blocs/barrage/voix/L01…L10.wav posées à VOIX[i].from ; elle vient d'ElevenLabs (propre, plus dynamique) : garde la voix devant et claire sans la rendre agressive (mesure le spectre avant/après ta chaîne de traitement ; reste modéré), ducking de la musique et des ambiances recalé.
2) Plus aucun numéro d'image en dur lié à l'ancienne voix : tout dérive du minutage courant (SHOTS, VOIX, FIN_MARQUE, CUES_C1…C5 exportés du TypeScript).
3) FIN DE MARQUE (de FIN_MARQUE.from à DURATION) : pose les sons de marque selon CUES_FIN du module src/blocs/marque (images locales + FIN_MARQUE.from) et le catalogue src/blocs/marque/sons.json, et la voix « À demain ! » (fichier choisi par une constante en tête du script, par défaut public/blocs/marque/voix/a_demain_1.mp3, même traitement que la narration) ; la musique doit conclure proprement sur l'impact du bouton (pas de coupe sèche) et laisser la voix « À demain ! » parfaitement intelligible.
4) Cible : −14 LUFS intégré, plafond −1 dBTP, 48 kHz stéréo, durée = DURATION/30 s. Sorties : public/blocs/barrage/mix.wav (+ out/blocs/barrage/mix.wav), out/blocs/barrage/mix_rapport.txt.
Vérifie : ebur128, crêtes, écart voix/fond par phrase et pour « À demain ! », aucun cue manquant ou hors durée, forme d'onde regardée.
Rapport final : changements, niveaux mesurés, cues placés, chemins, comment changer la prise « À demain ! ».`

const ASSEMBLE = (rapports) => `${BASE}

Tu ASSEMBLES la nouvelle version. Rapports des agents :
${rapports}

1) timing.ts : applique les GAP_MIN demandés par les chapitres s'ils sont justifiés (puis relance tools/voix… non : rien à relancer pour la voix ; mais relance audio/barrage_mix.py si le minutage change, et préviens dans ton rapport).
2) src/blocs/barrage/BarrageLong.tsx : chapitres C1…C5 (jusqu'à SHOTS.S11.to), puis la FinDeVideo de la marque dans une <Sequence from={FIN_MARQUE.from} durationInFrames={FIN_MARQUE.to - FIN_MARQUE.from}> (f local), le calque global Habillage par-dessus les chapitres (pas par-dessus la fin de marque, sauf si l'habillage le gère déjà), l'audio public/blocs/barrage/mix.wav. Root.tsx lit DURATION.
3) Rends : npx remotion render src/index.ts BarrageLong out/blocs/barrage/barrage_v4.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error (mesure le temps). Vérifie durée et flux (ffprobe). Planche out/blocs/barrage/barrage_v4_planche.png (fps=1, tile 8x5) ; images clés pleine taille dans out/blocs/barrage/cles_v4/ : milieu de chaque plan, chaque coupe (dernière image avant / première après), et la fin de marque image par image toutes les 6 images.
4) Regarde tout : raccords, synchro mot → action et mot → sous-titre (extrais des images aux temps des mots), filigrane (ne heurte rien), fin de marque (lisible, belle dernière image), trous de rythme, écrans vides. Corrige ce qui relève de l'assemblage (ou un petit défaut évident) et re-rends.
Rapport final : chemins, durée, temps de rendu, minutage final des plans, défauts restants par plan.`

const CRIT_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string' },
    note_sur_10: { type: 'number' },
    corrections: { type: 'array', items: { type: 'object', properties: {
      titre: { type: 'string' }, plan: { type: 'string' }, detail: { type: 'string' },
      impact: { type: 'integer', minimum: 1, maximum: 5 }, effort: { type: 'integer', minimum: 1, maximum: 5 },
    }, required: ['titre', 'plan', 'detail', 'impact', 'effort'] } },
  },
  required: ['verdict', 'note_sur_10', 'corrections'],
}
const LENSES = [
  { key: 'rythme', lens: "RYTHME VOIX / IMAGE (la plainte n° 1 de l'utilisateur sur la version précédente) : chaque action tombe-t-elle sur son mot ? les coupes respirent-elles avec la voix ? y a-t-il des plans trop courts pour être lus ou des temps morts ? les sous-titres sont-ils exactement synchrones (compare les temps des mots de voix.json aux images) ? la fin de marque « À demain ! » arrive-t-elle naturellement après le clin d'œil ? Mesure aussi le son : loudness (ebur128), voix intelligible partout, « À demain ! » compris." },
  { key: 'image', lens: "IMAGE ET MARQUE : film ou jeu mobile ? plans corrigés (chercheur S05, coupe de la hutte S08, tiers bas de S09-S10) vraiment meilleurs ? eau, lumière, cadrages ; le filigrane « Le Monde en Blocs » est-il lisible sans gêner ? la fin de marque (Mondo, bouton ABONNE-TOI, À DEMAIN !) est-elle belle, lisible en une seconde, cohérente avec le reste ? safe zones TikTok/Shorts." },
  { key: 'perso', lens: "PERSONNAGES : castors, chercheur, explorateur et Mondo sont-ils vivants (écrasement/étirement, anticipation, regards, clignements) après le recalage ? animations coupées ou figées par le changement de durée des plans ? rien d'enterré, flottant, traversant ; pas de plan « figurines »." },
]
const CRIT = (l, rapport) => `${BASE}

Tu es un critique au goût très exigeant. La nouvelle version est rendue : out/blocs/barrage/barrage_v4.mp4 (planche out/blocs/barrage/barrage_v4_planche.png, images clés out/blocs/barrage/cles_v4/). Rapport d'assemblage :
${rapport}

Ton angle : ${l.lens}
Regarde la planche et les images clés (outil Read), extrais toutes les images utiles (ffmpeg -ss <t> -i out/blocs/barrage/barrage_v4.mp4 -frames:v 1 out/blocs/barrage/revue_v4/${l.key}_<t>.png), lis le code concerné. Ne modifie AUCUN fichier du projet. Verdict franc, note sur 10, et 4 à 10 corrections CONCRÈTES (plan, fichier, valeurs) classées par rapport impact/effort.`
const FIX = (rapport, crits) => `${BASE}

Tu appliques les corrections de la revue puis tu rends la version finale. Tu es seul à travailler : tu peux modifier tous les fichiers de la vidéo et de la marque (et le kit avec prudence). N'appelle pas ElevenLabs.
Rapport d'assemblage :
${rapport}
Revue :
${crits}

Applique les corrections au bon rapport impact/effort (priorité absolue : le RYTHME voix/image et la synchro), vérifie sur images fixes, relance audio/barrage_mix.py si les cues ou le minutage changent, puis rends : npx remotion render src/index.ts BarrageLong out/blocs/barrage/barrage_v5.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error ; planche out/blocs/barrage/barrage_v5_planche.png (fps=1, 8x5) ; images clés out/blocs/barrage/cles_v5/. Regarde le résultat, corrige les régressions.
Rapport final (français, lisible par l'utilisateur) : ce qui a été corrigé, ce qui ne l'a pas été et pourquoi, chemins finaux, durée, temps de rendu, points faibles restants.`

// ——— Bases ———
const voixP = agent(VOIX, { label: 'découpage voix (Sonnet)', phase: 'Bases', model: 'sonnet' }).catch(() => null)
const marqueP = agent(MARQUE, { label: 'module de marque', phase: 'Bases', effort: 'high' }).catch(() => null)
const sonsP = agent(SONS, { label: 'sons de marque', phase: 'Bases', effort: 'high' }).catch(() => null)
const pubP = agent(PUBLICATION, { label: 'kit de publication (Sonnet)', phase: 'Bases', model: 'sonnet' }).catch(() => null)

// ——— Chapitres + habillage (dès que la voix est prête ; l'habillage attend aussi la marque) ———
const chapP = {}
for (const id of ['C1', 'C2', 'C3', 'C4', 'C5']) {
  chapP[id] = voixP.then((v) => agent(CHAPITRE(id, CHAP[id], v), { label: `chapitre ${id}`, phase: 'Chapitres', effort: 'high' })).catch(() => null)
}
const habP = Promise.all([voixP, marqueP]).then(([v, m]) => agent(HABILLAGE(v, m), { label: 'habillage + filigrane', phase: 'Chapitres', effort: 'high' })).catch(() => null)

const [voix, marque, sons, pub, hab] = await Promise.all([voixP, marqueP, sonsP, pubP, habP])
const chaps = {}
for (const id of Object.keys(chapP)) chaps[id] = await chapP[id]
log(`Bases et chapitres : voix ${voix ? 'ok' : 'ÉCHEC'}, marque ${marque ? 'ok' : 'ÉCHEC'}, sons ${sons ? 'ok' : 'ÉCHEC'}, habillage ${hab ? 'ok' : 'ÉCHEC'}, ${Object.entries(chaps).map(([k, v]) => `${k}:${v ? 'ok' : 'ÉCHEC'}`).join(' ')}`)
const R = (titre, t) => `=== ${titre} ===\n${t || '(échec ou indisponible : vérifie les fichiers)'}`
const rapportsChap = Object.entries(chaps).map(([k, v]) => R(`CHAPITRE ${k}`, v)).join('\n\n')

phase('Mixage')
const mix = await agent(MIX([R('VOIX', voix), R('MARQUE', marque), R('SONS DE MARQUE', sons), rapportsChap].join('\n\n')), { label: 'mixage (Sonnet)', phase: 'Mixage', model: 'sonnet' })

phase('Assemblage')
const assemble = await agent(ASSEMBLE([R('VOIX', voix), R('MARQUE', marque), R('HABILLAGE', hab), rapportsChap, R('MIXAGE', mix)].join('\n\n')), { label: 'assemblage', phase: 'Assemblage', effort: 'high' })

phase('Revue')
const crits = (await parallel(LENSES.map((l) => () => agent(CRIT(l, assemble || '(indisponible)'), { label: `critique:${l.key}`, phase: 'Revue', schema: CRIT_SCHEMA, effort: 'high' }).then((c) => (c ? { angle: l.key, ...c } : null))))).filter(Boolean)
log(`Notes : ${crits.map((c) => `${c.angle} ${c.note_sur_10}/10`).join(', ')}`)
const critText = crits.map((c) => `## ${c.angle} — ${c.note_sur_10}/10\n${c.verdict}\n${c.corrections.map((x) => `- [${x.plan}] [impact ${x.impact}/effort ${x.effort}] ${x.titre} : ${x.detail}`).join('\n')}`).join('\n\n')
const final = await agent(FIX(assemble || '', critText), { label: 'corrections + rendu final', phase: 'Revue', effort: 'high' })

return { voix, marque, sons, publication: pub, habillage: hab, chapitres: chaps, mix, assemble, critiques: crits.map((c) => ({ angle: c.angle, note: c.note_sur_10, verdict: c.verdict })), final }
