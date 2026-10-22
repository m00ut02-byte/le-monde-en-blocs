import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import type { Cam, V3 } from '../../../kit/camera';
import { camKeys, project, shake } from '../../../kit/camera';
import { soleil } from '../../../kit/saisons';
import { E, kf } from '../../../../anim/motion';
import { Humain } from '../../../persos/Humain';
import { MARCHE_VITESSE } from '../../../persos/humain/ouvrier';
import { Poussiere } from '../../../pyramide/objets/particules';
import { IlotLakeStreet, LOOK_APRES_MIDI, REPERES_ILOT as RI, Reverbere, RueBoueuse, CharretteBoue, REPERES_RUE as RR } from '../../decors/index';
import { CompteurJours, LigneMetres } from '../../habillage/index';
import { H, SHOTS, W, motDe } from '../../timing';

// S09 — L09 « Un pâté de maisons entier monte d'1,40 m en 5 jours, boutiques ouvertes. »
// Enfilade de Lake Street en fin d'après-midi, caméra à hauteur d'homme sur la chaussée : l'IMPRIMERIE au premier plan
// (son commis balaie devant sa porte), l'ÉPICERIE et le reste de l'îlot qui fuient vers la gauche. Le pâté monte d'un
// bloc en CINQ crans (un par jour) : à-coup, petit tassement, poussière, la caméra encaisse ; entre deux crans le soleil
// tourne (la journée passe). Repères fixes : trottoir, réverbère, passants. Calques : « JOUR n » en haut, ligne « 1,40 M »
// sur l'angle de l'épicerie (ancienne base → nouvelle base).

const S = SHOTS.S09;
const C_DEBUT = motDe('L09', 'entier');
const C_FIN = motDe('L09', 'jours');
/** les cinq crans (images globales) : un par jour, du mot « entier » au mot « jours » */
export const S09_CRANS = [0, 1, 2, 3, 4].map((k) => Math.round(C_DEBUT + (k * (C_FIN - C_DEBUT)) / 4));
const CRAN = RI.leveeMax / 5;

/** profil d'un cran : à-coup (6 images), tassement (jusqu'à 10), retour amorti (14) */
const profilCran = (t: number) => kf(t, [[0, 0], [6, 1.07, E.out], [10, 0.965, E.inOut], [15, 1, E.inOut]]);
export const leveeS09 = (f: number) => S09_CRANS.reduce((s, c) => s + CRAN * profilCran(f - c), 0);
/** jour affiché : 1 au premier cran, +1 à chaque cran suivant */
const jourS09 = (img: number) => 1 + S09_CRANS.slice(1).filter((c) => img >= c).length;

/** avancement de la « journée » (0 → 1) entre deux crans : le soleil tourne, puis revient au cran suivant (lendemain) */
const journee = (f: number) => {
  const prec = [S.from - 24, ...S09_CRANS].filter((c) => c <= f).pop() ?? S.from - 24;
  const k = S09_CRANS.indexOf(prec);
  const suiv = k >= 0 && k < 4 ? S09_CRANS[k + 1] : prec + 70;
  return Math.min(1, (f - prec) / (suiv - prec));
};
const lookS09 = (f: number): Look => {
  const j = journee(f);
  return { ...LOOK_APRES_MIDI, sunDir: soleil(-58 + 30 * j, 15 + 9 * Math.sin(Math.PI * (0.25 + 0.6 * j))) };
};

// ——— caméra : dans la rue, à hauteur de poitrine, à 7 m de l'épicerie (point de fuite à gauche) ———
// Trottoir, portes et fente des boutiques vers y ≈ 800-1100 (au-dessus des sous-titres) ; le commis balaie la boue au
// premier plan à droite ; le client gravit l'escalier de planches au centre ; une charrette en bas à gauche.
const vise = (pos: V3, lacet: number, tangage: number, fov: number): Cam => {
  const a = (lacet * Math.PI) / 180, t = (tangage * Math.PI) / 180;
  return { pos, target: [pos[0] - 20 * Math.sin(a), pos[1] + 20 * Math.tan(t), pos[2] - 20 * Math.cos(a)], fov };
};
const CAM_A = vise([7, 1.5, 7.2], 52.5, -3.5, 54);
const CAM_B = vise([6.8, 1.49, 7.05], 52.5, -3.5, 53.5);
const CAM_C = vise([6.6, 1.47, 6.9], 52.5, -3.4, 53);
export const camS09 = (f: number): Cam =>
  S09_CRANS.reduce((c, t) => shake(c, f, t, 0.03, 8, 7), camKeys(f, [[S.from, CAM_A], [motDe('L09', 'boutiques'), CAM_B, E.inOut], [S.to, CAM_C, E.inOut]]));

// ——— personnages ———
const ESC_EPICERIE = 2; // boutique n° 2 (x −8 → 0)
/** hauteur des pieds sur l'escalier de planches de l'épicerie, pour la position x (lissée entre deux marches) */
const solEscalier = (x: number, L: number) => {
  const e = RI.escaliers(L)[ESC_EPICERIE];
  const pts: [number, number][] = [[e.pied[0] + 0.2, 0.25], ...e.marches.slice().reverse().map((m) => [m[0], m[1]] as [number, number]), [e.palier[0] + 0.5, e.palier[1]]];
  if (x >= pts[0][0]) return 0.25;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (x <= x0 && x >= x1) {
      const u = (x0 - x) / Math.max(1e-6, x0 - x1);
      return y0 + (y1 - y0) * Math.min(1, Math.max(0, (u - 0.35) / 0.3)); // le pied passe d'une marche à l'autre en milieu de giron
    }
  }
  return e.palier[1];
};
/**
 * Le client qui entre à l'épicerie : il longe le trottoir dès le début du plan, arrive au pied de l'escalier de planches
 * quand le pâté commence à monter (l'escalier s'allonge et se raidit sous ses pieds, il continue sans y prêter attention),
 * atteint le palier sur « boutiques » et entre par la porte avant la coupe.
 */
const CHEMIN: [number, number][] = [[-0.6, 0.62], [-2.75, 0.62], [-3.62, 0.66], [-3.62, -0.6]];
/** image où le client pose le pied sur les premières marches (repère sonore) */
export const S09_MARCHES = S.from + 30;
const Grimpeur: React.FC<{ f: number; L: number }> = ({ f, L }) => {
  const t = Math.max(0, f - S.from);
  let d = MARCHE_VITESSE * t, i = 0;
  const seg = (k: number) => Math.hypot(CHEMIN[k + 1][0] - CHEMIN[k][0], CHEMIN[k + 1][1] - CHEMIN[k][1]);
  while (i < CHEMIN.length - 2 && d > seg(i)) d -= seg(i++);
  const [x0, z0] = CHEMIN[i], [x1, z1] = CHEMIN[i + 1];
  const u = Math.min(1, d / seg(i));
  const x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u;
  // lacet : direction du segment, adoucie au virage
  const lacetSeg = (k: number) => (Math.atan2(CHEMIN[k + 1][0] - CHEMIN[k][0], CHEMIN[k + 1][1] - CHEMIN[k][1]) * 180) / Math.PI;
  const ecart = (k: number) => ((((lacetSeg(k + 1) - lacetSeg(k)) % 360) + 540) % 360) - 180; // virage de k à k + 1 (le plus court)
  const restant = seg(i) - d;
  let yaw = lacetSeg(i);
  if (i + 1 < CHEMIN.length - 1 && restant < 0.35) yaw += ecart(i) * 0.5 * (1 - restant / 0.35);
  else if (i > 0 && d < 0.35) yaw -= ecart(i - 1) * 0.5 * (1 - d / 0.35);
  const y = x < 0 && z > -0.1 ? solEscalier(x, L) : 0.25;
  // le personnage avance tout seul de MARCHE_VITESSE × t le long de son lacet : on le retranche
  const a = (yaw * Math.PI) / 180, av = MARCHE_VITESSE * t;
  if (z < -0.45) return null; // entré dans la boutique
  return <Humain f={t} action="marche" tenue="acheteur" at={[x - Math.sin(a) * av, y, z - Math.cos(a) * av]} yaw={yaw} graine="s09g" />;
};

export const PlanS09: React.FC<{ f: number }> = ({ f }) => {
  const c = camS09(f);
  const L = leveeS09(f);
  // angle de l'épicerie et de l'imprimerie (x = 0) : ancienne base → nouvelle base
  const xL = -4.9;
  const bas = project(c, [xL, 0.4, 0.15], W, H);
  const haut = project(c, [xL, 0.4 + RI.leveeMax, 0.15], W, H);
  const valeur = (1.4 * L) / RI.leveeMax;
  return (
    <AbsoluteFill style={{ background: '#20160e' }}>
      <Stage width={W} height={H} cam={c} look={lookS09(f)} frame={f} shadowSize={24} shadowCenter={[-1, 2, 1.5]}>
        <RueBoueuse f={f} emplacement />
        <IlotLakeStreet f={f} levee={L} />
        {/* réverbère planté au bord du trottoir : il NE monte PAS (repère fixe à côté de la ligne) */}
        <Reverbere at={[-5.9, 0.25, 1.88]} allume={0} f={f} lumiere={false} />
        <Reverbere at={[-19, 0.25, 1.88]} allume={0} f={f} lumiere={false} graine={2} />
        {/* charrette de livraison garée au premier plan (remplit le bas de l'image) */}
        <CharretteBoue at={[3.3, 0, 5.9]} yaw={-28} penche={3} enfonce={0.1} />
        {/* poussière chassée sous les façades à chaque cran */}
        <Poussiere f={f} origine={[-8, 0.32, 0.25]} etendue={[14, 0.05, 0.2]} depart={S09_CRANS} quantite={64} direction={[0, 0.35, 1]} ouverture={50} vie={26} force={1.2} vent={[0.25, 0.05, 0.3]} couleur={['#c9b08a', '#b89a74', '#d8c4a2', '#a88a66']} graine={9} sol={0.25} taille={1.1} />
        <Poussiere f={f} origine={[5.5, 0.32, 0.25]} etendue={[2.5, 0.05, 0.15]} depart={S09_CRANS.map((t) => t + 1)} quantite={22} direction={[0.2, 0.4, 1]} ouverture={45} vie={24} force={1.0} couleur={['#c9b08a', '#d8c4a2', '#a88a66']} graine={4} sol={0.25} taille={0.9} />
        {/* le commis de l'imprimerie balaie la boue devant sa porte comme si de rien n'était (premier plan) */}
        <Humain f={f - S.from} action="balaie" tenue="commis" at={[3.15, RR.hauteur(3.15, 3.0) - 0.04, 3.0]} yaw={44} graine="s09c" />
        {/* passants sur le trottoir (repères fixes) */}
        <Humain f={f - S.from} action="marche" tenue="gentleman" at={[-9.5, 0.25, 1.55]} yaw={90} graine="s09p1" regard={[0.3, 0]} />
        <Humain f={f - S.from} action="marche" tenue="mere" at={[-13.8, 0.25, 1.6]} yaw={90} graine="s09p2" />
        <Grimpeur f={f} L={L} />
      </Stage>
      <CompteurJours f={f} valeur={jourS09} debut={S09_CRANS[0] - 5} sortie={S.to - 8} y={392} />
      <LigneMetres f={f} bas={bas} haut={haut} debut={S09_CRANS[0]} fin={S09_CRANS[4] + 8} sortie={motDe('L09', 'boutiques') + 4} valeur={valeur} cote="gauche" />
    </AbsoluteFill>
  );
};
