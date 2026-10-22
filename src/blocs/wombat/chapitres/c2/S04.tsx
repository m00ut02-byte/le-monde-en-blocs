import React from 'react';
import { AbsoluteFill } from 'remotion';
import { Stage } from '../../../kit/Stage';
import type { Look } from '../../../kit/Stage';
import { Cam, camKeys, project, V3 } from '../../../kit/camera';
import { Box, Joint } from '../../../kit/rig';
import { hash2 } from '../../../kit/noise';
import { E, bump, noise, wobble } from '../../../../anim/motion';
import { TERRIER, TROT_VITESSE, Wombat } from '../../../persos/Wombat';
import type { EtapeWombat, WombatProps } from '../../../persos/Wombat';
import { Bush, REPERES_BUSH as RB } from '../../decors/Bush';
import { distSentier } from '../../decors/bush/terrain';
import { Boulette, COTE_CUBE, Cube, RAYON_BOULETTE } from '../../objets/index';
import { ETIQUETTE_IMPACT, EtiquetteSurtitre, SEPARATEUR_CLAQUE, SeparateurMoities, TEXTES } from '../../habillage/index';
import { motDe, SHOTS } from '../../timing';
import { Bouffee, Eclats, H, Herbes, Touffe, W, lisse, sat } from './commun';

// S04 — LA DÉMONSTRATION (L04 « Sans doute pour marquer son territoire : un cube, ça ne roule pas. »), 4,2 s.
// Cadre frontal sur la pierre bombée, coupé en deux par une barre :
//   1. à GAUCHE la boulette ronde hésite, roule sur la pente, décroche au bord sur « territoire », tombe dans les
//      hautes herbes et disparaît ;
//   2. à DROITE le cube reste posé : sur « un cube » une rafale couche toute l'herbe, des feuilles filent, l'une se
//      plaque contre lui : il ne bouge pas d'un pixel ;
//   3. le second wombat (plus petit) arrive par le fond à droite, renifle le cube ; « NE ROULE PAS » claque sur
//      « roule » : il sursaute, comprend (tête penchée), fait demi-tour par notre côté et repart vers la droite, de trois quarts face.

const S = SHOTS.S04;
const B = RB.bombee;
const CX = B.centre[0];
const ZC = B.zCrete;
// Démonstration : la boulette et le cube sont un peu grossis (× 1,27) pour se lire sur téléphone dans un cadre qui
// montre toute la pierre.
const GROS = 1.27;
const R = RAYON_BOULETTE * GROS;
const COTE = COTE_CUBE * GROS;

// ——— la partition (images GLOBALES) ———
const SEPARE = S.from + 1;
/** la boulette se met à rouler */
const ROULE = S.from + 5;
/** elle décroche au bord de la pierre, sur « territoire » */
const BORD = Math.max(ROULE + 24, motDe('L04', 'territoire') + 6);
/** sommet de la rafale : sur « un cube » */
const PIC = motDe('L04', 'cube') - 2;
/** « NE ROULE PAS » claque sur « roule » */
const ETIQ = motDe('L04', 'roule');
/** le second wombat a le nez sur le cube */
const ARRIVE = ETIQ - 14;
const SURSAUT = ETIQ + 1;
const DEMI = SURSAUT + 8;
/** la démonstration est faite : la barre remonte, la caméra glisse vers le cube et le visiteur */
const RELEVE = PIC + 8;
const RECADRE: [number, number] = [RELEVE + 1, ETIQ - 1];

// ——— la boulette (moitié gauche) ———
const DX0 = -0.28;
const DX_DEC = -0.62;
const pente = (dx: number) => (B.profil(dx + 0.04) - B.profil(dx - 0.04)) / 0.08;
/** centre de la boulette posée sur la pierre à l'écart dx (décalée le long de la normale) */
const surPierre = (dx: number): V3 => {
  const p = pente(dx), n = Math.hypot(p, 1);
  return [CX + dx - (p / n) * R, B.profil(dx) + R / n, ZC];
};
/** chemin sur la pierre : centres et longueur parcourue (pour l'angle de roulement) */
const PAS = 80;
const CHEMIN: { c: V3; s: number }[] = (() => {
  const out: { c: V3; s: number }[] = [];
  let s = 0, prec = surPierre(DX0);
  for (let i = 0; i <= PAS; i++) {
    const c = surPierre(DX0 + ((DX_DEC - DX0) * i) / PAS);
    s += Math.hypot(c[0] - prec[0], c[1] - prec[1]);
    out.push({ c, s });
    prec = c;
  }
  return out;
})();
const surChemin = (u: number): { c: V3; s: number } => {
  const x = sat(u) * PAS, i = Math.min(PAS - 1, Math.floor(x)), t = x - i;
  const a = CHEMIN[i], b = CHEMIN[i + 1];
  return { c: [a.c[0] + (b.c[0] - a.c[0]) * t, a.c[1] + (b.c[1] - a.c[1]) * t, ZC], s: a.s + (b.s - a.s) * t };
};
/** loi du roulement : elle part doucement et accélère jusqu'au bord */
const avance = (f: number) => Math.pow(sat((f - ROULE) / (BORD - ROULE)), 2.1);
const G = 9.8 / 900;
type Etat = { c: V3; s: number };
/** après le bord : vol, choc dans l'herbe, petit rebond, puis elle file au ras du sol (simulé une fois, image par image) */
const CHUTE: { etats: Etat[]; chocs: number[] } = (() => {
  const a = surChemin(avance(BORD - 1)), b = surChemin(1);
  let [x, y] = [b.c[0], b.c[1]];
  // un petit coup de rein au bord (le « tic ») : elle décolle au lieu de couler le long du flanc
  let vx = (b.c[0] - a.c[0]) * 1.25, vy = (b.c[1] - a.c[1]) * 0.35 + 0.012;
  let s = b.s;
  const etats: Etat[] = [{ c: [x, y, ZC], s }];
  const chocs: number[] = [];
  for (let k = 1; k <= 60; k++) {
    vy -= G;
    x += vx;
    y += vy;
    if (y <= R) {
      y = R;
      if (chocs.length < 2 && Math.abs(vy) > 0.012) {
        chocs.push(BORD + k);
        vy = -vy * 0.4;
        vx *= 0.72;
      } else {
        if (chocs.length < 2) chocs.push(BORD + k);
        vy = 0;
        vx *= 0.9;
      }
    }
    s += Math.abs(vx);
    etats.push({ c: [x, y, ZC + 0.004 * k], s });
  }
  return { etats, chocs };
})();
const CHOC = CHUTE.chocs[0] ?? BORD + 4;
/** elle a disparu dans l'herbe (cachée par les hautes touffes, elle se dérobe) */
const DISPARUE = (CHUTE.chocs[1] ?? CHOC + 5) + 7;

function boulette(f: number): { c: V3; roule: number; echelle: number } {
  if (f < ROULE) {
    // elle hésite : petit va-et-vient au bord de la pente
    const h = 0.014 * Math.sin((f - S.from) * 1.3) * lisse(S.from - 6, ROULE - 1, f);
    const e = surChemin(0);
    return { c: [e.c[0] + h, e.c[1], ZC], roule: (-h / R) * (180 / Math.PI), echelle: 1 };
  }
  const e = f <= BORD ? surChemin(avance(f)) : CHUTE.etats[Math.min(CHUTE.etats.length - 1, f - BORD)];
  // les gradins de la pierre : elle tressaute un peu en roulant
  const saute = f <= BORD ? 0.006 * Math.abs(Math.sin(e.s * 34)) * sat((f - ROULE) / 8) : 0;
  return { c: [e.c[0], e.c[1] + saute, e.c[2]], roule: (e.s / R) * (180 / Math.PI), echelle: 1 - lisse(DISPARUE - 6, DISPARUE, f) };
}

// ——— le cube (moitié droite) ———
const CUBE: V3 = B.cube;
const DESSUS_CUBE: V3 = [CUBE[0], CUBE[1] + COTE, CUBE[2]];

// ——— le second wombat ———
const TAILLE2 = 0.9;
const CAP2 = -60;
const AVANT2: V3 = [Math.sin((CAP2 * Math.PI) / 180), 0, Math.cos((CAP2 * Math.PI) / 180)];
/** son nez s'arrête à une quinzaine de centimètres du cube, derrière lui à droite */
const NEZ2: V3 = [CUBE[0] - AVANT2[0] * (COTE / 2 + 0.16), 0, CUBE[2] - AVANT2[2] * (COTE / 2 + 0.16)];
const ARRET2: V3 = [NEZ2[0] - AVANT2[0] * 0.62 * TAILLE2, 0, NEZ2[2] - AVANT2[2] * 0.62 * TAILLE2];
/** il trotte depuis le hors-champ */
const TROT2 = Math.min(42, ARRIVE - S.from);
const DEBUT2 = ARRIVE - TROT2;
const DEPART2: V3 = [ARRET2[0] - AVANT2[0] * TROT_VITESSE * TAILLE2 * TROT2, 0, ARRET2[2] - AVANT2[2] * TROT_VITESSE * TAILLE2 * TROT2];
const SUITE2: EtapeWombat[] = [
  [0, 'trottine'],
  [TROT2, 'renifle', { hauteur: 0.45 }],
  [SURSAUT - DEBUT2, 'perplexe'],
  [DEMI - DEBUT2, 'terrier', { tourne: 110, distance: 5, enfonce: 0 }],
];
const wombat2 = (f: number): WombatProps => ({
  f: f - DEBUT2,
  // le sursaut : un petit bond sur place quand l'étiquette claque
  at: [DEPART2[0], 0.09 * bump(f, SURSAUT - 1, SURSAUT + 7), DEPART2[2]],
  yaw: CAP2,
  taille: TAILLE2,
  cote: 1,
  graine: 'voisin',
  suite: SUITE2,
});

export const S04_INSTANTS = { releve: RELEVE, separe: SEPARE + SEPARATEUR_CLAQUE, roule: ROULE, bord: BORD, choc: CHOC, disparue: DISPARUE, pic: PIC, etiquette: ETIQ, debut2: DEBUT2, arrive: ARRIVE, sursaut: SURSAUT, demi: DEMI, reparti: DEMI + TERRIER.tourne };

// ——— caméras : frontale, à hauteur du dessus de la pierre (la boulette et le cube se découpent sur le fond) ———
/** axe du cadre de la démonstration : la barre (milieu de l'écran) tombe entre la boulette et le cube */
const AXE = CX - 0.04;
const C_DEBUT: Cam = { pos: [AXE, 0.46, 2.3], target: [AXE, 0.34, ZC], fov: 51, bokeh: 1.3 };
const C_DEMO: Cam = { pos: [AXE, 0.47, 2.12], target: [AXE, 0.35, ZC], fov: 50.5, bokeh: 1.3 };
/** le gag : le cube à gauche, le visiteur à droite */
const C_GAG: Cam = { pos: [CX + 0.74, 0.48, 2.12], target: [CX + 0.8, 0.4, ZC - 0.1], fov: 37.5, bokeh: 1.3 };
const C_FIN: Cam = { pos: [CX + 0.78, 0.48, 2.06], target: [CX + 0.85, 0.4, ZC - 0.1], fov: 36.6, bokeh: 1.3 };
export function camS04(f: number): Cam {
  const c = camKeys(f, [[S.from, C_DEBUT], [RECADRE[0], C_DEMO, E.linear], [RECADRE[1], C_GAG, E.inOut], [S.to, C_FIN, E.linear]]);
  // la rafale bouscule un peu la caméra
  const souffle = envRafale(f - PIC);
  const d: V3 = [0.006 * noise('s04x', f / 21) - 0.012 * souffle * Math.sin(f * 0.8), 0.005 * noise('s04y', f / 17) + 0.006 * souffle * Math.sin(f * 1.3), 0];
  return { ...c, pos: [c.pos[0] + d[0], c.pos[1] + d[1], c.pos[2]], target: [c.target[0] + d[0], c.target[1] + d[1], c.target[2]] };
}

// ——— le vent ———
/** force de la rafale, t = images depuis son sommet : elle arrive vite, tient, retombe */
function envRafale(t: number): number {
  if (t < -10) return 0;
  if (t < 0) return E.out((t + 10) / 10);
  if (t < 7) return 1;
  return Math.exp(-(t - 7) / 7);
}
/** le front de la rafale avance de la droite vers la gauche (3 images par mètre) */
const retard = (x: number) => (CX + 1.5 - x) * 3;
const plie = (f: number) => (t: Touffe): number => {
  const tl = f - PIC - retard(t.x);
  const env = envRafale(tl);
  const base = 4 * Math.sin(f / 13 + t.x * 0.9 + t.z * 0.6);
  // les touffes où tombe la boulette : elles s'écartent et frémissent
  const d = Math.hypot(t.x - (CX - 1.02), t.z - ZC);
  const choc = d < 0.6 ? (1 - d / 0.6) * wobble(f, CHOC, 34, 3.2, 4.5) : 0;
  // retour élastique après la rafale
  const retour = tl > 7 ? -9 * Math.exp(-(tl - 7) / 9) * Math.sin((tl - 7) * 0.5) : 0;
  return base + env * (58 + 7 * Math.sin(f * 1.15 + t.graine)) + retour + choc;
};

// ——— les herbes (le semis fixe du bush est coupé dans ce plan : tout ce qui est à l'image plie au vent) ———
const CAM = C_DEBUT.pos;
const TOUFFES: Touffe[] = (() => {
  const out: Touffe[] = [];
  const versSeg = (x: number, z: number, a: V3, b: V3) => {
    const vx = b[0] - a[0], vz = b[2] - a[2];
    const t = sat(((x - a[0]) * vx + (z - a[2]) * vz) / (vx * vx + vz * vz));
    return Math.hypot(x - a[0] - vx * t, z - a[2] - vz * t);
  };
  const sortie2: V3 = [ARRET2[0] + 4, 0, ARRET2[2] - 0.6];
  let n = 0;
  // le pré autour de la pierre et derrière elle (hors sentier)
  const PASG = 0.34;
  for (let gz = -22; gz <= 0; gz++)
    for (let gx = -12; gx <= 14; gx++) {
      n++;
      const x = CX + (gx + hash2(gx, gz, 2101) * 0.9 - 0.45) * PASG, z = (gz + hash2(gx, gz, 2102) * 0.9) * PASG;
      const recul = CAM[2] - z;
      if (Math.abs(x - AXE - 0.3) > 0.3 * recul + 0.75) continue;
      if (hash2(gx, gz, 2103) > 0.6) continue;
      // ni sur la pierre, ni sur le sentier, ni sur le chemin du second wombat, ni dans la course de la boulette
      if (((x - CX) / 1.0) ** 2 + ((z - B.centre[2]) / 0.68) ** 2 < 1) continue;
      const dS = distSentier(x, z);
      if (dS < 1.0) continue;
      if (versSeg(x, z, DEPART2, ARRET2) < 0.5 || versSeg(x, z, ARRET2, sortie2) < 0.55) continue;
      if (Math.abs(z - ZC) < 0.22 && x < CX - 0.8) continue;
      // devant la pierre : herbe rase (elle ne doit rien cacher) ; derrière et sur les côtés : plus haute
      const devant = z > B.centre[2] + 0.5;
      const h = devant ? 0.08 + 0.07 * hash2(gx, gz, 2104) : Math.min(0.4, 0.17 + (dS - 1) * 0.07) * (0.7 + 0.7 * hash2(gx, gz, 2104));
      out.push({ x, z, h, graine: n, brins: z < -3 ? 5 : 6, simple: z < -3.4 });
    }
  // le premier plan (triché sur le sentier) : des touffes floues qui meublent le bas du cadre, plus basses vers la pierre
  for (let k = 0; k < 34; k++) {
    const recul = 1.0 + 1.5 * Math.pow(hash2(k, 1, 2106), 0.8);
    const lat = hash2(k, 2, 2106) * 2 - 1;
    const x = CX + 0.4 + lat * (0.3 * recul + 0.45), z = CAM[2] - recul;
    out.push({ x, z, h: (0.12 + 0.13 * hash2(k, 3, 2106)) * (recul > 1.9 ? 0.6 : 1), graine: 7000 + k, brins: 9, epais: 0.45 });
  }
  // les hautes herbes au pied gauche de la pierre : la boulette y disparaît
  for (let k = 0; k < 14; k++) {
    const devant = k < 9;
    out.push({ x: CX - 0.84 - 0.42 * hash2(k, 1, 2105) - (devant ? 0.05 : 0), z: devant ? ZC + 0.17 + 0.3 * hash2(k, 2, 2105) : ZC - 0.24 - 0.3 * hash2(k, 2, 2105), h: 0.4 + 0.24 * hash2(k, 3, 2105), graine: 5000 + k, brins: 8, sourde: true });
  }
  return out;
})();

// ——— les feuilles emportées par la rafale ———
const FEUILLES = Array.from({ length: 15 }, (_, i) => ({
  depart: -11 + Math.floor(hash2(i, 1, 2110) * 18),
  duree: 15 + Math.floor(hash2(i, 2, 2110) * 9),
  y: 0.12 + 1.15 * hash2(i, 3, 2110),
  z: ZC - 1.6 + 5.2 * hash2(i, 4, 2110),
  couleur: ['#b9c08f', '#d8c98a', '#9fb394', '#e3d7a4'][i % 4],
}));
const Feuilles: React.FC<{ f: number }> = ({ f }) => (
  <>
    {FEUILLES.map((fe, i) => {
      const t = f - PIC - fe.depart;
      if (t < 0 || t > fe.duree) return null;
      const u = t / fe.duree;
      const x = CX + 2.1 - 4.4 * u;
      return (
        <Joint key={i} at={[x, fe.y + 0.1 * Math.sin(u * 9 + i) - 0.12 * u, fe.z]} rot={[t * 31 + i * 40, t * 17, t * 43]}>
          <Box size={[0.085, 0.012, 0.045]} color={fe.couleur} />
        </Joint>
      );
    })}
  </>
);
/** la feuille qui se plaque contre le cube, bat, puis passe par-dessus : lui ne bouge pas */
const FeuilleCollee: React.FC<{ f: number }> = ({ f }) => {
  const t = f - (PIC - 7);
  if (t < 0 || t > 36) return null;
  const face = CUBE[0] + COTE / 2 + 0.012;
  let p: V3, rot: V3;
  if (t < 7) {
    const u = t / 7;
    p = [CX + 1.55 + (face - CX - 1.55) * u, CUBE[1] + 0.32 - (0.32 - COTE * 0.55) * u + 0.05 * Math.sin(u * 7) * (1 - u), CUBE[2] + 0.02];
    rot = [t * 40, t * 22, t * 50];
  } else if (t < 19) {
    // plaquée contre la face droite du cube, elle bat au vent
    p = [face, CUBE[1] + COTE * 0.55 + 0.006 * Math.sin(t * 2.2), CUBE[2] + 0.02];
    rot = [0, 0, 90 + 16 * Math.sin(t * 2.4)];
  } else {
    const u = (t - 19) / 17;
    p = [face - 0.25 * u - 2.2 * u * u, CUBE[1] + COTE * 0.55 + 0.42 * Math.sin(Math.min(1, u * 2.2) * Math.PI * 0.5) - 0.25 * u * u, CUBE[2] + 0.02 + 0.3 * u];
    rot = [(t - 19) * 37, (t - 19) * 19, 90 + (t - 19) * 44];
  }
  return (
    <Joint at={p} rot={rot}>
      <Box size={[0.1, 0.012, 0.055]} color="#d8c98a" />
    </Joint>
  );
};

/** nuit de lune claire du bush, la pierre un peu plus détachée du fond */
const LOOK: Look = { ...RB.looks.nuit, sunIntensity: 2.8, vignette: 0.44 };

export const PlanS04: React.FC<{ f: number; camEssai?: Cam }> = ({ f, camEssai }) => {
  const cam = camEssai ?? camS04(f);
  const b = boulette(f);
  const dessus = project(cam, [DESSUS_CUBE[0], DESSUS_CUBE[1] + 0.03, DESSUS_CUBE[2]], W, H);
  const w2 = wombat2(f);
  return (
    <AbsoluteFill>
      <Stage width={W} height={H} cam={cam} look={LOOK} frame={f} shadowSize={8} shadowCenter={[CX, 0, ZC - 0.5]}>
        <Bush lumiere="nuit" semis={false} />
        <Herbes touffes={TOUFFES} plie={plie(f)} />
        <Boulette position={b.c} roule={b.roule} direction={[-1, 0]} rayon={R} echelle={b.echelle} />
        <Bouffee at={[CHUTE.etats[Math.max(0, CHOC - BORD)].c[0], 0, ZC + 0.05]} t={f - CHOC} />
        <Cube position={CUBE} lacet={-9} graine={3} cote={COTE} />
        <Feuilles f={f} />
        <FeuilleCollee f={f} />
        {f >= DEBUT2 ? <Wombat {...w2} /> : null}
        <Eclats at={[NEZ2[0] + 0.14, 0.95, NEZ2[2] - 0.1]} t={f - SURSAUT} n={5} rayon={0.26} taille={0.04} couleur="#ffffff" graine={9} plat />
        {/* appoints : une touche chaude sur le dessus de la pierre (boulette et cube se détachent), une lueur froide pour le visage du visiteur */}
        <pointLight position={[b.c[0] + 0.12, b.c[1] + 0.55, ZC + 0.75]} color="#fff0d8" intensity={2.6 * b.echelle} distance={1.9} decay={1.6} />
        <pointLight position={[CUBE[0] + 0.1, 1.2, ZC + 1.3]} color="#ffe2bc" intensity={1.5} distance={2.6} decay={1.7} />
        <pointLight position={[CX + 1.5, 1.0, ZC + 1.9]} color="#cfdcff" intensity={1.1} distance={4.2} decay={1.5} />
      </Stage>
      <SeparateurMoities f={f} debut={SEPARE} fin={RELEVE} x={W / 2} haut={236} bas={1176} />
      <EtiquetteSurtitre f={f} x={dessus.x} y={dessus.y} lignes={TEXTES.S04.lignes} px={7} largeurMax={340} entree="pop" pointe debut={ETIQ - ETIQUETTE_IMPACT} />
    </AbsoluteFill>
  );
};
