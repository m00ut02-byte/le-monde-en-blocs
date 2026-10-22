import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { camKeys, shake } from '../../../kit/camera';
import { E, kf, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Humain } from '../../../persos/Humain';
import { Cinema, REPERES_CINEMA as RC, coinsEcran } from '../../decors/index';
import { Faisceau } from '../../decors/trainfantome/effets';
import { AfficheSheFreak, hauteurAffiche } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';
import { LOOK_CINEMA_C4, cam } from './commun';

// S13 — LA CHUTE. L13 « Mais vous pouvez encore l'apercevoir… dans un film d'horreur : She Freak, sorti en 1967. »
// Salle de cinéma noire, vue du fond : les spectateurs de dos découpés par l'écran. Le film commence par une amorce
// sombre qui tremble ; la caméra avance lentement. Juste avant « She », l'image s'allume d'un coup : l'affiche INVENTÉE
// « SHE FREAK · 1967 » plein écran (la petite silhouette orange dans son coin), la salle s'éclaire, les spectateurs
// sursautent en cascade. Mondo, en bas à droite, regarde le film, sursaute, frissonne et se cache derrière sa lune ;
// il reste jusqu'à la fin de marque.

const S = SHOTS.S13;
const SHE = motDe('L13', 'She');
/** l'affiche s'allume 6 images avant « She » (plein feu à « She ») */
export const S13_REVEAL = SHE - 6;
export const S13_SURSAUT = SHE + 1;

const CAM_A = cam([0.4, 3.15, 7.4], [0, 2.3, -7.5], 46);
const CAM_B = cam([0.25, 2.7, 4.9], [0, 2.3, -7.5], 46);
/** fin : l'affiche fait ≈ 55-60 % de la largeur, le premier rang de têtes en bas */
const CAM_C = cam([0.1, 1.95, 0.55], [0, 2.15, -7.5], 46);
const camS13 = (f: number): Cam => shake(camKeys(f, [[S.from, CAM_A], [S13_REVEAL, CAM_B, E.inOut], [S.to, CAM_C, E.inOut]]), f, S13_REVEAL + 1, 0.012, 7, 7);

/** spectateurs : [rang, place, variante, humeur, retard du sursaut] */
const PUBLIC: [number, number, string, number, number][] = [
  [0, 1, '2', 1, 2], [0, 3, '0', 0, 5], [0, 6, '3', 1, 0], [0, 8, '1', 0, 3],
  [5, 1, '0', 0, 3], [5, 3, '2', 1, 0], [5, 7, '1', 0, 5], [5, 9, '3', 1, 2],
  [4, 0, '1', 0, 4], [4, 6, '0', 0, 6], [4, 8, '2', 0, 2],
  [3, 2, '2', 1, 5], [3, 9, '0', 1, 0],
  [2, 1, '3', 0, 4], [2, 3, '0', 1, 6], [2, 6, '2', 0, 1], [2, 8, '1', 1, 3],
];
const sieges = PUBLIC.map(([r, p, v, h, d]) => ({ s: RC.fauteuils.find((x) => x.rang === r && x.place === p)!, v, h, d }));

/** lueur de l'écran (la salle) : amorce sombre, puis plein feu */
const lueurEcran = (f: number) => {
  const amorce = 0.3 + 0.05 * noise('amorce', f * 0.8);
  const plein = 0.95 + 0.05 * Math.sin(f / 3);
  return kf(f, [[S13_REVEAL - 1, 0], [S13_REVEAL + 3, 1, E.out]]) * (plein - amorce) + amorce;
};

// ——— Mondo, en haut à droite, au-dessus de l'écran (le film 2D est posé par-dessus la 3D : rien ne doit le chevaucher) ———
const ECRAN_MONDO = { x: 600, y: 246, largeur: 150, distance: 3 };
const CENTRE_ECRAN = RC.repereEcran.centre as V3;
const propsMondo = (f: number, gestes = true): MondoGuideProps => {
  const base: MondoGuideProps = { f, cam: camS13, depuis: S.from, ecran: ECRAN_MONDO, lumiere: LUMIERE_MONDO.studio, ombre: false, retard: 0.6, faceCamera: 0.4 };
  if (!gestes) return base;
  const pose = poseMondoGuide(base);
  const d = pose.diametre;
  // un point devant lui, en bas à gauche : la lune vient se plaquer devant son corps
  const abri: V3 = [0, 1, 2].map((i) => pose.centre[i] - pose.X[i] * 0.55 * d - pose.Y[i] * 0.2 * d + pose.Z[i] * 0.9 * d) as V3;
  const cache = S13_SURSAUT + 9;
  return {
    ...base,
    gestes: [
      G.surgir({ a: S.from + 16, de: [1.7, 0.2, 0], coucou: false }),
      G.regarder({ debut: S.from + 24, fin: S.to + 60, vers: CENTRE_ECRAN, tete: 0.8 }),
      G.exprimer({ debut: S.from + 24, fin: motDe('L13', "d'horreur") - 2, expression: 'curieux' }),
      G.exprimer({ debut: motDe('L13', "d'horreur") - 2, fin: S13_SURSAUT, expression: 'inquiet' }),
      G.sursauter({ a: S13_SURSAUT, force: 1.1, duree: 10, expression: 'surpris' }),
      G.pointer({ a: cache, fin: S.to + 90, cible: abri, grossit: 1.7, elan: 3, expression: 'inquiet' }),
      // il frissonne derrière sa lune
      ...[0, 1, 2, 3, 4, 5].map((k) => G.sursauter({ a: cache + 10 + k * 9, force: 0.22, duree: 6, expression: null })),
    ],
  };
};

/** le film projeté : rectangle exact de l'écran ; amorce sombre qui tremble, puis l'affiche qui s'allume */
const Film: React.FC<{ f: number; c: Cam }> = ({ f, c }) => {
  const e = coinsEcran(c, W, H);
  const on = kf(f, [[S13_REVEAL - 1, 0], [S13_REVEAL + 3, 1, E.out]]);
  const flash = kf(f, [[S13_REVEAL - 1, 0], [S13_REVEAL, 1], [S13_REVEAL + 5, 0, E.out]]);
  const hA = e.hauteur * 0.985;
  const lA = hA / 1.5;
  const lueur = 0.82 + 0.1 * Math.sin(f / 3) + 0.05 * noise('film', f * 0.9);
  const pan = kf(f, [[S.from, 0], [S13_REVEAL, 1, E.linear]]);
  const rayure = (k: number) => 10 + ((Math.floor(f / 2) * 53 + k * 211) % Math.max(20, Math.round(e.largeur) - 20));
  return (
    <div style={{ position: 'absolute', left: e.gauche, top: e.haut, width: e.largeur, height: e.hauteur, overflow: 'hidden', background: '#07040a', boxShadow: `0 0 ${80 + 90 * on}px ${10 + 30 * on}px rgba(${on > 0.5 ? '170,90,255' : '70,70,90'},${0.18 + 0.32 * on})` }}>
      {/* avant l'affiche : le film tourne, sombre et flou (lumières de foire, chapiteau qui passe), grain et rayures */}
      <div style={{ position: 'absolute', inset: 0, opacity: 1 - on, background: 'linear-gradient(#0d0820, #241030 60%, #1a0c12)' }}>
        <div style={{ position: 'absolute', left: e.largeur * (0.05 - 0.25 * pan), top: -e.hauteur * 0.35, filter: `blur(${7 - 3 * pan}px) brightness(${0.42 + 0.06 * noise('fb', f * 0.7)}) saturate(0.85)`, transform: `scale(${1.7 - 0.2 * pan})`, transformOrigin: '0 0' }}>
          <AfficheSheFreak largeur={lA} lueur={0.6} f={f} />
        </div>
        {[0, 1].map((r) =>
          Array.from({ length: 22 }, (_, k) => {
            const x = ((k / 21) * 1.3 - 0.15 - 0.3 * pan + (r ? 0.03 : 0)) * e.largeur;
            const y = (r ? 0.16 : 0.08) * e.hauteur + Math.sin((k / 21) * Math.PI * 2) * 0.03 * e.hauteur;
            const allume = (k + Math.floor(f / 4) + r) % 3 !== 0;
            return <div key={`${r}-${k}`} style={{ position: 'absolute', left: x, top: y, width: 14, height: 14, borderRadius: 7, background: allume ? (k % 2 ? '#ffd27a' : '#ff6a4a') : '#4a2a20', boxShadow: allume ? '0 0 22px 8px rgba(255,170,80,0.45)' : 'none', filter: 'blur(2px)' }} />;
          }),
        )}
        <div style={{ position: 'absolute', inset: 0, opacity: 0.18, background: `repeating-linear-gradient(${(f * 37) % 180}deg, rgba(255,255,255,0.12) 0 1px, rgba(0,0,0,0) 1px 3px)` }} />
      </div>
      {[0, 1].map((k) => (
        <div key={k} style={{ position: 'absolute', left: rayure(k), top: 0, width: 2, height: '100%', background: 'rgba(230,220,200,0.22)', opacity: 1 - on }} />
      ))}
      {/* l'image du film : fond du ciel de l'affiche sur tout l'écran, l'affiche au centre */}
      <div style={{ position: 'absolute', inset: 0, opacity: on, background: 'radial-gradient(ellipse at 50% 40%, #6a1f78 0%, #34104a 45%, #12061c 100%)' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'repeating-conic-gradient(from 0deg at 50% 38%, rgba(255,140,220,0.10) 0deg 7deg, rgba(0,0,0,0) 7deg 18deg)' }} />
        <div style={{ position: 'absolute', left: (e.largeur - lA) / 2, top: (e.hauteur - hAffiche(lA)) / 2 }}>
          <AfficheSheFreak largeur={lA} lueur={lueur} f={f} />
        </div>
      </div>
      {/* vacillement du projecteur et flash d'allumage */}
      <div style={{ position: 'absolute', inset: 0, background: '#000', opacity: 0.06 + 0.06 * noise('vac', f * 1.3) }} />
      <div style={{ position: 'absolute', inset: 0, background: '#fff6e8', opacity: 0.85 * flash }} />
    </div>
  );
};
const hAffiche = (l: number) => hauteurAffiche(l);

export const PlanS13: React.FC<{ f: number }> = ({ f }) => {
  const c = camS13(f);
  const l = lueurEcran(f);
  return (
    <AbsoluteFill style={{ background: '#05030a' }}>
      <Stage width={W} height={H} cam={c} look={LOOK_CINEMA_C4} frame={f}>
        <Cinema f={f} lueur={l} faisceau={false} couleurEcran="#20142c" />
        <Faisceau de={[0, 4.05, 8.5]} vers={[0, 2.9, -7.3]} r0={0.05} r1={0.75} couleur="#d8c8ff" force={0.13 * l} f={f} />
        {/* lumière violette de l'affiche sur la salle */}
        <pointLight position={[0, 2.8, -5.5]} color="#b070ff" intensity={7 * kf(f, [[S13_REVEAL, 0], [S13_REVEAL + 4, 1]])} distance={14} decay={1.3} />
        {/* la lumière de l'écran retombe sur la salle (les spectateurs se découpent), appliques chaudes aux murs */}
        <pointLight position={[0, 2.2, -3.6]} color="#c8a8ff" intensity={14 + 26 * kf(f, [[S13_REVEAL, 0], [S13_REVEAL + 4, 1]])} distance={13} decay={1.2} />
        {[-1, 1].map((k) => (
          <pointLight key={k} position={[k * 3.9, 2.0, 1.6]} color="#ff9a52" intensity={4} distance={5} decay={1.4} />
        ))}
        {sieges.map(({ s, v, h, d }, i) => {
          const t = S13_SURSAUT + d;
          return f < t ? (
            <Humain key={i} f={f} tenue="spectateur" variante={v} action="assisCinema" humeur={h} at={s.pied} yaw={s.lacet} graine={`sp${i}`} />
          ) : (
            <Humain key={i} f={f - t} tenue="spectateur" variante={v} action="sursaute" at={s.pied} yaw={s.lacet} graine={`sp${i}`} />
          );
        })}
        <MondoGuide {...propsMondo(f)} />
      </Stage>
      <Film f={f} c={c} />
    </AbsoluteFill>
  );
};
