import React, { useMemo } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, getInputProps, useCurrentFrame, useVideoConfig } from 'remotion';
import { Stage } from '../../kit/Stage';
import { DESERT_JOUR, ETE, AUTOMNE } from '../../kit/saisons';
import { VoxelWorld } from '../../kit/World';
import { B, Grid } from '../../kit/voxel';
import { hash2 } from '../../kit/noise';
import { Cam, camKeys, shake, V3 } from '../../kit/camera';
import { Box, Joint } from '../../kit/rig';
import { noise } from '../../../anim/motion';
import {
  BLOC_PORTE,
  CALE_CIBLE,
  ECRITEAU,
  Humain,
  PARAPET,
  PEINT_TRAITS,
  PLAN,
  accrocheCible,
  avancePorte,
  mainsHumain,
  peintCible,
  placeFaceAFace,
  planteCible,
  priseHumain,
  progresPeinture,
  repereHumain,
  versMonde,
} from '../../persos/Humain';
import type { ActionHumain, Etape, ExprHumain, Tenue } from '../../persos/Humain';

// Banc d'essai des HUMAINS de la vidéo 5 (300 images) : les trois tenues (acheteur, gentleman, ouvrier de chantier),
// puis chaque geste. Parapet, pancarte, corde, bloc, plan, pinceau, écriteau, valise sont de simples pavés TÉMOINS
// (les vrais sont dans src/blocs/pont/objets/ et decors/) : ils montrent où et comment s'accrochent les accessoires
// (priseHumain, repereHumain, mainsHumain).
// Un essai seul sur toute la durée : props {"essai":"plante"} (tenues, portrait, plante, frotte, serre, vain, peint, plan,
// cherche, bloc, parapet, saut, accroche, marche) + "vue":"face"|"trois"|"profil"|"dos"|"proche"|"haut", "tenue", "expr",
// "cam":[px,py,pz,cx,cy,cz,focale], "look":"ete"|"desert"|"automne". Écrire les props dans un fichier .json.

const SOL = 3;
const C: V3 = [16.5, SOL, 16.5];

let grilleCache: Grid | null = null;
function decor(): Grid {
  if (grilleCache) return grilleCache;
  const g = new Grid(34, 12, 34);
  for (let z = 0; z < 34; z++)
    for (let x = 0; x < 34; x++) {
      g.fill(x, 0, z, x, 1, z, B.stone);
      // dalles de pierre, bandes de gravier : jamais une moquette unie
      const n = hash2(Math.floor(x / 2), Math.floor(z / 3), 5);
      g.set(x, 2, z, n > 0.8 ? B.gravel : n > 0.62 ? B.cailloutis : B.stone);
      // un muret au fond, des blocs épars : des ombres et des repères
      if (z <= 5) for (let k = 0; k < 2 + Math.round(2 * hash2(Math.floor(x / 3), 1, 9)); k++) g.set(x, SOL + k, z, B.stone);
    }
  for (const [x, z] of [[6, 12], [27, 10], [5, 24], [28, 22], [10, 8]] as [number, number][]) g.set(x, SOL, z, B.calcaire);
  grilleCache = g;
  return g;
}

// ——— Témoins (provisoires) ———
const GRIS = '#b9bdc3';
const GRIS_F = '#8f949b';
const _qa = new THREE.Quaternion();
/** Barre entre deux points (corde, piquet). */
const Barre: React.FC<{ a: V3; b: V3; ep?: number; color?: string }> = ({ a, b, ep = 0.04, color = '#c9a86a' }) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const l = d.length();
  if (l < 1e-4) return null;
  _qa.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return (
    <group position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} quaternion={[_qa.x, _qa.y, _qa.z, _qa.w]}>
      <Box size={[ep, l, ep]} color={color} />
    </group>
  );
};
/** Parapet du contrat (0,6 de haut, 0,4 d'épaisseur), face intérieure à PARAPET.z devant le personnage. */
const ParapetTemoin: React.FC<{ at: V3 }> = ({ at }) => (
  <Joint at={at}>
    <Box size={[7, PARAPET.h, PARAPET.e]} at={[0, PARAPET.h / 2, PARAPET.z + PARAPET.e / 2]} color={GRIS} />
    <Box size={[7, 0.06, PARAPET.e + 0.08]} at={[0, PARAPET.h - 0.03, PARAPET.z + PARAPET.e / 2]} color="#cfd2d6" />
  </Joint>
);
/** Bloc de granit témoin (1 × 0,5 × 0,5), numéro en option. */
const BlocTemoin: React.FC<{ at: V3; rot?: V3; color?: string }> = ({ at, rot = [0, 0, 0], color = GRIS }) => (
  <Joint at={at} rot={rot}>
    <Box size={[BLOC_PORTE.l, BLOC_PORTE.h, BLOC_PORTE.p]} color={color} />
    <Box size={[BLOC_PORTE.l - 0.08, 0.02, BLOC_PORTE.p - 0.08]} at={[0, BLOC_PORTE.h / 2, 0]} color="#cfd2d6" />
  </Joint>
);

type Seg = { nom: string; from: number; to: number };
const SEGS: Seg[] = [
  { nom: 'tenues', from: 0, to: 22 },
  { nom: 'plante', from: 22, to: 68 },
  { nom: 'frotte', from: 68, to: 84 },
  { nom: 'serre', from: 84, to: 110 },
  { nom: 'vain', from: 110, to: 160 },
  { nom: 'peint', from: 160, to: 190 },
  { nom: 'plan', from: 190, to: 218 },
  { nom: 'bloc', from: 218, to: 250 },
  { nom: 'parapet', from: 250, to: 272 },
  { nom: 'saut', from: 272, to: 286 },
  { nom: 'accroche', from: 286, to: 300 },
];
// versions serrées pour le pot-pourri de 300 images
const COURT: Record<string, Record<string, number>> = {
  vain: { saisit: 3, tire: 9, glisse: 24, lache: 34, souffle: 100000 },
  peint: { c1: 4, c2: 11, c3: 18, fini: 25 },
  plan: { penche: 5, retourne: 13, ah: 19, incline: 60 },
  parapet: { penche: 3, cherche: 9, releve: 100000, gratte: 100000 },
  accroche: { leve: 0, accroche: 6, redresse: 100, recule: 100 },
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const vit = (l: number): V3 => [0.03 * noise('gx', l / 40), 0.02 * noise('gy', l / 50), 0.02 * noise('gz', l / 45)];
const c = (P: V3, l: number, pos: V3, cible: V3, fov: number, bokeh = 2.5): Cam => ({ pos: add(add(P, pos), vit(l)), target: add(add(P, cible), vit(l)), fov, bokeh });

type Props = { essai?: string; vue?: 'face' | 'trois' | 'profil' | 'dos' | 'proche' | 'haut'; tenue?: Tenue; expr?: ExprHumain; cam?: number[]; look?: string; raw?: boolean; lunettes?: boolean };

export const PontTestHumains: React.FC = () => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const grid = useMemo(decor, []);
  const props = getInputProps() as Props;
  const seg = props.essai ? { nom: props.essai, from: 0, to: 300 } : SEGS.find((s) => f >= s.from && f < s.to) ?? SEGS[SEGS.length - 1];
  const l = f - seg.from;
  const court = props.essai ? undefined : COURT[seg.nom];
  const P: V3 = C;
  let cam: Cam = c(P, l, [1.6, 1.4, 4.6], [0, 1.0, 0], 38);
  let scene: React.ReactNode = null;
  let suivi = 0;
  const tenue: Tenue = props.tenue ?? 'acheteur';
  const expr = props.expr;

  switch (seg.nom) {
    case 'tenues': {
      // les trois tenues côte à côte, de face puis de trois quarts (la caméra tourne)
      const a = props.essai ? (l < 150 ? 0 : 1) : l < 11 ? 0 : 1;
      cam = a === 0 ? c(P, l, [0, 1.25, 10.2], [0, 1.02, 0], 34, 1.5) : c(P, l, [5.6, 1.7, 8.4], [0, 1.02, 0], 34, 1.5);
      scene = (
        <>
          <Humain f={f} action="idle" tenue="acheteur" at={add(P, [-1.25, 0, 0])} graine="mac" expr={expr ?? 'ravi'} lunettes={props.lunettes} />
          <Humain f={f + 9} action="idle" tenue="gentleman" at={P} graine="lord" expr={expr ?? 'flegme'} />
          <Humain f={f + 17} action="idle" tenue="ouvrierChantier" at={add(P, [1.25, 0, 0])} graine="joe" physique="0" expr={expr ?? 'content'} />
        </>
      );
      break;
    }
    case 'portrait': {
      const exprs: ExprHumain[] = ['ravi', 'carnassier', 'effort', 'essouffle', 'perplexe', 'inquiet', 'joie', 'flegme'];
      const e = expr ?? exprs[Math.floor(l / 20) % exprs.length];
      cam = c(P, l, [0.7, 1.75, 3.3], [0, 1.52, 0], 30, 3);
      scene = <Humain f={f} action="idle" tenue={tenue} at={P} graine="mac" expr={e} lunettes={props.lunettes} />;
      break;
    }
    case 'equipe': {
      cam = c(P, l, [1.5, 1.35, 6.2], [0, 1.02, 0], 34, 1.5);
      scene = (
        <>
          {['joe', 'al', 'bob', 'sam'].map((g, k) => (
            <Humain key={g} f={f + 7 * k} action="idle" tenue="ouvrierChantier" at={add(P, [-1.8 + 1.2 * k, 0, 0])} graine={g} expr="content" />
          ))}
        </>
      );
      break;
    }
    case 'plante': {
      const q = { f: l, action: 'plantePancarte' as ActionHumain, at: P, graine: 'mac' };
      const pr = priseHumain('pancarte', q);
      cam = shake(c(P, l, [1.9, 1.5, 4.6], [-0.25, 1.15, 0.2], 36), l, 18, 0.03, 10, 8);
      scene = (
        <>
          <ParapetTemoin at={P} />
          <Humain {...q} tenue={tenue} expr={expr} />
          {pr ? (
            <Joint at={pr.at} rot={pr.rot}>
              <Box size={[0.07, 1.25, 0.07]} at={[0, 0.625, 0]} color="#8a6a44" />
              <Box size={[0.95, 0.5, 0.05]} at={[0, 1.05, 0.045]} color="#f4efe2" />
              <Box size={[0.7, 0.16, 0.02]} at={[0, 1.05, 0.08]} color="#d5281f" />
            </Joint>
          ) : null}
        </>
      );
      void planteCible;
      break;
    }
    case 'frotte': {
      cam = c(P, l, [1.3, 1.5, 4.0], [0, 1.2, 0], 36, 3);
      scene = <Humain f={l} action="frotteMains" tenue={tenue} at={P} graine="mac" expr={expr} />;
      break;
    }
    case 'serre': {
      const A: V3 = add(P, [-0.55, 0, 0]);
      const qa = { f: l, action: 'serreMain' as ActionHumain, at: A, yaw: 90, graine: 'mac' };
      const pb = placeFaceAFace(qa);
      const m = mainsHumain(qa);
      cam = c(P, l, [0.5, 1.4, 4.9], [0, 1.08, 0], 36);
      scene = (
        <>
          <Humain {...qa} tenue="acheteur" />
          <Humain f={l} action="serreMain" tenue="gentleman" at={pb.at} yaw={pb.yaw} graine="lord" allure={0.3} expr="flegme" />
          {/* valise témoin dans sa main gauche */}
          <Joint at={m.gauche} rot={[0, 90, 0]}>
            <Box size={[0.5, 0.34, 0.14]} at={[0, -0.27, 0]} color="#7a4a26" />
            <Box size={[0.16, 0.05, 0.04]} at={[0, -0.07, 0]} color="#3a2412" />
          </Joint>
        </>
      );
      break;
    }
    case 'vain': {
      const q = { f: l, action: 'tireCordeVain' as ActionHumain, at: P, yaw: -90, graine: 'mac', cles: court };
      const av = repereHumain('cordeAvant', q), ar = repereHumain('cordeArriere', q);
      const ancre: V3 = add(P, [-7, 3.2, 0]);
      cam = c(P, l, [-0.3, 1.25, 5.2], [-0.3, 1.0, 0], 38);
      scene = (
        <>
          <Humain {...q} tenue={tenue} expr={expr} />
          {av && ar ? (
            <>
              <Barre a={ar} b={av} />
              <Barre a={av} b={l < (court?.lache ?? 68) ? ancre : add(P, [-3, 0.04, 0.1])} />
              <Barre a={[ar[0] + 0.45, SOL + 0.04, ar[2] + 0.05]} b={ar} />
            </>
          ) : null}
          <Box size={[1, 4, 3]} at={add(P, [-7.5, 2, 0])} color={GRIS_F} />
        </>
      );
      break;
    }
    case 'peint': {
      const q = { f: l, action: 'peintNumero' as ActionHumain, at: P, graine: 'joe', physique: '0', cles: court };
      const cib = versMonde(peintCible(1), q);
      const pin = priseHumain('pinceau', q), pot = priseHumain('pot', q);
      const n = progresPeinture(l, court);
      cam = c(P, l, [0.9, 1.25, 3.7], [0.42, 1.02, 0.1], 34, 3);
      scene = (
        <>
          <Humain {...q} tenue={props.tenue ?? 'ouvrierChantier'} expr={expr} />
          <BlocTemoin at={[cib[0], cib[1], cib[2] - 0.25]} />
          <BlocTemoin at={[cib[0] + 0.2, cib[1] - 0.5, cib[2] - 0.25]} color={GRIS_F} />
          <BlocTemoin at={[cib[0], cib[1] - 1.0, cib[2] - 0.25]} />
          {PEINT_TRAITS.map(([a, b], k) => {
            const u = Math.max(0, Math.min(1, n - k));
            return u > 0 ? <Barre key={k} a={[cib[0] + a[0], cib[1] + a[1], cib[2] + 0.006]} b={[cib[0] + a[0] + (b[0] - a[0]) * u, cib[1] + a[1] + (b[1] - a[1]) * u, cib[2] + 0.006]} ep={0.045} color="#ffffff" /> : null;
          })}
          {pin ? (
            <Joint at={pin.at} rot={pin.rot}>
              <Box size={[0.035, 0.26, 0.035]} at={[0, 0.07, 0]} color="#8a6a44" />
              <Box size={[0.06, 0.08, 0.05]} at={[0, 0.26, 0]} color="#ffffff" />
            </Joint>
          ) : null}
          {pot ? (
            <Joint at={pot.at} rot={pot.rot}>
              <Box size={[0.17, 0.17, 0.17]} at={[0, -0.085, 0]} color="#8f949b" />
              <Box size={[0.13, 0.02, 0.13]} at={[0, 0.0, 0]} color="#ffffff" />
            </Joint>
          ) : null}
        </>
      );
      break;
    }
    case 'plan': {
      const q = { f: l, action: 'lisPlan' as ActionHumain, at: P, graine: 'mac', cles: court };
      const pr = priseHumain('plan', q);
      cam = c(P, l, [1.5, 2.0, 3.9], [0, 1.2, 0.1], 36, 3);
      scene = (
        <>
          <Humain {...q} tenue={tenue} expr={expr} />
          {pr ? (
            <Joint at={pr.at} rot={pr.rot}>
              <Box size={[PLAN.l, PLAN.h, 0.012]} color="#2f5fa8" />
              {/* un pont à trois arches, pieds en bas : on voit tout de suite s'il est à l'envers */}
              <Box size={[0.5, 0.03, 0.004]} at={[0, 0.1, 0.009]} color="#ffffff" />
              {[-0.2, 0, 0.2].map((x) => (
                <Box key={x} size={[0.03, 0.2, 0.004]} at={[x, -0.01, 0.009]} color="#ffffff" />
              ))}
              <Box size={[0.5, 0.02, 0.004]} at={[0, -0.14, 0.009]} color="#9cc2f0" />
            </Joint>
          ) : null}
        </>
      );
      break;
    }
    case 'cherche': {
      cam = c(P, l, [0.9, 1.45, 4.5], [0, 1.1, 0], 36);
      scene = (
        <>
          <Humain f={l} action="chercheBloc" tenue={props.tenue ?? 'ouvrierChantier'} at={P} graine="joe" physique="0" expr={expr} />
          <BlocTemoin at={add(P, [2.3, 0.25, 0.4])} />
        </>
      );
      break;
    }
    case 'bloc': {
      // il soulève le bloc, le porte, le pose et le cale entre deux autres
      const prend = props.essai ? 16 : 6, arret = props.essai ? 66 : 18;
      const suite: Etape[] = [
        { de: 0, action: 'porteBloc', cles: { prend, arret } },
        // la place du bloc est au deuxième rang d'un mur (centre à 0,75 de haut) : `cible` dans le repère du personnage
        { de: arret, action: 'caleBloc', fondu: 5, cible: [CALE_CIBLE[0], 0.75, CALE_CIBLE[2]], cles: props.essai ? undefined : { pose: 5, pousse: 9, clic: 12, fier: 100 } },
      ];
      const fin = avancePorte(arret, { cles: { prend, arret } });
      suivi = avancePorte(Math.min(l, arret), { cles: { prend, arret } });
      const q = { f: l, sequence: suite, at: P, yaw: 90, graine: 'joe', physique: '0' };
      const pr = priseHumain('bloc', q);
      const place = versMonde([CALE_CIBLE[0], 0.75, CALE_CIBLE[2] + fin], q);
      cam = c(P, l, [suivi * 0.6 + 1.5, 1.45, 4.8], [suivi * 0.8 + 0.4, 0.9, 0], 38);
      scene = (
        <>
          <Humain {...q} tenue={props.tenue ?? 'ouvrierChantier'} expr={expr} />
          {pr ? <BlocTemoin at={pr.at} rot={pr.rot} color="#c9ccd1" /> : null}
          {/* le mur : un rang complet, puis un rang avec un trou à la place du bloc */}
          {[-1.04, 0, 1.04].map((dz) => (
            <BlocTemoin key={dz} at={[place[0], place[1] - 0.5, place[2] + dz]} rot={[0, 90, 0]} color={GRIS_F} />
          ))}
          <BlocTemoin at={[place[0], place[1], place[2] - 1.04]} rot={[0, 90, 0]} color={GRIS_F} />
          <BlocTemoin at={[place[0], place[1], place[2] + 1.04]} rot={[0, 90, 0]} color={GRIS_F} />
        </>
      );
      break;
    }
    case 'parapet': {
      // vu d'en dessous, du côté de l'eau (qui n'est pas là)
      cam = c(P, l, [1.4, 0.75, 4.6], [0, 1.0, 0.3], 36);
      scene = (
        <>
          <ParapetTemoin at={P} />
          <Humain f={l} action="regardeParapet" tenue={tenue} at={P} graine="mac" cles={court} expr={expr} />
        </>
      );
      break;
    }
    case 'saut': {
      cam = shake(c(P, l, [1.2, 1.35, 5.0], [0, 1.3, 0], 38), l, 23, 0.03, 10, 8);
      scene = <Humain f={l} action="sauteJoie" tenue={tenue} at={P} graine="mac" instants={props.essai ? undefined : [3]} expr={expr} />;
      break;
    }
    case 'accroche': {
      // la pile du pont est devant lui (z ≈ 0,55) ; la caméra est derrière son épaule, du côté de l'écriteau
      const q = { f: l, action: 'accrocheEcriteau' as ActionHumain, at: P, yaw: 180, graine: 'lord', cles: court };
      const pr = priseHumain('ecriteau', q);
      const clou = versMonde(accrocheCible(1), q);
      cam = c(P, l, [-3.3, 1.7, 3.4], [-0.15, 1.1, -0.3], 40);
      scene = (
        <>
          <Box size={[3, 3.4, 0.8]} at={add(P, [0, 1.7, -0.98])} color={GRIS} />
          <Box size={[0.04, 0.04, 0.06]} at={[clou[0], clou[1], clou[2] - 0.0]} color="#3a3a3a" />
          <Humain {...q} tenue={props.tenue ?? 'gentleman'} expr={expr} />
          {pr ? (
            <Joint at={pr.at} rot={pr.rot}>
              <Box size={[ECRITEAU.l, ECRITEAU.h - 0.1, 0.03]} at={[0, -0.1 - (ECRITEAU.h - 0.1) / 2, 0]} color="#f4efe2" />
              <Box size={[ECRITEAU.l - 0.2, 0.1, 0.012]} at={[0, -0.26, 0.02]} color="#d5281f" />
              <Barre a={[0, 0, 0]} b={[-0.25, -0.1, 0]} ep={0.015} color="#3a3a3a" />
              <Barre a={[0, 0, 0]} b={[0.25, -0.1, 0]} ep={0.015} color="#3a3a3a" />
            </Joint>
          ) : null}
        </>
      );
      break;
    }
    default: {
      // marche : les anciennes actions vont aussi avec les nouvelles tenues
      suivi = 0.0323 * l;
      cam = c(P, l, [2.6, 1.3, suivi + 4.2], [0, 1.0, suivi], 38);
      scene = <Humain f={l} action="marche" tenue={tenue} at={P} graine="mac" expr={expr} />;
    }
  }

  // vues de contrôle du dessin
  const Q = P;
  const vues: Record<string, Cam> = {
    face: { pos: add(Q, [0, 1.3, 4.6]), target: add(Q, [0, 1.05, 0]), fov: 36 },
    trois: { pos: add(Q, [2.9, 1.5, 3.7]), target: add(Q, [0, 1.05, 0]), fov: 36 },
    profil: { pos: add(Q, [4.6, 1.3, 0.3]), target: add(Q, [0, 1.05, 0]), fov: 36 },
    dos: { pos: add(Q, [-1.4, 1.5, -4.4]), target: add(Q, [0, 1.05, 0]), fov: 36 },
    proche: { pos: add(Q, [0.7, 1.8, 3.2]), target: add(Q, [0, 1.5, 0]), fov: 30 },
    haut: { pos: add(Q, [1.2, 3.6, 3.6]), target: add(Q, [0, 1.0, 0]), fov: 36 },
  };
  if (props.vue) cam = vues[props.vue];
  if (props.cam && props.cam.length >= 7) cam = { pos: add(Q, [props.cam[0], props.cam[1], props.cam[2]]), target: add(Q, [props.cam[3], props.cam[4], props.cam[5]]), fov: props.cam[6] };
  const look = props.look === 'desert' ? DESERT_JOUR : props.look === 'automne' ? AUTOMNE : ETE;

  return (
    <AbsoluteFill>
      <Stage width={width} height={height} cam={cam} look={look} shadowSize={6} shadowCenter={add(Q, [0, 1, 0])} raw={Boolean(props.raw)}>
        <VoxelWorld grid={grid} />
        {scene}
      </Stage>
    </AbsoluteFill>
  );
};
