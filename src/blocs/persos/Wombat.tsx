import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Box, Joint, squash } from '../kit/rig';
import type { V3 } from '../kit/camera';
import { Cubes } from '../pyramide/objets/pave';
import { GW, deplacementWombat, poseWombat } from './wombat/poses';
import type { ActionWombat, EtapeWombat, OptionsWombat, Pose } from './wombat/poses';
import { COULEURS_POUSSIERE_WOMBAT, poussiereWombat } from './wombat/poussiere';
import {
  COUPE_CADRE,
  PAL_WOMBAT,
  coupeTex,
  faceTex,
  joueTex,
  langueTex,
  machoireTex,
  museauCoteTex,
  museauTex,
  oeilCoteTex,
  oeilTex,
  oreilleTex,
  palaisTex,
  patteTex,
  pelageTex,
  piedTex,
  truffeDessusTex,
  truffeTex,
} from './wombat/textures';

// Wombat commun en blocs : rond, trapu, court sur pattes, sans queue, museau large à truffe carrée, petites oreilles
// rondes, pelage brun-gris chaud, grand visage pixel (yeux noirs brillants en relief, sourcils, joues qui rougissent).
// Tout est piloté par l'image locale f (fonction pure). Notice : notices/wombat.md.

export type { ActionWombat, OptionsWombat, EtapeWombat, Deplacement as DeplacementWombat, Pose as PoseWombat, EtapesPiedestal } from './wombat/poses';
export {
  GW as GEOMETRIE_WOMBAT,
  TROT_CYCLE,
  TROT_VITESSE,
  MACHONNE,
  PIEDESTAL,
  PIEDESTAL_DISTANCE,
  PIEDESTAL_AVANCE,
  etapesPiedestal,
  cabrePiedestal,
  INNOCENT,
  RENIFLE_CYCLE,
  APPLAUDIT,
  BAILLE,
  TERRIER,
  arriveeTerrier,
  poseWombat,
  deplacementWombat,
} from './wombat/poses';
export { COULEURS_POUSSIERE_WOMBAT, poussiereWombat } from './wombat/poussiere';
export { PAL_WOMBAT } from './wombat/textures';

const [TW, TH, TD] = GW.tete;
const [MW, MH, MD] = GW.museau;
const HAUT_M = MH * 0.68;
const BAS_M = MH - HAUT_M;
/** Distance entre le pivot et le point (derrière lui) où apparaît un cube. */
export const CUBE_DERRIERE = 0.85;

type Skins = ReturnType<typeof makeSkins>;
function makeSkins() {
  const oreille = oreilleTex(false);
  const patte = patteTex();
  const piedCote = piedTex('cote');
  return {
    thorax: { px: pelageTex('flanc', 12, 16, { ventre: 5 }), nx: pelageTex('flanc2', 12, 16, { ventre: 5 }), py: pelageTex('garrot', 22, 16, { dos: 16 }), ny: pelageTex('ventre', 21, 16, { clair: true }), pz: pelageTex('poitrail', 21, 20, { ventre: 11 }), nz: pelageTex('milieu', 21, 20) },
    croupe: { px: pelageTex('hanche', 15, 17, { ventre: 4 }), nx: pelageTex('hanche2', 15, 17, { ventre: 4 }), py: pelageTex('reins', 24, 15, { dos: 15 }), ny: pelageTex('ventre2', 22, 15, { clair: true }), pz: pelageTex('milieu2', 22, 21), nz: pelageTex('fesses', 22, 17, { ventre: 3 }) },
    gradin: { py: pelageTex('dos', 18, 12, { dos: 12 }) },
    gradinCote: pelageTex('gradin', 14, 2),
    poitrail: pelageTex('poitrail2', 20, 7, { clair: true }),
    cou: pelageTex('cou', 4, 10),
    fesses: pelageTex('rond', 20, 14),
    joue: pelageTex('bajoue', 8, 7),
    joueAvant: pelageTex('pommette', 4, 6, { clair: true }),
    tete: { pz: faceTex(), px: joueTex(false), nx: joueTex(true), py: pelageTex('crane', 20, 13, { dos: 13 }), ny: pelageTex('gorge', 20, 13, { clair: true }), nz: pelageTex('nuque', 20, 16) },
    crane: { py: pelageTex('crane2', 15, 8, { dos: 8 }) },
    museauCote: museauCoteTex(),
    palais: palaisTex(),
    machoire: { pz: machoireTex(), py: langueTex() },
    truffe: { pz: truffeTex(), py: truffeDessusTex() },
    truffeCote: truffeDessusTex(),
    oreille: { pz: oreilleTex(true), px: oreille, nx: oreille, py: oreille, ny: oreille, nz: oreille },
    patte,
    pied: { pz: piedTex('avant'), px: piedCote, nx: piedCote, py: piedCote, nz: piedCote, ny: piedTex('dessous') },
  };
}

// ————————————————————————————— petites matières à part (lueurs, joues, planche) —————————————————————————————
const lueurs = new Map<string, THREE.MeshStandardMaterial>();
function lueur(couleur: string, force: number): THREE.MeshStandardMaterial {
  const cle = `${couleur}/${force}`;
  let m = lueurs.get(cle);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: couleur, emissive: couleur, emissiveIntensity: force, roughness: 0.7 });
    lueurs.set(cle, m);
  }
  return m;
}
const cubeUnite = new THREE.BoxGeometry(1, 1, 1);
const hex2 = (v: number) => Math.round(v).toString(16).padStart(2, '0');
/** Mélange de deux couleurs '#rrggbb', par crans de 1/8 (peu de matières en cache). */
function teinte(a: string, b: string, t: number): string {
  const k = Math.round(Math.min(1, Math.max(0, t)) * 8) / 8;
  const c = (i: number) => parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k;
  return `#${hex2(c(1))}${hex2(c(3))}${hex2(c(5))}`;
}

const Patte: React.FC<{ at: V3; sx: number; a: number; aMonde: number; e: number; pied: number; etincelle: number; sk: Skins }> = ({ at, sx, a, aMonde, e, pied, etincelle, sk }) => (
  <Joint at={at} rot={[-a, 0, sx * e]}>
    <Box size={[0.16, 0.2, 0.18]} at={[0, -0.04, 0]} skin={sk.patte} />
    {/* le pied reste à plat quoi que fasse la patte (sauf `pied`) */}
    <Joint at={[0, -0.135, 0]} rot={[aMonde - pied, 0, -sx * e * 0.6]}>
      <Box size={[0.175, 0.055, 0.22]} at={[0, -0.008, 0.02]} skin={sk.pied} />
    </Joint>
    {/* éclats du claquement de pattes */}
    {etincelle > 0.02
      ? [-50, 0, 50].map((ang) => (
          <Joint key={ang} at={[-sx * 0.09, -0.14, 0.02]} rot={[ang, 0, 0]}>
            <mesh geometry={cubeUnite} position={[0, 0, 0.16 + 0.1 * (1 - etincelle)]} scale={[0.028, 0.028, 0.1 * etincelle]} material={lueur('#fff2b8', 0.9)} />
          </Joint>
        ))
      : null}
  </Joint>
);

const C_HERBE = PAL_WOMBAT.herbe;
/** Brins d'herbe qui dépassent de la gueule : ils s'agitent avec la mâchoire et raccourcissent à mesure qu'il mange. */
const Herbe: React.FC<{ p: Pose }> = ({ p }) => {
  const brins: [number, number, number, number][] = [
    // [x, angle d'éventail, longueur relative, indice de couleur]
    [-0.085, 62, 1, 0],
    [-0.05, 28, 0.8, 1],
    [-0.012, -8, 0.62, 3],
    [0.03, -30, 0.9, 2],
    [0.075, -58, 0.72, 0],
    [0.055, -44, 1.05, 1],
  ];
  const balance = p.machoireX * 900;
  return (
    <>
      {brins.map(([x, ang, lg, c], i) => {
        const l = 0.19 * lg * p.herbe;
        return (
          <Joint key={i} at={[x, -0.004, MD / 2 - 0.02]} rot={[62 + (i % 2 ? 9 : -6) + p.machoire * 0.5, 0, ang + balance * (i % 2 ? 1 : 0.6)]}>
            <Box size={[0.022, l, 0.022]} at={[0, l / 2, 0]} color={C_HERBE[c]} />
            {/* petit épi au bout des plus longs */}
            {lg > 0.85 ? <Box size={[0.034, 0.04, 0.034]} at={[0, l + 0.012, 0]} color={PAL_WOMBAT.herbe[2]} /> : null}
          </Joint>
        );
      })}
    </>
  );
};

const Tete: React.FC<{ p: Pose; sk: Skins }> = ({ p, sk }) => {
  const c = GW.teteC;
  const faceZ = c[2] + TD / 2;
  const { ouv, forme, taille } = p.yeux;
  const gx = Math.max(-1, Math.min(1, Math.round(p.yeux.gx))), gy = Math.max(-1, Math.min(1, Math.round(p.yeux.gy)));
  const cote = 0.118 * taille;
  const prof = 0.075;
  const oeilY = c[1] + 0.06;
  const mY = c[1] - TH / 2 + MH / 2 + 0.004, mZ = faceZ + MD / 2 - 0.006;
  const museau = museauTex(p.bouche);
  const skMuseau = { pz: museau, px: sk.museauCote, nx: sk.museauCote, py: sk.museauCote, nz: sk.museauCote, ny: sk.palais };
  const rouge = teinte(PAL_WOMBAT.pelage[0], PAL_WOMBAT.rouge, p.rouge);
  const n = p.truffe;
  return (
    <>
      <Box size={[TW, TH, TD]} at={c} skin={sk.tete} />
      {/* dessus du crâne arrondi */}
      <Box size={[TW - 0.1, 0.035, TD - 0.07]} at={[0, c[1] + TH / 2 + 0.017, c[2] - 0.005]} skin={sk.crane} fallback={sk.gradinCote} />
      {/* bajoues rondes (la tête est plus large que le cou) et pommettes claires de part et d'autre du museau */}
      {[1, -1].map((sx) => (
        <group key={sx}>
          <Box size={[0.13, 0.16, 0.2]} at={[sx * (TW / 2 - 0.035), c[1] - 0.115, faceZ - 0.078]} skin={{ pz: sk.joueAvant }} fallback={sk.joue} />
        </group>
      ))}
      {/* museau large : lèvre du haut fixe, truffe carrée qui palpite, mâchoire articulée */}
      <Joint at={[0, mY, mZ]} scale={[p.museau, 1 + (p.museau - 1) * 0.6, 1 + (p.museau - 1) * 0.5]}>
        <Box size={[MW, HAUT_M, MD]} at={[0, MH / 2 - HAUT_M / 2, 0]} skin={skMuseau} />
        <Joint at={[0, MH / 2 - 0.036, MD / 2 + 0.008]} scale={[1 + 0.14 * n, 1 + 0.1 * n, 1]}>
          <Box size={[0.16, 0.096, 0.045]} skin={sk.truffe} fallback={sk.truffeCote} />
        </Joint>
        {/* incisives : cachées dans la mâchoire tant qu'elle est fermée */}
        <Box size={[0.06, 0.03, 0.014]} at={[0, MH / 2 - HAUT_M - 0.013, MD / 2 - 0.016]} color={PAL_WOMBAT.dent} />
        <Joint at={[p.machoireX, MH / 2 - HAUT_M, -MD / 2 + 0.012]} rot={[p.machoire, 0, 0]}>
          <Box size={[MW - 0.035, BAS_M, MD - 0.012]} at={[0, -BAS_M / 2, (MD - 0.012) / 2]} skin={sk.machoire} fallback={sk.museauCote} />
        </Joint>
        {p.herbe > 0.03 ? (
          <Joint at={[p.machoireX * 0.6, MH / 2 - HAUT_M, 0]}>
            <Herbe p={p} />
          </Joint>
        ) : null}
      </Joint>
      {/* yeux en relief : grande pupille brillante, paupière qui descend, sourcil mobile ; joues qui rougissent */}
      {[1, -1].map((sx, i) => {
        // l'œil fait le coin de la tête : il se lit de face, de trois quarts ET de profil
        const x = sx * (TW / 2 - cote / 2 + 0.012);
        const hPaup = cote * (1 - ouv);
        const s = p.sourcils[i];
        const flanc = oeilCoteTex(forme);
        return (
          <group key={sx}>
            <Box size={[cote, cote, prof]} at={[x, oeilY, faceZ - prof / 2 + 0.014]} skin={{ pz: oeilTex(forme, gx, gy, forme !== 'rond' && sx > 0), px: flanc, nx: flanc }} color={PAL_WOMBAT.paupiere} />
            {forme === 'rond' && ouv < 0.97 ? <Box size={[cote + 0.012, hPaup + 0.008, prof + 0.01]} at={[x + sx * 0.004, oeilY + cote / 2 - hPaup / 2 + 0.004, faceZ - prof / 2 + 0.016]} color={PAL_WOMBAT.paupiere} /> : null}
            {/* trait des cils au bord de la paupière : un œil fermé reste un œil, pas un trou dans le visage */}
            {forme === 'rond' && ouv < 0.6 ? <Box size={[cote + 0.016, 0.02, prof + 0.014]} at={[x + sx * 0.004, oeilY + cote / 2 - hPaup + 0.004, faceZ - prof / 2 + 0.016]} color={PAL_WOMBAT.trait} /> : null}
            <Joint at={[x - sx * 0.01, oeilY + cote / 2 + 0.026 + s.y, faceZ + 0.012]} rot={[0, 0, sx * s.r]}>
              <Box size={[0.105, 0.024, 0.022]} color={PAL_WOMBAT.sourcil} />
            </Joint>
            {p.rouge > 0.06 ? <Box size={[0.085, 0.05, 0.008]} at={[sx * 0.2, c[1] - 0.075, faceZ + 0.024]} color={rouge} /> : null}
          </group>
        );
      })}
      {/* petites oreilles rondes */}
      {[1, -1].map((sx, i) => (
        <Joint key={sx} at={[sx * 0.2, c[1] + TH / 2 - 0.02, c[2] - 0.05]} rot={[p.oreilles[i].p, 0, -sx * p.oreilles[i].o]}>
          <Box size={[0.125, 0.115, 0.06]} at={[0, 0.05, 0]} skin={sk.oreille} />
        </Joint>
      ))}
    </>
  );
};

const Corps: React.FC<{ p: Pose; sk: Skins }> = ({ p, sk }) => {
  const sq = squash(p.s);
  // la tête ne subit qu'une partie de l'écrasement : le visage reste lisible
  const teteScale: V3 = [sq[0] ** -0.6, sq[1] ** -0.6, sq[2] ** -0.6];
  const respire = 1 + 0.025 * p.respire;
  const zs = [GW.avantZ, GW.avantZ, GW.arriereZ, GW.arriereZ];
  const TX = GW.thorax[0];
  const [CX, , CZ] = GW.croupe;
  const DZ = GW.croupeC[2] - GW.taille[2];
  return (
    <Joint at={[p.pos[0], p.pos[1] + GW.hancheY, p.pos[2] + p.pivotZ]} rot={[p.pitch, p.lacet, p.roll]}>
      <Joint at={[0, -GW.hancheY, -p.pivotZ]}>
        {/* thorax (il respire) */}
        <Joint at={GW.thoraxC} scale={[respire, 1 + 0.012 * p.respire, 1]}>
          {/* tonneau en gradins jointifs : flancs, épaules adoucies, dos bombé ; devant, un cou plus étroit que la tête */}
          <Box size={[TX, 0.4, 0.3]} at={[0, -0.05, -0.05]} skin={sk.thorax} />
          <Box size={[0.5, 0.16, 0.1]} at={[0, -0.17, 0.15]} skin={sk.poitrail} />
          <Box size={[0.42, 0.26, 0.1]} at={[0, 0.04, 0.15]} skin={sk.cou} />
          <Box size={[0.5, 0.06, 0.32]} at={[0, 0.18, -0.06]} skin={sk.gradin} fallback={sk.gradinCote} />
          <Box size={[0.4, 0.05, 0.29]} at={[0, 0.235, -0.075]} skin={sk.gradin} fallback={sk.gradinCote} />
          <Box size={[0.26, 0.03, 0.25]} at={[0, 0.275, -0.095]} skin={sk.gradin} fallback={sk.gradinCote} />
        </Joint>
        {/* la croupe, large et ronde, roule à part */}
        <Joint at={[GW.taille[0] + p.croupe.x, GW.taille[1], GW.taille[2]]} rot={[0, p.croupe.lacet, p.croupe.roll]}>
          <Box size={[CX, 0.42, CZ]} at={[0, -0.05, DZ]} skin={sk.croupe} />
          <Box size={[0.54, 0.07, CZ - 0.02]} at={[0, 0.195, DZ + 0.01]} skin={sk.gradin} fallback={sk.gradinCote} />
          <Box size={[0.44, 0.05, CZ - 0.07]} at={[0, 0.255, DZ + 0.025]} skin={sk.gradin} fallback={sk.gradinCote} />
          <Box size={[0.3, 0.025, CZ - 0.15]} at={[0, 0.2925, DZ + 0.04]} skin={sk.gradin} fallback={sk.gradinCote} />
          {/* croupe ronde : deux gradins à l'arrière */}
          <Box size={[0.52, 0.34, 0.02]} at={[0, -0.05, DZ - CZ / 2 - 0.01]} skin={sk.fesses} />
          <Box size={[0.4, 0.24, 0.012]} at={[0, -0.05, DZ - CZ / 2 - 0.026]} skin={sk.fesses} />
        </Joint>
        {p.pattes.map((j, i) => (
          <Patte key={i} at={[(i % 2 ? -1 : 1) * GW.patteX, GW.hancheY + j.y, zs[i]]} sx={i % 2 ? -1 : 1} a={j.a + p.pitch} aMonde={j.a} e={j.e} pied={j.pied} etincelle={i === 0 ? p.etincelle : 0} sk={sk} />
        ))}
        <Joint at={[GW.cou[0] + p.teteX, GW.cou[1], GW.cou[2] + p.teteZ]} rot={[p.tete[0] - p.pitch, p.tete[1], p.tete[2]]} scale={teteScale}>
          <Tete p={p} sk={sk} />
        </Joint>
      </Joint>
    </Joint>
  );
};

// ————————————————————————————— notes du sifflotement —————————————————————————————
const NOTE_VIE = 26;
const NOTE_PERIODE = 11;
/** Croches en petits pavés clairs qui montent de la bouche en se balançant (repère du wombat, après déplacement). */
const Notes: React.FC<{ age: number; bouche: V3 }> = ({ age, bouche }) => {
  if (age < 0) return null;
  const notes: React.ReactNode[] = [];
  for (let n = Math.max(0, Math.floor((age - NOTE_VIE) / NOTE_PERIODE)); n * NOTE_PERIODE + 4 <= age; n++) {
    const t = age - (n * NOTE_PERIODE + 4);
    if (t > NOTE_VIE) continue;
    const u = t / NOTE_VIE;
    const k = Math.min(1, t / 3) * (u > 0.75 ? (1 - u) / 0.25 : 1);
    const cote = n % 2 ? 1 : -1;
    const x = bouche[0] + cote * (0.05 + 0.16 * u) + 0.04 * Math.sin(t / 3 + n);
    const y = bouche[1] + 0.06 + 0.55 * u ** 0.8;
    const z = bouche[2] + 0.06 + 0.1 * u;
    const m = lueur(PAL_WOMBAT.note, 1.1);
    const e = 0.075 * k * (n % 3 === 0 ? 1.2 : 1);
    notes.push(
      <group key={n} position={[x, y, z]} rotation={[0, 0, (cote * 14 + 10 * Math.sin(t / 4)) * (Math.PI / 180)]} scale={e}>
        <mesh geometry={cubeUnite} position={[0, 0, 0]} scale={[1.1, 0.8, 0.5]} material={m} />
        <mesh geometry={cubeUnite} position={[0.42, 0.85, 0]} scale={[0.26, 1.7, 0.4]} material={m} />
        <mesh geometry={cubeUnite} position={[0.75, 1.5, 0]} scale={[0.7, 0.4, 0.4]} material={m} />
      </group>,
    );
  }
  return <>{notes}</>;
};

// ————————————————————————————— planche en coupe —————————————————————————————
/**
 * Boîte intérieure de la planche en coupe, dans le repère du wombat à taille 1 : [y, z] dans le plan x = 0
 * (z > 0 vers le nez). Le tube digestif se dessine entre `bouche` et `arriere`, replié dans `ventre`.
 */
export const COUPE_WOMBAT = {
  bouche: { y: 0.305, z: 0.5 },
  gorge: { y: 0.4, z: 0.24 },
  ventre: { yMin: 0.25, yMax: 0.62, zMin: -0.47, zMax: 0.15 },
  arriere: { y: 0.3, z: -0.5 },
  /** épaisseur du contour sombre, à ne pas recouvrir */
  contour: 0.03,
};
const coupeMats = new Map<THREE.Texture, THREE.MeshStandardMaterial>();
function coupeMat(t: THREE.Texture) {
  let m = coupeMats.get(t);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 0, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.22 });
    coupeMats.set(t, m);
  }
  return m;
}
const planGeo = new THREE.PlaneGeometry(1, 1);
/** La planche : silhouette de profil dans le plan médian (x = 0), elle cligne, respire et remue une oreille. */
const Planche: React.FC<{ f: number; graine: string }> = ({ f, graine }) => {
  const p = poseWombat('repos', f, graine);
  const clin = p.yeux.ouv < 0.5;
  const oreille = Math.abs(p.oreilles[0].p) > 9;
  const l = COUPE_CADRE.zMax - COUPE_CADRE.zMin, h = COUPE_CADRE.yMax - COUPE_CADRE.yMin;
  return (
    <group scale={[1, 1 + 0.012 * p.respire, 1]}>
      <mesh geometry={planGeo} material={coupeMat(coupeTex(clin, oreille))} position={[0, COUPE_CADRE.yMin + h / 2, (COUPE_CADRE.zMax + COUPE_CADRE.zMin) / 2]} rotation={[0, Math.PI / 2, 0]} scale={[l, h, 1]} />
    </group>
  );
};

export type WombatProps = OptionsWombat & {
  /** image LOCALE de l'action (0 = début) */
  f: number;
  /**
   * 'repos' (vivant) · 'machonne' (touffe d'herbe) · 'trottine' (avance en se dandinant) · 'piedestal' (pose les pattes
   * avant, s'y tient, redescend, air satisfait) · 'innocent' (sifflote le nez en l'air, puis regarde par-dessus l'épaule) ·
   * 'camera' (regard caméra) · 'renifle' · 'perplexe' · 'gene' · 'applaudit' (assis) · 'baille' · 'terrier' (demi-tour, s'éloigne)
   */
  action?: ActionWombat;
  /** enchaînement d'actions : [[image de début, action, options ?], …] ; remplace `action` (fondu de 5 images entre deux étapes) */
  suite?: EtapeWombat[];
  /** pivot au sol, sous le milieu du corps */
  at?: V3;
  /** rotation autour de Y en degrés (0 = regarde +Z) */
  yaw?: number;
  /** échelle (1 = 1,1 de long, 0,7 au garrot, 0,6 de large) */
  taille?: number;
  /** décale les micro-mouvements (clignements, oreilles, truffe) */
  graine?: string;
  /** impose le regard : [x, y] dans −1..1 (x > 0 vers +X local, y > 0 vers le haut) ; tourne aussi un peu la tête */
  regard?: [number, number];
  /** touffe d'herbe dans la gueule : par défaut seulement pendant 'machonne' ; true / false pour l'imposer */
  herbe?: boolean;
  /** hauteur de la surface derrière lui où apparaît le cube (0 = le sol ; 0,35 = une pierre plate) : ne sert qu'au repère `cube` */
  cubeSur?: number;
  /**
   * version « planche d'école en coupe » : true (ou 1) = silhouette de profil claire à contour net, dans son plan médian,
   * immobile (elle cligne, respire, remue une oreille). Un nombre entre 0 et 1 fait la transition : le wombat en volume
   * s'aplatit puis devient la planche.
   */
  coupe?: boolean | number;
  /** couleurs de la poussière, ou false pour la couper */
  poussiere?: string[] | false;
};

const niveauCoupe = (c: WombatProps['coupe']) => (c === true ? 1 : c ? Math.min(1, Math.max(0, c)) : 0);
const actionDe = (props: Pick<WombatProps, 'action' | 'suite'>): ActionWombat | EtapeWombat[] => (props.suite && props.suite.length ? props.suite : (props.action ?? 'repos'));
const optionsDe = (p: OptionsWombat): OptionsWombat => ({ cote: p.cote, phase: p.phase, piedestal: p.piedestal, tenue: p.tenue, recule: p.recule, epaule: p.epaule, cap: p.cap, hauteur: p.hauteur, tourne: p.tourne, distance: p.distance, enfonce: p.enfonce });

function poseDe(props: WombatProps): Pose {
  const { f, graine = 'wombat', regard, herbe } = props;
  const p = poseWombat(actionDe(props), f, graine, optionsDe(props));
  if (regard) {
    p.yeux.gx = regard[0] * 1.5;
    p.yeux.gy = regard[1] * 1.5;
    p.tete = [p.tete[0] - regard[1] * 12, p.tete[1] + regard[0] * 24, p.tete[2]];
  }
  if (herbe === true) p.herbe = Math.max(p.herbe, 0.8);
  if (herbe === false) p.herbe = 0;
  return p;
}

export const Wombat: React.FC<WombatProps> = (props) => {
  const { f, at = [0, 0, 0], yaw = 0, taille = 1, graine = 'wombat', poussiere = COULEURS_POUSSIERE_WOMBAT } = props;
  const sk = useMemo(makeSkins, []);
  const k = niveauCoupe(props.coupe);
  if (k >= 1) {
    return (
      <Joint at={at} rot={[0, yaw, 0]} scale={taille}>
        <Planche f={f} graine={graine} />
      </Joint>
    );
  }
  const action = actionDe(props);
  const o = optionsDe(props);
  const p = poseDe(props);
  const dep = deplacementWombat(action, f, o);
  const { tete } = chaines(p);
  const bouche = point(new THREE.Matrix4().makeScale(...squash(p.s)).multiply(tete), BOUCHE_LOCALE);
  // transition vers la planche : le volume s'aplatit sur son plan médian, puis la planche le remplace (petit rebond)
  const plat = k > 0 ? 1 - 0.95 * Math.min(1, k / 0.6) ** 2 : 1;
  const planche = k > 0.6 ? 1 + 0.12 * Math.sin(((k - 0.6) / 0.4) * Math.PI) : 0;
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={taille}>
      {poussiere && k === 0 ? <Cubes cubes={poussiereWombat(action, f, o, poussiere)} lueur={0.05} /> : null}
      <Joint at={dep.pos} rot={[0, dep.lacet, 0]}>
        {planche ? (
          <Joint scale={[1, planche, planche]}>
            <Planche f={f} graine={graine} />
          </Joint>
        ) : (
          <Joint scale={[plat, 1, 1]}>
            <Joint scale={squash(p.s)}>
              <Corps p={p} sk={sk} />
            </Joint>
            <Notes age={p.notes} bouche={bouche} />
          </Joint>
        )}
      </Joint>
    </Joint>
  );
};

// ————————————————————————————— repères MONDE (caméra, calques 2D, objets à accrocher) —————————————————————————————
const rad = (d: number) => (d * Math.PI) / 180;
const T = (v: V3) => new THREE.Matrix4().makeTranslation(v[0], v[1], v[2]);
const R = (r: V3) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rad(r[0]), rad(r[1]), rad(r[2]), 'YXZ'));
const S = (s: V3) => new THREE.Matrix4().makeScale(s[0], s[1], s[2]);
const chaine = (...ms: THREE.Matrix4[]) => ms.reduce((a, b) => a.clone().multiply(b), new THREE.Matrix4());
function point(m: THREE.Matrix4, v: V3 = [0, 0, 0]): V3 {
  return new THREE.Vector3(...v).applyMatrix4(m).toArray() as V3;
}
/** Bouche dans le repère de la tête. */
const BOUCHE_LOCALE: V3 = [0, GW.teteC[1] - TH / 2 + BAS_M + 0.004, GW.teteC[2] + TD / 2 + MD];
/** Matrices du corps et de la tête dans le repère du wombat (sans écrasement, sans déplacement). */
function chaines(p: Pose): { corps: THREE.Matrix4; tete: THREE.Matrix4 } {
  const corps = chaine(T([p.pos[0], p.pos[1] + GW.hancheY, p.pos[2] + p.pivotZ]), R([p.pitch, p.lacet, p.roll]), T([0, -GW.hancheY, -p.pivotZ]));
  const tete = chaine(corps, T([GW.cou[0] + p.teteX, GW.cou[1], GW.cou[2] + p.teteZ]), R([p.tete[0] - p.pitch, p.tete[1], p.tete[2]]));
  return { corps, tete };
}

export type ReperesWombat = {
  /** centre de la tête, bout de la truffe, bouche, milieu du dos (monde) */
  tete: V3;
  museau: V3;
  bouche: V3;
  dos: V3;
  /** entre les deux pattes avant, à hauteur des pieds (monde) : là où elles se posent sur le piédestal, où elles claquent */
  pattesAvant: V3;
  /** point (monde) juste derrière lui, au sol ou à la hauteur `cubeSur`, où faire apparaître un cube : centre du DESSOUS du cube */
  cube: V3;
  /** pivot au sol, déplacement compris (monde), et cap réel en degrés (yaw + demi-tour du terrier) */
  sol: V3;
  cap: number;
  /** planche en coupe (prop `coupe`), en repère monde : voir COUPE_WOMBAT */
  coupe: {
    bouche: V3;
    gorge: V3;
    arriere: V3;
    /** coins opposés (bas-arrière, haut-avant) et centre de la zone du ventre, dans le plan de la planche */
    ventreMin: V3;
    ventreMax: V3;
    ventreCentre: V3;
    /** vecteurs unitaires (monde) : perpendiculaire à la planche (son +X local), vers le nez (+Z local) */
    normale: V3;
    avant: V3;
  };
};

/** Où sont la tête, le museau, le dos du wombat et le point du cube dans le MONDE à l'image locale f (mêmes props que <Wombat>). */
export function reperesWombat(props: WombatProps): ReperesWombat {
  const { f, at = [0, 0, 0], yaw = 0, taille = 1, cubeSur = 0 } = props;
  const action = actionDe(props);
  const o = optionsDe(props);
  const p = poseDe(props);
  const dep = deplacementWombat(action, f, o);
  const base = chaine(T(at), R([0, yaw, 0]), S([taille, taille, taille]));
  const racine = chaine(base, T(dep.pos), R([0, dep.lacet, 0]));
  const ch = chaines(p);
  const ecrase = chaine(racine, S(squash(p.s)));
  const corps = chaine(ecrase, ch.corps);
  const tete = chaine(ecrase, ch.tete);
  const c = GW.teteC;
  const a0 = rad(p.pattes[0].a);
  const epaule = point(corps, [0, GW.hancheY + p.pattes[0].y, GW.avantZ]);
  const o0 = point(racine);
  const bout = point(racine, [0, -GW.patte * Math.cos(a0), GW.patte * Math.sin(a0)]);
  // la planche ne suit ni le déplacement ni la pose : elle est posée en `at`
  const pl = (y: number, z: number): V3 => point(base, [0, y, z]);
  const C = COUPE_WOMBAT;
  const dir = (v: V3): V3 => {
    const d = new THREE.Vector3(...v).transformDirection(base);
    return [d.x, d.y, d.z];
  };
  // le point du cube : derrière lui, sur la surface donnée (sa hauteur ne suit pas le déplacement vertical)
  const cube = point(racine, [0, 0, -CUBE_DERRIERE]);
  cube[1] = at[1] + cubeSur * taille;
  return {
    tete: point(tete, c),
    museau: point(tete, [0, c[1] - TH / 2 + MH - 0.036, c[2] + TD / 2 + MD + 0.02]),
    bouche: point(tete, BOUCHE_LOCALE),
    dos: point(corps, [0, GW.haut, -0.15]),
    pattesAvant: [epaule[0] + bout[0] - o0[0], epaule[1] + bout[1] - o0[1], epaule[2] + bout[2] - o0[2]],
    cube,
    sol: point(racine),
    cap: yaw + dep.lacet,
    coupe: {
      bouche: pl(C.bouche.y, C.bouche.z),
      gorge: pl(C.gorge.y, C.gorge.z),
      arriere: pl(C.arriere.y, C.arriere.z),
      ventreMin: pl(C.ventre.yMin, C.ventre.zMin),
      ventreMax: pl(C.ventre.yMax, C.ventre.zMax),
      ventreCentre: pl((C.ventre.yMin + C.ventre.yMax) / 2, (C.ventre.zMin + C.ventre.zMax) / 2),
      normale: dir([1, 0, 0]),
      avant: dir([0, 0, 1]),
    },
  };
}

/**
 * Cap d'un point du monde (la caméra) vu du wombat, en degrés par rapport à son axe : à passer à l'option `cap`
 * de l'action 'camera'. `props` : les mêmes que <Wombat> (at, yaw, et le reste pour suivre son déplacement).
 */
export function capVers(props: WombatProps, cible: V3): number {
  const r = reperesWombat(props);
  const a = (Math.atan2(cible[0] - r.sol[0], cible[2] - r.sol[2]) * 180) / Math.PI - r.cap;
  return ((((a + 180) % 360) + 360) % 360) - 180;
}

/** Cube brun bouche-trou de 0,15 (tests, ou en attendant la brique « cubes ») : origine au centre du dessous ; `pop` 0 → 1. */
export const CubeBoucheTrou: React.FC<{ at?: V3; pop?: number; cote?: number; yaw?: number }> = ({ at = [0, 0, 0], pop = 1, cote = 0.15, yaw = 0 }) => {
  if (pop <= 0) return null;
  // apparition élastique : il surgit trop grand, s'écrase, se pose
  const t = Math.min(1, pop);
  const e = t >= 1 ? 1 : 1 - Math.exp(-5 * t) * Math.cos(11 * t);
  const sy = t >= 1 ? 1 : 1 + 0.35 * Math.exp(-4 * t) * Math.sin(13 * t);
  return (
    <Joint at={at} rot={[0, yaw, 0]} scale={[e / Math.sqrt(sy), e * sy, e / Math.sqrt(sy)]}>
      <Box size={[cote, cote, cote]} at={[0, cote / 2, 0]} color="#6b4226" />
      <Box size={[cote * 0.5, 0.004, cote * 0.3]} at={[-cote * 0.12, cote + 0.001, cote * 0.18]} color="#8d5e3a" />
    </Joint>
  );
};
