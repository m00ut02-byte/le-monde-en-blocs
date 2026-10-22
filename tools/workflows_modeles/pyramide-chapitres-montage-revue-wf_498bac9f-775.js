export const meta = {
  name: 'pyramide-chapitres-montage-revue',
  description: 'Vidéo 2 (la Grande Pyramide) — 5 chapitres en parallèle, mixage (Sonnet), assemblage et rendu, miniature, puis revue par 4 critiques et corrections (jusqu’à 2 tours)',
  phases: [
    { title: 'Chapitres', detail: '5 réalisateurs en parallèle, un par chapitre' },
    { title: 'Mixage', detail: 'bande-son complète (Sonnet)', model: 'sonnet' },
    { title: 'Assemblage', detail: 'vidéo complète, rendu, planche, images clés' },
    { title: 'Miniature', detail: 'couverture conçue 1080 × 1920' },
    { title: 'Revue', detail: '4 critiques (rythme et son, image, personnages et Mondo, justesse historique) puis un correcteur ; 2 tours au plus' },
  ],
}

const BASE = `Projet : C:/Users/Shadow/Documents/Projet video animation (Windows 11, shell Git Bash ; Node 24, Remotion 4.0.534, three 0.186, @react-three/fiber 9, @react-three/postprocessing 3, Python 3.12 avec numpy/scipy/Pillow, FFmpeg 8.1, GPU RTX A4500 20 Go).
Vidéo 2 de la chaîne « Le Monde en Blocs » : la Grande Pyramide (série CHANTIERS), environ 42 s. Lis d'abord src/blocs/pyramide/CONTRAT.md (but, plans, justesse historique, monde, goûts de l'utilisateur, écran, qui fait quoi, comment vérifier), puis src/blocs/pyramide/timing.ts. Toutes les briques sont livrées et contrôlées : leurs notices (API exacte, exemples, images de contrôle, limites et contournements) sont dans out/blocs/pyramide/rapports/ (kit.md, pyramide.md, plateau.md, ouvrier.md, objets.md, convoi.md, mondo.md, habillage.md, sons.md) : lis celles dont tu te sers AVANT d'écrire, et regarde leurs planches de contrôle (out/blocs/pyramide/<brique>/).
N'installe aucun paquet, ne télécharge rien, n'utilise aucun service en ligne, ne lis pas le fichier .env, n'appelle pas ElevenLabs. Ne pose aucune question : tranche et note tes choix. Code et commentaires en français. Ton rapport final est lu par d'autres agents : factuel et précis (chemins, images, chiffres).`

const RAPPORT = (nom) => `Écris aussi ce rapport final, mot pour mot, dans out/blocs/pyramide/rapports/${nom}.md.`

const CHAP = {
  C1: {
    plans: 'S01, S02 (phrases L01, L02)',
    brief: `S01 — L'ACCROCHE (c'est la seconde qui décide si le spectateur reste). Décor : AssiseTravail (brique pyramide) sous DESERT_AUBE. Dès l'image 0, un bloc glisse DÉJÀ sur son traîneau vers le logement vide (Convoi avec arrêt et leviers, puis la POSE de la brique objets) ; premier à-coup avant 0,4 s. L'impact du bloc qui se cale tombe sur le mot « posé » (motDe('L01', 'posé')) : écrasement, rebond, gerbe de poussière, secousse de caméra, son « toc ». Sur « toutes les 2 minutes », la caméra recule et s'élève d'un seul geste jusqu'à montrer le bord de la terrasse et l'arête en gradins qui plonge : on reconnaît une pyramide sans le son ; le recul découvre deux ou trois autres équipes en silhouettes. MONDO (MondoGuide), déjà en place à l'image 0 à gauche (x ≈ 230, y 760-960, environ 20 % de la largeur), dit la phrase (lèvres), pointe le logement vide avec sa lune sur « bloc », rebondit à l'impact, reste accroché à l'écran pendant le recul, disparaît à la coupe. Le hook (« ENVIRON / 1 BLOC TOUTES LES 2 MINUTES », y 300-700) est posé par le calque global : laisse cette zone lisible (ciel, pas d'action).
S02 — LA CADENCE. Même décor, travelling latéral le long de la rangée : trois convois, trois blocs qui se calent sur « 10 », « jour, » et le dernier « jours. » de L02 (motDe), trois « toc » identiques à celui de S01 ; entre deux poses personne n'est figé (l'équipe qui a posé dégage son traîneau vide et sort du cadre). Calque : BadgeTexte « HYPOTHÈSE DE CALCUL » / « 10 H PAR JOUR · TOUS LES JOURS » dès « En comptant ». La notice du convoi et celle des objets signalent des contournements pour ces deux plans (caméra de S01, travelling de S02) : applique-les.`,
  },
  C2: {
    plans: 'S03, S04 (phrases L03, L04)',
    brief: `S03 — L'ACCÉLÉRÉ (le plan spectacle). Plateau + Pyramide vus du sud, grand recul de trois quarts. Dès la coupe : une seule assise sur le rocher et le ContourPointille de la future pyramide. Les assises montent selon loiMontee (cadence constante : la base monte lentement, le haut file), chaque assise ou paquet d'assises = un « toc » court de plus en plus serré jusqu'au roulement ; la lumière fait UN seul passage du matin au soir (journeeDesert du kit, aucun stroboscope), l'ombre glisse comme sur un cadran solaire ; quelques FileSilhouettes sautillent sur la piste. Calque : compteur d'années 0 → 20 avec le surtitre « SELON LA TRADITION », qui démarre sur « Pendant » et claque « 20 ANS » sur « tradition », à l'instant où la dernière assise ferme le contour. Fin du plan (sur la fin du mot et le silence avant la coupe) : le RAVALEMENT descend du sommet vers la base, les gradins bruts deviennent des faces lisses blanc cassé. Le plan est court : si le ravalement n'a pas le temps de se lire, demande un GAP_MIN plus long pour L04 dans ton rapport, avec le nombre d'images.
S04 — LE COMPTE. Dézoom vertigineux en vue écorchée : départ plein cadre sur UN cube au bord d'une assise, CadreVisee qui se verrouille (tic), CompteurBlocs à « 1 » ; sur « Fais le compte » la caméra décroche en arrière par bonds élastiques (un tic par bond) : la rangée, la face ; sur « 2,3 millions » le dernier bond sort jusqu'à la pyramide entière en légère orbite, le compteur déroule et se bloque sur « ≈ 2 300 000 » (gros « toc », halo) ; sur « blocs » la vague de lumière descend du sommet et le parement se referme. Dernière image : la pyramide blanche et lisse, le cadre de visée toujours accroché à son cube. Le compteur est le seul texte du plan (y 300-450).`,
  },
  C3: {
    plans: 'S05, S06, S07 (phrases L05, L06, L07)',
    brief: `S05 — LA CARRIÈRE (Carriere, DESERT_JOUR, lumière rasante). Dès la coupe, sur le silence qui précède la voix, le tampon « IL Y A PLUS DE 4 500 ANS » claque en haut ; il s'efface avant « chariot ». Deux carriers à deux niveaux, coups décalés (tic, tac), éclats à chaque coup ; la caméra monte de l'un à l'autre. Trois matières, trois gestes calés sur les mots (motDe) : « cuivre » = gros plan sur le ciseau de cuivre frappé au maillet de bois (reflet du soleil, aucune étincelle) ; « pierre » = le pic à tête de pierre sombre entaille la saignée ; « bois » = les leviers de bois pèsent, NOTRE BLOC (clair) se décolle d'un cran (craquement, poussière), CadreVisee qui se verrouille dessus avec l'étiquette « NOTRE BLOC ».
S06 — LE POIDS (gag). Raccord dans l'axe sur notre bloc (35 % de la largeur), au sol de la carrière. Un ouvrier SEUL tente de le pousser (action de la brique ouvrier) : anticipation, poussée sur « 2 à 3 », ses pieds patinent, le bloc ne bouge pas d'un pixel ; sur « tonnes » il glisse et finit la joue écrasée contre la pierre, et l'étiquette « 2 À 3 TONNES » (surtitre « EN MOYENNE ») s'abat sur le bloc avec un choc sourd ; sur « en moyenne » il regarde la caméra, joues gonflées, cligne, toise le bloc ; ce regard déborde sur le silence qui suit.
S07 — LA BASCULE. À la coupe, notre bloc est sur un traîneau au bas de la piste qui sort de la fosse : Convoi de 12 haleurs en pente (4 détaillés), premier à-coup sur « rythme ». MONDO surgit de derrière le bord de la fosse en haut à gauche (y 450-700), dit « Alors, comment tenir ce rythme ? » face caméra ; sur « Une carrière » il se tasse, fait demi-tour, sa lune part vers la droite et ENTRAÎNE un panoramique rapide qui sort de la fosse et découvre, tout près, la pyramide en chantier (Pyramide tronquée à mi-hauteur + ContourPointille, 60 % de la largeur, lumière dorée), avec trois convois lointains en silhouettes sur la piste ; sur « juste à côté » : ligne pointillée sans chiffre de la carrière au pied de la pyramide + étiquette « JUSTE À CÔTÉ » (surtitre « LA CARRIÈRE »), Mondo se retourne vers nous, joie. Tout S07 se joue dans UNE scène (Plateau + Carriere emboîtée + Pyramide).`,
  },
  C4: {
    plans: 'S08, S09 (phrases L08, L09)',
    brief: `S08 — LE LABO (rupture nette : Labo, LOOK_LABO, rien du chantier). Calque EtiquetteDouble : le surtitre « EN LABORATOIRE » claque dans les 0,3 premières secondes et reste tout le plan. MONDO, grand dans le cadre, en haut au centre droit (y 420-760), au-dessus du bac sans le masquer, dit la phrase (lèvres) et FAIT l'expérience avec sa lune reliée au mini-traîneau par la corde : couloir sec, il tire, s'étire, peine, le traîneau laboure (bourrelet de sable) et ne vient que par à-coups ; sur « mouillant » la lune lâche la corde et tapote, quelques gouttes tombent, le sable du second couloir fonce en vague ; sur « divisé » nouvelle traction, le traîneau file, Mondo part trop vite et manque de basculer (surpris), se rattrape ; sur « par deux » : « EFFORT ÷ 2 » (ding), joie ; sur « environ » la ligne se complète en « EFFORT ÷ 2 ENVIRON » et la seconde ligne « SUR LE CHANTIER : PAS PROUVÉ » s'ajoute et reste au moins 0,8 s (sinon fais-la entrer dès « par deux »).
S09 — DES BRAS (Plateau, sur la piste, DESERT_SOIR, contre-jour doré). Départ serré sur des mains qui agrippent la corde (y 800-1000) pile sur « bras » ; la caméra recule le long de la corde en montant : deux, quatre, huit haleurs en deux files (Convoi vu de face, notre bloc clair sur son traîneau derrière eux, CadreVisee qui clignote à son entrée dans le champ), le meneur lance le « ho… hisse » ; derrière, d'autres files et des porteurs en silhouettes se perdent dans la poussière. Sur « 20 000 » : étiquette « QUELQUES MILLIERS À 20 000 HOMMES », surtitre « ESTIMATION ». Pyramide en chantier floue au bout de la piste, au centre gauche. L'équipe de S09 est LA MÊME que celle de S10 et S11 (chapitre C5) : utilise le Convoi avec graine 'heros', 8 haleurs, le bloc clair, et place-la sur la piste aux repères du plateau.`,
  },
  C5: {
    plans: 'S10, S11 (phrases L10, L11)',
    brief: `S10 — PAS DES ESCLAVES (même équipe et même piste que S09 du chapitre C4 : Convoi graine 'heros', 8 haleurs, bloc clair ; DESERT_SOIR). Plan rapproché sur l'ouvrier de tête, de trois quarts face, lent travelling à hauteur de visage, faible profondeur de champ ; corde et bloc flous derrière lui. Sur « mobilisés » : il donne l'à-coup avec sa file, visage sérieux. Sur « nourris » : un porteur entre par le bord, panier de pains coniques sur l'épaule, lui tend la jarre ; il la prend à deux mains, boit tête en arrière, s'essuie la bouche de l'avant-bras. Sur « pas des esclaves » : il tourne la tête vers la caméra, regard droit et fier, un hochement bref, puis reprend la corde ; la file repart. Pas de calque (les sous-titres portent la phrase). Visage à y 560-820, au moins 30 % de la largeur.
S11 — LA CHUTE, en trois temps. (1) Contre-plongée au pied de la pyramide en chantier, lumière du soir : notre bloc arrive sur son traîneau et s'arrête contre le premier gradin ; CadreVisee + « NOTRE BLOC » ; sur « On le sait » l'équipe lâche la corde, mains sur les hanches, et lève la tête. (2) Sur « Comment ils montaient », la caméra décolle et remonte le long de l'ARÊTE en gradins (profil contre le ciel, un tiers du cadre reste du ciel), de plus en plus vite, son de montée. (3) Arrivée en haut, sur l'AssiseTravail (le décor de l'image 0 de la vidéo), cadrage serré sur la rangée : UN logement vide au centre, cerné du CadreVisee vide en tirets ; au-dessus, le ContourPointille de ce qui reste à bâtir. La musique se coupe net à l'arrivée (exporte dans CUES_C5 un repère dont le champ son vaut exactement '_coupe_musique' à cette image : le mixage coupera la musique là) ; le « toc » qu'on attend ne vient pas : vent seul. Sur « débat » : le grand « ? » claque au-dessus du logement. MONDO monte dans le cadre par-derrière la rangée sur « montaient », à droite du logement (y 480-760, hors du coin du filigrane), regarde en bas, puis dit « On en débat encore. » face caméra, la lune penche d'un côté puis de l'autre (deux avis) et finit levée en haussement d'épaules ; il sursaute au « ? » puis se penche sur le trou. Dernière image (tenue pendant la queue du plan, QUEUE_FIN) : le trou, le « ? », Mondo penché : écho de l'image 0. AUCUNE rampe, aucune corde montante, aucun levage.`,
  },
}

const CHAPITRE = (id, c) => `${BASE}

Tu es le RÉALISATEUR du chapitre ${id} : plans ${c.plans}. Fichiers : src/blocs/pyramide/chapitres/${id}.tsx (+ src/blocs/pyramide/chapitres/${id.toLowerCase()}/* si besoin) ; tu ne touches à rien d'autre (ni aux briques, ni à timing.ts, ni à Root.tsx : si une brique a un défaut, contourne-le chez toi et signale-le). Quatre autres réalisateurs font les autres chapitres en même temps.
Lis EN DÉTAIL tes plans dans src/blocs/pyramide/STORYBOARD.md (section « Les plans en détail » : cadrages, positions à l'écran, calques, jeu de Mondo ; et les « Notes du conseiller historique »). Résumé de mise en scène et précisions qui priment sur le storyboard :
${c.brief}

API à respecter (remplace le fichier provisoire) : export const ${id}: React.FC<{ f: number }> où f = image GLOBALE de la vidéo (de CHAPITRES.${id}.from à CHAPITRES.${id}.to) ; export const CUES_${id}: Cue[] = les repères sonores de chaque action marquante (images GLOBALES ; champ son = un nom du catalogue src/blocs/pyramide/sons.json ; ambiances comprises).
Règles :
- AUCUN numéro d'image en dur : tout suit SHOTS, VOIX, motAt, motDe, finMot de timing.ts ; chaque action « sur un mot » est calée avec motDe. Une coupe = changement de caméra à l'image de début du plan.
- Les calques qui suivent la 3D (étiquettes, cadre de visée, compteurs, tampons, badge, « ? ») sont posés par TOI avec src/blocs/pyramide/habillage/ui.tsx (et project du kit pour les positions écran), avec EXACTEMENT les textes du contrat. Le calque global (hook, pastille, sous-titres, filigrane) est posé par l'assemblage : respecte l'organisation de l'écran (ni visage, ni Mondo, ni action principale dans la bande des sous-titres y 1180-1420 ; rien dans le coin du filigrane).
- Goûts de l'utilisateur : jamais de personnage figé, lumière de film, pas de beige sur beige, pas de plan « figurines », pas de trou de plus de 0,8 s. Justesse historique du contrat : non négociable.
- Continuité de lumière : S01-S02 à l'aube, S03 une journée en accéléré, S04 jour, S05 à S07 matinée dorée, S08 studio, S09 à S11 soir doré.
- Performance : grilles et géométries mémorisées au niveau du module, rien de reconstruit à chaque image ; un plan peut avoir son propre <Stage>.
Vérification obligatoire : rends ton chapitre avec le calque global par-dessus (composition Pyramide${id}Habille ; Pyramide${id} le rend seul) : images précises aux instants des mots clés, puis la séquence entière (--concurrency=2) et une planche (fps=4), rangées dans out/blocs/pyramide/${id.toLowerCase()}/. Regarde chaque plan comme un spectateur exigeant sur téléphone ; itère au moins 3 fois sur cadrage, lumière, jeu des personnages, synchro avec les mots et lisibilité des calques. Vérifie que rien n'est enterré, flottant ou traversant, et que le code compile (npx tsc --noEmit -p .).
Rapport final : ce que fait chaque plan (images de début et de fin, actions et leurs images), les calages mot → action, CUES_${id} (liste), besoin éventuel d'un GAP_MIN (phrase, nombre d'images, pourquoi), images de contrôle, défauts restants.
${RAPPORT(id)}`

const MIX = (rapports) => `${BASE}

Tu fais le MIXAGE de la bande-son complète (tâche technique). Modèle à suivre : audio/barrage_mix.py (lis-le en entier : extraction des repères par esbuild + node, placement à l'échantillon près, chaîne de traitement de la voix ElevenLabs, ducking, fin de marque, mesures) et out/blocs/barrage/mix_rapport.txt. Écris audio/pyramide_mix.py (relançable) :
- minutage et repères : audio/pyramide_cues.ts (déjà écrit : il importe timing.ts, CUES_C1 … CUES_C5 et la fin de marque ; commande dans son en-tête) ;
- voix : public/blocs/pyramide/voix/L01.wav … L11.wav posées aux images VOIX[i].from ; voix devant et claire, sans agressivité ;
- sons et musique : catalogue src/blocs/pyramide/sons.json, fichiers public/blocs/pyramide/son/, notice out/blocs/pyramide/rapports/sons.md (elle dit comment régénérer la musique quand le minutage change : fais-le si ses temps forts ne tombent plus sur les mots) ;
- un repère dont le champ son vaut '_coupe_musique' n'est pas un son : c'est l'image où la musique se COUPE net (fondu très court, la réverbération peut mourir), seul le vent reste jusqu'à la fin du dernier plan ;
- le leitmotiv « toc » doit sortir du mixage à chaque pose de bloc (S01, S02) : c'est la signature de la vidéo ;
- fin de marque (de FIN_MARQUE.from à DURATION) : sons de marque selon CUES_FIN du module src/blocs/marque et le catalogue src/blocs/marque/sons.json, voix public/blocs/marque/voix/a_demain.mp3 (même traitement que la narration), comme dans la vidéo 1 ;
- ducking de la musique et des ambiances sous la voix (−8 à −10 dB, attaque et relâche douces) ; cible −14 LUFS intégré, plafond −1 dBTP, 48 kHz stéréo, durée = DURATION / 30 s.
Sorties : public/blocs/pyramide/mix.wav (+ copie out/blocs/pyramide/mix.wav) et out/blocs/pyramide/mix_rapport.txt (repères placés en secondes, sons manquants, niveaux mesurés). Si un nom de son n'existe pas dans le catalogue, choisis le plus proche et signale-le.
Vérification : ebur128, crêtes, écart voix / fond phrase par phrase, forme d'onde PNG regardée, aucun repère manquant ou hors durée.
Rapports des chapitres :
${rapports}

Rapport final : chemins, niveaux mesurés, repères placés et manquants, comment relancer après un changement de minutage.
${RAPPORT('mixage')}`

const ASSEMBLE = (rapports) => `${BASE}

Tu ASSEMBLES la vidéo complète. Rapports des agents :
${rapports}

1) timing.ts : applique les GAP_MIN demandés par les chapitres s'ils sont justifiés (tu es le seul à pouvoir modifier ce fichier, et seulement GAP_MIN). Si le minutage change, relance audio/pyramide_mix.py (et la musique si la notice des sons le demande) et vérifie que les chapitres suivent (ils lisent tous timing.ts).
2) src/blocs/pyramide/PyramideLong.tsx (le squelette existe) : chapitres C1 … C5, fin de marque à FIN_MARQUE.from, calque global Habillage par-dessus les chapitres, et le son <Audio src={staticFile('blocs/pyramide/mix.wav')} />.
3) Rends : npx remotion render src/index.ts PyramideLong out/blocs/pyramide/pyramide_v1.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error (mesure le temps). Vérifie durée et flux (ffprobe), durée = DURATION / 30.
4) Planche : ffmpeg -y -v error -i out/blocs/pyramide/pyramide_v1.mp4 -vf "fps=1,scale=216:-1,tile=9x5" -frames:v 1 out/blocs/pyramide/pyramide_v1_planche.png ; images pleine taille dans out/blocs/pyramide/cles_v1/ : l'image 0, le milieu de chaque plan (S01 … S11), chaque coupe (dernière image avant, première après), les instants des mots clés (« posé », « millions », « tonnes », « juste à côté », « par deux », « 20 000 », « pas des esclaves », « débat »), la dernière image de S11 et la fin de marque toutes les 6 images.
5) Regarde TOUT : raccords entre chapitres (lumière, équipe, bloc), synchro mot → action et mot → sous-titre, calques qui se chevauchent ou masquent un visage, hook lisible à l'image 0, filigrane, trous de rythme, à-coups, écrans vides, fin de marque. Corrige ce qui relève de l'assemblage ou un petit défaut évident dans un chapitre, et re-rends.
Rapport final : chemins (vidéo, planche, images clés), durée, temps de rendu, minutage final des plans, défauts restants plan par plan.
${RAPPORT('assemblage')}`

const MINIATURE = `${BASE}

Tu conçois la MINIATURE (couverture) de la vidéo : c'est elle qu'on voit sur la grille du profil et dans les suggestions. Fichier : src/blocs/pyramide/Miniature.tsx (composition PyramideMiniature, déjà déclarée, image fixe 1080 × 1920). Ce n'est PAS une image extraite de la vidéo : c'est une affiche composée avec les briques (Pyramide, AssiseTravail, BlocPierre, ouvrier, Mondo, looks du désert) et le lettrage de la marque (src/blocs/marque : Lettrage, PALETTE, Logotype ; regarde out/blocs/marque/c/planche.png et la couverture de la vidéo 1 : out/blocs/barrage/publication/couverture.png).
Règles : un sujet en gros plan, lisible en une demi-seconde à la taille d'une vignette (essaie à 270 × 480) ; un titre très court en très gros (propose-en trois et garde le meilleur, par exemple « 1 BLOC TOUTES LES 2 MIN ? », « 2,3 MILLIONS DE BLOCS », « QUI L'A BÂTIE ? ») : exact (pas de promesse que la vidéo ne tient pas), vérifié lettre par lettre ; Mondo présent et expressif ; la marque discrète ; TOUT l'essentiel (titre, sujet, visage) dans le carré central 1080 × 1080 (les grilles de profil recadrent en carré), rien d'important dans les 350 px du bas ni les 140 px de droite ; contraste fort (pas de beige sur beige : ciel bleu franc, pierre au soleil, ombres), aucune erreur historique (contrat).
Livrables : out/blocs/pyramide/publication/miniature.png (la meilleure), out/blocs/pyramide/publication/miniature_b.png et miniature_c.png (deux variantes), plus une planche de contrôle montrant les trois en taille vignette et recadrées au carré central. Rends avec npx remotion still … --gl=angle (une prop ou des images différentes pour les variantes). Itère au moins 3 fois.
Rapport final : les trois titres, celle que tu recommandes et pourquoi, chemins.
${RAPPORT('miniature')}`

const CRIT_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string' },
    note_sur_10: { type: 'number' },
    corrections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          titre: { type: 'string' },
          plan: { type: 'string', description: 'S01 … S11, fin, ou global' },
          detail: { type: 'string', description: 'changement concret : fichier, valeurs, images concernées' },
          impact: { type: 'integer', minimum: 1, maximum: 5 },
          effort: { type: 'integer', minimum: 1, maximum: 5 },
        },
        required: ['titre', 'plan', 'detail', 'impact', 'effort'],
      },
    },
  },
  required: ['verdict', 'note_sur_10', 'corrections'],
}

const LENSES = [
  { key: 'rythme', lens: `RYTHME, RÉTENTION ET SON : la première seconde arrête-t-elle le pouce (hook lisible à l'image 0, bloc déjà en mouvement, impact sur « posé ») ? chaque action tombe-t-elle sur son mot (compare les temps des mots de voix.json aux images extraites) ? les coupes respirent-elles avec la voix ? plans trop courts pour être lus (S02, S03) ou temps morts ? sous-titres exactement synchrones, jamais à cheval sur une coupe ? le leitmotiv « toc » s'entend-il à chaque pose, la musique se coupe-t-elle bien en haut du chantier, la fin de marque arrive-t-elle naturellement ? Mesure le son (ffmpeg ebur128, crêtes, voix intelligible partout, « À demain ! » compris).` },
  { key: 'image', lens: `IMAGE ET HABILLAGE : film ou jeu mobile ? lumière, composition, profondeur ; le risque n° 1 est le BEIGE SUR BEIGE (plans plats, sujet qui ne se détache pas, plein cadre de sable ou de mur) : traque-le plan par plan ; lisibilité sur téléphone (sujet d'au moins 25 % de la largeur, rien d'important dans les zones de l'interface) ; textes vérifiés lettre par lettre (hook, étiquettes, compteurs, tampon, « ÷ », « ≈ », « 20 000 ») ; calques qui se chevauchent ; filigrane ; cohérence de style entre les plans et raccords de lumière ; beauté de la dernière image.` },
  { key: 'personnages', lens: `PERSONNAGES ET MONDO : les ouvriers sont-ils vivants (anticipation, écrasement, à-coups, regards, clignements) ou figés ? lisibles, attachants, drôles (gag de S06, fierté de S10) ? rien d'enterré, de flottant, de traversant ; aucun plan « figurines » ; les convois donnent-ils la sensation d'effort ? Et surtout MONDO, guide pour la première fois (S01, S07, S08, S11) : ses lèvres suivent-elles la voix, ses gestes désignent-ils vraiment ce qu'il montre, a-t-il l'air d'être dans la scène, gêne-t-il le sujet ou les sous-titres ? Donne un avis franc à l'utilisateur, qui se demande si un Mondo narrateur « vaut le coup ».` },
  { key: 'justesse', lens: `JUSTESSE HISTORIQUE ET FIDÉLITÉ AU CONTRAT : passe la vidéo plan par plan contre la section « Justesse historique » du contrat et les notes du conseiller historique du storyboard : anachronismes (animaux, roues, fer, fouets, Sphinx, autres pyramides, dunes, Nil, pointe dorée), rampe ou levage dessinés, parement (gradins blanc cassé bruts pendant le chantier, ravalement du sommet vers la base, faces lisses à la fin), tenue des ouvriers, nombre de haleurs par bloc, eau versée sur la piste, outils et gestes de la carrière, pains et jarre, textes EXACTS des calques, et ce que l'image laisse croire à tort même si chaque phrase est juste.` },
]

const CRIT = (l, video, planche, cles, revue, rapport) => `${BASE}

Tu es un critique au goût très exigeant (référence : les meilleures animations en blocs et les shorts explicatifs à millions de vues). La vidéo complète est rendue : ${video} (planche ${planche}, images clés ${cles}). Rapport de l'étape précédente :
${rapport}

Ton angle : ${l.lens}
Regarde la planche et les images clés (outil Read), extrais toutes les images utiles (ffmpeg -ss <t> -i ${video} -frames:v 1 ${revue}/${l.key}_<t>.png), lis le code concerné. Ne modifie AUCUN fichier du projet (sauf tes extractions dans ${revue}/).
Donne un verdict franc, une note sur 10 sans complaisance, et 4 à 10 corrections CONCRÈTES et applicables (plan, fichier, valeurs), classées par rapport impact / effort. Pas de généralités.`

const FIX = (tour, rapport, crits) => `${BASE}

Tu appliques les corrections de la revue (tour ${tour}), puis tu rends la nouvelle version. Tu es seul à travailler maintenant : tu peux modifier tous les fichiers de la vidéo (src/blocs/pyramide/*, audio/pyramide_*), et les briques partagées avec prudence (src/blocs/persos/*, src/blocs/marque/guide/*, src/blocs/kit/* : sans rien casser de la vidéo 1).
Rapport de l'étape précédente :
${rapport}
Revue :
${crits}

Applique toutes les corrections au bon rapport impact / effort ; priorités : 1) la justesse historique (toute erreur signalée est corrigée), 2) la première seconde et le rythme voix / image, 3) le beige sur beige et la lisibilité, 4) la vie des personnages et de Mondo. Tranche les contradictions en suivant le contrat. Vérifie sur des images fixes, relance audio/pyramide_mix.py si des repères ou le minutage changent, puis re-rends : npx remotion render src/index.ts PyramideLong out/blocs/pyramide/pyramide_v${tour + 1}.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error ; planche out/blocs/pyramide/pyramide_v${tour + 1}_planche.png (fps=1, tile 9x5) ; images clés dans out/blocs/pyramide/cles_v${tour + 1}/ (mêmes instants que la version précédente). Regarde le résultat et corrige les régressions.
Rapport final (en français simple, lisible par l'utilisateur) : ce qui a été corrigé, ce qui ne l'a pas été et pourquoi, chemins finaux, durée, temps de rendu, et les points faibles restants les plus importants.
${RAPPORT(`corrections_tour${tour}`)}`

// ————————————————————————————— Chapitres —————————————————————————————
phase('Chapitres')
const IDS = ['C1', 'C2', 'C3', 'C4', 'C5']
const chapsArr = await parallel(IDS.map((id) => () => agent(CHAPITRE(id, CHAP[id]), { label: `chapitre ${id}`, phase: 'Chapitres', effort: 'high' })))
const chaps = {}
IDS.forEach((id, i) => { chaps[id] = chapsArr[i] })
log(`Chapitres : ${IDS.map((id) => `${id}:${chaps[id] ? 'ok' : 'ÉCHEC'}`).join(' ')}`)
const R = (titre, t) => `=== ${titre} ===\n${t || '(échec ou indisponible : lis le fichier correspondant dans out/blocs/pyramide/rapports/ et le code)'}`
const rapportsChap = IDS.map((id) => R(`CHAPITRE ${id}`, chaps[id])).join('\n\n')

// ————————————————————————————— Mixage —————————————————————————————
phase('Mixage')
const REPRISE_MIX = `

IMPORTANT — REPRISE : un premier agent a fait ce travail presque jusqu'au bout, puis l'ordinateur s'est éteint avant son rapport. audio/pyramide_mix.py, public/blocs/pyramide/mix.wav et out/blocs/pyramide/mix_rapport.txt existent déjà. Ne réécris rien d'emblée : relis le script, relance-le, vérifie les mesures et la forme d'onde, corrige seulement ce qui ne va pas, puis fais le rapport.`
const mix = await agent(MIX(rapportsChap) + REPRISE_MIX, { label: 'mixage (Sonnet)', phase: 'Mixage', model: 'sonnet' })

// ————————————————————————————— Assemblage (+ miniature en parallèle de la suite) —————————————————————————————
phase('Assemblage')
const assemble = await agent(ASSEMBLE([rapportsChap, R('MIXAGE', mix)].join('\n\n')), { label: 'assemblage + rendu', phase: 'Assemblage', effort: 'high' })
const REPRISE_MINI = `

IMPORTANT — REPRISE : un premier agent a peut-être commencé ce travail avant d'être interrompu (limite d'utilisation). Regarde d'abord src/blocs/pyramide/Miniature.tsx et out/blocs/pyramide/publication/ : garde ce qui est bon, termine le reste.`
const miniatureP = agent(MINIATURE + REPRISE_MINI, { label: 'miniature', phase: 'Miniature', effort: 'high' }).catch(() => null)

// ————————————————————————————— Revue (2 tours au plus) —————————————————————————————
phase('Revue')
let rapport = assemble || '(rapport indisponible : lis out/blocs/pyramide/rapports/assemblage.md)'
let version = 1
const tours = []
for (let tour = 1; tour <= 2; tour++) {
  const video = `out/blocs/pyramide/pyramide_v${version}.mp4`
  const planche = `out/blocs/pyramide/pyramide_v${version}_planche.png`
  const cles = `out/blocs/pyramide/cles_v${version}/`
  const revue = `out/blocs/pyramide/revue_v${version}`
  const crits = (await parallel(LENSES.map((l) => () =>
    agent(CRIT(l, video, planche, cles, revue, rapport), { label: `critique ${tour} : ${l.key}`, phase: 'Revue', schema: CRIT_SCHEMA, effort: 'high' })
      .then((c) => (c ? { angle: l.key, ...c } : null)),
  ))).filter(Boolean)
  if (!crits.length) { log(`Tour ${tour} : aucune critique rendue (agents interrompus) : arrêt de la revue, à reprendre`); break }
  const notes = crits.map((c) => c.note_sur_10)
  log(`Tour ${tour} (v${version}) : ${crits.map((c) => `${c.angle} ${c.note_sur_10}/10`).join(', ')}`)
  if (tour === 2 && notes.length && Math.min(...notes) >= 8.5) {
    tours.push({ tour, version, crits, fix: null })
    log('Toutes les notes atteignent 8,5 : pas de seconde passe de corrections')
    break
  }
  const critText = crits.map((c) => `## ${c.angle} — ${c.note_sur_10}/10\n${c.verdict}\n${c.corrections.map((x) => `- [${x.plan}] [impact ${x.impact} / effort ${x.effort}] ${x.titre} : ${x.detail}`).join('\n')}`).join('\n\n')
  const REPRISE_FIX = tour === 1 ? `

IMPORTANT — REPRISE : un premier correcteur a commencé ce travail puis l'ordinateur s'est éteint, sans rapport et sans nouveau rendu. Certaines corrections sont peut-être déjà dans le code. Commence par vérifier l'état actuel (npx tsc --noEmit -p . ; dates de modification des fichiers de src/blocs/pyramide et audio/pyramide_* ; quelques images fixes aux endroits critiqués) pour savoir ce qui est déjà fait, puis termine la liste.` : ''
  const fix = await agent(FIX(tour, rapport, critText) + REPRISE_FIX, { label: `corrections tour ${tour}`, phase: 'Revue', effort: 'high' })
  tours.push({ tour, version, crits, fix })
  if (fix) { rapport = fix; version = tour + 1 }
}

const miniature = await miniatureP
return {
  chapitres: chaps,
  mix,
  assemble,
  miniature,
  tours: tours.map((t) => ({ tour: t.tour, version: t.version, notes: t.crits.map((c) => ({ angle: c.angle, note: c.note_sur_10, verdict: c.verdict })), fix: t.fix })),
  video_finale: `out/blocs/pyramide/pyramide_v${version}.mp4`,
  planche_finale: `out/blocs/pyramide/pyramide_v${version}_planche.png`,
}
