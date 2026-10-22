import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import { mixCam } from '../../../kit/camera';
import type { Cam, V3 } from '../../../kit/camera';
import { E, noise } from '../../../../anim/motion';
import { GESTES as G, LUMIERE_MONDO, MondoGuide, versEcran } from '../../../marque';
import type { MondoGuideProps } from '../../../marque';
import { Fusee, LOOKS_SITE, REPERES_SITE as RS, SolPasDeTir } from '../../decors/index';
import type { EtatFusee } from '../../decors/index';
import { Debris, Flamme } from '../../objets/index';
import { H, SHOTS, W, motDe } from '../../timing';

// Les trois plans du chapitre C1 (vidéo 18, pas de tir). f = image GLOBALE ; aucun numéro d'image en dur.
// S01 : plan large de trois quarts, la fusée tombe du ciel et se pose sur la dalle nue (clac sur « poses »), Mondo tombe à côté.
// S02 : plan moyen de la base, mise à feu sur « décollage », cratère sur « pulvérise », débris sur « mitraillent », rebobinage.
// S03 : écorché, la tranchée se creuse sur « creuses », le déflecteur claque sur « déflecteur », essai de flamme jusqu'à « côté ».

const sat = (t: number) => Math.min(1, Math.max(0, t));
const lin = (f: number, a: number, b: number) => sat((f - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

const vit = (c: Cam, f: number, k: number, g: string): Cam => {
  const d: V3 = [k * noise(g + 'x', f / 40), k * 0.8 * noise(g + 'y', f / 47), k * 0.6 * noise(g + 'z', f / 43)];
  return { ...c, pos: add(c.pos, d), target: add(c.target, [d[0] * 0.4, d[1] * 0.4, d[2] * 0.4]) };
};
const secousse = (c: Cam, f: number, a: number, amp: number, duree = 12): Cam => {
  const t = f - a;
  if (t < 0 || t > duree) return c;
  const k = amp * Math.exp(-t / (duree * 0.3)) * Math.sin(t * 2.1);
  return { ...c, pos: add(c.pos, [k * 0.4, k, 0]), target: add(c.target, [k * 0.3, k * 0.7, 0]) };
};
/** grondement continu (moteurs) : petit tremblement de caméra */
const vibre = (c: Cam, f: number, k: number): Cam => {
  if (k <= 0) return c;
  const d: V3 = [k * Math.sin(f * 2.7), k * Math.sin(f * 3.3 + 1), 0];
  return { ...c, pos: add(c.pos, d), target: add(c.target, [d[0] * 0.5, d[1] * 0.5, 0]) };
};
const cam = (pos: V3, target: V3, fov: number, near = 1): Cam => ({ pos, target, fov, near, far: 6000 });

const S1 = SHOTS.S01, S2 = SHOTS.S02, S3 = SHOTS.S03;

// ———————————————————— S01 ————————————————————
export const POSES = motDe('L01', 'poses');
export const DALLE = motDe('L01', 'dalle');
export const TIR = motDe('L01', 'tir');
/** contact de la fusée sur la dalle (clac), juste sur « poses » */
export const IMPACT_S01 = POSES + 3;
/** Mondo tombe sur la dalle sur « dalle » */
export const MONDO_SURGIT = DALLE + 2;
const H0 = 34; // hauteur de départ (m) : la fusée tombe en accélérant, puis petit rebond
const poseS01 = (f: number) => {
  let h: number;
  if (f < IMPACT_S01) {
    const t = sat(f / IMPACT_S01);
    h = H0 * (1 - t * t);
  } else {
    const t = f - IMPACT_S01;
    h = 0.5 * Math.abs(Math.sin(t * 0.55)) * Math.exp(-t / 4);
  }
  return 1 - Math.sqrt(Math.max(0, h) / 40);
};
export const etatS01 = (f: number): EtatFusee => ({ f, pose: poseS01(f) });
const CAM_S01_A = cam([-44, 60, 130], [4, 18, -16], 46);
const CAM_S01_B = cam([-40, 54, 120], [4, 16, -16], 46);
export function camS01(f: number): Cam {
  let c = mixCam(CAM_S01_A, CAM_S01_B, E.inOut(lin(f, IMPACT_S01, S1.to)));
  c = secousse(c, f, IMPACT_S01, 1.6, 14);
  return vit(c, f, 0.8, 's01');
}
const propsMondoS01 = (f: number): MondoGuideProps => ({
  f,
  cam: camS01,
  depuis: S1.from,
  ecran: { x: 300, y: 1010, largeur: 175, sol: 0 },
  lumiere: LUMIERE_MONDO.desert,
  expression: 'joie',
  gestes: [
    G.surgir({ a: MONDO_SURGIT, de: [0, 4, 0], coucou: false }),
    G.regarder({ debut: MONDO_SURGIT + 8, fin: TIR - 4, vers: [1, -1], tete: 0.7 }),
    G.rebondir({ a: TIR + 1, force: 0.7, surprise: 2 }),
  ],
  visible: f >= MONDO_SURGIT - 8,
});
export const PlanS01: React.FC<{ f: number }> = ({ f }) => {
  const etat = etatS01(f);
  return (
    <Stage width={W} height={H} cam={camS01(f)} look={LOOKS_SITE.jour} frame={f} shadowSize={RS.ombres.large}>
      <SolPasDeTir f={f} tranchee={0} ecorche={0} deflecteur={0} look="jour" />
      <Fusee f={f} etat={etat} />
      <MondoGuide {...propsMondoS01(f)} />
    </Stage>
  );
};

// ———————————————————— S02 ————————————————————
export const DECOLLAGE = motDe('L02', 'collage');
export const PULVERISE = motDe('L02', 'pulv');
export const MITRAILLENT = motDe('L02', 'mitraill');
/** mise à feu : les moteurs s'allument sur « décollage » */
export const ALLUMAGE = DECOLLAGE + 1;
const CRATERE = [PULVERISE - 4, PULVERISE + 44] as const;
/** les débris partent du cratère ; les premiers chocs sur la fusée tombent sur « mitraillent » */
export const DEBRIS_DEBUT = MITRAILLENT - 14;
const DUREE_DEBRIS = 90; // t 0…1 de la brique ≈ 3 s
/** rebobinage : les dernières images de S02 reculent en accéléré jusqu'au début du plan (état propre) */
export const REBOBINE = S2.to - 12;
/** image « vue » à l'instant f (pendant le rebobinage, le temps recule) */
export const tempsS02 = (f: number) => (f < REBOBINE ? f : lerp(REBOBINE, S2.from, E.in(lin(f, REBOBINE, S2.to - 1))));
const feu = (f: number) => E.out(lin(f, ALLUMAGE, ALLUMAGE + 10));
export const etatS02 = (f: number): EtatFusee => ({ f, decolle: 0.02 * feu(f), tremble: 0.15 + 0.3 * feu(f) });
const CAM_S02_A = cam([16, 20, 50], [-1, 5, -10], 50);
const CAM_S02_B = cam([19, 24, 58], [-1, 6, -10], 50);
export function camS02(f: number): Cam {
  let c = mixCam(CAM_S02_A, CAM_S02_B, E.inOut(lin(f, ALLUMAGE, MITRAILLENT)));
  c = secousse(c, f, ALLUMAGE, 0.8, 12);
  c = secousse(c, f, PULVERISE + 2, 1.4, 14);
  c = vibre(c, f, 0.12 * feu(f));
  return vit(c, f, 0.4, 's02');
}
const SceneS02: React.FC<{ f: number }> = ({ f }) => {
  const k = feu(f);
  const etat = etatS02(f);
  return (
    <Stage width={W} height={H} cam={camS02(f)} look={LOOKS_SITE.jour} frame={f} shadowSize={RS.ombres.dalle}>
      <SolPasDeTir f={f} tranchee={0} ecorche={0} deflecteur={0} cratere={E.out(lin(f, CRATERE[0], CRATERE[1]))} look="jour" />
      <Fusee f={f} etat={etat} moteurs={k} />
      {k > 0 ? <Flamme f={f} etat={etat} force={k * (0.3 + 0.25 * lin(f, ALLUMAGE + 6, PULVERISE))} mode="dalle" /> : null}
      <Debris f={f} t={(f - DEBRIS_DEBUT) / DUREE_DEBRIS} etat={etat} />
    </Stage>
  );
};
/** effet « rewind » : teinte froide, lignes de balayage, léger décalage horizontal ; jamais de flash blanc */
export const Rebobinage: React.FC<{ f: number; debut: number; fin: number }> = ({ f, debut, fin }) => {
  if (f < debut || f >= fin) return null;
  const k = Math.min(lin(f, debut, debut + 2), 1 - lin(f, fin - 2, fin));
  const dec = Math.round(8 * Math.sin(f * 1.9));
  const y = ((f - debut) * 157) % 1920;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity: k }}>
      <AbsoluteFill style={{ background: 'rgba(40,80,140,0.28)', mixBlendMode: 'multiply' }} />
      <AbsoluteFill style={{ background: 'repeating-linear-gradient(0deg, rgba(10,20,40,0.22) 0px, rgba(10,20,40,0.22) 3px, transparent 3px, transparent 9px)', transform: `translateX(${dec}px)` }} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: y, height: 70, background: 'linear-gradient(180deg, transparent, rgba(150,180,215,0.28), transparent)' }} />
      <div style={{ position: 'absolute', left: 64, top: 1530, display: 'flex', gap: 6, opacity: 0.85 }}>
        {[0, 1].map((i) => (
          <div key={i} style={{ width: 0, height: 0, borderTop: '34px solid transparent', borderBottom: '34px solid transparent', borderRight: '50px solid rgba(225,230,236,0.9)' }} />
        ))}
      </div>
    </AbsoluteFill>
  );
};
export const PlanS02: React.FC<{ f: number }> = ({ f }) => (
  <AbsoluteFill>
    <SceneS02 f={tempsS02(f)} />
    <Rebobinage f={f} debut={REBOBINE} fin={S2.to} />
  </AbsoluteFill>
);

// ———————————————————— S03 ————————————————————
export const CREUSES = motDe('L03', 'creuses');
export const DEFLECTEUR = motDe('L03', 'flecteur');
export const ENVOIE = motDe('L03', 'envoie');
export const COTE = motDe('L03', 'côté');
/** l'écorché est déjà ouvert à la coupe (la bande avant qui bascule vers la caméra faisait des blocs blancs fantômes) */
const ECORCHE_S03 = 1;
const TRANCHEE = [CREUSES - 2, DEFLECTEUR - 8] as const;
/** la tranchée part déjà creusée côté fossé (hors cadre) : le front entre dans le cadre dès « creuses » */
const trancheeS03 = (f: number) => lerp(0.4, 1, E.inOut(lin(f, TRANCHEE[0], TRANCHEE[1])));
/** la rampe glisse puis claque (0,75 de la brique) pile sur « déflecteur » */
const deflecteurS03 = (f: number) => sat((f - (DEFLECTEUR - 12)) / 16);
/** essai : moteurs juste avant « envoie », la flamme atteint la sortie de la tranchée un peu avant « côté » (on finit sur le panache) */
const moteursS03 = (f: number) => E.out(lin(f, ENVOIE - 8, ENVOIE - 2));
const forceS03 = (f: number) => E.inOut(lin(f, ENVOIE - 6, COTE - 6));
export const etatS03 = (f: number): EtatFusee => ({ f, tremble: 0.15 * moteursS03(f) });
/** creusement et pose de la rampe : gros plan de la tranchée en écorché */
const CAM_S03_A = cam([-6, 4, 42], [-8, -5, -8], 50, 0.5);
/** début de l'essai : fusée entière dans le tiers droit, coupe de la tranchée et rampe au milieu-bas */
const CAM_S03_B = cam([-12, 18, 84], [-12, 22, -8], 50, 0.5);
/** fin : panoramique latéral qui suit la flamme jusqu'à la sortie, on finit sur le panache */
const CAM_S03_C = cam([-60, 24, 80], [-62, 10, -8], 50, 0.5);
export function camS03(f: number): Cam {
  let c = mixCam(CAM_S03_A, CAM_S03_B, E.inOut(lin(f, DEFLECTEUR + 6, ENVOIE - 2)));
  c = mixCam(c, CAM_S03_C, E.inOut(lin(f, ENVOIE + 2, COTE - 2)));
  c = secousse(c, f, DEFLECTEUR, 0.6, 10);
  c = vibre(c, f, 0.08 * moteursS03(f));
  return vit(c, f, 0.3, 's03');
}
/** front de creusement de la brique site (x, m) : de −85 à 8 entre tranchee 0,04 et 0,72 */
const frontCreuse = (t: number) => -85 + 93 * sat((t - 0.04) / 0.68);
const COULEURS_DEBLAIS = ['#7a5a3c', '#8d6a45', '#a88e62', '#94784e', '#6b4c32'];
const h = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** déblais : mottes brunes et sable qui sautent du front de creusement vers le fossé (−X), dans la tranchée (z −16 … −4) */
const Deblais: React.FC<{ f: number }> = ({ f }) => {
  const blocs: React.ReactNode[] = [];
  for (let i = 0; i < 42; i++) {
    const periode = 9 + Math.floor(6 * h(i, 1));
    const age = (f - TRANCHEE[0] + Math.floor(periode * h(i, 2))) % periode;
    const depart = f - age;
    const td = trancheeS03(depart);
    if (depart < TRANCHEE[0] || td <= 0.04 || td >= 0.72 || f > TRANCHEE[1] + 6) continue;
    const u = age / periode;
    const x0 = frontCreuse(td), y0 = -12 * h(i, 3) - 1;
    const vx = -(6 + 8 * h(i, 4)), vy = 9 + 7 * h(i, 5);
    const t = u * 1.1;
    const x = x0 + vx * t, y = y0 + vy * t - 11 * t * t;
    const z = -15 + 10 * h(i, 6);
    const s = 0.5 + 0.7 * h(i, 7);
    blocs.push(
      <mesh key={i} position={[x, y, z]} rotation={[t * 4 * h(i, 8), t * 3, t * 5 * h(i, 9)]} scale={s * (1 - 0.4 * u)} castShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={COULEURS_DEBLAIS[i % 5]} roughness={0.95} />
      </mesh>,
    );
  }
  return <group>{blocs}</group>;
};
export const PlanS03: React.FC<{ f: number }> = ({ f }) => {
  const etat = etatS03(f);
  const m = moteursS03(f);
  return (
    <Stage width={W} height={H} cam={camS03(f)} look={LOOKS_SITE.jour} frame={f} shadowSize={lerp(RS.ombres.tranchee, RS.ombres.coupe + 30, lin(f, DEFLECTEUR, ENVOIE))}>
      <SolPasDeTir f={f} tranchee={trancheeS03(f)} ecorche={ECORCHE_S03} deflecteur={deflecteurS03(f)} look="jour" />
      <Fusee f={f} etat={etat} moteurs={m} />
      <Deblais f={f} />
      {m > 0 ? <Flamme f={f} etat={etat} force={forceS03(f)} mode="deflecteur" /> : null}
    </Stage>
  );
};

/** S03 : « DÉFLECTEUR » dans le tiers haut, la pointe sur la rampe (suit la caméra) */
export const positionDeflecteur = (f: number) => {
  const p = versEcran(camS03(Math.max(f, S3.from)), [-3, -8, -3.1]);
  return { x: 540, y: 360, pointe: { x: Math.round(Math.min(1020, Math.max(60, p.x))), y: Math.round(Math.min(1860, Math.max(460, p.y))) } };
};
