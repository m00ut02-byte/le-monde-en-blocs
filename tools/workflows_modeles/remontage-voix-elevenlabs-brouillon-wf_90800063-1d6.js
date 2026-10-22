export const meta = {
  name: 'remontage-voix-elevenlabs-brouillon',
  description: 'Brouillon rapide de la vidéo du barrage avec la nouvelle voix ElevenLabs : découpage et minutage de la prise, mixage, rendu',
  phases: [
    { title: 'Voix', detail: 'découpage de la prise continue, minutage des mots, voix.json (Sonnet)', model: 'sonnet' },
    { title: 'Mixage', detail: 'bande-son recalée sur la nouvelle voix (Sonnet)', model: 'sonnet' },
    { title: 'Brouillon', detail: 'rendu de la vidéo et relevé des plans à retoucher (Sonnet)', model: 'sonnet' },
  ],
}

const BASE = `Projet : C:/Users/Shadow/Documents/Projet video animation (Windows 11, Git Bash ; Node 24, Remotion 4.0.534, Python 3.12 numpy/scipy, FFmpeg 8.1, GPU RTX A4500).
Contexte : la vidéo « le plus grand barrage de castors » (composition Remotion BarrageLong, src/blocs/barrage/, contrat src/blocs/barrage/CONTRAT.md) est finie avec une voix locale Kyutai jugée trop robotique par l'utilisateur. On la remonte avec une prise ElevenLabs (modèle eleven_v4, voix « Corentin | Voix jeune et dynamique ») générée EN CONTINU : public/blocs/barrage/voix_eleven/prise1.mp3 (30,64 s, 44,1 kHz mono).
Le minutage de toute la vidéo est calculé par src/blocs/barrage/timing.ts à partir de src/blocs/barrage/voix.json : si une ligne a le champ "debut_s" (début de la phrase dans la prise continue), la phrase est posée à l'image VOIX_DEBUT + round(debut_s × 30) : on garde le rythme naturel de la voix. L'ancienne voix est sauvegardée (src/blocs/barrage/voix_kyutai.json, public/blocs/barrage/voix_kyutai/, out/blocs/barrage/mix_kyutai.wav) : n'y touche pas.
Ne télécharge rien, n'installe rien, n'utilise aucun service en ligne. Français pour le code, les commentaires et le rapport. Rapport final factuel et précis (chemins, chiffres).`

const TEXTE = `Texte envoyé à ElevenLabs (les balises entre crochets dirigent le jeu et ne doivent PAS être prononcées) :
[excited] Ce barrage de castors se voit depuis L'ESPACE. [short pause] 800 mètres — le plus long du monde ! [curious] Et pourtant… personne ne le connaissait. En 2007, un chercheur le repère… [surprised] sur Google Earth ! [dramatically] Il est perdu au fond du parc Wood Buffalo — sans route, ni sentier. [warmly] Pour le bâtir : des branches, de la boue… [mischievously] et des dents orange, durcies au FER. [curious] Le but ? Un lac assez profond pour que l'entrée de la hutte reste sous l'eau… même sous la glace. [dramatically] En 1980, il n'existait pas. Dix ans plus tard… il était là. [warmly] Bâti par des générations de castors. [curious] Le premier humain à marcher dessus ? [mischievously] C'était en 2014.
Découpage en 10 phrases (identifiants de voix.json) : L01 « Ce barrage de castors se voit depuis l'espace. » · L02 « 800 mètres : le plus long du monde. » · L03 « Et pourtant, personne ne le connaissait. » · L04 « En 2007, un chercheur le repère… sur Google Earth. » · L05 « Il est perdu au fond du parc Wood Buffalo, sans route ni sentier. » · L06 « Pour le bâtir : des branches, de la boue… et des dents orange, durcies au fer. » · L07 « Le but : un lac assez profond pour que l'entrée de la hutte reste sous l'eau, même sous la glace. » · L08 « En 1980, il n'existait pas. 10 ans plus tard, il était là. » · L09 « Bâti par des générations de castors. » · L10 « Le premier humain à marcher dessus ? C'était en 2014. »`

const VOIX = `${BASE}

${TEXTE}

Ta tâche : transformer la prise continue en voix.json + 10 fichiers, sans abîmer le rythme.
1) Lis src/blocs/barrage/voix_kyutai.json (ancienne structure, champ "note" qui documente la règle des mots : un élément de "mots" par mot AFFICHÉ, un nombre en chiffres couvre tous ses mots prononcés, temps relatifs au début du fichier de la phrase) et src/blocs/barrage/timing.ts.
2) Obtiens le minutage des mots de la prise avec les outils de reconnaissance vocale laissés par l'agent voix précédent (out/blocs/barrage_voix_prises/asr.py et ses voisins : Whisper via des paquets déjà en cache, rien à installer) ; croise avec les silences (ffmpeg silencedetect) et l'énergie du signal pour affiner les débuts de mots (±0,05 s visé).
3) Trouve les 9 frontières entre phrases et découpe au milieu des silences (jamais dans un mot). Écris public/blocs/barrage/voix/L01.wav … L10.wav (48 kHz mono 16 bits) : chaque fichier commence ~30 ms avant l'attaque de la phrase et finit ~60 ms après la fin de son dernier mot (queue naturelle comprise), avec de courts fondus (5 ms) aux bords. N'applique AUCUN traitement (pas de normalisation, pas d'égalisation : le mixage s'en charge).
4) Réécris src/blocs/barrage/voix.json : même structure que l'ancienne, avec en plus par ligne "debut_s" (début du fichier dans la prise continue, en secondes), "duree_s" réelle, "mots" recalés (relatifs au début du fichier, un par mot affiché, "affiche" inchangé), "texte" = ce qui est réellement prononcé (sans balises) ; en tête : "voix": "ElevenLabs eleven_v4 — Corentin", "credit": "Voix off : ElevenLabs (eleven_v4), voix « Corentin ».", "provisoire": false, "prise": "public/blocs/barrage/voix_eleven/prise1.mp3", et mets à jour "note".
5) Vérifie : la transcription correspond-elle au texte (signale tout mot écorché ou balise prononcée à voix haute : « Wood Buffalo », « Google Earth », « 800 », « 1980 », « 2014 », « fer ») ? pas de clic aux coupes ? npx tsc --noEmit sans erreur ; puis calcule le nouveau minutage : npx esbuild src/blocs/barrage/timing.ts --bundle --platform=node --format=cjs --outfile=<dossier temporaire>/timing.cjs puis node pour afficher VOIX (from/to), SHOTS (from/to, durée) et DURATION, et compare à l'ancien minutage (même calcul avec voix_kyutai.json : copie temporaire, ne modifie pas timing.ts). Signale les plans dont la durée change de plus de 20 % ou qui passent sous 1 s.
Rapport final : tableau des phrases (début, durée, pause avant), nouveau DURATION, tableau des plans (ancienne → nouvelle durée), mots douteux, chemins.`

const MIX = (voixRapport) => `${BASE}

La nouvelle voix est en place (rapport de l'agent voix ci-dessous). Refais le MIXAGE avec audio/barrage_mix.py (script existant, relançable : lis-le en entier, ainsi que out/blocs/barrage/mix_rapport.txt).
${voixRapport || '(rapport indisponible : vérifie voix.json toi-même)'}

1) Vérifie que rien dans le script ne dépend d'un numéro d'image écrit en dur pour l'ancienne voix (il y avait par exemple des fins d'ambiance et des fondus en images fixes) : remplace-les par des valeurs dérivées du minutage courant (SHOTS, VOIX, CUES exportés du TypeScript, comme le script le fait déjà pour les cues) pour que le mix suive tout changement de voix.
2) La voix vient maintenant d'ElevenLabs (plus propre, plus forte, timbre différent) : garde la cible de loudness de la voix et du mix (−14 LUFS intégré, plafond −1 dBTP), vérifie que l'égalisation de présence ne la rend pas agressive (mesure le spectre avant/après ; reste modéré), que le ducking de la musique suit bien la nouvelle voix, et que la musique couvre toute la nouvelle durée avec une fin qui boucle.
3) Relance le script : public/blocs/barrage/mix.wav (+ out/blocs/barrage/mix.wav) et out/blocs/barrage/mix_rapport.txt. Vérifie : ebur128, crêtes, aucun cue manquant ou hors durée, écart voix/fond par phrase.
Rapport final : ce qui a changé dans le script, niveaux mesurés, cues déplacés/problématiques, chemins.`

const BROUILLON = (voixRapport, mixRapport) => `${BASE}

La voix et le mix sont refaits (rapports ci-dessous). Rends un BROUILLON de la vidéo et relève ce qui ne suit pas le nouveau minutage. Ne corrige RIEN dans les chapitres (un autre passage s'en chargera) sauf une erreur qui empêche le rendu.
=== VOIX ===
${voixRapport || '(indisponible)'}
=== MIX ===
${mixRapport || '(indisponible)'}

1) npx remotion render src/index.ts BarrageLong out/blocs/barrage/barrage_eleven_brouillon.mp4 --gl=angle --concurrency=4 --codec=h264 --crf=17 --log=error (mesure le temps ; --gl=angle est obligatoire). Vérifie durée, flux vidéo et audio (ffprobe).
2) Planche : ffmpeg -y -v error -i out/blocs/barrage/barrage_eleven_brouillon.mp4 -vf "fps=1,scale=216:-1,tile=8x5" -frames:v 1 out/blocs/barrage/barrage_eleven_brouillon_planche.png ; regarde-la (outil Read).
3) Pour chaque plan S01…S11 (minutage : bundle esbuild de src/blocs/barrage/timing.ts), extrais 2-3 images aux moments des mots importants (motAt) et dis si l'action à l'image tombe toujours sur le bon mot (ex. S01 : la bûche claque-t-elle encore pendant « castors » ? S02 : le recul part-il sur « depuis l'espace » ? S03 : « 800 m » atteint-il la fin pendant « 800 mètres » ? S05 : le sursaut sur « Google Earth » ? S07 : les dents sur « dents orange… fer » ? S08 : la glace sur « sous la glace » ? S09 : 1980 → 1990 sur « 1980 » / « 10 ans plus tard » ? S10 : les bras levés sur « 2014 » ?), si un plan est devenu trop court ou trop long, si un sous-titre déborde sur une coupe ou masque un visage.
Rapport final : chemins (vidéo, planche), durée, temps de rendu, et un tableau par plan : OK / à retoucher + quoi précisément (fichier du chapitre concerné : src/blocs/barrage/chapitres/C1…C5.tsx).`

phase('Voix')
const voix = await agent(VOIX, { label: 'découpage + minutage voix', phase: 'Voix', model: 'sonnet' })
phase('Mixage')
const mix = await agent(MIX(voix), { label: 'mixage', phase: 'Mixage', model: 'sonnet' })
phase('Brouillon')
const brouillon = await agent(BROUILLON(voix, mix), { label: 'rendu brouillon + relevé', phase: 'Brouillon', model: 'sonnet' })
return { voix, mix, brouillon }
