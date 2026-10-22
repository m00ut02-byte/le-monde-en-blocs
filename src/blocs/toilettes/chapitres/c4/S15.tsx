import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import type { V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { ETATS_MAISON, InterieurMaison, LOOKS_MAISON, MaisonTerrain } from '../../../maison/decors/index';
import { PlomberieMaison, REPERES_PLOMBERIE as RP, SousJardin } from '../../decors/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { Brume, JARDIN_ACQUIS, Orbite, doux3, lerp, lin, mixO, rampe, versCam, vivante } from './commun';

// S15 — L15 « Ajoute un rouleau de papier et un verrou. Félicitations, tu as construit des toilettes. »
// Maison ouverte. Plan serré de 3/4 arrière dans la salle de bain (WC, cloison) : le rouleau tombe et se pose PILE sur
// « rouleau » ; la caméra glisse vers la cloison, le verrou se pose et se ferme (voyant rouge, clic) sur « verrou ».
// Sur « Félicitations », grand recul jusqu'au plan large du circuit complet : WC → colonne (et sa ventilation au-dessus
// du toit) → tuyau sous la dalle et sous le jardin → fosse → drains dans le gravier → nappe, en plongée douce. Une
// dernière chasse traverse tout le circuit pendant le recul. Mondo (moment 3) sort de la salle de bain par la porte de
// la cloison, traverse le salon en trois bonds jusqu'au bord de la coupe, se tourne vers nous, content, saute de joie
// sur « toilettes » et reste jusqu'à SHOTS.S15.to (la fin de marque suit).

const S = SHOTS.S15;
export const S15_ROULEAU = motDe('L15', 'rouleau');
export const S15_VERROU = motDe('L15', 'verrou');
export const S15_FELICITATIONS = motDe('L15', 'Félicitations');
export const S15_TOILETTES = motDe('L15', 'toilettes');
const FIN_VOIX = ligne('L15').to;

/** rouleau : impact (45 % de la rampe) une image après le début du mot */
export const S15_ROULEAU_IMPACT = S15_ROULEAU + 1;
/** verrou : rampe de 22 images ; la plaque se pose à 0,45 (≈ +10), la targette se ferme à 0,6-0,75 (clic ≈ +15) */
const VERROU_DE = S15_VERROU - 14;
export const S15_VERROU_POSE = VERROU_DE + 10;
export const S15_VERROU_CLIC = VERROU_DE + 15;

// ——— Caméra ———
/** 3/4 arrière depuis la coupe : WC à droite, rouleau, cloison et verrou à gauche, le sol au-dessus des sous-titres */
const KA: Orbite = { c: [3.3, 0.5, -0.95], az: 106, el: 6, d: 3.9, fov: 40 };
/** resserré sur le verrou (plaque de face, voyant) */
const KB: Orbite = { c: [3.45, 0.98, -0.16], az: 122, el: 4, d: 2.3, fov: 40 };
/** plan large final : tout le circuit sur plus de 80 % de la largeur, la fosse au-dessus des sous-titres */
const KC: Orbite = { c: [2.6, 0.3, 3.6], az: 58, el: 33, d: 21, fov: 40 };
/** après la voix, la grue avance à peine */
const KD: Orbite = { c: [2.6, 0.35, 3.6], az: 57, el: 34, d: 20.3, fov: 40 };
export const S15_RECUL = S15_FELICITATIONS + 2;
const RECUL_FIN = S15_RECUL + 54;
const orbiteS15 = (f: number): Orbite => {
  if (f < S15_RECUL) return mixO(KA, KB, rampe(f, VERROU_DE - 4, S15_VERROU + 2));
  if (f < RECUL_FIN) return mixO(KB, KC, doux3(lin(f, S15_RECUL, RECUL_FIN)));
  return mixO(KC, KD, rampe(f, FIN_VOIX - 4, S.to + 6));
};
export const camS15 = (f: number) => vivante(versCam(orbiteS15(f)), f, f < S15_RECUL ? 0.008 : 0.05);
const recul = (f: number) => doux3(lin(f, S15_RECUL, RECUL_FIN));

/** look intérieur resserré au départ (jamais délavé), qui rejoint le printemps pendant le recul */
const lookS15 = (f: number): Look => {
  const P = LOOKS_MAISON.printemps;
  const k = recul(f);
  return { ...P, exposure: lerp(0.88, P.exposure, k), contrast: lerp(0.17, P.contrast, k), saturation: lerp(0.2, P.saturation, k) };
};

// ——— Mondo : sort de la salle de bain par la porte de la cloison (x 0,2…1,0), trois bonds jusqu'au bord de la coupe ———
/** grand (1,5 m) pour se lire à plus de 150 px sur le plan large final */
const TAILLE = 1.0;
const R = 0.75 * TAILLE;
const Y = 0.22 + R;
const ETAPES: V3[] = [
  [0.6, Y, -0.8], // derrière la cloison (caché)
  [0.6, Y, 0.55], // dans l'embrasure, côté salon
  [2.25, Y, 0.55], // au-dessus du fauteuil et devant le poêle
  [3.1, Y, 0.95], // au bord de la coupe, face à nous
];
const DUREE_BOND = 8;
export const S15_MONDO = S15_RECUL + 8;
export const S15_POSE = S15_MONDO + (ETAPES.length - 1) * DUREE_BOND;
export const S15_JOIE = S15_TOILETTES + 2;
const HAUT_BOND = [0.25, 0.6, 0.35];

const centreMondo = (f: number): V3 => {
  const k = Math.max(0, (f - S15_MONDO) / DUREE_BOND);
  const i = Math.min(ETAPES.length - 2, Math.floor(k));
  const t = Math.min(1, k - i);
  const a = ETAPES[i], b = ETAPES[i + 1];
  let h = f < S15_POSE ? HAUT_BOND[i] * Math.sin(Math.PI * t) : 0;
  const tj = (f - S15_JOIE) / 12;
  if (tj > 0 && tj < 1) h = Math.max(h, 0.35 * Math.sin(Math.PI * tj));
  const tf = (f - (FIN_VOIX + 6)) / 11;
  if (tf > 0 && tf < 1) h = Math.max(h, 0.3 * Math.sin(Math.PI * tf));
  return [lerp(a[0], b[0], t), a[1] + h, lerp(a[2], b[2], t)];
};
const VERS_NOUS: V3 = versCam(KD).pos;

export const propsMondoS15 = (f: number): MondoGuideProps => ({
  f,
  cam: camS15,
  depuis: S.from,
  monde: { at: centreMondo(f), taille: TAILLE },
  visible: f >= S15_MONDO,
  lumiere: LUMIERE_MONDO.desert,
  retard: 0,
  faceCamera: 0.5,
  gestes: [
    ...Array.from({ length: ETAPES.length - 1 }, (_, i) => G.sursauter({ a: S15_MONDO + i * DUREE_BOND, force: 0.45, duree: 7, expression: null })),
    G.exprimer({ debut: S15_MONDO, fin: S.to + 40, expression: 'joie' }),
    G.rebondir({ a: S15_POSE, force: 0.7, surprise: 0, joie: 12 }),
    G.regarder({ debut: S15_POSE, fin: S.to + 40, vers: VERS_NOUS, tete: 1 }),
    G.rebondir({ a: S15_JOIE, force: 0.6, surprise: 0, joie: 30 }),
    G.sursauter({ a: FIN_VOIX + 6, force: 0.4, duree: 10, expression: null }),
    G.rebondir({ a: FIN_VOIX + 17, force: 0.6, surprise: 0, joie: 30 }),
    G.clin({ a: S.to - 16 }),
  ],
});

// ——— Briques ———
export const plomberieS15 = (f: number) => ({
  cuvette: 1,
  siphon: 1,
  ventilation: 1,
  rouleau: lin(f, S15_ROULEAU_IMPACT - 10, S15_ROULEAU_IMPACT + 12),
  verrou: lin(f, VERROU_DE, VERROU_DE + 22),
  /** la dernière chasse traverse tout le circuit pendant le recul */
  devale: lin(f, S15_RECUL + 6, S15_RECUL + 50),
});
/** l'eau sort de la colonne sous la dalle vers la moitié de `devale`, puis file dans le tuyau du jardin (pente douce) */
export const S15_ECOULE = S15_RECUL + 30;
export const jardinS15 = (f: number) => ({
  ...JARDIN_ACQUIS,
  drains: 1,
  suintement: 1,
  filtration: 1,
  ecoulement: lin(f, S15_ECOULE, S15_ECOULE + 60),
});

export const PlanS15: React.FC<{ f: number }> = ({ f }) => {
  const k = recul(f);
  const c0 = RP.centreOmbres, c1: V3 = [0.5, 0, 3.0];
  return (
    <AbsoluteFill style={{ background: '#a8cdf5' }}>
      <Stage
        width={W}
        height={H}
        cam={camS15(f)}
        look={lookS15(f)}
        shadowSize={lerp(RP.ombres.salleDeBain - 1.5, 15, k)}
        shadowCenter={[lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), lerp(c0[2], c1[2], k)]}
        frame={f}
      >
        <Brume />
        <MaisonTerrain f={f} look="printemps" {...ETATS_MAISON.S15} coupe={1} />
        <InterieurMaison f={f} look="printemps" />
        <PlomberieMaison f={f} {...plomberieS15(f)} />
        <SousJardin f={f} {...jardinS15(f)} />
        <MondoGuide {...propsMondoS15(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
