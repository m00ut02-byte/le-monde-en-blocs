// Extraction des repères sonores de la vidéo « le plus grand barrage de castors » pour le mixage.
// Ce script n'est PAS lancé à la main : audio/barrage_mix.py le compile avec esbuild puis l'exécute avec node.
// Il imprime sur la sortie standard un JSON : { fps, duration, voix[], shots, chapitres, cues[], fin }.
// `fin` = la fin de marque « Le Monde en Blocs » : { from, to, duree, impact, cues (CUES_FIN, images LOCALES), prises }.
// (Les chapitres importent React / three / remotion : esbuild les empaquette, leur code de rendu n'est jamais appelé.)
import { CHAPITRES, DURATION, FIN_MARQUE, FPS, SHOTS, VOIX } from '../src/blocs/barrage/timing';
import { CUES_FIN, FIN_DUREE, FIN_IMPACT, calageVoixFin } from '../src/blocs/marque/FinDeVideo';
import { CUES_C1 } from '../src/blocs/barrage/chapitres/C1';
import { CUES_C2 } from '../src/blocs/barrage/chapitres/C2';
import { CUES_C3 } from '../src/blocs/barrage/chapitres/C3';
import { CUES_C4 } from '../src/blocs/barrage/chapitres/C4';
import { CUES_C5 } from '../src/blocs/barrage/chapitres/C5';

const cues = [
  ...CUES_C1.map((c) => ({ ...c, chap: 'C1' })),
  ...CUES_C2.map((c) => ({ ...c, chap: 'C2' })),
  ...CUES_C3.map((c) => ({ ...c, chap: 'C3' })),
  ...CUES_C4.map((c) => ({ ...c, chap: 'C4' })),
  ...CUES_C5.map((c) => ({ ...c, chap: 'C5' })),
];

const sortie = {
  fps: FPS,
  duration: DURATION,
  voix: VOIX.map((l) => ({ id: l.id, from: l.from, to: l.to, fichier: l.fichier, duree_s: l.duree_s, texte: l.texte })),
  shots: Object.values(SHOTS).map((s) => ({ id: s.id, from: s.from, to: s.to })),
  chapitres: Object.values(CHAPITRES).map((c) => ({ id: c.id, from: c.from, to: c.to })),
  cues,
  fin: {
    from: FIN_MARQUE.from,
    to: FIN_MARQUE.to,
    duree: FIN_DUREE,
    impact: FIN_IMPACT,
    cues: CUES_FIN, // images locales : image globale = from + image
    prises: { 1: calageVoixFin(1), 2: calageVoixFin(2), 3: calageVoixFin(3) },
  },
};

// Marqueurs pour retrouver le JSON même si un module imprime autre chose pendant son chargement.
process.stdout.write('\n@@JSON_DEBUT@@' + JSON.stringify(sortie) + '@@JSON_FIN@@\n');
