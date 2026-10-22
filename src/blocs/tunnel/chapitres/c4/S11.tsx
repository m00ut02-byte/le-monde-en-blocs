import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { project } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { rotationPourVoir } from '../../../geo/index';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { EtiquetteLieu, Pastille42, TEXTES } from '../../habillage/index';
import { CielEtoile, GlobeTunnels, LOOK_GLOBE_TUNNELS, TUNNELS_S11, camGlobeTunnels, pointLieuGlobe, pointTunnelGlobe } from '../../objets/index';
import type { TunnelGlobe } from '../../objets/index';
import sons from '../../sons.json';
import { H, SHOTS, W, ligne, motDe } from '../../timing';

// S11 — LA CHUTE (L11 « Et pour n'importe quel tunnel, même Paris-Tokyo : 42 minutes aussi. »).
// Le globe arrive en tournant sur fond d'étoiles. Sur « même Paris-Tokyo » le tunnel en biais se trace, « PARIS » et
// « TOKYO » se posent, un point y glisse ; « 42 MIN » surgit sur « 42 ». Puis trois autres tunnels dans tous les sens,
// en cascade, chacun son point et sa pastille « 42 ». Mondo (moment 4) dit la phrase, montre le tunnel, regarde ceux
// qui le transpercent de partout, se tâte le ventre avec sa lune, soulagé, clin d'œil ; il reste jusqu'à la fin.

const S = SHOTS.S11;
const L11 = ligne('L11');
const im = (s: number) => Math.round(s * 30);

// ——— les instants (images GLOBALES) ———
export const MONDO_ENTRE = S.from + 6;
/** le tunnel Paris → Tokyo se trace, sur « même » ; il arrive à Tokyo sur le « tic » du son */
export const TRACE = motDe('L11', 'même') + 1;
export const TRACE_FIN = TRACE + im(sons.zip_globe.repere_s.sortie);
export const ETIQ_PARIS = TRACE - 2;
export const ETIQ_TOKYO = TRACE_FIN - 3;
/** les quatre tunnels : début du tracé, durée du tracé, image de la pastille « 42 » */
const P42 = motDe('L11', '42') - 3;
export const CASCADE = [0, 1, 2, 3].map((k) =>
  k === 0 ? { trace: TRACE, duree: TRACE_FIN - TRACE, pastille: P42 } : { trace: P42 + 11 + (k - 1) * 9, duree: 9, pastille: P42 + 21 + (k - 1) * 9 },
);
/** Mondo se tâte le ventre (après la voix), puis le clin d'œil */
const TATE = L11.to + 1;
export const CLIN = Math.min(TATE + 17, S.to - 12);

// ——— le globe : il arrive en tournant, puis dérive lentement (Paris revient un peu vers nous) ———
export const rotationS11 = (f: number) => rotationPourVoir(80 + kf(f, [[S.from, 48], [S.from + 36, 0, E.out]]) + 5 * kf(f, [[S.from + 36, 0], [S.to + 30, 1, E.linear]]));
const MONTE = -4;
export const camS11 = (f: number): Cam => camGlobeTunnels({ recul: kf(f, [[S.from, 1.42], [S.from + 30, 1.3, E.out], [S.to + 30, 1.26, E.linear]]), monte: MONTE });
const AXE: V3 = (() => {
  const c = camS11(S.to);
  return [c.target[0] - c.pos[0], c.target[1] - c.pos[1], c.target[2] - c.pos[2]];
})();

/** le point va et vient dans son tunnel comme un pendule (départ lent, fonce au milieu, arrive à l'arrêt), 42 minutes l'aller */
const ALLER = 26;
const pendule = (f: number, t0: number) => (f < t0 ? 0 : (1 - Math.cos((Math.PI * (f - t0)) / ALLER)) / 2);
export const tunnelsS11 = (f: number): TunnelGlobe[] =>
  TUNNELS_S11.map((t, k) => {
    const c = CASCADE[k];
    const trace = kf(f, [[c.trace, 0], [c.trace + c.duree, 1, E.linear]]);
    return { ...t, trace, point: trace > 0.9 ? pendule(f, c.trace + c.duree - 2 + k) : undefined, epaisseur: k === 0 ? 2.6 : 2 };
  });

/** où pointent les étiquettes et les pastilles (pixels) : même rotation que le globe */
const U_PASTILLE = [0.42, 0.5, 0.5, 0.5];
export function reperesS11(f: number) {
  const cam = camS11(f), o = { rotation: rotationS11(f) };
  const p = (v: V3) => project(cam, v, W, H);
  return {
    paris: p(pointLieuGlobe('paris', o)),
    tokyo: p(pointLieuGlobe('tokyo', o)),
    pastilles: TUNNELS_S11.map((t, k) => p(pointTunnelGlobe(t, U_PASTILLE[k], o))),
    centre: p([0, 0, 0]),
  };
}

// ——— Mondo : en haut à droite, sur le fond d'étoiles, hors du disque du globe ———
const ECRAN = { x: 800, y: 402, largeur: 270, tailleMax: 2 };
const propsMondo = (f: number, gestes = true): MondoGuideProps => {
  const base: MondoGuideProps = { f, cam: camS11, depuis: S.from, ecran: ECRAN, voix: L11, lumiere: LUMIERE_MONDO.studio, ombre: false, verve: 0.85, retard: 0.5 };
  if (!gestes) return base;
  // son ventre : un peu devant lui (vers la caméra) et sous le visage
  const pose = poseMondoGuide(propsMondo(f, false));
  const d = pose.diametre;
  const ventre: V3 = [pose.centre[0] + pose.Z[0] * 0.5 * d - pose.Y[0] * 0.3 * d, pose.centre[1] + pose.Z[1] * 0.5 * d - pose.Y[1] * 0.3 * d, pose.centre[2] + pose.Z[2] * 0.5 * d - pose.Y[2] * 0.3 * d];
  const milieu = pointTunnelGlobe(TUNNELS_S11[0], 0.55, { rotation: rotationS11(f) });
  return {
    ...base,
    gestes: [
      G.surgir({ a: MONDO_ENTRE, de: [1.7, 0.3, 0], coucou: false }),
      // « même Paris-Tokyo » : il montre le tunnel qui se trace
      G.pointer({ a: TRACE + 2, fin: P42 - 4, cible: milieu, grossit: 1.5 }),
      G.sursauter({ a: P42 + 4, force: 0.6, duree: 9, expression: null }),
      // les tunnels le transpercent de partout : il les regarde, pas rassuré
      G.exprimer({ debut: CASCADE[1].trace, fin: TATE + 9, expression: 'inquiet' }),
      G.regarder({ debut: CASCADE[1].trace, fin: TATE - 2, vers: [-1, -1] }),
      // il se tâte le ventre avec sa lune…
      G.tapoter({ debut: TATE, cible: ventre, coups: 3, periode: 4, hauteur: 0.22 }),
      G.regarder({ debut: TATE, fin: TATE + 11, vers: [0, -1] }),
      // … entier ! soulagé, clin d'œil ; il sourit jusqu'à la dernière image (et au-delà)
      G.exprimer({ debut: TATE + 10, fin: S.to + 60, expression: 'joie', paupiere: 0 }),
      G.clin({ a: CLIN, duree: 10 }),
    ],
  };
};

export const PlanS11: React.FC<{ f: number }> = ({ f }) => {
  const cam = camS11(f);
  const rotation = rotationS11(f);
  const r = reperesS11(f);
  return (
    <AbsoluteFill style={{ background: '#02040c' }}>
      <Stage width={W} height={H} cam={cam} look={LOOK_GLOBE_TUNNELS} shadowSize={120} frame={f}>
        <CielEtoile cam={cam} axe={AXE} ouverture={28} n={4200} />
        <GlobeTunnels f={f} rotation={rotation} tunnels={tunnelsS11(f)} />
        <MondoGuide {...propsMondo(f)} />
      </Stage>
      <EtiquetteLieu f={f} x={r.paris.x} y={r.paris.y} debut={ETIQ_PARIS} texte={TEXTES.S11.paris} />
      <EtiquetteLieu f={f} x={r.tokyo.x} y={r.tokyo.y} debut={ETIQ_TOKYO} texte={TEXTES.S11.tokyo} />
      {CASCADE.map((c, k) => (
        <Pastille42 key={k} f={f} x={r.pastilles[k].x} y={r.pastilles[k].y} debut={c.pastille} texte={k === 0 ? TEXTES.S11.duree : TEXTES.S11.court} px={k === 0 ? 6 : 7} />
      ))}
    </AbsoluteFill>
  );
};
