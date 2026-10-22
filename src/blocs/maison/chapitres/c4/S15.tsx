import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { GESTES as G, LUMIERE_MONDO, MondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { ETATS_MAISON, LOOKS_MAISON, MaisonTerrain, REPERES_MAISON as RM, orbiteMaison } from '../../decors/index';
import { H, SHOTS, W, ligne, motDe } from '../../timing';
import { lerp, lin, pose, rampe, vivante } from './commun';

// S15 — L15 « Ajoute une porte, des volets et un paillasson. Félicitations, tu as construit une maison. »
// Printemps, soleil. On part serré sur la façade : la porte se pose sur « porte » ; la caméra recule pour montrer les
// quatre volets qui claquent sur « volets » ; le paillasson se pose sur « paillasson » et Mondo (moment 3) arrive en
// trois bonds depuis le jardin, atterrit dessus, s'essuie les pieds (petits rebonds, regard en bas), puis se tourne
// vers nous, content. Sur « Félicitations », grand recul (`recul`) sur la maison complète au soleil, sur son terrain
// coupé ; Mondo saute de joie sur « maison » et reste jusqu'à SHOTS.S15.to (la fin de marque suit).

const S = SHOTS.S15;
export const S15_PORTE = motDe('L15', 'porte');
export const S15_VOLETS = motDe('L15', 'volets');
export const S15_PAILLASSON = motDe('L15', 'paillasson');
export const S15_FELICITATIONS = motDe('L15', 'Félicitations');
export const S15_MAISON = motDe('L15', 'maison');
/** les volets : rampe de 24 images ; la brique claque le volet i à volets ≈ 0,17 i + 0,22 → +5, +9, +13, +17 images */
const VOLETS_DE = S15_VOLETS - 4;
const VOLETS_DUREE = 24;
export const S15_VOLETS_CLAC = [0, 1, 2, 3].map((i) => VOLETS_DE + Math.round((0.17 * i + 0.216) * VOLETS_DUREE));

// ——— Caméra : orbites interpolées (cible, azimut, élévation, distance, champ) ———
type Orbite = { c: V3; az: number; el: number; d: number; fov: number };
const K0: Orbite = { c: [0.15, 1.05, 3.0], az: 16, el: 7, d: 9.5, fov: 38 }; // porte et volets du milieu
const K1: Orbite = { c: [0.1, 0.9, 3.0], az: 22, el: 9, d: 18, fov: 38 }; // toute la façade, paillasson, Mondo
const K2: Orbite = { ...K1, d: 16.8 };
/**
 * fin du recul (1842) : plan moyen-large en plongée douce, maison complète sur toute la largeur, Mondo sur le paillasson
 * au-dessus des sous-titres ; puis, la voix finie, la grue monte encore un peu (la roche du bas sort presque du cadre)
 * pendant que Mondo saute vers nous sur la pelouse.
 */
const K3: Orbite = { c: [0.5, 0.3, 2.2], az: 26, el: 30, d: 17, fov: 58 };
const K4: Orbite = { c: [0.5, 1.3, 2.2], az: 24, el: 30, d: 17.5, fov: 58 };
const mixO = (a: Orbite, b: Orbite, t: number): Orbite => ({
  c: [lerp(a.c[0], b.c[0], t), lerp(a.c[1], b.c[1], t), lerp(a.c[2], b.c[2], t)],
  az: lerp(a.az, b.az, t),
  el: lerp(a.el, b.el, t),
  d: lerp(a.d, b.d, t),
  fov: lerp(a.fov, b.fov, t),
});
const versCam = (o: Orbite): Cam => orbiteMaison(o.c, o.az, o.el, o.d, o.fov);
/** début du grand recul : 3 images après « Félicitations » (l'essuyage de pieds se voit encore de près) */
export const S15_RECUL = S15_FELICITATIONS + 3;
const RECUL_FIN = S15_RECUL + 52;
const orbiteS15 = (f: number): Orbite => {
  if (f < S15_PORTE + 8) return K0;
  if (f < S15_RECUL) {
    const t = rampe(f, S15_PORTE + 8, S15_VOLETS + 8);
    return f < S15_VOLETS + 8 ? mixO(K0, K1, t) : mixO(K1, K2, lin(f, S15_VOLETS + 8, S15_RECUL));
  }
  if (f < RECUL_FIN) {
    const t = lin(f, S15_RECUL, RECUL_FIN);
    // départ doux, arrivée amortie (cubique entrée-sortie)
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    return mixO(K2, K3, e);
  }
  return mixO(K3, K4, rampe(f, ligne('L15').to - 4, S.to + 6));
};
export const camS15 = (f: number): Cam => vivante(versCam(orbiteS15(f)), f, f < S15_RECUL ? 0.03 : 0.06);

// ——— Mondo : trois bonds depuis le jardin, atterrit sur le paillasson ———
/** dehors, Mondo est un peu plus grand que dans la maison (1,1 m) : il doit se lire sur le plan final */
const TAILLE = 0.75;
const R = 0.75 * TAILLE; // rayon du corps
const PAIL = RM.mondo.s15;
const SUR_PAIL: V3 = [PAIL[0], PAIL[1] + 0.02 + R, PAIL[2] + 0.04];
const DEPART: V3 = [-4.4, R, 4.5];
const N_BONDS = 3;
const DUREE_BOND = 6;
/** Mondo arrive : premier élan 6 images avant le paillasson, atterrit 13 images après lui */
export const S15_MONDO = S15_PAILLASSON - 5;
export const S15_ATTERRIT = S15_MONDO + N_BONDS * DUREE_BOND;
export const S15_ESSUIE = [S15_ATTERRIT + 4, S15_ATTERRIT + 12, S15_ATTERRIT + 20];
const ESSUIE = S15_ESSUIE;
const DUREE_ESSUIE = 6;
export const S15_TOURNE = S15_ATTERRIT + 28;
/** après la voix (et le saut de joie sur « maison ») : deux bonds vers nous sur la pelouse, puis il reste */
export const S15_VIENT = Math.max(ligne('L15').to + 3, S15_MAISON + 16);
const DUREE_VIENT = 8;
export const S15_ARRIVE = S15_VIENT + 2 * DUREE_VIENT;
const FINAL: V3 = [1.1, R + 0.05, 7.3];

const centreMondo = (f: number): V3 => {
  if (f < S15_ATTERRIT) {
    const k = Math.max(0, (f - S15_MONDO) / DUREE_BOND);
    const i = Math.min(N_BONDS - 1, Math.floor(k));
    const t = Math.min(1, k - i);
    const a = (j: number) => j / N_BONDS;
    const p0 = a(i), p1 = a(i + 1);
    const u = lerp(p0, p1, t);
    const h = 0.42 * Math.sin(Math.PI * t);
    return [lerp(DEPART[0], SUR_PAIL[0], u), lerp(DEPART[1], SUR_PAIL[1], u) + h, lerp(DEPART[2], SUR_PAIL[2], u)];
  }
  let h = 0;
  for (const a of ESSUIE) {
    const t = (f - a) / DUREE_ESSUIE;
    if (t > 0 && t < 1) h = 0.07 * Math.sin(Math.PI * t);
  }
  // saut de joie sur « maison »
  const tj = (f - (S15_MAISON + 2)) / 12;
  if (tj > 0 && tj < 1) h = Math.max(h, 0.3 * Math.sin(Math.PI * tj));
  if (f >= S15_VIENT) {
    const k = Math.min(2, (f - S15_VIENT) / DUREE_VIENT);
    const i = Math.min(1, Math.floor(k));
    const t = Math.min(1, k - i);
    const u = (i + t) / 2;
    const hb = f < S15_ARRIVE ? 0.38 * Math.sin(Math.PI * t) : 0;
    return [lerp(SUR_PAIL[0], FINAL[0], u), lerp(SUR_PAIL[1], FINAL[1], u) + hb, lerp(SUR_PAIL[2], FINAL[2], u)];
  }
  return [SUR_PAIL[0], SUR_PAIL[1] + h, SUR_PAIL[2]];
};

const SOL_DEVANT: V3 = [SUR_PAIL[0] + 0.1, 0.02, SUR_PAIL[2] + 0.5];
const VERS_NOUS: V3 = versCam(K4).pos;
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
    ...Array.from({ length: N_BONDS }, (_, i) => G.sursauter({ a: S15_MONDO + i * DUREE_BOND, force: 0.45, duree: 6, expression: null })),
    G.exprimer({ debut: S15_MONDO, fin: S15_ATTERRIT, expression: 'joie' }),
    G.rebondir({ a: S15_ATTERRIT, force: 0.8, surprise: 4, joie: 10 }),
    // il s'essuie les pieds : regard en bas, petits rebonds
    G.regarder({ debut: S15_ATTERRIT + 2, fin: S15_TOURNE, vers: SOL_DEVANT, tete: 1 }),
    ...ESSUIE.map((a) => G.sursauter({ a, force: 0.25, duree: DUREE_ESSUIE, expression: null })),
    // puis il se tourne vers nous, content
    G.regarder({ debut: S15_TOURNE, fin: S.to + 40, vers: VERS_NOUS, tete: 1 }),
    G.exprimer({ debut: S15_TOURNE, fin: S.to + 40, expression: 'joie' }),
    G.rebondir({ a: S15_MAISON + 2, force: 0.6, surprise: 0, joie: 30 }),
    G.sursauter({ a: S15_VIENT, force: 0.45, duree: 7, expression: null }),
    G.sursauter({ a: S15_VIENT + DUREE_VIENT, force: 0.45, duree: 7, expression: null }),
    G.rebondir({ a: S15_ARRIVE, force: 0.7, surprise: 0, joie: 40 }),
    G.clin({ a: S.to - 16 }),
  ],
});

export const etatMaisonS15 = (f: number) => ({
  ...ETATS_MAISON.S15,
  porte: pose(f, S15_PORTE + 1, 22),
  volets: lin(f, VOLETS_DE, VOLETS_DE + VOLETS_DUREE),
  paillasson: pose(f, S15_PAILLASSON + 1, 20),
});

/**
 * Brume sous le bloc-diagramme : au-delà des faces coupées (x > 4, z > 9) la brique ne pose rien et le fond du ciel
 * faisait un coin de vide blanc en plongée. Un plan gris-bleu de brume, loin dessous, le remplace.
 */
const Brume: React.FC = () => (
  <mesh position={[0, -9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[900, 900]} />
    <meshBasicMaterial color="#5f7689" />
  </mesh>
);

export const PlanS15: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS15(f);
  const ombre = lerp(RM.ombres.porte + 3, 13, rampe(f, S15_RECUL, RECUL_FIN));
  return (
    <AbsoluteFill style={{ background: '#a8cdf5' }}>
      <Stage width={W} height={H} cam={cam} look={LOOKS_MAISON.printemps} shadowSize={ombre} frame={f}>
        <Brume />
        <MaisonTerrain f={f} look="printemps" {...etatMaisonS15(f)} />
        <MondoGuide {...propsMondoS15(f)} />
      </Stage>
    </AbsoluteFill>
  );
};
