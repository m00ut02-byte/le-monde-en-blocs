import React from 'react';
import { random } from 'remotion';
import { Box, Joint } from '../../../kit/rig';
import { E, kf, noise, wobble } from '../../../../anim/motion';
import { MARCHE_LONGUEUR } from '../../../persos/Humain';
import { SILHOUETTE_TETE, texturesSilhouette } from '../../../persos/Silhouettes';

// Silhouette d'un haleur du convoi : MÊME dessin et MÊMES textures que persos/Silhouettes.tsx (texturesSilhouette :
// peau et lin à grain de pixels, yeux blancs à pupille, pectoraux esquissés : elle se mêle aux ouvriers détaillés et
// aux hommes au levier en silhouette), deux pavés de bras, avec DEUX jambes qui font un vrai pas
// après chaque à-coup (les pieds restent plantés pendant que le corps avance), et trois postures FONDUES
// en continu, ce que la silhouette de l'agent ouvrier ne sait pas faire (ses types sont exclusifs) :
//   tire   : arc-bouté sur la corde, il donne l'à-coup (anticipation, écrasement, rebond) ;
//   marche : il repart en marchant, traîneau vide (dégagement) ;
//   debout : il a lâché la corde, mains sur les hanches, tête levée (S11).
// Chaque homme a son allure (graine) : plus ou moins penché, la tête qui traîne à droite ou à gauche entre deux à-coups.
// Pivot au sol, regarde +Z, taille 1 = 1,82 bloc. Fonction pure de l'image.

const HANCHE = 0.74;
const TORSE = 0.48;
const TETE = SILHOUETTE_TETE;
const BRAS = 0.42;
const JAMBE = 0.46; // hauteur de l'articulation de la hanche (pivot des deux jambes)
/** pieds au repos de l'homme arc-bouté (comme l'ouvrier détaillé) : [jambe du côté de la corde, l'autre], et retard de leur pas sur l'à-coup */
const PIEDS = [-0.16, 0.18];
const RETARD_PAS = [8, 14];
const rad = (d: number) => (d * Math.PI) / 180;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type EtatSilhouette = {
  /** image de sa posture (déjà retardée : f − retard) */
  f: number;
  graine: string;
  /** à-coups du convoi */
  aCoups: number[];
  /** 0 = il tire → 1 = il marche (dégagement) */
  marche?: number;
  /** 0 → 1 : debout, mains sur les hanches, tête levée */
  debout?: number;
  /** distance parcourue (blocs) : cale le pas de la marche */
  distance?: number;
  /** lacet de la tête levée (degrés) */
  regard?: number;
  /** avance par à-coup (blocs) et avance RÉELLE du corps due aux à-coups à l'image courante : cale les pas */
  pas?: number;
  avanceTire?: number;
};

type Posture = { penche: number; penBas: number; roulis: number; ecrase: number; saut: number; teteX: number; teteY: number; brasA: number; brasB: number; ouvre: number; ecarte: number; jambeA: number; jambeB: number; leveA: number; leveB: number };

/** Posture d'une silhouette : les trois attitudes, pondérées. */
function posture({ f, graine, aCoups, marche = 0, debout = 0, distance = 0, regard = 0, pas = 0.22, avanceTire }: EtatSilhouette): Posture {
  const dephase = random(graine + ':ph') * 6.28;
  // son allure : plus ou moins penché, plus ou moins ramassé, les bras plus ou moins hauts (contre l'effet « figurines »)
  const allure = (random(graine + ':al') - 0.5) * 2, tasse = (random(graine + ':ta') - 0.5) * 2, port = (random(graine + ':po') - 0.5) * 2;
  // ——— il tire : arc-bouté, anticipation (il se redresse), élan (il plonge et s'écrase), rebond ———
  let penche = 34 + 5 * allure + 1.6 * Math.sin(f / 13 + dephase), ecrase = 1 + 0.025 * tasse + 0.012 * Math.sin(f / 17 + dephase);
  let antic = 0, effort = 0;
  for (const t of aCoups) {
    const u = f - t;
    if (u < -13 || u > 40) continue;
    const a = u < 0 ? kf(u, [[-12, 0], [-4, 1], [0, 0.5, E.in]]) : kf(u, [[0, 0.5], [2, 0, E.out]]);
    const e = u < 0 ? 0 : kf(u, [[0, 0], [3, 1, E.out], [9, 1], [22, 0]]);
    antic = Math.max(antic, a);
    effort = Math.max(effort, e);
    penche += -11 * a + 18 * e + 4 * wobble(f, t + 3, 1, 2.6, 5.5);
    ecrase += 0.07 * a - 0.14 * (u < 0 ? 0 : kf(u, [[0, 0], [3, 1, E.out], [11, 0]])) + 0.04 * wobble(f, t + 3, 1, 2.6, 5.5);
  }
  // jambes : les pieds restent plantés pendant l'élan (les jambes se tendent vers l'arrière), puis un pas chacun
  const penBas = penche * 0.5;
  const corps = avanceTire ?? aCoups.reduce((s, t) => s + pas * E.out(Math.min(1, Math.max(0, (f - t) / 7))), 0);
  const jambe = (k: number) => {
    let z = PIEDS[k] - corps, leve = 0;
    for (const t of aCoups) {
      const u = Math.min(1, Math.max(0, (f - t - RETARD_PAS[k]) / 6));
      z += pas * E.inOut(u);
      if (u > 0 && u < 1) leve = Math.max(leve, 0.07 * Math.sin(Math.PI * u));
    }
    const a = rad(penBas);
    const monde = (Math.atan2(JAMBE * Math.sin(a) - z, JAMBE * Math.cos(a)) * 180) / Math.PI;
    return { angle: Math.max(-42, Math.min(46, monde - penBas)), leve };
  };
  const jA = jambe(0), jB = jambe(1);
  // entre deux à-coups sa tête traîne (il regarde le voisin, la piste, le bloc) ; pendant l'effort elle revient dans l'axe et
  // RESTE relevée, menton en avant (le corps plonge dessous) : vu d'un peu haut, on garde des visages, pas des carrés de cheveux
  const calme = 1 - Math.max(antic, effort);
  const teteY = calme * (16 * noise(graine + 'ry', f / 34) + 7 * port);
  const teteX = -penche * (0.8 + 0.08 * port) - 4 * effort + 3 * antic + 4 * calme * noise(graine + 'rx', f / 27);
  const bras = -14 + 5 * port + 26 * antic - 16 * effort;
  const tire: Posture = { penche, penBas, roulis: 2 * Math.sin(f / 11 + dephase) + 1.5 * allure, ecrase, saut: 0, teteX, teteY, brasA: bras, brasB: bras + 4 * tasse, ouvre: 0, ecarte: 0, jambeA: jA.angle, jambeB: jB.angle, leveA: jA.leve, leveB: jB.leve };
  if (marche <= 0 && debout <= 0) return tire;
  const mix = (a: Posture, b: Posture, t: number): Posture => {
    const out = {} as Posture;
    (Object.keys(a) as (keyof Posture)[]).forEach((k) => (out[k] = lerp(a[k], b[k], t)));
    return out;
  };
  let p = tire;
  if (marche > 0) {
    // ——— il marche : dandinement, petit rebond à chaque pas, bras en balancier ———
    const ph = (Math.PI * distance) / MARCHE_LONGUEUR + dephase;
    const m: Posture = {
      penche: 8,
      penBas: 3.2 + 5 * Math.sin(ph),
      roulis: 5 * Math.sin(ph),
      ecrase: 1 + 0.04 * Math.sin(2 * ph),
      saut: 0.05 * Math.abs(Math.sin(ph)),
      teteX: -3 + 3 * Math.sin(2 * ph - 0.8),
      teteY: 8 * noise(graine + 'ty', f / 30),
      brasA: -12,
      brasB: 30 * Math.sin(ph),
      ouvre: 0,
      ecarte: 1,
      jambeA: 26 * Math.sin(ph) - 3.2,
      jambeB: -26 * Math.sin(ph) - 3.2,
      leveA: 0.05 * Math.max(0, Math.cos(ph)),
      leveB: 0.05 * Math.max(0, -Math.cos(ph)),
    };
    p = mix(p, m, marche);
  }
  if (debout > 0) {
    // ——— debout : il s'étire, mains sur les hanches, tête levée ; il respire et se balance d'un pied sur l'autre ———
    const d: Posture = {
      penche: -5 + 1.5 * Math.sin(f / 14 + dephase),
      penBas: 0,
      roulis: 2.5 * noise(graine + 'poids', f / 50),
      ecrase: 1 + 0.02 * Math.sin(f / 12 + dephase),
      saut: 0,
      teteX: -27 + 3 * noise(graine + 'tx', f / 36),
      teteY: regard + 7 * noise(graine + 'ty', f / 40),
      brasA: -10,
      brasB: -10,
      ouvre: 24,
      ecarte: 1,
      jambeA: 3,
      jambeB: -3,
      leveA: 0,
      leveB: 0,
    };
    p = mix(p, d, debout);
    // il se redresse en s'étirant : petit dépassement, puis il se tasse
    p.ecrase += 0.09 * Math.sin(Math.PI * debout) * (1 - debout * 0.4);
  }
  return p;
}

/** Centre du visage (repère de la silhouette, taille 1) : pour les repères du convoi. */
export function visageSilhouette(e: EtatSilhouette): [number, number, number] {
  const p = posture(e);
  const a = rad(p.penBas), b = rad(p.penche);
  const y = p.saut + (HANCHE * Math.cos(a) + (TORSE + TETE * 0.5) * Math.cos(b)) * p.ecrase;
  const z = HANCHE * Math.sin(a) + (TORSE + TETE * 0.5) * Math.sin(b) + TETE * 0.4;
  return [0, y, z];
}

export type PropsSilhouetteHaleur = EtatSilhouette & {
  /** côté de la corde (+1 = sa gauche) */
  cote: 1 | -1;
  contreJour?: number;
};

export const SilhouetteHaleur: React.FC<PropsSilhouetteHaleur> = (props) => {
  const { graine, cote, contreJour = 0 } = props;
  const R = (k: number) => random(`${graine}:${k}`);
  // mêmes teintes et mêmes textures que <Silhouette graine contreJour> (agent ouvrier)
  const { tex } = texturesSilhouette(graine, contreJour);
  const large = 0.92 + 0.18 * R(2);
  const p = posture(props);
  const w = 1 / Math.sqrt(Math.max(0.3, p.ecrase));
  const lt = 0.5 * large;
  const haut = p.penche - p.penBas;
  // bras : tous deux du côté de la corde quand il tire ; un de chaque côté dès qu'il la lâche ou marche
  const xCorde = cote * (lt / 2 + 0.07);
  const xA = xCorde, xB = lerp(xCorde, -cote * (lt / 2 + 0.06), p.ecarte);
  const zA = lerp(-0.075, 0, p.ecarte), zB = lerp(0.075, 0, p.ecarte);
  return (
    <group position={[0, p.saut, 0]}>
      <Joint rot={[p.penBas, 0, p.roulis]} scale={[w, p.ecrase, w]}>
        <Joint at={[cote * 0.105 * large, JAMBE + p.leveA, 0]} rot={[p.jambeA, 0, 0]}>
          <Box size={[0.19 * large, JAMBE + 0.03, 0.25]} at={[0, -JAMBE / 2 + 0.015, 0]} skin={tex.peau} />
        </Joint>
        <Joint at={[-cote * 0.105 * large, JAMBE + p.leveB, 0]} rot={[p.jambeB, 0, 0]}>
          <Box size={[0.19 * large, JAMBE + 0.03, 0.25]} at={[0, -JAMBE / 2 + 0.015, 0]} skin={tex.peau} />
        </Joint>
        <Box size={[0.6 * large, 0.38, 0.4]} at={[0, 0.57, 0]} skin={tex.lin} />
        <Joint at={[0, HANCHE, 0]} rot={[haut, 0, 0]}>
          <Box size={[lt, TORSE, 0.3]} at={[0, TORSE / 2, 0]} skin={{ pz: tex.torse }} fallback={tex.peau} />
          <Joint at={[xA, TORSE - 0.06, zA]} rot={[-p.brasA - p.penche, 0, cote * p.ouvre]}>
            <Box size={[0.15, BRAS, 0.15]} at={[0, -BRAS / 2, 0]} skin={tex.peau} />
          </Joint>
          <Joint at={[xB, TORSE - 0.06, zB]} rot={[-p.brasB - p.penche, 0, -cote * p.ouvre * p.ecarte]}>
            <Box size={[0.15, BRAS, 0.15]} at={[0, -BRAS / 2, 0]} skin={tex.peau} />
          </Joint>
          <Joint at={[0, TORSE, 0.02]} rot={[p.teteX, p.teteY, -p.roulis * 0.6]} scale={[1 / w, 1 / p.ecrase, 1 / w]}>
            <Box size={[TETE, TETE, TETE]} at={[0, TETE / 2, 0]} skin={{ px: tex.cote, nx: tex.cote, pz: tex.face, nz: tex.cote, py: tex.dessus, ny: tex.cote }} />
          </Joint>
        </Joint>
      </Joint>
    </group>
  );
};
