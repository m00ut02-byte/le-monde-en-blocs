import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { project, shake } from '../../../kit/camera';
import { E, kf } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, poseMondoGuide } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Humain } from '../../../persos/Humain';
import { PERRON_VITESSE } from '../../../persos/humain/chicago';
import { HotelTremont, LOOK_MATIN_DORE, REPERES_HOTEL as RH, RueBoueuse } from '../../decors/index';
import { CompteurJours } from '../../habillage/index';
import { FIN_MARQUE, H, SHOTS, W, motDe } from '../../timing';

// S10 — L10 « Et à l'hôtel, les clients n'ont rien senti… sauf que l'escalier de l'entrée devenait plus raide chaque jour. »
// Retour au Tremont, matin doré. Le client à haut-de-forme sort sur le perron (escalier presque plat, rien à signaler).
// Puis trois coupes rapides, un jour par coupe (« sauf », « l'entrée », « raide ») : levée 0,6 → 1,2 → 1,8, l'escalier de
// l'entrée de plus en plus raide, vu de trois quarts ; il le regarde, de plus en plus surpris. Le dernier jour il se
// gratte la tête sous son chapeau, perplexe ; Mondo surgit à gauche et rit en se tenant le ventre en le regardant,
// jusqu'à la coupe vers la fin de marque.

const S = SHOTS.S10;
/** coupes de jours : la dernière tombe sur « raide » */
export const S10_JOURS = [motDe('L10', 'sauf'), motDe('L10', "l'entrée"), motDe('L10', 'raide')];
const LEVEES = [0, 0.6, 1.2, 1.8];
const NUM_JOUR = [0, 1, 3, 5];
const segment = (f: number) => (f >= S10_JOURS[2] ? 3 : f >= S10_JOURS[1] ? 2 : f >= S10_JOURS[0] ? 1 : 0);
const debutSeg = (k: number) => (k === 0 ? S.from : S10_JOURS[k - 1]);

/**
 * Cadre de chaque jour : l'escalier et le client de trois quarts (côté est, soleil dans le dos). Le visage du client
 * vers y ≈ 560, le milieu de l'escalier vers y ≈ 1150 (au-dessus de la bande des sous-titres) : la caméra recule un peu
 * à chaque jour, l'escalier grandit dans l'image ; à droite du cadre, pour laisser la gauche à Mondo à la fin.
 */
const FOV = 40;
const AZ = (52 * Math.PI) / 180; // la caméra regarde depuis +Z vers +X
const DIR: V3 = [Math.sin(AZ), 0, Math.cos(AZ)];
const DROITE: V3 = [Math.cos(AZ), 0, -Math.sin(AZ)]; // l'écran-droite vu depuis la caméra
const cache = new Map<string, Cam>();
/** cadre résolu par la projection : visage du client à y ≈ 560, milieu de l'escalier à y ≈ 1150, client vers x ≈ 610 + décalage */
const camJour = (L: number, push: number, gauche = 0, yV = 560, yM = 1150): Cam => {
  const cle = `${L}|${push.toFixed(3)}|${gauche.toFixed(3)}|${yV}|${yM}`;
  const vu = cache.get(cle);
  if (vu) return vu;
  const visage: V3 = [0, 0.5 + L + 1.66, -0.15];
  const milieu: V3 = [0, 0.25 + (0.25 + L) / 2, 0.9];
  const xVise = 610 + 120 * gauche;
  let d = 9, ty = (visage[1] + milieu[1]) / 2, lat = 0;
  const fabrique = (): Cam => {
    const t: V3 = [0.1 + DROITE[0] * lat, ty, 0.5 + DROITE[2] * lat];
    return { pos: [t[0] + DIR[0] * d, ty + 0.3, t[2] + DIR[2] * d], target: t, fov: FOV };
  };
  for (let k = 0; k < 6; k++) {
    const c = fabrique();
    const pv = project(c, visage, W, H), pm = project(c, milieu, W, H);
    const pxm = (pm.y - pv.y) / (visage[1] - milieu[1]);
    d *= (pm.y - pv.y) / (yM - yV);
    ty -= ((pv.y + pm.y) / 2 - (yV + yM) / 2) / pxm;
    lat += (pv.x - xVise) / pxm;
  }
  const c = fabrique();
  const fin: Cam = { ...c, pos: [c.target[0] + (c.pos[0] - c.target[0]) * (1 - 0.05 * push), c.pos[1], c.target[2] + (c.pos[2] - c.target[2]) * (1 - 0.05 * push)] };
  cache.set(cle, fin);
  return fin;
};
export const camS10 = (f: number): Cam => {
  const k = segment(f);
  const a = debutSeg(k), b = k < 3 ? S10_JOURS[k] : S.to;
  const u = kf(f, [[a, 0], [b, 1, k === 0 ? E.inOut : E.out]]);
  // le dernier jour : petit recul vers la gauche quand Mondo arrive
  const g = k === 3 ? kf(f, [[T_MONDO - 4, 0], [T_MONDO + 14, 0.55, E.inOut]]) : 0;
  // le dernier jour : client un peu plus gros (le chapeau qui se soulève se lit)
  const c = k === 3 ? camJour(LEVEES[k], u, g, 515, 1180) : camJour(LEVEES[k], k === 0 ? 0.6 * u : u, g);
  return k > 0 ? shake(c, f, debutSeg(k), 0.03, 9, 10) : c;
};

// ——— le client ———
const T_SORT = S.from + 4;
const ARRET = 42; // il sort sans se presser (images locales)
const Client: React.FC<{ f: number }> = ({ f }) => {
  const k = segment(f);
  const L = LEVEES[k];
  const p = RH.perron(L);
  if (k === 0) {
    const l = Math.max(0, f - T_SORT);
    // il franchit la porte et s'arrête sur le perron ; il ne regarde pas encore l'escalier (presque plat)
    const at: V3 = [p[0], p[1], p[2] - PERRON_VITESSE * ARRET];
    return <Humain f={l} action="sortPerron" tenue="client" at={at} yaw={0} cles={{ arret: ARRET, regarde: 400 }} tourne={18} graine="s10c" />;
  }
  const l = f - debutSeg(k);
  if (k < 3) return <Humain f={l + 30} action="sortPerron" tenue="client" at={p} yaw={0} cles={{ arret: 0, regarde: 31 + (k === 1 ? 2 : 0) }} tourne={k === 2 ? 22 : 12} graine="s10c" />;
  return <Humain f={l} action="gratteTete" tenue="client" at={p} yaw={8} cles={{ leve: 4, gratte: 11, fin: 400 }} tourne={26} graine="s10c" />;
};

// ——— Mondo (moment 3) : il surgit à gauche et rit en se tenant le ventre ———
export const T_MONDO = motDe('L10', 'chaque') - 2;
export const T_RIRE = T_MONDO + 12;
const TETE_CLIENT: V3 = [0, 0.5 + 1.8 + 1.6, -0.15];
const ECRAN_MONDO = { x: 262, y: 905, largeur: 238 };
const baseMondo = (f: number): MondoGuideProps => ({
  f,
  cam: camS10,
  depuis: S10_JOURS[2],
  ecran: { ...ECRAN_MONDO, distance: 5.2 },
  lumiere: LUMIERE_MONDO.desert,
  ombre: false,
  retard: 0.6,
  visible: f >= T_MONDO - 14,
});
export const propsMondoS10 = (f: number): MondoGuideProps => {
  const base = baseMondo(f);
  if (f < T_MONDO - 14) return base;
  const pose = poseMondoGuide(baseMondo(T_RIRE));
  const dm = pose.diametre;
  // la lune vient se plaquer devant son ventre (en bas, côté caméra)
  const ventre: V3 = [0, 1, 2].map((i) => pose.centre[i] - pose.Y[i] * 0.55 * dm + pose.Z[i] * 0.8 * dm + pose.X[i] * 0.1 * dm) as V3;
  const fin = FIN_MARQUE.from + 30;
  const secousses = Array.from({ length: 12 }, (_, k) => T_RIRE + 2 + k * 5);
  const rit = f >= T_RIRE;
  return {
    ...base,
    parole: rit ? ((Math.floor((f - T_RIRE) / 2) % 3 === 2 ? 1 : f % 4 < 2 ? 2 : 3) as 1 | 2 | 3) : undefined,
    gestes: [
      G.surgir({ a: T_MONDO, de: [-1.6, -0.2, 0], coucou: false }),
      G.regarder({ debut: T_MONDO, fin, vers: TETE_CLIENT, tete: 0.8 }),
      G.exprimer({ debut: T_MONDO + 2, fin: T_RIRE - 1, expression: 'curieux' }),
      G.sursauter({ a: T_RIRE - 3, force: 0.5, duree: 8, expression: null }),
      G.pointer({ a: T_RIRE, fin, cible: ventre, portee: 1.05, grossit: 1.15, elan: 3, expression: 'joie' }),
      ...secousses.map((a) => G.sursauter({ a, force: 0.26, duree: 5, expression: null })),
      G.exprimer({ debut: T_RIRE, fin, expression: 'joie', joues: true, paupiere: 2 }),
    ],
  };
};

export const PlanS10: React.FC<{ f: number }> = ({ f }) => {
  const c = camS10(f);
  const k = segment(f);
  const L = LEVEES[k];
  return (
    <AbsoluteFill style={{ background: '#2a1a10' }}>
      <Stage width={W} height={H} cam={c} look={LOOK_MATIN_DORE} frame={f} shadowSize={14} shadowCenter={[0, 1.5, 0.5]}>
        <RueBoueuse f={f} emplacement={[-10, 10]} />
        <HotelTremont f={f} levee={L} fenetreAllumee={0.35} porte={1} />
        <Client f={f} />
        <MondoGuide {...propsMondoS10(f)} />
      </Stage>
      <CompteurJours f={f} valeur={(img) => NUM_JOUR[Math.max(1, segment(img))]} debut={S10_JOURS[0] - 1} sortie={S10_JOURS[2] + 22} x={225} y={430} px={10} />
    </AbsoluteFill>
  );
};
